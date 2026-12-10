import { setGlobalOptions } from 'firebase-functions/options';

setGlobalOptions({ maxInstances: 5, concurrency: 20 });
