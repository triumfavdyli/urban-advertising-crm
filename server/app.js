import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { checkOrigin } from './middleware/checkOrigin.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(checkOrigin);
// The business import accepts larger requests, but only after the login check.
const readJson = express.json();
app.use((req, res, next) =>
  req.path.startsWith('/api/crm/businesses/import') ? next() : readJson(req, res, next)
);
app.use(cookieParser());

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
