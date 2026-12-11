import { createRequire } from 'node:module';

// firebase-admin vive en functions/node_modules porque solo se necesita para
// Cloud Functions. Cargamos el paquete desde ahí para que este script pueda
// ejecutarse desde la raíz sin duplicar dependencias en el frontend.
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const PROJECT_ID = 'eventorastudio-d6d95';
const USERS = Object.freeze({
    'aE9nvEOlExYjYxPfAEnoEt3XIdv2': { email: 'ev3ntorastudio@gmail.com', role: 'CEO' },
    'fzERhhRbsAfHcm55drt5lmAxn6J3': { email: 'messages@gmail.com', role: 'SOPORTE' }
});

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
if (args.has('--help') || args.has('-h')) {
    console.log('Uso: node scripts/manage-admin-claims.mjs [--apply]');
    console.log('Por defecto solo muestra el plan. --apply asigna role y userRole a las cuentas autorizadas.');
    process.exit(0);
}

initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
const auth = getAuth();

for (const [uid, expected] of Object.entries(USERS)) {
    const user = await auth.getUser(uid);
    if (user.email?.trim().toLowerCase() !== expected.email) {
        throw new Error(`La cuenta ${uid} no coincide con el correo esperado.`);
    }
    const current = user.customClaims || {};
    const next = { ...current, role: expected.role, userRole: expected.role };
    console.log(JSON.stringify({ uid, email: user.email, currentRoles: current.role || current.userRole || null, nextRole: expected.role, action: apply ? 'apply' : 'dry-run' }));
    if (apply) await auth.setCustomUserClaims(uid, next);
}

