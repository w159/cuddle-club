// The Vercel function. Its address is /api/friend.
import * as blob from '@vercel/blob';
import { makeApp } from '../lib/app.js';
import { limits, blobStore } from '../lib/limits.js';

const app = makeApp({ env: process.env, take: limits({ store: blobStore(blob) }) });
export default { fetch: app };
