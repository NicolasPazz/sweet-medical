import express from 'express';
import { SeedingController } from '../controllers/SeedingController.js';
import { notFoundHandler } from '../middlewares/notFoundHandler.js';
import { isSeedingEnabled } from '../utils/serverConfig.js';

const seedingRouter = express.Router();
const seedingController = new SeedingController();

seedingRouter.use((req, res, next) =>
  isSeedingEnabled() ? next() : notFoundHandler(req, res, next),
);

seedingRouter
  .route('/datos-iniciales')
  .post((req, res, next) => seedingController.cargarDatosIniciales(req, res, next));

export default seedingRouter;
