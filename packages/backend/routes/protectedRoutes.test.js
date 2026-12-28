import request from 'supertest';
import app from '../app.js';
import { NotificacionModel } from '../infrastructure/schemas/NotificacionSchema.js';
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

beforeEach(async () => {
  await UsuarioModel.collection.deleteMany({});
  await createUser('admin', ['ADMIN']);
  await createUser('paciente', ['PACIENTE']);
});

afterEach(async () => {
  await UsuarioModel.collection.deleteMany({});
});

describe.each(['/pacientes/all', '/turnos/all'])('GET %s', (path) => {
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

describe('POST /notificaciones', () => {
  const body = {
    destinatario: '6a09dd781c91c496abde71c8',
    remitente: '6a09dd781c91c496abde71f3',
    mensaje: 'Mensaje de prueba',
  };

  beforeEach(async () => {
    await NotificacionModel.collection.deleteMany({});
  });

  it.each([
    ['anonymous requests', null, 401, 0],
    ['users without the ADMIN role', 'paciente', 403, 0],
    ['an admin', 'admin', 201, 1],
  ])('answers to %s', async (_, username, status, created) => {
    const call = request(app).post('/notificaciones').send(body);
    const response = await (username ? call.auth(username, PASSWORD) : call);
    expect(response.status).toBe(status);
    expect(await NotificacionModel.collection.countDocuments()).toBe(created);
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
