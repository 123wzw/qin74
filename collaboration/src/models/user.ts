import { query } from '../db';
import { User } from '../types';

export async function createUser(
  sessionId: string,
  name: string,
  color: string
): Promise<User> {
  const result = await query(
    `INSERT INTO users (session_id, name, color)
     VALUES ($1, $2, $3)
     ON CONFLICT (session_id) DO UPDATE SET
       name = EXCLUDED.name,
       color = EXCLUDED.color,
       last_active = CURRENT_TIMESTAMP
     RETURNING id, session_id, name, color, last_active, created_at`,
    [sessionId, name, color]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    sessionId: row.session_id,
    name: row.name,
    color: row.color,
    lastActive: row.last_active,
    createdAt: row.created_at,
  };
}

export async function getUserById(userId: string): Promise<User | null> {
  const result = await query(
    `SELECT id, session_id, name, color, last_active, created_at
     FROM users WHERE id = $1`,
    [userId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    sessionId: row.session_id,
    name: row.name,
    color: row.color,
    lastActive: row.last_active,
    createdAt: row.created_at,
  };
}

export async function getUserBySessionId(sessionId: string): Promise<User | null> {
  const result = await query(
    `SELECT id, session_id, name, color, last_active, created_at
     FROM users WHERE session_id = $1`,
    [sessionId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    sessionId: row.session_id,
    name: row.name,
    color: row.color,
    lastActive: row.last_active,
    createdAt: row.created_at,
  };
}

export async function updateUserLastActive(userId: string): Promise<void> {
  await query(
    `UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = $1`,
    [userId]
  );
}
