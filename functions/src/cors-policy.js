const PRODUCTION_ORIGINS = Object.freeze([
    'https://eventorastudio.com',
    'https://www.eventorastudio.com'
]);

const LOCAL_ORIGINS = Object.freeze([
    'http://localhost:5000', 'http://localhost:5500', 'http://localhost:8000', 'http://localhost:8080',
    'http://127.0.0.1:5000', 'http://127.0.0.1:5500', 'http://127.0.0.1:8000', 'http://127.0.0.1:8080'
]);

export function allowedOrigins(environment = process.env) {
    const origins = new Set(PRODUCTION_ORIGINS);
    if (environment.FUNCTIONS_EMULATOR === 'true' || environment.EVENTORA_ALLOW_LOCAL_ORIGINS === 'true') {
        LOCAL_ORIGINS.forEach((origin) => origins.add(origin));
    }
    return origins;
}

export function applyCors(req, res, methods, origins = allowedOrigins()) {
    const origin = req.get('origin');
    if (origin && !origins.has(origin)) {
        res.status(403).json({ ok: false, message: 'Origen no permitido.' });
        return false;
    }
    if (origin) res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Methods', methods);
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck');
    return true;
}

