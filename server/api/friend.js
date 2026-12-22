// The Vercel function. Its address is /api/friend.
import { getCache } from '@vercel/functions';
import { makeApp } from '../lib/app.js';
import { limits, cacheStore } from '../lib/limits.js';

const app = makeApp({ env: process.env, take: limits({ store: cacheStore(getCache()) }) });
export default { fetch: app };
