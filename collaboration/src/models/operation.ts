import { query } from '../db';
import { Operation } from '../types';

export async function createOperation(
  documentId: string,
  userId: string,
  operationType: string,
  payload: any
): Promise<Operation> {
  const result = await query(
    `INSERT INTO operations (document_id, user_id, operation_type, payload)
     VALUES ($1, $2, $3, $4)
     RETURNING id, document_id, user_id, operation_type, payload, timestamp`,
    [documentId, userId, operationType, JSON.stringify(payload)]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    documentId: row.document_id,
    userId: row.user_id,
    operationType: row.operation_type,
    payload: row.payload,
    timestamp: row.timestamp,
  };
}

export async function getOperationsByDocumentId(
  documentId: string,
  limit: number = 100
): Promise<Operation[]> {
  const result = await query(
    `SELECT id, document_id, user_id, operation_type, payload, timestamp
     FROM operations
     WHERE document_id = $1
     ORDER BY timestamp DESC
     LIMIT $2`,
    [documentId, limit]
  );

  return result.rows.map((row) => ({
    id: row.id,
    documentId: row.document_id,
    userId: row.user_id,
    operationType: row.operation_type,
    payload: row.payload,
    timestamp: row.timestamp,
  }));
}

export async function getOperationsByUserId(
  userId: string,
  limit: number = 100
): Promise<Operation[]> {
  const result = await query(
    `SELECT id, document_id, user_id, operation_type, payload, timestamp
     FROM operations
     WHERE user_id = $1
     ORDER BY timestamp DESC
     LIMIT $2`,
    [userId, limit]
  );

  return result.rows.map((row) => ({
    id: row.id,
    documentId: row.document_id,
    userId: row.user_id,
    operationType: row.operation_type,
    payload: row.payload,
    timestamp: row.timestamp,
  }));
}
