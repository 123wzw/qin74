import { Router, Request, Response } from 'express';

type ComponentCategory = 'gateway' | 'lb' | 'server' | 'database' | 'cache' | 'mq';

const AWS_TYPE_MAP: Record<string, ComponentCategory> = {
  ec2: 'server',
  lambda: 'server',
  s3: 'server',
  rds: 'database',
  elb: 'lb',
  sqs: 'mq',
  sns: 'mq',
  elasticache: 'cache',
  apigateway: 'gateway',
  cloudfront: 'gateway',
};

const AZURE_TYPE_MAP: Record<string, ComponentCategory> = {
  vm: 'server',
  aks: 'server',
  sql: 'database',
  cosmos: 'database',
  loadbalancer: 'lb',
  appgateway: 'lb',
  servicebus: 'mq',
  eventhub: 'mq',
  redis: 'cache',
  apim: 'gateway',
  frontdoor: 'gateway',
};

const LAYER_ORDER: ComponentCategory[] = ['gateway', 'lb', 'server', 'database', 'cache', 'mq'];
const LAYER_Y_BASE = 100;
const LAYER_Y_GAP = 200;
const LAYER_X_START = 100;
const LAYER_X_GAP = 180;

interface CloudResource {
  id: string;
  type: string;
  name: string;
}

interface CloudConnection {
  from: string;
  to: string;
}

interface CloudImportRequest {
  provider: 'aws' | 'azure';
  resources: CloudResource[];
  connections: CloudConnection[];
}

function getCategory(resource: CloudResource, provider: 'aws' | 'azure'): ComponentCategory {
  const typeMap = provider === 'aws' ? AWS_TYPE_MAP : AZURE_TYPE_MAP;
  return typeMap[resource.type] || 'server';
}

function computeLayout(resources: CloudResource[], provider: 'aws' | 'azure') {
  const layers: Record<ComponentCategory, CloudResource[]> = {
    gateway: [],
    lb: [],
    server: [],
    database: [],
    cache: [],
    mq: [],
  };

  for (const r of resources) {
    const cat = getCategory(r, provider);
    layers[cat].push(r);
  }

  const components: Array<{
    id: string;
    type: ComponentCategory;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }> = [];

  const idToComponentId = new Map<string, string>();

  let layerIndex = 0;
  for (const cat of LAYER_ORDER) {
    const items = layers[cat];
    if (items.length === 0) continue;

    const y = LAYER_Y_BASE + layerIndex * LAYER_Y_GAP;
    const totalWidth = items.length * 120 + (items.length - 1) * (LAYER_X_GAP - 120);
    const startX = LAYER_X_START;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const x = startX + i * LAYER_X_GAP;
      const compId = `cloud-${item.id}`;
      idToComponentId.set(item.id, compId);
      components.push({
        id: compId,
        type: cat,
        name: item.name,
        x,
        y,
        width: 120,
        height: 80,
      });
    }
    layerIndex++;
  }

  const connections: Array<{ from: string; to: string }> = [];
  const seen = new Set<string>();
  for (const conn of [] as CloudConnection[]) {
    const fromId = idToComponentId.get(conn.from);
    const toId = idToComponentId.get(conn.to);
    if (fromId && toId) {
      const key = `${fromId}->${toId}`;
      if (!seen.has(key)) {
        seen.add(key);
        connections.push({ from: fromId, to: toId });
      }
    }
  }

  return { components, connections };
}

const router = Router();

router.post('/import', (req: Request<{}, {}, CloudImportRequest>, res: Response) => {
  try {
    const { provider, resources, connections: inputConnections } = req.body;

    if (!provider || (provider !== 'aws' && provider !== 'azure')) {
      return res.status(400).json({ error: 'Provider must be "aws" or "azure"' });
    }

    if (!Array.isArray(resources) || resources.length === 0) {
      return res.status(400).json({ error: 'Resources must be a non-empty array' });
    }

    if (!Array.isArray(inputConnections)) {
      return res.status(400).json({ error: 'Connections must be an array' });
    }

    for (const r of resources) {
      if (!r.id || !r.type || !r.name) {
        return res.status(400).json({ error: 'Each resource must have id, type, and name' });
      }
    }

    const typeMap = provider === 'aws' ? AWS_TYPE_MAP : AZURE_TYPE_MAP;
    const layers: Record<ComponentCategory, CloudResource[]> = {
      gateway: [],
      lb: [],
      server: [],
      database: [],
      cache: [],
      mq: [],
    };

    for (const r of resources) {
      const cat = typeMap[r.type] || 'server';
      layers[cat].push(r);
    }

    const layoutComponents: Array<{
      id: string;
      type: ComponentCategory;
      name: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }> = [];

    const idToComponentId = new Map<string, string>();
    let layerIndex = 0;

    for (const cat of LAYER_ORDER) {
      const items = layers[cat];
      if (items.length === 0) continue;

      const y = LAYER_Y_BASE + layerIndex * LAYER_Y_GAP;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const totalWidth = items.length * LAYER_X_GAP - (LAYER_X_GAP - 120);
        const startX = Math.max(LAYER_X_START, 400 - totalWidth / 2);
        const x = startX + i * LAYER_X_GAP;
        const compId = `cloud-${item.id}`;
        idToComponentId.set(item.id, compId);
        layoutComponents.push({
          id: compId,
          type: cat,
          name: item.name,
          x,
          y,
          width: 120,
          height: 80,
        });
      }
      layerIndex++;
    }

    const layoutConnections: Array<{ from: string; to: string }> = [];
    const seen = new Set<string>();
    for (const conn of inputConnections) {
      const fromId = idToComponentId.get(conn.from);
      const toId = idToComponentId.get(conn.to);
      if (fromId && toId) {
        const key = `${fromId}->${toId}`;
        if (!seen.has(key)) {
          seen.add(key);
          layoutConnections.push({ from: fromId, to: toId });
        }
      }
    }

    res.status(200).json({
      provider,
      components: layoutComponents,
      connections: layoutConnections,
    });
  } catch (error) {
    console.error('Error processing cloud import:', error);
    res.status(500).json({ error: 'Failed to process cloud import' });
  }
});

export default router;
