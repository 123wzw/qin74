import { useEffect, useRef, useState, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { ArchitectureComponent, Connection, RemoteUser, Point, ComponentType, AlignmentType, DistributionType } from '../types';

const USER_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];

function generateId(): string {
  return Math.random().toString(36).substr(2, 9);
}

function getRandomColor(): string {
  return USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
}

function getOrCreateDocumentId(): string {
  const params = new URLSearchParams(window.location.search);
  let docId = params.get('doc');
  if (!docId) {
    docId = generateId();
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('doc', docId);
    window.history.replaceState({}, '', newUrl.toString());
  }
  return docId;
}

function yMapToComponent(map: Y.Map<unknown>): ArchitectureComponent {
  return {
    id: map.get('id') as string,
    type: map.get('type') as ComponentType,
    x: map.get('x') as number,
    y: map.get('y') as number,
    width: map.get('width') as number,
    height: map.get('height') as number,
    label: map.get('label') as string,
  };
}

function yMapToConnection(map: Y.Map<unknown>): Connection {
  const rawPoints = map.get('points') as Y.Array<Y.Map<unknown>>;
  const points: Point[] = [];
  if (rawPoints) {
    for (let i = 0; i < rawPoints.length; i++) {
      const p = rawPoints.get(i);
      points.push({ x: p.get('x') as number, y: p.get('y') as number });
    }
  }
  return {
    id: map.get('id') as string,
    from: map.get('from') as string,
    to: map.get('to') as string,
    points,
  };
}

export interface EditLock {
  componentId: string;
  field: string;
  userId: string;
  userName: string;
  color: string;
}

export interface SnapshotInfo {
  id: string;
  name: string | null;
  createdAt: string;
  createdBy: string | null;
}

export function useYjsStore() {
  const docRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const awarenessRef = useRef<any>(null);
  const componentsMapRef = useRef<Y.Map<Y.Map<unknown>> | null>(null);
  const connectionsMapRef = useRef<Y.Map<Y.Map<unknown>> | null>(null);

  const [components, setComponents] = useState<ArchitectureComponent[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [remoteUsers, setRemoteUsers] = useState<RemoteUser[]>([]);
  const [editLocks, setEditLocks] = useState<EditLock[]>([]);
  const [connected, setConnected] = useState(false);
  const [documentId] = useState(() => getOrCreateDocumentId());
  const [userId] = useState(() => generateId());
  const [userName] = useState(() => `用户${Math.floor(Math.random() * 1000)}`);
  const [userColor] = useState(() => getRandomColor());
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [previewSnapshot, setPreviewSnapshot] = useState<SnapshotInfo | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [snapshotLoading, setSnapshotLoading] = useState(false);

  const acquireEditLock = useCallback((componentId: string, field: string): boolean => {
    if (!awarenessRef.current) return false;
    for (const lock of editLocks) {
      if (lock.componentId === componentId && lock.field === field && lock.userId !== userId) {
        return false;
      }
    }
    const state = awarenessRef.current.getLocalState();
    if (state?.user) {
      awarenessRef.current.setLocalStateField('user', {
        ...state.user,
        editLock: { componentId, field },
      });
    }
    return true;
  }, [editLocks, userId]);

  const releaseEditLock = useCallback(() => {
    if (!awarenessRef.current) return;
    const state = awarenessRef.current.getLocalState();
    if (state?.user) {
      awarenessRef.current.setLocalStateField('user', {
        ...state.user,
        editLock: null,
      });
    }
  }, []);

  const isComponentLockedByOther = useCallback((componentId: string, field?: string): EditLock | null => {
    for (const lock of editLocks) {
      if (lock.componentId === componentId && lock.userId !== userId) {
        if (!field || lock.field === field || lock.field === 'position' || lock.field === 'label') {
          return lock;
        }
      }
    }
    return null;
  }, [editLocks, userId]);

  useEffect(() => {
    const doc = new Y.Doc();
    docRef.current = doc;

    const componentsMap = doc.getMap<Y.Map<unknown>>('components');
    const connectionsMap = doc.getMap<Y.Map<unknown>>('connections');
    componentsMapRef.current = componentsMap;
    connectionsMapRef.current = connectionsMap;

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost = import.meta.env.DEV ? 'localhost:3001' : window.location.host;
    const wsUrl = `${wsProtocol}//${wsHost}/ws?documentId=${documentId}&sessionId=${userId}&name=${encodeURIComponent(userName)}&color=${userColor}`;
    const provider = new WebsocketProvider(wsUrl, documentId, doc);
    providerRef.current = provider;

    const awareness = provider.awareness;
    awarenessRef.current = awareness;

    awareness.setLocalStateField('user', {
      id: userId,
      name: userName,
      color: userColor,
      cursor: null,
      selectedId: null,
      editLock: null,
    });

    provider.on('status', (status: { status: string }) => {
      setConnected(status.status === 'connected');
    });

    const updateComponents = () => {
      const comps: ArchitectureComponent[] = [];
      componentsMap.forEach((map) => {
        try {
          comps.push(yMapToComponent(map));
        } catch (_) {}
      });
      setComponents(comps);
    };

    const updateConnections = () => {
      const conns: Connection[] = [];
      connectionsMap.forEach((map) => {
        try {
          conns.push(yMapToConnection(map));
        } catch (_) {}
      });
      setConnections(conns);
    };

    const updateAwareness = () => {
      const states = awareness.getStates();
      const users: RemoteUser[] = [];
      const locks: EditLock[] = [];
      states.forEach((state: any, clientId: number) => {
        if (state.user && state.user.id !== userId) {
          users.push({
            id: state.user.id,
            name: state.user.name,
            color: state.user.color,
            cursor: state.user.cursor,
            selectedId: state.user.selectedId,
          });
          if (state.user.editLock) {
            locks.push({
              componentId: state.user.editLock.componentId,
              field: state.user.editLock.field,
              userId: state.user.id,
              userName: state.user.name,
              color: state.user.color,
            });
          }
        }
      });
      setRemoteUsers(users);
      setEditLocks(locks);
    };

    componentsMap.observe(updateComponents);
    connectionsMap.observe(updateConnections);
    awareness.on('change', updateAwareness);

    updateComponents();
    updateConnections();

    return () => {
      componentsMap.unobserve(updateComponents);
      connectionsMap.unobserve(updateConnections);
      awareness.off('change', updateAwareness);
      provider.destroy();
      doc.destroy();
    };
  }, [userId, userName, userColor]);

  const addComponent = useCallback((component: Omit<ArchitectureComponent, 'id'>) => {
    if (!docRef.current || !componentsMapRef.current) return;
    const id = generateId();
    const compMap = new Y.Map<unknown>();
    docRef.current.transact(() => {
      compMap.set('id', id);
      compMap.set('type', component.type);
      compMap.set('x', component.x);
      compMap.set('y', component.y);
      compMap.set('width', component.width);
      compMap.set('height', component.height);
      compMap.set('label', component.label);
    });
    componentsMapRef.current.set(id, compMap);
    return id;
  }, []);

  const updateComponent = useCallback((id: string, updates: Partial<ArchitectureComponent>) => {
    if (!docRef.current || !componentsMapRef.current) return;
    const compMap = componentsMapRef.current.get(id);
    if (!compMap) return;
    docRef.current.transact(() => {
      if (updates.x !== undefined) compMap.set('x', updates.x);
      if (updates.y !== undefined) compMap.set('y', updates.y);
      if (updates.label !== undefined) compMap.set('label', updates.label);
      if (updates.type !== undefined) compMap.set('type', updates.type);
      if (updates.width !== undefined) compMap.set('width', updates.width);
      if (updates.height !== undefined) compMap.set('height', updates.height);
    });
  }, []);

  const deleteComponent = useCallback((id: string) => {
    if (!componentsMapRef.current || !connectionsMapRef.current || !docRef.current) return;
    componentsMapRef.current.delete(id);

    const connsToDelete: string[] = [];
    connectionsMapRef.current.forEach((connMap, connId) => {
      if (connMap.get('from') === id || connMap.get('to') === id) {
        connsToDelete.push(connId);
      }
    });
    connsToDelete.forEach((connId) => connectionsMapRef.current?.delete(connId));
  }, []);

  const addConnection = useCallback((from: string, to: string, points: Point[]) => {
    if (!docRef.current || !connectionsMapRef.current) return;
    const id = generateId();
    const connMap = new Y.Map<unknown>();
    const yPoints = new Y.Array<Y.Map<unknown>>();

    docRef.current.transact(() => {
      connMap.set('id', id);
      connMap.set('from', from);
      connMap.set('to', to);
      connMap.set('points', yPoints);

      for (const p of points) {
        const pMap = new Y.Map<unknown>();
        pMap.set('x', p.x);
        pMap.set('y', p.y);
        yPoints.push([pMap]);
      }
    });

    connectionsMapRef.current.set(id, connMap);
    return id;
  }, []);

  const updateConnection = useCallback((id: string, updates: Partial<Connection>) => {
    if (!docRef.current || !connectionsMapRef.current) return;
    const connMap = connectionsMapRef.current.get(id);
    if (!connMap) return;

    docRef.current.transact(() => {
      if (updates.from !== undefined) connMap.set('from', updates.from);
      if (updates.to !== undefined) connMap.set('to', updates.to);

      if (updates.points !== undefined) {
        const existingPoints = connMap.get('points') as Y.Array<Y.Map<unknown>> | undefined;
        if (existingPoints) {
          while (existingPoints.length > 0) {
            existingPoints.delete(0);
          }
          for (const p of updates.points) {
            const pMap = new Y.Map<unknown>();
            pMap.set('x', p.x);
            pMap.set('y', p.y);
            existingPoints.push([pMap]);
          }
        } else {
          const yPoints = new Y.Array<Y.Map<unknown>>();
          for (const p of updates.points) {
            const pMap = new Y.Map<unknown>();
            pMap.set('x', p.x);
            pMap.set('y', p.y);
            yPoints.push([pMap]);
          }
          connMap.set('points', yPoints);
        }
      }
    });
  }, []);

  const deleteConnection = useCallback((id: string) => {
    if (!connectionsMapRef.current) return;
    connectionsMapRef.current.delete(id);
  }, []);

  const updateCursor = useCallback((cursor: Point | null) => {
    if (!awarenessRef.current) return;
    const state = awarenessRef.current.getLocalState();
    if (state?.user) {
      awarenessRef.current.setLocalStateField('user', {
        ...state.user,
        cursor,
      });
    }
  }, []);

  const updateSelectedId = useCallback((selectedId: string | null) => {
    if (!awarenessRef.current) return;
    const state = awarenessRef.current.getLocalState();
    if (state?.user) {
      awarenessRef.current.setLocalStateField('user', {
        ...state.user,
        selectedId,
      });
    }
  }, []);

  const loadSnapshots = useCallback(async () => {
    setSnapshotLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/snapshots`);
      if (res.ok) {
        const data = await res.json();
        setSnapshots(data);
      }
    } catch (error) {
      console.error('Error loading snapshots:', error);
    } finally {
      setSnapshotLoading(false);
    }
  }, [documentId]);

  const createSnapshot = useCallback(async (name: string) => {
    try {
      const res = await fetch(`/api/documents/${documentId}/snapshots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, createdBy: userName }),
      });
      if (res.ok) {
        await loadSnapshots();
      }
    } catch (error) {
      console.error('Error creating snapshot:', error);
    }
  }, [documentId, userName, loadSnapshots]);

  const loadPreviewSnapshot = useCallback(async (snapshotId: string) => {
    try {
      const res = await fetch(`/api/documents/${documentId}/snapshots/${snapshotId}`);
      if (res.ok) {
        const data = await res.json();
        setPreviewSnapshot({
          id: data.id,
          name: data.name,
          createdAt: data.createdAt,
          createdBy: data.createdBy,
        });
        setIsPreviewMode(true);

        if (docRef.current) {
          const content = data.content;
          const uint8 = new Uint8Array(content.data || content);
          const previewDoc = new Y.Doc();
          Y.applyUpdate(previewDoc, uint8);

          const comps: ArchitectureComponent[] = [];
          const conns: Connection[] = [];
          const compsMap = previewDoc.getMap<Y.Map<unknown>>('components');
          const connsMap = previewDoc.getMap<Y.Map<unknown>>('connections');

          compsMap.forEach((map) => {
            try { comps.push(yMapToComponent(map)); } catch (_) {}
          });
          connsMap.forEach((map) => {
            try { conns.push(yMapToConnection(map)); } catch (_) {}
          });

          setComponents(comps);
          setConnections(conns);
          previewDoc.destroy();
        }
      }
    } catch (error) {
      console.error('Error loading preview snapshot:', error);
    }
  }, [documentId]);

  const clearPreview = useCallback(() => {
    setPreviewSnapshot(null);
    setIsPreviewMode(false);

    if (docRef.current && componentsMapRef.current && connectionsMapRef.current) {
      const comps: ArchitectureComponent[] = [];
      const conns: Connection[] = [];
      componentsMapRef.current.forEach((map) => {
        try { comps.push(yMapToComponent(map)); } catch (_) {}
      });
      connectionsMapRef.current.forEach((map) => {
        try { conns.push(yMapToConnection(map)); } catch (_) {}
      });
      setComponents(comps);
      setConnections(conns);
    }
  }, []);

  const restoreSnapshot = useCallback(async (snapshotId: string) => {
    try {
      const res = await fetch(`/api/documents/${documentId}/restore/${snapshotId}`, {
        method: 'POST',
      });
      if (res.ok) {
        setPreviewSnapshot(null);
        setIsPreviewMode(false);
      }
    } catch (error) {
      console.error('Error restoring snapshot:', error);
    }
  }, [documentId]);

  const getComponentById = useCallback((id: string): ArchitectureComponent | null => {
    if (!componentsMapRef.current) return null;
    const compMap = componentsMapRef.current.get(id);
    if (!compMap) return null;
    return yMapToComponent(compMap);
  }, []);

  const alignComponents = useCallback((ids: string[], alignment: AlignmentType) => {
    if (!docRef.current || !componentsMapRef.current || ids.length < 2) return;
    const comps = ids.map(id => getComponentById(id)).filter((c): c is ArchitectureComponent => c !== null);
    if (comps.length < 2) return;

    let targetValue: number;
    switch (alignment) {
      case 'left':
        targetValue = Math.min(...comps.map(c => c.x));
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('x', targetValue);
          });
        });
        break;
      case 'right':
        targetValue = Math.max(...comps.map(c => c.x + c.width));
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('x', targetValue - c.width);
          });
        });
        break;
      case 'center-h':
        targetValue = comps.reduce((sum, c) => sum + c.x + c.width / 2, 0) / comps.length;
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('x', targetValue - c.width / 2);
          });
        });
        break;
      case 'top':
        targetValue = Math.min(...comps.map(c => c.y));
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('y', targetValue);
          });
        });
        break;
      case 'bottom':
        targetValue = Math.max(...comps.map(c => c.y + c.height));
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('y', targetValue - c.height);
          });
        });
        break;
      case 'center-v':
        targetValue = comps.reduce((sum, c) => sum + c.y + c.height / 2, 0) / comps.length;
        docRef.current.transact(() => {
          comps.forEach(c => {
            const compMap = componentsMapRef.current!.get(c.id);
            if (compMap) compMap.set('y', targetValue - c.height / 2);
          });
        });
        break;
    }
  }, [getComponentById]);

  const distributeComponents = useCallback((ids: string[], distribution: DistributionType) => {
    if (!docRef.current || !componentsMapRef.current || ids.length < 3) return;
    const comps = ids.map(id => getComponentById(id)).filter((c): c is ArchitectureComponent => c !== null);
    if (comps.length < 3) return;

    if (distribution === 'horizontal') {
      const sorted = [...comps].sort((a, b) => a.x - b.x);
      const minVal = sorted[0].x;
      const maxVal = sorted[sorted.length - 1].x + sorted[sorted.length - 1].width;
      const totalWidth = sorted.reduce((sum, c) => sum + c.width, 0);
      const availableSpace = maxVal - minVal - totalWidth;
      const gap = availableSpace / (sorted.length - 1);

      docRef.current.transact(() => {
        let currentX = minVal;
        sorted.forEach(c => {
          const compMap = componentsMapRef.current!.get(c.id);
          if (compMap) compMap.set('x', currentX);
          currentX += c.width + gap;
        });
      });
    } else {
      const sorted = [...comps].sort((a, b) => a.y - b.y);
      const minVal = sorted[0].y;
      const maxVal = sorted[sorted.length - 1].y + sorted[sorted.length - 1].height;
      const totalHeight = sorted.reduce((sum, c) => sum + c.height, 0);
      const availableSpace = maxVal - minVal - totalHeight;
      const gap = availableSpace / (sorted.length - 1);

      docRef.current.transact(() => {
        let currentY = minVal;
        sorted.forEach(c => {
          const compMap = componentsMapRef.current!.get(c.id);
          if (compMap) compMap.set('y', currentY);
          currentY += c.height + gap;
        });
      });
    }
  }, [getComponentById]);

  const snapToGrid = useCallback((ids: string[], gridSize: number) => {
    if (!docRef.current || !componentsMapRef.current || ids.length === 0) return;
    docRef.current.transact(() => {
      ids.forEach(id => {
        const compMap = componentsMapRef.current!.get(id);
        if (compMap) {
          const x = compMap.get('x') as number;
          const y = compMap.get('y') as number;
          compMap.set('x', Math.round(x / gridSize) * gridSize);
          compMap.set('y', Math.round(y / gridSize) * gridSize);
        }
      });
    });
  }, []);

  const importCloudTopology = useCallback(async (data: any) => {
    const apiHost = import.meta.env.DEV ? 'http://localhost:3001' : '';
    const response = await fetch(`${apiHost}/api/cloud/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: '请求失败' }));
      throw new Error(err.error || '请求失败');
    }

    const result = await response.json();

    if (!docRef.current || !componentsMapRef.current || !connectionsMapRef.current) return;

    const idMapping = new Map<string, string>();

    docRef.current.transact(() => {
      for (const comp of result.components) {
        const newId = generateId();
        idMapping.set(comp.id, newId);
        const compMap = new Y.Map<unknown>();
        compMap.set('id', newId);
        compMap.set('type', comp.type);
        compMap.set('x', comp.x);
        compMap.set('y', comp.y);
        compMap.set('width', comp.width);
        compMap.set('height', comp.height);
        compMap.set('label', comp.name);
        componentsMapRef.current!.set(newId, compMap);
      }

      for (const conn of result.connections) {
        const fromId = idMapping.get(conn.from);
        const toId = idMapping.get(conn.to);
        if (!fromId || !toId) continue;
        const connId = generateId();
        const connMap = new Y.Map<unknown>();
        const yPoints = new Y.Array<Y.Map<unknown>>();
        connMap.set('id', connId);
        connMap.set('from', fromId);
        connMap.set('to', toId);
        connMap.set('points', yPoints);
        connectionsMapRef.current!.set(connId, connMap);
      }
    });
  }, []);

  const batchUpdateComponents = useCallback((updates: Array<{ id: string; updates: Partial<ArchitectureComponent> }>) => {
    if (!docRef.current || !componentsMapRef.current || updates.length === 0) return;
    docRef.current.transact(() => {
      updates.forEach(({ id, updates: u }) => {
        const compMap = componentsMapRef.current!.get(id);
        if (!compMap) return;
        if (u.x !== undefined) compMap.set('x', u.x);
        if (u.y !== undefined) compMap.set('y', u.y);
        if (u.label !== undefined) compMap.set('label', u.label);
        if (u.type !== undefined) compMap.set('type', u.type);
        if (u.width !== undefined) compMap.set('width', u.width);
        if (u.height !== undefined) compMap.set('height', u.height);
      });
    });
  }, []);

  return {
    components,
    connections,
    remoteUsers,
    editLocks,
    connected,
    userId,
    userName,
    userColor,
    documentId,
    snapshots,
    previewSnapshot,
    isPreviewMode,
    snapshotLoading,
    addComponent,
    updateComponent,
    deleteComponent,
    addConnection,
    updateConnection,
    deleteConnection,
    updateCursor,
    updateSelectedId,
    acquireEditLock,
    releaseEditLock,
    isComponentLockedByOther,
    alignComponents,
    distributeComponents,
    snapToGrid,
    batchUpdateComponents,
    importCloudTopology,
    createSnapshot,
    loadSnapshots,
    restoreSnapshot,
    loadPreviewSnapshot,
    clearPreview,
  };
}
