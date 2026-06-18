import { query } from '../db';
import { Document } from '../types';

export async function createDocument(name: string): Promise<Document> {
  const result = await query(
    `INSERT INTO documents (name)
     VALUES ($1)
     RETURNING id, name, content, created_at, updated_at`,
    [name]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getDocumentById(documentId: string): Promise<Document | null> {
  const result = await query(
    `SELECT id, name, content, created_at, updated_at
     FROM documents WHERE id = $1`,
    [documentId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function updateDocumentContent(
  documentId: string,
  content: Buffer
): Promise<Document | null> {
  const result = await query(
    `UPDATE documents
     SET content = $1, updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING id, name, content, created_at, updated_at`,
    [content, documentId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getAllDocuments(): Promise<Document[]> {
  const result = await query(
    `SELECT id, name, content, created_at, updated_at
     FROM documents ORDER BY updated_at DESC`
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
