import { query } from '../db';
import { Snapshot } from '../types';

export async function createSnapshot(
  documentId: string,
  content: Buffer,
  name?: string,
  createdBy?: string
): Promise<Snapshot> {
  const result = await query(
    `INSERT INTO snapshots (document_id, name, content, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING id, document_id, name, content, created_at, created_by`,
    [documentId, name || null, content, createdBy || null]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    documentId: row.document_id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

export async function getSnapshotsByDocumentId(documentId: string): Promise<Snapshot[]> {
  const result = await query(
    `SELECT id, document_id, name, content, created_at, created_by
     FROM snapshots
     WHERE document_id = $1
     ORDER BY created_at DESC`,
    [documentId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    documentId: row.document_id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    createdBy: row.created_by,
  }));
}

export async function getSnapshotById(snapshotId: string): Promise<Snapshot | null> {
  const result = await query(
    `SELECT id, document_id, name, content, created_at, created_by
     FROM snapshots
     WHERE id = $1`,
    [snapshotId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    documentId: row.document_id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}
