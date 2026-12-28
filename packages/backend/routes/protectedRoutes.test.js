import request from 'supertest';
import app from '../app.js';
import { SedeModel } from '../infrastructure/schemas/SedeSchema.js';
import { UsuarioModel } from '../infrastructure/schemas/UsuarioSchema.js';
import bcrypt from 'bcryptjs';

const PASSWORD = 'test-password';

const createUser = async (nombreUsuario, roles) => {
  await UsuarioModel.collection.insertOne({
    nombreUsuario,
    email: `${nombreUsuario}@test.com`,
    password: await bcrypt.hash(PASSWORD, 4),
    roles,
    activo: true,
  });
};

describe.each(['/pacientes/all', '/turnos/all'])('GET %s', (path) => {
  beforeEach(async () => {
    await UsuarioModel.collection.deleteMany({});
    await createUser('admin', ['ADMIN']);
    await createUser('paciente', ['PACIENTE']);
  });

  afterEach(async () => {
    await UsuarioModel.collection.deleteMany({});
  });

  it('rejects anonymous requests', async () => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.data).toBeUndefined();
  });

  it('rejects users without the ADMIN role', async () => {
    const response = await request(app).get(path).auth('paciente', PASSWORD);
    expect(response.status).toBe(403);
    expect(response.body.data).toBeUndefined();
  });

  it('answers to an admin', async () => {
    const response = await request(app).get(path).auth('admin', PASSWORD);
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
});

describe('POST /seeding/datos-iniciales', () => {
  const original = process.env.ENABLE_SEEDING;

  beforeEach(async () => {
    await SedeModel.collection.deleteMany({});
    await SedeModel.collection.insertOne({ nombre: 'Sede existente', direccion: 'Calle 1' });
  });

  afterEach(async () => {
    if (original === undefined) delete process.env.ENABLE_SEEDING;
    else process.env.ENABLE_SEEDING = original;
    await SedeModel.collection.deleteMany({});
  });

  it.each([undefined, '', 'false', '1'])(
    'is not available when ENABLE_SEEDING is %p',
    async (value) => {
      if (value === undefined) delete process.env.ENABLE_SEEDING;
      else process.env.ENABLE_SEEDING = value;

      const response = await request(app).post('/seeding/datos-iniciales');

      expect(response.status).toBe(404);
      expect(await SedeModel.collection.countDocuments({ nombre: 'Sede existente' })).toBe(1);
    },
  );
});
