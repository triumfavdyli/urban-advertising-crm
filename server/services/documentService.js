import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Business, Document, Grant, GrantApplication, Project, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText, paginate } from '../utils/query.js';
import { detectType, loadFile, removeFile, saveFile } from '../utils/storage.js';
import { about, notifyClients } from './notificationService.js';
import {
  audit,
  businessInclude,
  findOwnBusiness,
  findRecord,
  invalidField,
  recordsInScope,
} from './recordAccess.js';

const isClient = (user) => user.role === 'client';

const inScope = (user) =>
  isClient(user) ? { ...recordsInScope(user), visibility: 'Client' } : recordsInScope(user);

const grantTitle = { model: Grant, as: 'grant', attributes: ['id', 'title'] };
const related = [
  { model: Project, as: 'project', attributes: ['id', 'name'] },
  { model: GrantApplication, as: 'application', attributes: ['id'], include: [grantTitle] },
  { model: User, as: 'uploadedBy', attributes: ['id', 'fullName', 'role'] },
];

function present(document, user) {
  const { id, fileName, mimeType, visibility, createdAt, project, application, uploadedBy, business } =
    document.toJSON();
  const result = { id, fileName, mimeType, createdAt, project, application };
  result.fromClient = uploadedBy.role === 'client';
  return isClient(user)
    ? result
    : { ...result, visibility, business, uploadedBy: uploadedBy.fullName };
}

export async function listDocuments({ search, page, ...filters }, user) {
  const conditions = [filters, inScope(user)];
  if (search) {
    const fields = isClient(user) ? ['fileName'] : ['fileName', '$business.name$'];
    conditions.push({ [Op.or]: fields.map((field) => ({ [field]: containsText(search) })) });
  }
  const result = await paginate(Document, page, {
    where: { [Op.and]: conditions },
    include: isClient(user) ? related : [businessInclude, ...related],
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return { ...result, items: result.items.map((document) => present(document, user)) };
}

export async function getDocumentOptions(user) {
  let where = { assignedEmployeeId: user.id };
  if (isClient(user)) where = { id: user.businessId };
  if (user.role === 'admin') where = {};
  const businesses = await Business.findAll({
    attributes: ['id', 'name'],
    where,
    include: [
      { model: Project, as: 'projects', attributes: ['id', 'name'] },
      {
        model: GrantApplication,
        as: 'grantApplications',
        attributes: ['id'],
        include: [grantTitle],
      },
    ],
    order: ['name', 'id'],
  });
  return { businesses };
}

async function checkBelongsTo(Model, id, businessId, fieldName) {
  if (id && !(await Model.count({ where: { id, businessId } }))) {
    throw invalidField(fieldName, 'Must belong to the business');
  }
}

const announce = (document, transaction) =>
  notifyClients(
    document.businessId,
    'Dokument i ri',
    `Dokumenti “${document.fileName}” është në dispozicion.`,
    about('document', document),
    transaction
  );

export async function createDocument(details, content, user) {
  const { fileName, projectId, applicationId } = details;
  const visibility = isClient(user) ? 'Client' : details.visibility;
  let { businessId } = user;
  if (!isClient(user)) {
    if (!details.businessId) throw invalidField('businessId', 'Required');
    businessId = (await findOwnBusiness(details.businessId, user)).id;
  }
  await checkBelongsTo(Project, projectId, businessId, 'projectId');
  await checkBelongsTo(GrantApplication, applicationId, businessId, 'applicationId');

  const mimeType = detectType(fileName, content);
  if (!mimeType) throw new ApiError(400, 'FILE_TYPE_NOT_ALLOWED', 'This file type is not allowed');

  const storagePath = await saveFile(content);
  try {
    return await sequelize.transaction(async (transaction) => {
      const document = await Document.create(
        {
          businessId,
          projectId,
          applicationId,
          uploadedById: user.id,
          fileName,
          storagePath,
          mimeType,
          visibility,
        },
        { transaction }
      );
      await audit(user, 'document', document.id, 'document_created', fileName, transaction);
      if (!isClient(user) && visibility === 'Client') await announce(document, transaction);
      return document;
    });
  } catch (error) {
    await removeFile(storagePath);
    throw error;
  }
}

export async function getFile(id, user) {
  const document = await Document.findOne({
    where: { [Op.and]: [{ id }, inScope(user)] },
    include: isClient(user) ? [] : [businessInclude],
  });
  if (!document) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');
  const { fileName, mimeType, storagePath } = document;
  const content = await loadFile(storagePath).catch(() => {
    throw new ApiError(404, 'FILE_MISSING', 'The file is missing');
  });
  return { fileName, mimeType, content };
}

export async function setVisibility(id, { visibility }, actor) {
  return sequelize.transaction(async (transaction) => {
    const document = await findRecord(Document, id, actor, undefined, transaction);
    if (visibility === document.visibility) return document;
    const uploader = await User.findByPk(document.uploadedById, { transaction });
    if (isClient(uploader)) {
      throw new ApiError(409, 'DOCUMENT_FROM_CLIENT', 'A document from the client stays shared');
    }
    await document.update({ visibility }, { transaction });
    const description = `Visibility: ${visibility}`;
    await audit(actor, 'document', id, 'document_visibility_changed', description, transaction);
    if (visibility === 'Client') await announce(document, transaction);
    return document;
  });
}

export async function deleteDocument(id, actor) {
  const storagePath = await sequelize.transaction(async (transaction) => {
    const document = await findRecord(Document, id, actor, undefined, transaction);
    await document.destroy({ transaction });
    await audit(actor, 'document', id, 'document_deleted', document.fileName, transaction);
    return document.storagePath;
  });
  await removeFile(storagePath);
}
