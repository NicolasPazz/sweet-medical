// Changes the admin and test user passwords. They are typed here and only their hash is saved.
import 'dotenv/config';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import mongoose from 'mongoose';
import { MongoDBClient } from '../infrastructure/config/database.js';
import {
  changeAdminPassword,
  changeTestUsersPassword,
  findAccounts,
  validatePassword,
} from '../utils/changePasswords.js';
import { randomPassword } from '../utils/seedUsers.js';

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    // readline redraws the line as you type, so a hidden prompt prints its question by hand.
    if (hidden) process.stdout.write(question);
    const silent = new Writable({ write: (chunk, encoding, done) => done() });
    const prompt = createInterface({
      input: process.stdin,
      output: hidden ? silent : process.stdout,
      terminal: true,
    });
    prompt.on('SIGINT', () => {
      console.log('\nCancelado. No se cambió nada.');
      process.exit(130);
    });
    prompt.question(hidden ? '' : question, (answer) => {
      prompt.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

async function askNewPassword(label, { optional = false } = {}) {
  for (;;) {
    const password = await ask(`${label}: `, { hidden: true });
    if (optional && password === '') return null;

    const problem = validatePassword(password);
    if (problem) {
      console.log(`  ${problem}`);
      continue;
    }
    if ((await ask('Repetila: ', { hidden: true })) === password) return password;
    console.log('  No coinciden. Probá de nuevo.');
  }
}

async function main() {
  if (!process.stdin.isTTY) throw new Error('Corré este script en una terminal interactiva.');

  process.env.MONGODB_URI ||= await ask('MONGODB_URI (no se ve al pegarla): ', { hidden: true });
  process.env.MONGODB_DB_NAME ||= await ask('MONGODB_DB_NAME: ');
  await MongoDBClient.connect();

  const { admin, testUsers, otherAdmins } = await findAccounts();
  console.log(`\nBase: ${process.env.MONGODB_DB_NAME} en ${mongoose.connection.host}`);
  console.log(`Administrador: ${admin ? `${admin.nombreUsuario} (${admin.email})` : 'no existe'}`);
  console.log(`Usuarios de prueba: ${testUsers}`);
  if (otherAdmins) console.log(`Otros administradores, que no se tocan: ${otherAdmins}`);
  if (!admin && !testUsers) return console.log('\nNo hay nada para cambiar.');

  console.log('\nLo que escribas no se ve en pantalla.');
  const adminPassword = admin && (await askNewPassword('Contraseña nueva del administrador'));
  const testPassword =
    testUsers &&
    (await askNewPassword('Contraseña nueva de los usuarios de prueba (Enter para bloquearlos)', {
      optional: true,
    }));

  const answer = await ask('¿Guardar los cambios? Escribí SI: ');
  if (!/^s[ií]$/i.test(answer)) return console.log('Cancelado. No se cambió nada.');

  if (admin) {
    await changeAdminPassword(adminPassword);
    console.log('Administrador: contraseña cambiada.');
  }
  if (testUsers) {
    const changed = await changeTestUsersPassword(testPassword ?? randomPassword());
    console.log(`Usuarios de prueba: ${changed} ${testPassword ? 'cambiados' : 'bloqueados'}.`);
  }
}

main()
  .catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
