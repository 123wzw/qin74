import { Point, ArchitectureComponent } from '../types';

interface Node {
  x: number;
  y: number;
  g: number;
  h: number;
  f: number;
  parent: Node | null;
}

const GRID_SIZE = 10;
const PADDING = 40;

function heuristic(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function getNodeKey(x: number, y: number): string {
  return `${x},${y}`;
}

function isBlocked(
  gridX: number,
  gridY: number,
  components: ArchitectureComponent[],
  excludeFromId?: string,
  excludeToId?: string
): boolean {
  const worldX = gridX * GRID_SIZE;
  const worldY = gridY * GRID_SIZE;

  for (const comp of components) {
    if (comp.id === excludeFromId || comp.id === excludeToId) continue;

    if (
      worldX >= comp.x - PADDING &&
      worldX <= comp.x + comp.width + PADDING &&
      worldY >= comp.y - PADDING &&
      worldY <= comp.y + comp.height + PADDING
    ) {
      return true;
    }
  }
  return false;
}

function lineIntersectsRect(
  x1: number, y1: number,
  x2: number, y2: number,
  rx: number, ry: number,
  rw: number, rh: number,
  padding: number
): boolean {
  const left = rx - padding;
  const right = rx + rw + padding;
  const top = ry - padding;
  const bottom = ry + rh + padding;

  if ((x1 < left && x2 < left) || (x1 > right && x2 > right)) return false;
  if ((y1 < top && y2 < top) || (y1 > bottom && y2 > bottom)) return false;

  if (x1 >= left && x1 <= right && y1 >= top && y1 <= bottom) return true;
  if (x2 >= left && x2 <= right && y2 >= top && y2 <= bottom) return true;

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (dx !== 0) {
    const tLeft = (left - x1) / dx;
    const tRight = (right - x1) / dx;
    const tMin = Math.min(tLeft, tRight);
    const tMax = Math.max(tLeft, tRight);
    const tEnter = Math.max(0, tMin);
    const tExit = Math.min(1, tMax);

    if (tEnter <= tExit) {
      const yEnter = y1 + tEnter * dy;
      const yExit = y1 + tExit * dy;
      if (yEnter >= top && yEnter <= bottom) return true;
      if (yExit >= top && yExit <= bottom) return true;
      if (yEnter < top && yExit > bottom) return true;
      if (yExit < top && yEnter > bottom) return true;
    }
  }

  if (dy !== 0) {
    const tTop = (top - y1) / dy;
    const tBottom = (bottom - y1) / dy;
    const tMin = Math.min(tTop, tBottom);
    const tMax = Math.max(tTop, tBottom);
    const tEnter = Math.max(0, tMin);
    const tExit = Math.min(1, tMax);

    if (tEnter <= tExit) {
      const xEnter = x1 + tEnter * dx;
      const xExit = x1 + tExit * dx;
      if (xEnter >= left && xEnter <= right) return true;
      if (xExit >= left && xExit <= right) return true;
      if (xEnter < left && xExit > right) return true;
      if (xExit < left && xEnter > right) return true;
    }
  }

  return false;
}

function segmentHitsAnyComponent(
  x1: number, y1: number,
  x2: number, y2: number,
  components: ArchitectureComponent[],
  excludeFromId: string,
  excludeToId: string
): boolean {
  for (const comp of components) {
    if (comp.id === excludeFromId || comp.id === excludeToId) continue;
    if (lineIntersectsRect(x1, y1, x2, y2, comp.x, comp.y, comp.width, comp.height, PADDING * 0.5)) {
      return true;
    }
  }
  return false;
}

function getEdgePoint(from: ArchitectureComponent, to: ArchitectureComponent): Point {
  const fromCx = from.x + from.width / 2;
  const fromCy = from.y + from.height / 2;
  const toCx = to.x + to.width / 2;
  const toCy = to.y + to.height / 2;

  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  if (dx === 0 && dy === 0) {
    return { x: fromCx, y: from.y + from.height };
  }

  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const halfW = from.width / 2;
  const halfH = from.height / 2;

  let edgeX: number;
  let edgeY: number;

  if (absDx / halfW > absDy / halfH) {
    if (dx > 0) {
      edgeX = from.x + from.width;
      edgeY = fromCy + (dy / dx) * halfW;
    } else {
      edgeX = from.x;
      edgeY = fromCy - (dy / dx) * halfW;
    }
  } else {
    if (dy > 0) {
      edgeY = from.y + from.height;
      edgeX = fromCx + (dx / dy) * halfH;
    } else {
      edgeY = from.y;
      edgeX = fromCx - (dx / dy) * halfH;
    }
  }

  return { x: edgeX, y: edgeY };
}

function getTargetEdgePoint(from: ArchitectureComponent, to: ArchitectureComponent): Point {
  const fromCx = from.x + from.width / 2;
  const fromCy = from.y + from.height / 2;
  const toCx = to.x + to.width / 2;
  const toCy = to.y + to.height / 2;

  const dx = fromCx - toCx;
  const dy = fromCy - toCy;

  if (dx === 0 && dy === 0) {
    return { x: toCx, y: to.y + to.height };
  }

  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const halfW = to.width / 2;
  const halfH = to.height / 2;

  let edgeX: number;
  let edgeY: number;

  if (absDx / halfW > absDy / halfH) {
    if (dx > 0) {
      edgeX = to.x + to.width;
      edgeY = toCy + (dy / dx) * halfW;
    } else {
      edgeX = to.x;
      edgeY = toCy - (dy / dx) * halfW;
    }
  } else {
    if (dy > 0) {
      edgeY = to.y + to.height;
      edgeX = toCx + (dx / dy) * halfH;
    } else {
      edgeY = to.y;
      edgeX = toCx - (dx / dy) * halfH;
    }
  }

  return { x: edgeX, y: edgeY };
}

function smoothPath(
  path: Point[],
  components: ArchitectureComponent[],
  excludeFromId: string,
  excludeToId: string
): Point[] {
  if (path.length <= 2) return path;

  const smoothed: Point[] = [path[0]];
  let current = 0;

  while (current < path.length - 1) {
    let farthest = current + 1;

    for (let i = path.length - 1; i > current + 1; i--) {
      let blocked = false;
      for (let j = current + 1; j < i; j++) {
        if (segmentHitsAnyComponent(
          path[current].x, path[current].y,
          path[j].x, path[j].y,
          components, excludeFromId, excludeToId
        )) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        const segmentBlocked = segmentHitsAnyComponent(
          path[current].x, path[current].y,
          path[i].x, path[i].y,
          components, excludeFromId, excludeToId
        );
        if (!segmentBlocked) {
          farthest = i;
          break;
        }
      }
    }

    smoothed.push(path[farthest]);
    current = farthest;
  }

  return smoothed;
}

export function findPath(
  from: ArchitectureComponent,
  to: ArchitectureComponent,
  components: ArchitectureComponent[]
): Point[] {
  const startPoint = getEdgePoint(from, to);
  const endPoint = getTargetEdgePoint(from, to);

  const startGridX = Math.round(startPoint.x / GRID_SIZE);
  const startGridY = Math.round(startPoint.y / GRID_SIZE);
  const endGridX = Math.round(endPoint.x / GRID_SIZE);
  const endGridY = Math.round(endPoint.y / GRID_SIZE);

  const openSet: Node[] = [];
  const closedSet = new Set<string>();
  const openMap = new Map<string, Node>();

  const startNode: Node = {
    x: startGridX,
    y: startGridY,
    g: 0,
    h: heuristic({ x: startGridX, y: startGridY }, { x: endGridX, y: endGridY }),
    f: 0,
    parent: null,
  };
  startNode.f = startNode.h;

  openSet.push(startNode);
  openMap.set(getNodeKey(startNode.x, startNode.y), startNode);

  const directions = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  let iterations = 0;
  const maxIterations = 10000;

  while (openSet.length > 0 && iterations < maxIterations) {
    iterations++;

    openSet.sort((a, b) => a.f - b.f);
    const current = openSet.shift()!;
    openMap.delete(getNodeKey(current.x, current.y));

    if (current.x === endGridX && current.y === endGridY) {
      const rawPath: Point[] = [];
      let node: Node | null = current;

      while (node) {
        rawPath.unshift({
          x: node.x * GRID_SIZE,
          y: node.y * GRID_SIZE,
        });
        node = node.parent;
      }

      const fullPath: Point[] = [startPoint, ...rawPath.slice(1, -1), endPoint];

      const smoothed = smoothPath(fullPath, components, from.id, to.id);
      return smoothed.length >= 2 ? smoothed : [startPoint, endPoint];
    }

    closedSet.add(getNodeKey(current.x, current.y));

    for (const dir of directions) {
      const nx = current.x + dir.x;
      const ny = current.y + dir.y;
      const key = getNodeKey(nx, ny);

      if (closedSet.has(key)) continue;
      if (isBlocked(nx, ny, components, from.id, to.id)) continue;

      if (dir.x !== 0 && dir.y !== 0) {
        if (isBlocked(current.x + dir.x, current.y, components, from.id, to.id) &&
            isBlocked(current.x, current.y + dir.y, components, from.id, to.id)) {
          continue;
        }
      }

      const moveCost = (dir.x !== 0 && dir.y !== 0) ? 1.414 : 1;
      const tentativeG = current.g + moveCost;

      const existing = openMap.get(key);
      if (existing && tentativeG >= existing.g) continue;

      const neighbor: Node = {
        x: nx,
        y: ny,
        g: tentativeG,
        h: heuristic({ x: nx, y: ny }, { x: endGridX, y: endGridY }),
        f: 0,
        parent: current,
      };
      neighbor.f = neighbor.g + neighbor.h;

      if (!existing) {
        openSet.push(neighbor);
        openMap.set(key, neighbor);
      } else {
        existing.g = tentativeG;
        existing.f = existing.g + existing.h;
        existing.parent = current;
      }
    }
  }

  return [startPoint, endPoint];
}

export function recalculateAllPaths(
  components: ArchitectureComponent[],
  connections: { id: string; from: string; to: string; points: Point[] }[]
): { id: string; from: string; to: string; points: Point[] }[] {
  return connections.map((conn) => {
    const fromComp = components.find((c) => c.id === conn.from);
    const toComp = components.find((c) => c.id === conn.to);

    if (!fromComp || !toComp) return conn;

    const newPoints = findPath(fromComp, toComp, components);
    return { ...conn, points: newPoints };
  });
}
