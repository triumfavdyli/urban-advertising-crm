import { Op } from 'sequelize';

const PAGE_SIZE = 20;

// "%" and "_" are wildcards in LIKE, so they are escaped to match literally.
export const containsText = (text) => ({ [Op.like]: `%${text.replace(/[\\%_]/g, '\\$&')}%` });

export async function paginate(Model, page, options) {
  const { rows, count } = await Model.findAndCountAll({
    ...options,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  return { items: rows, total: count, page, pageCount: Math.max(1, Math.ceil(count / PAGE_SIZE)) };
}
