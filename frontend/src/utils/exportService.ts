import { ArchitectureComponent, Connection, COMPONENT_CONFIG } from '../types';

export async function exportPNG(
  components: ArchitectureComponent[],
  connections: Connection[]
): Promise<Blob | null> {
  try {
    const response = await fetch('/export/png', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ components, connections }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `architecture-diagram-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    return blob;
  } catch (error) {
    console.error('Export PNG failed:', error);
    return exportPNGLocal(components, connections);
  }
}

export async function exportSVG(
  components: ArchitectureComponent[],
  connections: Connection[]
): Promise<Blob | null> {
  try {
    const response = await fetch('/export/svg', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ components, connections }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `architecture-diagram-${Date.now()}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    return blob;
  } catch (error) {
    console.error('Export SVG failed:', error);
    return exportSVGLocal(components, connections);
  }
}

function calculateBounds(components: ArchitectureComponent[]) {
  if (components.length === 0) {
    return { minX: 0, minY: 0, maxX: 800, maxY: 600 };
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  components.forEach((c) => {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.width);
    maxY = Math.max(maxY, c.y + c.height);
  });

  const padding = 50;
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
}

function exportPNGLocal(
  components: ArchitectureComponent[],
  connections: Connection[]
): Blob | null {
  const bounds = calculateBounds(components);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 0.5;
  const gridSize = 20;
  for (let x = 0; x < width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  connections.forEach((conn) => {
    if (conn.points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(conn.points[0].x - bounds.minX, conn.points[0].y - bounds.minY);
    for (let i = 1; i < conn.points.length; i++) {
      ctx.lineTo(conn.points[i].x - bounds.minX, conn.points[i].y - bounds.minY);
    }
    ctx.stroke();

    const lastIdx = conn.points.length - 1;
    const endPoint = conn.points[lastIdx];
    const prevPoint = conn.points[lastIdx - 1];
    const dx = endPoint.x - prevPoint.x;
    const dy = endPoint.y - prevPoint.y;
    const angle = Math.atan2(dy, dx);
    const arrowSize = 10;
    const endX = endPoint.x - bounds.minX;
    const endY = endPoint.y - bounds.minY;

    ctx.fillStyle = '#555';
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - arrowSize * Math.cos(angle - Math.PI / 6), endY - arrowSize * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(endX - arrowSize * Math.cos(angle + Math.PI / 6), endY - arrowSize * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  components.forEach((comp) => {
    const config = COMPONENT_CONFIG[comp.type];
    const x = comp.x - bounds.minX;
    const y = comp.y - bounds.minY;
    const w = comp.width;
    const h = comp.height;
    const r = 8;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    ctx.fillStyle = config.color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '24px Arial';
    let icon = '⬚';
    switch (comp.type) {
      case 'server':
        icon = '🖥';
        break;
      case 'database':
        icon = '🗄';
        break;
      case 'lb':
        icon = '⚖';
        break;
      case 'mq':
        icon = '📨';
        break;
      case 'cache':
        icon = '💾';
        break;
      case 'gateway':
        icon = '🚪';
        break;
      case 'client':
        icon = '👤';
        break;
    }
    ctx.fillText(icon, x + w / 2, y + h * 0.35);

    ctx.font = '12px Arial';
    ctx.fillText(comp.label, x + w / 2, y + h * 0.7);
    ctx.restore();
  });

  const dataUrl = canvas.toDataURL('image/png');
  const byteString = atob(dataUrl.split(',')[1]);
  const mimeString = dataUrl.split(',')[0].split(':')[1].split(';')[0];
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([ab], { type: mimeString });

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `architecture-diagram-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);

  return blob;
}

function exportSVGLocal(
  components: ArchitectureComponent[],
  connections: Connection[]
): Blob | null {
  const bounds = calculateBounds(components);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="2" dy="2" stdDeviation="4" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="#ffffff"/>
`;

  const gridSize = 20;
  for (let x = 0; x < width; x += gridSize) {
    svgContent += `  <line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="#e0e0e0" stroke-width="0.5"/>
`;
  }
  for (let y = 0; y < height; y += gridSize) {
    svgContent += `  <line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="#e0e0e0" stroke-width="0.5"/>
`;
  }

  connections.forEach((conn) => {
    if (conn.points.length < 2) return;
    let pathD = `M ${conn.points[0].x - bounds.minX} ${conn.points[0].y - bounds.minY}`;
    for (let i = 1; i < conn.points.length; i++) {
      pathD += ` L ${conn.points[i].x - bounds.minX} ${conn.points[i].y - bounds.minY}`;
    }
    svgContent += `  <path d="${pathD}" fill="none" stroke="#555" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
`;

    const lastIdx = conn.points.length - 1;
    const endPoint = conn.points[lastIdx];
    const prevPoint = conn.points[lastIdx - 1];
    const dx = endPoint.x - prevPoint.x;
    const dy = endPoint.y - prevPoint.y;
    const angle = Math.atan2(dy, dx);
    const arrowSize = 10;
    const endX = endPoint.x - bounds.minX;
    const endY = endPoint.y - bounds.minY;
    const ax1 = endX - arrowSize * Math.cos(angle - Math.PI / 6);
    const ay1 = endY - arrowSize * Math.sin(angle - Math.PI / 6);
    const ax2 = endX - arrowSize * Math.cos(angle + Math.PI / 6);
    const ay2 = endY - arrowSize * Math.sin(angle + Math.PI / 6);

    svgContent += `  <polygon points="${endX},${endY} ${ax1},${ay1} ${ax2},${ay2}" fill="#555"/>
`;
  });

  components.forEach((comp) => {
    const config = COMPONENT_CONFIG[comp.type];
    const x = comp.x - bounds.minX;
    const y = comp.y - bounds.minY;
    const w = comp.width;
    const h = comp.height;
    const r = 8;

    let icon = '⬚';
    switch (comp.type) {
      case 'server':
        icon = '🖥';
        break;
      case 'database':
        icon = '🗄';
        break;
      case 'lb':
        icon = '⚖';
        break;
      case 'mq':
        icon = '📨';
        break;
      case 'cache':
        icon = '💾';
        break;
      case 'gateway':
        icon = '🚪';
        break;
      case 'client':
        icon = '👤';
        break;
    }

    svgContent += `  <g filter="url(#shadow)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${config.color}"/>
    <text x="${x + w / 2}" y="${y + h * 0.35}" text-anchor="middle" dominant-baseline="middle" font-size="24" fill="#ffffff">${icon}</text>
    <text x="${x + w / 2}" y="${y + h * 0.7}" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="#ffffff">${comp.label}</text>
  </g>
`;
  });

  svgContent += '</svg>';

  const blob = new Blob([svgContent], { type: 'image/svg+xml' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `architecture-diagram-${Date.now()}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);

  return blob;
}
