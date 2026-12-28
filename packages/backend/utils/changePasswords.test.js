import bcrypt from 'bcryptjs';
import { UsuarioModel } from '../infrastructure/schemas/UsuarioSchema.js';
import {
  changeAdminPassword,
  changeTestUsersPassword,
  findAccounts,
  validatePassword,
} from './changePasswords.js';
import { getSeedPassword } from './seedUsers.js';

const OLD_HASH = 'old-hash';
const NEW_PASSWORD = 'a-new-password!';

const users = [
  { nombreUsuario: 'SISTEMA', email: 'sistema@sweetmedical.com', roles: ['ADMIN'] },
  { nombreUsuario: 'medico10', email: 'medico10@sweetmedical.com', roles: ['MEDICO'] },
  { nombreUsuario: 'paciente40', email: 'paciente40@sweetmedical.com', roles: ['PACIENTE'] },
  // Real accounts that look like test ones.
  { nombreUsuario: 'paciente1', email: 'someone@example.com', roles: ['PACIENTE'] },
  { nombreUsuario: 'paciente41', email: 'paciente41@sweetmedical.com', roles: ['PACIENTE'] },
];

const changedUsers = async () => {
  const docs = await UsuarioModel.collection.find({ password: { $ne: OLD_HASH } }).toArray();
  return docs.map((doc) => doc.nombreUsuario).sort();
};

describe('change passwords', () => {
  beforeEach(async () => {
    await UsuarioModel.collection.deleteMany({});
    await UsuarioModel.collection.insertMany(users.map((u) => ({ ...u, password: OLD_HASH })));
  });

  afterEach(async () => {
    await UsuarioModel.collection.deleteMany({});
  });

  it('finds the admin and the test users', async () => {
    const accounts = await findAccounts();
    expect(accounts.admin.nombreUsuario).toBe('SISTEMA');
    expect(accounts.testUsers).toBe(2);
    expect(accounts.otherAdmins).toBe(0);
  });

  it('changes only the admin password and stores its hash', async () => {
    expect(await changeAdminPassword(NEW_PASSWORD)).toBe(1);
    expect(await changedUsers()).toEqual(['SISTEMA']);

    const { password } = await UsuarioModel.collection.findOne({ nombreUsuario: 'SISTEMA' });
    expect(password).not.toContain(NEW_PASSWORD);
    expect(await bcrypt.compare(NEW_PASSWORD, password)).toBe(true);
  });

  it('changes only the test users, never a real account', async () => {
    expect(await changeTestUsersPassword(NEW_PASSWORD)).toBe(2);
    expect(await changedUsers()).toEqual(['medico10', 'paciente40']);
  });
});

describe('validatePassword', () => {
  it.each(['short', 'x'.repeat(73), 'contraseña-larga', 'with some spaces'])(
    'rejects %p',
    (password) => expect(validatePassword(password)).toEqual(expect.any(String)),
  );

  it('accepts a valid password', () => expect(validatePassword(NEW_PASSWORD)).toBeNull());
});

describe('getSeedPassword', () => {
  afterEach(() => delete process.env.SEED_TEST_PASSWORD);

  it('uses the environment variable', () => {
    process.env.SEED_TEST_PASSWORD = NEW_PASSWORD;
    expect(getSeedPassword('SEED_TEST_PASSWORD')).toBe(NEW_PASSWORD);
  });

  it('is random and never logged when the variable is missing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const [first, second] = [0, 1].map(() => getSeedPassword('SEED_TEST_PASSWORD'));
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(first);
  });
});
