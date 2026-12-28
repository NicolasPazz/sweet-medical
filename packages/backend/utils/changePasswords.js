import bcrypt from 'bcryptjs';
import { UsuarioModel } from '../infrastructure/schemas/UsuarioSchema.js';
import { ADMIN_USERNAME, seedEmail, seedUsernames } from './seedUsers.js';

export const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 72; // bcrypt ignores anything after 72 bytes
const SALT_ROUNDS = 10;

/** Returns the reason why a password is not acceptable, or null when it is fine. */
export function validatePassword(password) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Tiene que tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `No puede tener más de ${MAX_PASSWORD_LENGTH} caracteres.`;
  }
  // The frontend encodes credentials with btoa, which breaks with accents or ñ.
  if (!/^[\x21-\x7e]+$/.test(password)) {
    return 'Usá solo letras sin tilde, números y símbolos, sin espacios ni ñ.';
  }
  return null;
}

const adminFilter = { nombreUsuario: ADMIN_USERNAME, roles: 'ADMIN' };

// Matches username and email so that a real account is never taken for a test one.
const testUsersFilter = () => ({
  $or: seedUsernames().map((username) => ({
    nombreUsuario: username,
    email: seedEmail(username),
  })),
});

export async function findAccounts() {
  const [admin, testUsers, otherAdmins] = await Promise.all([
    UsuarioModel.findOne(adminFilter).select('nombreUsuario email').lean(),
    UsuarioModel.countDocuments(testUsersFilter()),
    UsuarioModel.countDocuments({ roles: 'ADMIN', nombreUsuario: { $ne: ADMIN_USERNAME } }),
  ]);
  return { admin, testUsers, otherAdmins };
}

async function changePassword(filter, password) {
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await UsuarioModel.updateMany(filter, { $set: { password: hash } });
  return result.modifiedCount;
}

export const changeAdminPassword = (password) => changePassword(adminFilter, password);

export const changeTestUsersPassword = (password) => changePassword(testUsersFilter(), password);
