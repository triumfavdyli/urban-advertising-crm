// Uploaded files. They are kept in a private folder that is never served
// directly, under random names; only documentService hands them out.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = fileURLToPath(new URL('../storage/documents/', import.meta.url));

const startsWith = (...bytes) => (content) => content.subarray(0, bytes.length).equals(Buffer.from(bytes));
const office = (part) => (content) =>
  startsWith(0x50, 0x4b, 0x03, 0x04)(content) &&
  content.includes('[Content_Types].xml') &&
  content.includes(part);

const jpeg = { mimeType: 'image/jpeg', matches: startsWith(0xff, 0xd8, 0xff) };
const TYPES = {
  '.pdf': { mimeType: 'application/pdf', matches: startsWith(...Buffer.from('%PDF-')) },
  '.png': {
    mimeType: 'image/png',
    matches: startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  },
  '.jpg': jpeg,
  '.jpeg': jpeg,
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    matches: office('word/'),
  },
  '.xlsx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    matches: office('xl/'),
  },
};

export function detectType(fileName, content) {
  const type = TYPES[path.extname(fileName).toLowerCase()];
  return type?.matches(content) ? type.mimeType : null;
}

export async function saveFile(content) {
  await mkdir(FOLDER, { recursive: true });
  const name = randomUUID();
  await writeFile(path.join(FOLDER, name), content, { flag: 'wx' });
  return name;
}

// basename: a stored value can never point outside the folder.
const locate = (name) => path.join(FOLDER, path.basename(name));
export const loadFile = (name) => readFile(locate(name));
export const removeFile = (name) => rm(locate(name), { force: true });
