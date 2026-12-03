import express, { raw } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { uploadRoot } from './middleware/upload.js';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));

// Webhook needs the raw body for signature verification, before JSON parsing.
app.use('/api/payments/webhook', raw({ type: '*/*' }));

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(uploadRoot));

app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);