export const ADMIN_ROLES = Object.freeze(['CEO', 'ADMINISTRADOR', 'ADMIN']);
export const SUPPORT_ROLES = Object.freeze(['SOPORTE']);

export function tokenRoles(decodedToken) {
    const roles = new Set();
    for (const key of ['role', 'userRole']) {
        if (typeof decodedToken?.[key] === 'string') roles.add(decodedToken[key].trim().toUpperCase());
    }
    if (Array.isArray(decodedToken?.roles)) {
        for (const role of decodedToken.roles) {
            if (typeof role === 'string') roles.add(role.trim().toUpperCase());
        }
    }
    return roles;
}

export function hasAnyRole(decodedToken, allowedRoles) {
    const roles = tokenRoles(decodedToken);
    return allowedRoles.some((role) => roles.has(String(role).trim().toUpperCase()));
}

