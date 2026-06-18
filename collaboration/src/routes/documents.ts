import { Router, Request, Response } from 'express';
import { createDocument, getDocumentById, getAllDocuments, updateDocumentContent } from '../models/document';
import { getOperationsByDocumentId } from '../models/operation';
import { createSnapshot, getSnapshotsByDocumentId, getSnapshotById } from '../models/snapshot';
import { CreateDocumentRequest } from '../types';
import { documentManager } from '../yjs/DocumentManager';

const router = Router();

router.post('/', async (req: Request<{}, {}, CreateDocumentRequest>, res: Response) => {
  try {
    const { name } = req.body;

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Name is required and must be a string' });
    }

    const document = await createDocument(name);

    res.status(201).json({
      id: document.id,
      name: document.name,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    });
  } catch (error) {
    console.error('Error creating document:', error);
    res.status(500).json({ error: 'Failed to create document' });
  }
});

router.get('/', async (_req: Request, res: Response) => {
  try {
    const documents = await getAllDocuments();

    const response = documents.map((doc) => ({
      id: doc.id,
      name: doc.name,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    }));

    res.status(200).json(response);
  } catch (error) {
    console.error('Error getting documents:', error);
    res.status(500).json({ error: 'Failed to get documents' });
  }
});

router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    const { id } = req.params;
    const document = await getDocumentById(id);

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.status(200).json({
      id: document.id,
      name: document.name,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    });
  } catch (error) {
    console.error('Error getting document:', error);
    res.status(500).json({ error: 'Failed to get document' });
  }
});

router.get('/:id/operations', async (req: Request<{ id: string }>, res: Response) => {
  try {
    const { id } = req.params;
    const limit = parseInt(req.query.limit as string) || 100;

    const document = await getDocumentById(id);
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const operations = await getOperationsByDocumentId(id, limit);

    res.status(200).json(operations);
  } catch (error) {
    console.error('Error getting document operations:', error);
    res.status(500).json({ error: 'Failed to get document operations' });
  }
});

router.post('/:id/snapshots', async (req: Request<{ id: string }, {}, { name?: string; createdBy?: string }>, res: Response) => {
  try {
    const { id } = req.params;
    const { name, createdBy } = req.body;

    const document = await getDocumentById(id);
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    let content: Buffer;
    const yjsState = documentManager.getDocumentState(id);
    if (yjsState) {
      content = Buffer.from(yjsState);
    } else if (document.content) {
      content = document.content;
    } else {
      return res.status(400).json({ error: 'Document has no content to snapshot' });
    }

    const snapshot = await createSnapshot(id, content, name, createdBy);

    res.status(201).json({
      id: snapshot.id,
      name: snapshot.name,
      createdAt: snapshot.createdAt,
      createdBy: snapshot.createdBy,
    });
  } catch (error) {
    console.error('Error creating snapshot:', error);
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
});

router.get('/:id/snapshots', async (req: Request<{ id: string }>, res: Response) => {
  try {
    const { id } = req.params;

    const document = await getDocumentById(id);
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const snapshots = await getSnapshotsByDocumentId(id);

    res.status(200).json(
      snapshots.map((s) => ({
        id: s.id,
        name: s.name,
        createdAt: s.createdAt,
        createdBy: s.createdBy,
      }))
    );
  } catch (error) {
    console.error('Error getting snapshots:', error);
    res.status(500).json({ error: 'Failed to get snapshots' });
  }
});

router.get('/:id/snapshots/:snapshotId', async (req: Request<{ id: string; snapshotId: string }>, res: Response) => {
  try {
    const { id, snapshotId } = req.params;

    const snapshot = await getSnapshotById(snapshotId);
    if (!snapshot || snapshot.documentId !== id) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }

    res.status(200).json({
      id: snapshot.id,
      name: snapshot.name,
      content: snapshot.content,
      createdAt: snapshot.createdAt,
      createdBy: snapshot.createdBy,
    });
  } catch (error) {
    console.error('Error getting snapshot:', error);
    res.status(500).json({ error: 'Failed to get snapshot' });
  }
});

router.post('/:id/restore/:snapshotId', async (req: Request<{ id: string; snapshotId: string }>, res: Response) => {
  try {
    const { id, snapshotId } = req.params;

    const snapshot = await getSnapshotById(snapshotId);
    if (!snapshot || snapshot.documentId !== id) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }

    await updateDocumentContent(id, snapshot.content);

    documentManager.applyUpdate(id, new Uint8Array(snapshot.content), 'restore');

    res.status(200).json({
      message: 'Document restored successfully',
      snapshotId: snapshot.id,
      snapshotName: snapshot.name,
    });
  } catch (error) {
    console.error('Error restoring snapshot:', error);
    res.status(500).json({ error: 'Failed to restore snapshot' });
  }
});

export default router;
