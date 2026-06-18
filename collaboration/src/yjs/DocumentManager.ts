import * as Y from 'yjs';
import { getDocumentById, updateDocumentContent } from '../models/document';

interface DocumentEntry {
  doc: Y.Doc;
  lastSave: number;
  saveTimeout: NodeJS.Timeout | null;
}

const SAVE_DEBOUNCE_MS = 5000;

export class DocumentManager {
  private documents: Map<string, DocumentEntry> = new Map();

  private static instance: DocumentManager;

  private constructor() {}

  public static getInstance(): DocumentManager {
    if (!DocumentManager.instance) {
      DocumentManager.instance = new DocumentManager();
    }
    return DocumentManager.instance;
  }

  public async getDocument(documentId: string): Promise<Y.Doc> {
    let entry = this.documents.get(documentId);

    if (!entry) {
      const doc = new Y.Doc();
      const dbDoc = await getDocumentById(documentId);

      if (dbDoc && dbDoc.content) {
        Y.applyUpdate(doc, dbDoc.content);
      }

      entry = {
        doc,
        lastSave: Date.now(),
        saveTimeout: null,
      };

      this.documents.set(documentId, entry);

      doc.on('update', (update: Uint8Array, origin: any) => {
        this.scheduleSave(documentId);
      });
    }

    return entry.doc;
  }

  private scheduleSave(documentId: string): void {
    const entry = this.documents.get(documentId);
    if (!entry) return;

    if (entry.saveTimeout) {
      clearTimeout(entry.saveTimeout);
    }

    entry.saveTimeout = setTimeout(() => {
      this.saveDocument(documentId);
    }, SAVE_DEBOUNCE_MS);
  }

  private async saveDocument(documentId: string): Promise<void> {
    const entry = this.documents.get(documentId);
    if (!entry) return;

    try {
      const state = Y.encodeStateAsUpdate(entry.doc);
      const buffer = Buffer.from(state);
      await updateDocumentContent(documentId, buffer);
      entry.lastSave = Date.now();
      console.log(`Document ${documentId} saved successfully`);
    } catch (error) {
      console.error(`Failed to save document ${documentId}:`, error);
    }
  }

  public async saveAllDocuments(): Promise<void> {
    const savePromises: Promise<void>[] = [];

    for (const documentId of this.documents.keys()) {
      savePromises.push(this.saveDocument(documentId));
    }

    await Promise.all(savePromises);
  }

  public getDocumentState(documentId: string): Uint8Array | null {
    const entry = this.documents.get(documentId);
    if (!entry) return null;
    return Y.encodeStateAsUpdate(entry.doc);
  }

  public applyUpdate(documentId: string, update: Uint8Array, origin?: any): void {
    const entry = this.documents.get(documentId);
    if (!entry) return;
    Y.applyUpdate(entry.doc, update, origin);
  }

  public closeDocument(documentId: string): void {
    const entry = this.documents.get(documentId);
    if (!entry) return;

    if (entry.saveTimeout) {
      clearTimeout(entry.saveTimeout);
    }

    this.saveDocument(documentId).then(() => {
      entry.doc.destroy();
      this.documents.delete(documentId);
    });
  }
}

export const documentManager = DocumentManager.getInstance();
