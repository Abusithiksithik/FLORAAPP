import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const accounts = [
  { username: 'flora_admin', name: 'Flora System Administrator', role: 'system_admin', env: 'FLORA_ADMIN_PASSWORD' },
  { username: 'flora_chief_user', name: 'Flora Chief', role: 'chief', env: 'FLORA_CHIEF_PASSWORD' },
  { username: 'flora_botanist_01', name: 'Flora Botanist 01', role: 'botanist', env: 'FLORA_BOTANIST_01_PASSWORD' },
  { username: 'flora_botanist_02', name: 'Flora Botanist 02', role: 'botanist', env: 'FLORA_BOTANIST_02_PASSWORD' },
] as const;

try {
  const schema = await pool.query(`SELECT to_regclass('floral.app_user') AS table_name`);
  if (!schema.rows[0]?.table_name) {
    throw new Error('floral.app_user is missing. Run "npm run db:init" first.');
  }

  for (const account of accounts) {
    const password = process.env[account.env];
    if (!password || password.length < 8 || (password.startsWith('CHANGE_') || password.startsWith('SET_'))) {
      throw new Error(`${account.env} must be set to a unique password of at least 8 characters in server/.env`);
    }
  }

  const client = await pool.connect();
  try {
  await client.query('BEGIN');
  for (const account of accounts) {
    const password = process.env[account.env]!;
    const hash = await bcrypt.hash(password, 12);
    await client.query(
      `INSERT INTO floral.app_user(username, display_name, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (username) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         password_hash = EXCLUDED.password_hash,
         role = EXCLUDED.role,
         is_active = TRUE,
         failed_logins = 0,
         locked_until = NULL,
         updated_at = now()`,
      [account.username, account.name, hash, account.role],
    );
  }
  await client.query('COMMIT');
  console.log('Created/updated 4 dashboard accounts. Passwords are stored as bcrypt hashes.');
  console.log('Usernames: flora_admin, flora_chief_user, flora_botanist_01, flora_botanist_02');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
