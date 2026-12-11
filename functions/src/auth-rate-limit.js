import crypto from 'node:crypto';

const WINDOW_MS = 60 * 1000;
const MAX_ATTEMPTS = 30;
const buckets = new Map();

export function allowAuthenticationAttempt(req, res) {
    const ip = String(req.ip || 'unknown').trim();
    const identifier = crypto.createHash('sha256').update(`eventora-auth:${ip}`).digest('hex');
    const now = Date.now();
    const current = buckets.get(identifier);

    if (!current || now - current.startedAt >= WINDOW_MS) {
        buckets.set(identifier, { startedAt: now, count: 1 });
        pruneBuckets(now);
        return true;
    }

    current.count += 1;
    if (current.count <= MAX_ATTEMPTS) return true;

    res.set('Retry-After', '60').status(429).json({ ok: false, message: 'Demasiados intentos. Intenta de nuevo más tarde.' });
    return false;
}

function pruneBuckets(now) {
    if (buckets.size < 5000) return;
    for (const [key, value] of buckets) {
        if (now - value.startedAt >= WINDOW_MS) buckets.delete(key);
    }
}

export const authRateLimitConfig = Object.freeze({ maxAttempts: MAX_ATTEMPTS, windowSeconds: WINDOW_MS / 1000 });
