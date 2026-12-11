import { getAuth } from 'firebase-admin/auth';
import { requireAppCheck } from './app-check.js';
import { allowAuthenticationAttempt } from './auth-rate-limit.js';
import { ADMIN_ROLES, hasAnyRole } from './role-claims.js';
import { applyCors } from './cors-policy.js';

export const AUTHORIZED_PROJECT_ADMIN = Object.freeze({
    email: 'ev3ntorastudio@gmail.com',
    uid: 'aE9nvEOlExYjYxPfAEnoEt3XIdv2',
    roles: Object.freeze(ADMIN_ROLES)
});

export function applyProjectCors(req, res) {
    return applyCors(req, res, 'GET, POST, DELETE, OPTIONS');
}

export async function requireProjectAdmin(req, res) {
    if (!allowAuthenticationAttempt(req, res)) return null;
    const authorization = String(req.get('authorization') || '');
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ ok: false, message: 'Autenticación requerida.' });
        return null;
    }
    try {
        const decodedToken = await getAuth().verifyIdToken(match[1]);
        const email = String(decodedToken?.email || '').trim().toLowerCase();
        if (decodedToken?.uid !== AUTHORIZED_PROJECT_ADMIN.uid
            || email !== AUTHORIZED_PROJECT_ADMIN.email
            || !hasAnyRole(decodedToken, AUTHORIZED_PROJECT_ADMIN.roles)) {
            res.status(403).json({ ok: false, message: 'Usuario no autorizado.' });
            return null;
        }
        if (!await requireAppCheck(req, res)) return null;
        return decodedToken;
    } catch {
        res.status(401).json({ ok: false, message: 'Sesión inválida o expirada.' });
        return null;
    }
}
