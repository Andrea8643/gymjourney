// Accende solo l'emulatore dell'accesso di Firebase (quello ufficiale, dentro firebase-tools@13) sulla porta 9099.
const { createRequire } = require('node:module');
const { join, resolve } = require('node:path');

const cartella = process.env.GJ_FIREBASE_TOOLS ? resolve(process.env.GJ_FIREBASE_TOOLS) : join(__dirname, '..', '..');
const { createApp } = createRequire(join(cartella, 'package.json'))('firebase-tools/lib/emulator/auth/server');
createApp('gymjourney-2df4b').then((app) => app.listen(9099, '127.0.0.1', () => console.log('accesso di prova pronto')));
