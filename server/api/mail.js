// The Vercel function for Daddy's letters. Its address is /api/mail. DATABASE_URL is set by the Neon database connected to this project.
import { neon } from '@neondatabase/serverless';
import { makeMail } from '../lib/mail.js';
import { sqlStore } from '../lib/mail-store.js';

const url = process.env.DATABASE_URL, sql = url ? neon(url) : null;
const app = makeMail({ env: process.env, store: sql ? sqlStore((text, values) => sql.query(text, values)) : null });
export default { fetch: app };
