import { WebSocket } from 'ws';

export interface User {
  id: string;
  sessionId: string;
  name: string;
  color: string;
  lastActive: Date;
  createdAt: Date;
}

export interface Document {
  id: string;
  name: string;
  content?: Buffer;
  createdAt: Date;
  updatedAt: Date;
}

export interface Operation {
  id: string;
  documentId: string;
  userId: string;
  operationType: string;
  payload: any;
  timestamp: Date;
}

export interface CursorPosition {
  x: number;
  y: number;
  componentId?: string;
}

export interface UserAwareness {
  userId: string;
  name: string;
  color: string;
  cursor?: CursorPosition;
  selectedComponentId?: string;
  lastActive: number;
}

export interface WebSocketMessage {
  type: 'sync' | 'awareness' | 'cursor' | 'selection' | 'join' | 'leave' | 'operation';
  documentId: string;
  userId?: string;
  payload?: any;
  timestamp?: number;
}

export interface CreateDocumentRequest {
  name: string;
}

export interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  documentId: string;
  sessionId: string;
  name: string;
  color: string;
  lastActive: number;
}

export interface Snapshot {
  id: string;
  documentId: string;
  name: string | null;
  content: Buffer;
  createdAt: Date;
  createdBy: string | null;
}
