import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import { encoding, decoding } from 'lib0';
import { v4 as uuidv4 } from 'uuid';

import { documentManager } from '../yjs/DocumentManager';
import { createUser, updateUserLastActive } from '../models/user';
import { createOperation } from '../models/operation';
import { ConnectedClient, UserAwareness } from '../types';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;
const MESSAGE_CURSOR = 2;
const MESSAGE_SELECTION = 3;

export class CollaborationWebSocketServer {
  private wss: WebSocketServer;
  private clients: Map<string, ConnectedClient> = new Map();
  private awarenessStates: Map<string, Map<number, awarenessProtocol.Awareness>> = new Map();

  constructor(wss: WebSocketServer) {
    this.wss = wss;
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
      this.handleConnection(ws, request);
    });
  }

  private handleConnection(ws: WebSocket, request: IncomingMessage): void {
    const urlParams = new URLSearchParams(request.url?.split('?')[1] || '');
    const documentId = urlParams.get('documentId');
    const sessionId = urlParams.get('sessionId') || uuidv4();
    const userName = urlParams.get('name') || 'Anonymous';
    const userColor = urlParams.get('color') || this.generateRandomColor();

    if (!documentId) {
      ws.close(4000, 'Missing documentId parameter');
      return;
    }

    const clientId = uuidv4();

    this.initializeClient(ws, clientId, documentId, sessionId, userName, userColor);
  }

  private async initializeClient(
    ws: WebSocket,
    clientId: string,
    documentId: string,
    sessionId: string,
    userName: string,
    userColor: string
  ): Promise<void> {
    try {
      const user = await createUser(sessionId, userName, userColor);
      const doc = await documentManager.getDocument(documentId);

      const awareness = new awarenessProtocol.Awareness(doc);
      if (!this.awarenessStates.has(documentId)) {
        this.awarenessStates.set(documentId, new Map());
      }
      this.awarenessStates.get(documentId)!.set(user.id.length, awareness);

      const client: ConnectedClient = {
        ws,
        userId: user.id,
        documentId,
        sessionId,
        name: userName,
        color: userColor,
        lastActive: Date.now(),
      };

      this.clients.set(clientId, client);

      this.setupClientMessageHandlers(ws, clientId, doc, awareness);
      this.setupClientCloseHandler(ws, clientId, documentId, awareness);

      this.sendSyncStep1(ws, doc);
      this.broadcastUserJoin(documentId, user.id, userName, userColor);

      console.log(`Client connected: ${userName} (${user.id}) to document ${documentId}`);
    } catch (error) {
      console.error('Error initializing client:', error);
      ws.close(5000, 'Internal server error');
    }
  }

  private setupClientMessageHandlers(
    ws: WebSocket,
    clientId: string,
    doc: Y.Doc,
    awareness: awarenessProtocol.Awareness
  ): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    ws.on('message', async (data: Buffer) => {
      try {
        client.lastActive = Date.now();
        updateUserLastActive(client.userId);

        const messageType = data[0];

        switch (messageType) {
          case MESSAGE_SYNC:
            this.handleSyncMessage(ws, doc, data, clientId);
            break;
          case MESSAGE_AWARENESS:
            this.handleAwarenessMessage(doc, awareness, data, clientId);
            break;
          case MESSAGE_CURSOR:
            this.handleCursorMessage(data, clientId);
            break;
          case MESSAGE_SELECTION:
            this.handleSelectionMessage(data, clientId);
            break;
          default:
            console.log(`Unknown message type: ${messageType}`);
        }
      } catch (error) {
        console.error('Error handling message:', error);
      }
    });
  }

  private handleSyncMessage(ws: WebSocket, doc: Y.Doc, data: Buffer, clientId: string): void {
    const decoder = decoding.createDecoder(data);
    decoding.readVarUint(decoder);

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);

    syncProtocol.readSyncMessage(decoder, encoder, doc, clientId);

    if (encoding.length(encoder) > 1) {
      ws.send(encoding.toUint8Array(encoder));
    }

    const client = this.clients.get(clientId);
    if (client) {
      createOperation(
        client.documentId,
        client.userId,
        'sync',
        { messageType: 'sync' }
      ).catch(console.error);
    }
  }

  private handleAwarenessMessage(
    doc: Y.Doc,
    awareness: awarenessProtocol.Awareness,
    data: Buffer,
    clientId: string
  ): void {
    const decoder = decoding.createDecoder(data);
    decoding.readVarUint(decoder);

    const client = this.clients.get(clientId);
    if (!client) return;

    awarenessProtocol.applyAwarenessUpdate(
      awareness,
      decoding.readVarUint8Array(decoder),
      clientId
    );

    this.broadcastAwarenessUpdate(client.documentId, data, clientId);
  }

  private handleCursorMessage(data: Buffer, clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    const message = JSON.parse(data.slice(1).toString());
    const { x, y, componentId } = message;

    const cursorMessage = {
      type: 'cursor',
      userId: client.userId,
      name: client.name,
      color: client.color,
      cursor: { x, y, componentId },
      timestamp: Date.now(),
    };

    this.broadcastToDocument(client.documentId, JSON.stringify(cursorMessage), clientId);

    createOperation(
      client.documentId,
      client.userId,
      'cursor',
      { x, y, componentId }
    ).catch(console.error);
  }

  private handleSelectionMessage(data: Buffer, clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    const message = JSON.parse(data.slice(1).toString());
    const { componentId } = message;

    const selectionMessage = {
      type: 'selection',
      userId: client.userId,
      name: client.name,
      color: client.color,
      selectedComponentId: componentId,
      timestamp: Date.now(),
    };

    this.broadcastToDocument(client.documentId, JSON.stringify(selectionMessage), clientId);

    createOperation(
      client.documentId,
      client.userId,
      'selection',
      { componentId }
    ).catch(console.error);
  }

  private setupClientCloseHandler(
    ws: WebSocket,
    clientId: string,
    documentId: string,
    awareness: awarenessProtocol.Awareness
  ): void {
    ws.on('close', () => {
      const client = this.clients.get(clientId);
      if (!client) return;

      awareness.destroy();

      const docAwareness = this.awarenessStates.get(documentId);
      if (docAwareness) {
        docAwareness.delete(client.userId.length);
        if (docAwareness.size === 0) {
          this.awarenessStates.delete(documentId);
        }
      }

      this.broadcastUserLeave(documentId, client.userId, client.name, client.color);
      this.clients.delete(clientId);

      console.log(`Client disconnected: ${client.name} (${client.userId}) from document ${documentId}`);
    });
  }

  private sendSyncStep1(ws: WebSocket, doc: Y.Doc): void {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(encoder, doc);
    ws.send(encoding.toUint8Array(encoder));
  }

  private broadcastAwarenessUpdate(documentId: string, data: Buffer, excludeClientId: string): void {
    this.clients.forEach((client, clientId) => {
      if (client.documentId === documentId && clientId !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(data);
      }
    });
  }

  private broadcastToDocument(documentId: string, message: string, excludeClientId?: string): void {
    this.clients.forEach((client, clientId) => {
      if (client.documentId === documentId && clientId !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  private broadcastUserJoin(
    documentId: string,
    userId: string,
    name: string,
    color: string
  ): void {
    const message: UserAwareness = {
      userId,
      name,
      color,
      lastActive: Date.now(),
    };

    this.broadcastToDocument(
      documentId,
      JSON.stringify({ type: 'join', ...message })
    );
  }

  private broadcastUserLeave(
    documentId: string,
    userId: string,
    name: string,
    color: string
  ): void {
    const message: UserAwareness = {
      userId,
      name,
      color,
      lastActive: Date.now(),
    };

    this.broadcastToDocument(
      documentId,
      JSON.stringify({ type: 'leave', ...message })
    );
  }

  private generateRandomColor(): string {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  public getConnectedClients(documentId?: string): ConnectedClient[] {
    const clients = Array.from(this.clients.values());
    if (documentId) {
      return clients.filter((c) => c.documentId === documentId);
    }
    return clients;
  }

  public shutdown(): void {
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.close(1001, 'Server shutting down');
      }
    });
    this.wss.close();
  }
}
