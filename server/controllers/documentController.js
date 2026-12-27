import * as documents from '../services/documentService.js';

export async function upload(req, res) {
  const { id } = await documents.createDocument(req.filters, req.body, req.user);
  res.status(201).json({ id });
}

// Always a download: an uploaded file is never opened as a page of this site.
export async function download(req, res) {
  const { fileName, mimeType, content } = await documents.getFile(req.params.id, req.user);
  res.attachment(fileName);
  res.type(mimeType);
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(content);
}
