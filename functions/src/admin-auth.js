import { getAuth } from 'firebase-admin/auth';
import { requireAppCheck } from './app-check.js';
import { allowAuthenticationAttempt } from './auth-rate-limit.js';
import { ADMIN_ROLES, SUPPORT_ROLES, hasAnyRole } from './role-claims.js';
import { applyCors } from './cors-policy.js';

export const AUTHORIZED_USERS = Object.freeze([
    Object.freeze({ email: 'messages@gmail.com', uid: 'fzERhhRbsAfHcm55drt5lmAxn6J3', roles: Object.freeze([...ADMIN_ROLES, ...SUPPORT_ROLES]) }),
    Object.freeze({ email: 'ev3ntorastudio@gmail.com', uid: 'aE9nvEOlExYjYxPfAEnoEt3XIdv2', roles: Object.freeze(ADMIN_ROLES) })
]);

export function applyAdminCors(req, res) {
    return applyCors(req, res, 'GET, POST, DELETE, OPTIONS');
}

export async function requireAuthorizedAdmin(req, res) {
    if (!allowAuthenticationAttempt(req, res)) return null;
    const authorization = String(req.get('authorization') || '');
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ ok: false, message: 'Autenticación requerida.' });
        return null;
    }

    try {
        const decodedToken = await getAuth().verifyIdToken(match[1]);
        if (!isAuthorizedAdmin(decodedToken)) {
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

export function isAuthorizedAdmin(decodedToken) {
    const email = String(decodedToken?.email || '').trim().toLowerCase();
    const uid = String(decodedToken?.uid || '').trim();
    return AUTHORIZED_USERS.some((user) => user.uid === uid
        && user.email === email
        && hasAnyRole(decodedToken, user.roles));
}
