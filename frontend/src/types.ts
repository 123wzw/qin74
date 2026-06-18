export interface Point {
  x: number;
  y: number;
}

export interface ArchitectureComponent {
  id: string;
  type: ComponentType;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export interface Connection {
  id: string;
  from: string;
  to: string;
  points: Point[];
}

export type ComponentType = 'server' | 'database' | 'lb' | 'mq' | 'cache' | 'gateway' | 'client';

export type AlignmentType = 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom';

export type DistributionType = 'horizontal' | 'vertical';

export interface RemoteUser {
  id: string;
  name: string;
  color: string;
  cursor: Point | null;
  selectedId: string | null;
}

export interface ViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export const COMPONENT_CONFIG: Record<ComponentType, { label: string; color: string; width: number; height: number }> = {
  server: { label: '服务器', color: '#4CAF50', width: 120, height: 80 },
  database: { label: '数据库', color: '#2196F3', width: 120, height: 80 },
  lb: { label: '负载均衡', color: '#FF9800', width: 120, height: 80 },
  mq: { label: '消息队列', color: '#9C27B0', width: 120, height: 80 },
  cache: { label: '缓存', color: '#F44336', width: 120, height: 80 },
  gateway: { label: '网关', color: '#00BCD4', width: 120, height: 80 },
  client: { label: '客户端', color: '#607D8B', width: 120, height: 80 },
};
