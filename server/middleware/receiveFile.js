import express from 'express';
import { ApiError } from '../utils/ApiError.js';

const readBody = express.raw({ type: 'application/octet-stream', limit: '10mb' });

export function receiveFile(req, res, next) {
  readBody(req, res, (error) => {
    if (error?.type === 'entity.too.large') {
      return next(new ApiError(413, 'FILE_TOO_LARGE', 'The file is larger than 10 MB'));
    }
    if (error) return next(error);
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return next(new ApiError(400, 'FILE_REQUIRED', 'No file was sent'));
    }
    next();
  });
}
