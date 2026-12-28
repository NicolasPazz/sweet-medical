import { randomBytes } from 'node:crypto';
import { logger } from './logger.js';

export const ADMIN_USERNAME = 'SISTEMA';
export const SEED_DOCTORS = 10;
export const SEED_PATIENTS = 40;

const usernames = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

export const seedEmail = (username) => `${username}@sweetmedical.com`;

export const seedUsernames = () => [
  ...usernames('medico', SEED_DOCTORS),
  ...usernames('paciente', SEED_PATIENTS),
];

export const randomPassword = () => randomBytes(24).toString('base64url');

/** Reads a seed password from the environment. Without one nobody can log in until it is changed. */
export function getSeedPassword(variable) {
  if (process.env[variable]) return process.env[variable];

  logger.warn(
    `[Seeding] ${variable} no está definida: se usa una contraseña aleatoria. ` +
      'Para elegirla, definila en el .env o corré "npm run change-passwords".',
  );
  return randomPassword();
}
