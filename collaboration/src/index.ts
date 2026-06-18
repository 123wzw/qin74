import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import cors from 'cors';

import documentsRouter from './routes/documents';
import cloudRouter from './routes/cloud';
import { CollaborationWebSocketServer } from './websocket/WebSocketServer';
import { documentManager } from './yjs/DocumentManager';
import { pool } from './db';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001;

const app = express();
const server = createServer(app);

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/documents', documentsRouter);
app.use('/api/cloud', cloudRouter);

const wss = new WebSocketServer({
  server,
  path: '/ws',
});

const collaborationWSS = new CollaborationWebSocketServer(wss);

app.get('/api/clients', (_req, res) => {
  const clients = collaborationWSS.getConnectedClients().map((c) => ({
    userId: c.userId,
    name: c.name,
    color: c.color,
    documentId: c.documentId,
    lastActive: c.lastActive,
  }));

  res.status(200).json({
    count: clients.length,
    clients,
  });
});

app.get('/api/documents/:id/state', async (req, res) => {
  try {
    const { id } = req.params;
    const state = documentManager.getDocumentState(id);
    if (!state) {
      return res.status(404).json({ error: 'Document state not found' });
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.send(Buffer.from(state));
  } catch (error) {
    console.error('Error getting document state:', error);
    res.status(500).json({ error: 'Failed to get document state' });
  }
});

async function shutdown(): Promise<void> {
  console.log('Shutting down gracefully...');

  try {
    collaborationWSS.shutdown();
    console.log('WebSocket server closed');

    await documentManager.saveAllDocuments();
    console.log('All documents saved');

    await pool.end();
    console.log('Database connection closed');

    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

async function start(): Promise<void> {
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    console.log('Database connection established');

    server.listen(PORT, () => {
      console.log(`Collaboration server running on port ${PORT}`);
      console.log(`HTTP API: http://localhost:${PORT}`);
      console.log(`WebSocket: ws://localhost:${PORT}/ws`);
      console.log(`Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
