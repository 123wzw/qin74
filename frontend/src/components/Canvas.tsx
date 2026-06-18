import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  ArchitectureComponent,
  Connection,
  RemoteUser,
  ViewTransform,
  Point,
  COMPONENT_CONFIG,
  ComponentType,
} from '../types';
import { EditLock } from '../store/useYjsStore';
import { findPath, recalculateAllPaths } from '../utils/pathfinding';

interface CanvasProps {
  components: ArchitectureComponent[];
  connections: Connection[];
  remoteUsers: RemoteUser[];
  editLocks: EditLock[];
  userColor: string;
  onAddComponent: (component: Omit<ArchitectureComponent, 'id'>) => string | undefined;
  onUpdateComponent: (id: string, updates: Partial<ArchitectureComponent>) => void;
  onDeleteComponent: (id: string) => void;
  onAddConnection: (from: string, to: string, points: Point[]) => string | undefined;
  onUpdateConnection: (id: string, updates: Partial<Connection>) => void;
  onUpdateCursor: (cursor: Point | null) => void;
  onUpdateSelectedId: (id: string | null) => void;
  onAcquireEditLock: (componentId: string, field: string) => boolean;
  onReleaseEditLock: () => void;
  isComponentLockedByOther: (componentId: string, field?: string) => EditLock | null;
  selectedIds: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  draggingComponent: { type: ComponentType; x: number; y: number } | null;
  setDraggingComponent: (comp: { type: ComponentType; x: number; y: number } | null) => void;
  onBatchUpdateComponents: (updates: Array<{ id: string; updates: Partial<ArchitectureComponent> }>) => void;
}

interface SelectionRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export const Canvas: React.FC<CanvasProps> = ({
  components,
  connections,
  remoteUsers,
  editLocks,
  userColor,
  onAddComponent,
  onUpdateComponent,
  onDeleteComponent,
  onAddConnection,
  onUpdateConnection,
  onUpdateCursor,
  onUpdateSelectedId,
  onAcquireEditLock,
  onReleaseEditLock,
  isComponentLockedByOther,
  selectedIds,
  setSelectedIds,
  draggingComponent,
  setDraggingComponent,
  onBatchUpdateComponents,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewTransform, setViewTransform] = useState<ViewTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<Point | null>(null);
  const [isDraggingComponent, setIsDraggingComponent] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point>({ x: 0, y: 0 });
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState<Point | null>(null);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [editingLabelText, setEditingLabelText] = useState('');
  const [selectionRect, setSelectionRect] = useState<SelectionRect | null>(null);
  const [multiDragOffsets, setMultiDragOffsets] = useState<Map<string, Point>>(new Map());

  const screenToWorld = useCallback(
    (screenX: number, screenY: number): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const x = (screenX - rect.left - viewTransform.offsetX) / viewTransform.scale;
      const y = (screenY - rect.top - viewTransform.offsetY) / viewTransform.scale;
      return { x, y };
    },
    [viewTransform]
  );

  const hitTestComponent = useCallback(
    (worldX: number, worldY: number): ArchitectureComponent | null => {
      for (let i = components.length - 1; i >= 0; i--) {
        const comp = components[i];
        if (
          worldX >= comp.x &&
          worldX <= comp.x + comp.width &&
          worldY >= comp.y &&
          worldY <= comp.y + comp.height
        ) {
          return comp;
        }
      }
      return null;
    },
    [components]
  );

  const drawGrid = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const gridSize = 20 * viewTransform.scale;
      const offsetX = viewTransform.offsetX % gridSize;
      const offsetY = viewTransform.offsetY % gridSize;

      ctx.strokeStyle = '#e0e0e0';
      ctx.lineWidth = 0.5;

      for (let x = offsetX; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      for (let y = offsetY; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      if (viewTransform.scale >= 0.5) {
        const bigGridSize = gridSize * 5;
        const bigOffsetX = viewTransform.offsetX % bigGridSize;
        const bigOffsetY = viewTransform.offsetY % bigGridSize;

        ctx.strokeStyle = '#c0c0c0';
        ctx.lineWidth = 1;

        for (let x = bigOffsetX; x < width; x += bigGridSize) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }

        for (let y = bigOffsetY; y < height; y += bigGridSize) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
      }
    },
    [viewTransform]
  );

  const drawComponent = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      comp: ArchitectureComponent,
      isSelected: boolean,
      remoteColor: string | undefined,
      editLock: EditLock | undefined
    ) => {
      const config = COMPONENT_CONFIG[comp.type];
      const x = comp.x * viewTransform.scale + viewTransform.offsetX;
      const y = comp.y * viewTransform.scale + viewTransform.offsetY;
      const w = comp.width * viewTransform.scale;
      const h = comp.height * viewTransform.scale;
      const r = 8 * viewTransform.scale;

      ctx.save();

      ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
      ctx.shadowBlur = 8 * viewTransform.scale;
      ctx.shadowOffsetX = 2 * viewTransform.scale;
      ctx.shadowOffsetY = 2 * viewTransform.scale;

      ctx.fillStyle = config.color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();

      ctx.shadowColor = 'transparent';

      if (editLock) {
        ctx.strokeStyle = editLock.color;
        ctx.lineWidth = 4 * viewTransform.scale;
        ctx.setLineDash([8 * viewTransform.scale, 4 * viewTransform.scale]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = editLock.color;
        ctx.font = `bold ${10 * viewTransform.scale}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${editLock.userName} 编辑中`, x + w / 2, y - 4 * viewTransform.scale);
      } else if (isSelected) {
        ctx.strokeStyle = '#1976D2';
        ctx.lineWidth = 3 * viewTransform.scale;
        ctx.stroke();
      } else if (remoteColor) {
        ctx.strokeStyle = remoteColor;
        ctx.lineWidth = 3 * viewTransform.scale;
        ctx.setLineDash([5 * viewTransform.scale, 5 * viewTransform.scale]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = `${14 * viewTransform.scale}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const iconY = y + h * 0.35;
      const textY = y + h * 0.7;

      ctx.font = `${24 * viewTransform.scale}px Arial`;
      let icon = '\u2B1A';
      switch (comp.type) {
        case 'server': icon = '\uD83D\uDDA5'; break;
        case 'database': icon = '\uD83D\uDDC4'; break;
        case 'lb': icon = '\u2696'; break;
        case 'mq': icon = '\uD83D\uDCE8'; break;
        case 'cache': icon = '\uD83D\uDCBE'; break;
        case 'gateway': icon = '\uD83D\uDEAA'; break;
        case 'client': icon = '\uD83D\uDC64'; break;
      }
      ctx.fillText(icon, x + w / 2, iconY);

      ctx.font = `${12 * viewTransform.scale}px Arial`;
      ctx.fillText(comp.label, x + w / 2, textY);

      ctx.restore();
    },
    [viewTransform]
  );

  const drawConnection = useCallback(
    (ctx: CanvasRenderingContext2D, conn: Connection) => {
      if (conn.points.length < 2) return;

      ctx.save();
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2 * viewTransform.scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      const firstPoint = conn.points[0];
      ctx.moveTo(
        firstPoint.x * viewTransform.scale + viewTransform.offsetX,
        firstPoint.y * viewTransform.scale + viewTransform.offsetY
      );

      for (let i = 1; i < conn.points.length; i++) {
        const point = conn.points[i];
        ctx.lineTo(
          point.x * viewTransform.scale + viewTransform.offsetX,
          point.y * viewTransform.scale + viewTransform.offsetY
        );
      }
      ctx.stroke();

      const lastIdx = conn.points.length - 1;
      const endPoint = conn.points[lastIdx];
      const prevPoint = conn.points[lastIdx - 1];

      const dx = endPoint.x - prevPoint.x;
      const dy = endPoint.y - prevPoint.y;
      const angle = Math.atan2(dy, dx);

      const arrowSize = 10 * viewTransform.scale;
      const endX = endPoint.x * viewTransform.scale + viewTransform.offsetX;
      const endY = endPoint.y * viewTransform.scale + viewTransform.offsetY;

      ctx.fillStyle = '#555';
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle - Math.PI / 6),
        endY - arrowSize * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle + Math.PI / 6),
        endY - arrowSize * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },
    [viewTransform]
  );

  const drawRemoteCursor = useCallback(
    (ctx: CanvasRenderingContext2D, user: RemoteUser) => {
      if (!user.cursor) return;

      const x = user.cursor.x * viewTransform.scale + viewTransform.offsetX;
      const y = user.cursor.y * viewTransform.scale + viewTransform.offsetY;

      ctx.save();

      ctx.fillStyle = user.color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12 * viewTransform.scale, y + 4 * viewTransform.scale);
      ctx.lineTo(x + 4 * viewTransform.scale, y + 12 * viewTransform.scale);
      ctx.closePath();
      ctx.fill();

      ctx.font = `${12 * viewTransform.scale}px Arial`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = user.color;
      ctx.fillText(user.name, x + 15 * viewTransform.scale, y);

      ctx.restore();
    },
    [viewTransform]
  );

  const drawConnectingLine = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!connectingFrom || !mousePos) return;

      const fromComp = components.find((c) => c.id === connectingFrom);
      if (!fromComp) return;

      const startX = (fromComp.x + fromComp.width / 2) * viewTransform.scale + viewTransform.offsetX;
      const startY = (fromComp.y + fromComp.height / 2) * viewTransform.scale + viewTransform.offsetY;

      ctx.save();
      ctx.strokeStyle = '#1976D2';
      ctx.lineWidth = 2 * viewTransform.scale;
      ctx.setLineDash([5 * viewTransform.scale, 5 * viewTransform.scale]);

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(mousePos.x, mousePos.y);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.restore();
    },
    [connectingFrom, mousePos, components, viewTransform]
  );

  const drawSelectionRect = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!selectionRect) return;
      const x1 = Math.min(selectionRect.startX, selectionRect.endX);
      const y1 = Math.min(selectionRect.startY, selectionRect.endY);
      const x2 = Math.max(selectionRect.startX, selectionRect.endX);
      const y2 = Math.max(selectionRect.startY, selectionRect.endY);

      ctx.save();
      ctx.strokeStyle = '#1976D2';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.fillStyle = 'rgba(25, 118, 210, 0.1)';
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.setLineDash([]);
      ctx.restore();
    },
    [selectionRect]
  );

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, rect.width, rect.height);

    drawGrid(ctx, rect.width, rect.height);

    connections.forEach((conn) => drawConnection(ctx, conn));

    drawConnectingLine(ctx);

    const remoteSelectedMap = new Map<string, string>();
    remoteUsers.forEach((user) => {
      if (user.selectedId) {
        remoteSelectedMap.set(user.selectedId, user.color);
      }
    });

    const editLockMap = new Map<string, EditLock>();
    editLocks.forEach((lock) => {
      editLockMap.set(lock.componentId, lock);
    });

    components.forEach((comp) => {
      const isSelected = selectedIds.has(comp.id);
      const remoteColor = remoteSelectedMap.get(comp.id);
      const editLock = editLockMap.get(comp.id);
      drawComponent(ctx, comp, isSelected, remoteColor, editLock);
    });

    drawSelectionRect(ctx);

    remoteUsers.forEach((user) => {
      drawRemoteCursor(ctx, user);
    });
  }, [
    components,
    connections,
    remoteUsers,
    editLocks,
    selectedIds,
    drawGrid,
    drawConnection,
    drawComponent,
    drawRemoteCursor,
    drawConnectingLine,
    drawSelectionRect,
  ]);

  useEffect(() => {
    render();
  }, [render]);

  useEffect(() => {
    const handleResize = () => render();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [render]);

  const getComponentsInRect = useCallback(
    (worldX1: number, worldY1: number, worldX2: number, worldY2: number): string[] => {
      const minX = Math.min(worldX1, worldX2);
      const minY = Math.min(worldY1, worldY2);
      const maxX = Math.max(worldX1, worldX2);
      const maxY = Math.max(worldY1, worldY2);
      const ids: string[] = [];
      components.forEach((comp) => {
        if (
          comp.x < maxX &&
          comp.x + comp.width > minX &&
          comp.y < maxY &&
          comp.y + comp.height > minY
        ) {
          ids.push(comp.id);
        }
      });
      return ids;
    },
    [components]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = hitTestComponent(world.x, world.y);

      if (draggingComponent) {
        const config = COMPONENT_CONFIG[draggingComponent.type];
        onAddComponent({
          type: draggingComponent.type,
          x: world.x - config.width / 2,
          y: world.y - config.height / 2,
          width: config.width,
          height: config.height,
          label: config.label,
        });
        setDraggingComponent(null);
        return;
      }

      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        setIsPanning(true);
        setPanStart({ x: e.clientX - viewTransform.offsetX, y: e.clientY - viewTransform.offsetY });
        return;
      }

      if (e.button === 0) {
        if (hit) {
          const lock = isComponentLockedByOther(hit.id, 'position');
          if (connectingFrom) {
            if (connectingFrom !== hit.id) {
              const fromComp = components.find((c) => c.id === connectingFrom);
              if (fromComp) {
                const points = findPath(fromComp, hit, components);
                onAddConnection(connectingFrom, hit.id, points);
              }
            }
            setConnectingFrom(null);
          } else if (e.shiftKey) {
            setSelectedIds((prev) => {
              const next = new Set(prev);
              if (next.has(hit.id)) {
                next.delete(hit.id);
              } else {
                next.add(hit.id);
              }
              return next;
            });
          } else if (!lock) {
            const acquired = onAcquireEditLock(hit.id, 'position');
            if (acquired) {
              const newSelectedIds = selectedIds.has(hit.id)
                ? selectedIds
                : new Set([hit.id]);
              if (!selectedIds.has(hit.id)) {
                setSelectedIds(newSelectedIds);
              }
              setIsDraggingComponent(true);
              const offsets = new Map<string, Point>();
              newSelectedIds.forEach((id) => {
                const comp = components.find((c) => c.id === id);
                if (comp) {
                  offsets.set(id, { x: world.x - comp.x, y: world.y - comp.y });
                }
              });
              setMultiDragOffsets(offsets);
              setDragOffset({ x: world.x - hit.x, y: world.y - hit.y });
            }
          } else {
            if (!selectedIds.has(hit.id)) {
              setSelectedIds(new Set([hit.id]));
            }
          }
        } else {
          if (e.shiftKey) return;
          setSelectedIds(new Set());
          onUpdateSelectedId(null);
          setConnectingFrom(null);
          const rect = canvasRef.current?.getBoundingClientRect();
          if (rect) {
            setSelectionRect({
              startX: e.clientX - rect.left,
              startY: e.clientY - rect.top,
              endX: e.clientX - rect.left,
              endY: e.clientY - rect.top,
            });
          }
        }
      }
    },
    [
      screenToWorld,
      hitTestComponent,
      draggingComponent,
      connectingFrom,
      components,
      viewTransform,
      selectedIds,
      onAddComponent,
      onAddConnection,
      onUpdateSelectedId,
      onAcquireEditLock,
      isComponentLockedByOther,
      setSelectedIds,
      setDraggingComponent,
    ]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }

      const world = screenToWorld(e.clientX, e.clientY);
      onUpdateCursor(world);

      if (isPanning && panStart) {
        setViewTransform((prev) => ({
          ...prev,
          offsetX: e.clientX - panStart.x,
          offsetY: e.clientY - panStart.y,
        }));
        return;
      }

      if (selectionRect && rect) {
        setSelectionRect((prev) =>
          prev
            ? { ...prev, endX: e.clientX - rect.left, endY: e.clientY - rect.top }
            : null
        );
        return;
      }

      if (isDraggingComponent && selectedIds.size > 0) {
        if (selectedIds.size === 1) {
          const id = Array.from(selectedIds)[0];
          const offset = dragOffset;
          const newX = world.x - offset.x;
          const newY = world.y - offset.y;
          onUpdateComponent(id, { x: newX, y: newY });

          const updatedComponents = components.map((c) =>
            c.id === id ? { ...c, x: newX, y: newY } : c
          );

          const updatedConnections = recalculateAllPaths(updatedComponents, connections);
          updatedConnections.forEach((conn) => {
            onUpdateConnection(conn.id, { points: conn.points });
          });
        } else {
          const updates: Array<{ id: string; updates: Partial<ArchitectureComponent> }> = [];
          const updatedComponentsList = [...components];

          selectedIds.forEach((id) => {
            const offset = multiDragOffsets.get(id);
            if (offset) {
              const newX = world.x - offset.x;
              const newY = world.y - offset.y;
              updates.push({ id, updates: { x: newX, y: newY } });
              const idx = updatedComponentsList.findIndex((c) => c.id === id);
              if (idx !== -1) {
                updatedComponentsList[idx] = { ...updatedComponentsList[idx], x: newX, y: newY };
              }
            }
          });

          onBatchUpdateComponents(updates);

          const updatedConnections = recalculateAllPaths(updatedComponentsList, connections);
          updatedConnections.forEach((conn) => {
            onUpdateConnection(conn.id, { points: conn.points });
          });
        }
      }
    },
    [
      screenToWorld,
      isPanning,
      panStart,
      isDraggingComponent,
      selectedIds,
      dragOffset,
      multiDragOffsets,
      components,
      connections,
      selectionRect,
      onUpdateCursor,
      onUpdateComponent,
      onUpdateConnection,
      onBatchUpdateComponents,
    ]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (selectionRect) {
        const world1 = screenToWorld(
          e.clientX - (canvasRef.current?.getBoundingClientRect()?.left ?? 0) + (selectionRect.startX - selectionRect.endX),
          e.clientY - (canvasRef.current?.getBoundingClientRect()?.top ?? 0) + (selectionRect.startY - selectionRect.endY)
        );
        const startWorld = screenToWorld(
          (canvasRef.current?.getBoundingClientRect()?.left ?? 0) + selectionRect.startX,
          (canvasRef.current?.getBoundingClientRect()?.top ?? 0) + selectionRect.startY
        );
        const endWorld = screenToWorld(e.clientX, e.clientY);

        const idsInRect = getComponentsInRect(startWorld.x, startWorld.y, endWorld.x, endWorld.y);
        if (idsInRect.length > 0) {
          setSelectedIds(new Set(idsInRect));
        }
        setSelectionRect(null);
      }

      if (isDraggingComponent) {
        onReleaseEditLock();
      }
      setIsPanning(false);
      setPanStart(null);
      setIsDraggingComponent(false);
      setMultiDragOffsets(new Map());
    },
    [selectionRect, isDraggingComponent, onReleaseEditLock, screenToWorld, getComponentsInRect, setSelectedIds]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const worldX = (mouseX - viewTransform.offsetX) / viewTransform.scale;
      const worldY = (mouseY - viewTransform.offsetY) / viewTransform.scale;

      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.max(0.25, Math.min(4, viewTransform.scale * zoomFactor));

      const newOffsetX = mouseX - worldX * newScale;
      const newOffsetY = mouseY - worldY * newScale;

      setViewTransform({
        scale: newScale,
        offsetX: newOffsetX,
        offsetY: newOffsetY,
      });
    },
    [viewTransform]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = hitTestComponent(world.x, world.y);
      if (hit) {
        const labelLock = isComponentLockedByOther(hit.id, 'label');
        const posLock = isComponentLockedByOther(hit.id, 'position');
        if (!labelLock && !posLock) {
          const acquired = onAcquireEditLock(hit.id, 'label');
          if (acquired) {
            setEditingLabelId(hit.id);
            setEditingLabelText(hit.label);
          }
        }
        if (!connectingFrom) {
          setConnectingFrom(hit.id);
        }
      }
    },
    [screenToWorld, hitTestComponent, connectingFrom, onAcquireEditLock, isComponentLockedByOther]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = hitTestComponent(world.x, world.y);
      if (hit) {
        onDeleteComponent(hit.id);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(hit.id);
          return next;
        });
        if (selectedIds.size === 1 && selectedIds.has(hit.id)) {
          onUpdateSelectedId(null);
        }
      }
    },
    [screenToWorld, hitTestComponent, selectedIds, onDeleteComponent, onUpdateSelectedId, setSelectedIds]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingLabelId) {
        if (e.key === 'Enter') {
          onUpdateComponent(editingLabelId, { label: editingLabelText });
          onReleaseEditLock();
          setEditingLabelId(null);
        } else if (e.key === 'Escape') {
          onReleaseEditLock();
          setEditingLabelId(null);
        } else if (e.key === 'Backspace') {
          setEditingLabelText((prev) => prev.slice(0, -1));
        } else {
          return;
        }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.size > 0) {
          const idsToDelete = Array.from(selectedIds).filter(
            (id) => !isComponentLockedByOther(id)
          );
          idsToDelete.forEach((id) => onDeleteComponent(id));
          setSelectedIds(new Set());
          onUpdateSelectedId(null);
        }
      }
      if (e.key === 'Escape') {
        setConnectingFrom(null);
        setSelectedIds(new Set());
        onUpdateSelectedId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, editingLabelId, editingLabelText, onDeleteComponent, onUpdateSelectedId, setSelectedIds, onUpdateComponent, onReleaseEditLock, isComponentLockedByOther]);

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        cursor: isPanning ? 'grabbing' : isDraggingComponent ? 'move' : selectionRect ? 'crosshair' : 'default',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      />
      {editingLabelId && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#fff3e0',
            border: '2px solid #FF9800',
            padding: '8px 16px',
            borderRadius: 6,
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>编辑标签: </span>
          <input
            autoFocus
            value={editingLabelText}
            onChange={(e) => setEditingLabelText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onUpdateComponent(editingLabelId, { label: editingLabelText });
                onReleaseEditLock();
                setEditingLabelId(null);
              } else if (e.key === 'Escape') {
                onReleaseEditLock();
                setEditingLabelId(null);
              }
            }}
            style={{
              border: '1px solid #ccc',
              borderRadius: 4,
              padding: '4px 8px',
              fontSize: 14,
              outline: 'none',
              minWidth: 120,
            }}
          />
          <span style={{ fontSize: 12, color: '#888' }}>Enter 确认 / Esc 取消</span>
        </div>
      )}
      {connectingFrom && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            background: '#1976D2',
            color: 'white',
            padding: '8px 16px',
            borderRadius: 4,
            fontSize: 14,
          }}
        >
          点击目标组件完成连线，按 ESC 取消
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          background: 'rgba(255, 255, 255, 0.9)',
          padding: '8px 12px',
          borderRadius: 4,
          fontSize: 12,
          color: '#666',
        }}
      >
        缩放: {Math.round(viewTransform.scale * 100)}% | Alt+拖拽 平移 | 滚轮 缩放 | 双击 连线/编辑 | 右键/Delete 删除 | Shift+点击 多选 | 拖拽框选
      </div>
    </div>
  );
};
