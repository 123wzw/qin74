import React from 'react';
import { ComponentType, COMPONENT_CONFIG, ArchitectureComponent, Connection, RemoteUser, AlignmentType, DistributionType } from '../types';
import { EditLock } from '../store/useYjsStore';
import { exportPNG, exportSVG } from '../utils/exportService';

interface ToolbarProps {
  components: ArchitectureComponent[];
  connections: Connection[];
  remoteUsers: RemoteUser[];
  editLocks: EditLock[];
  connected: boolean;
  userName: string;
  userColor: string;
  onDragStart: (type: ComponentType) => void;
  selectedIds: Set<string>;
  onAlign: (alignment: AlignmentType) => void;
  onDistribute: (distribution: DistributionType) => void;
  onSnapToGrid: () => void;
  onCloudImport: () => void;
  onVersionHistory: () => void;
}

const toolButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 36,
  height: 36,
  border: '1px solid #ddd',
  borderRadius: 6,
  background: '#fff',
  cursor: 'pointer',
  fontSize: 16,
  transition: 'all 0.15s',
  padding: 0,
  lineHeight: 1,
};

export const Toolbar: React.FC<ToolbarProps> = ({
  components,
  connections,
  remoteUsers,
  editLocks,
  connected,
  userName,
  userColor,
  onDragStart,
  onCloudImport,
  selectedIds,
  onAlign,
  onDistribute,
  onSnapToGrid,
  onVersionHistory,
}) => {
  const handleExportPNG = () => {
    exportPNG(components, connections);
  };

  const handleExportSVG = () => {
    exportSVG(components, connections);
  };

  const componentTypes: ComponentType[] = ['server', 'database', 'lb', 'mq', 'cache', 'gateway', 'client'];

  const getIconForType = (type: ComponentType): string => {
    switch (type) {
      case 'server':
        return '🖥';
      case 'database':
        return '🗄';
      case 'lb':
        return '⚖'
      case 'mq':
        return '📨';
      case 'cache':
        return '💾';
      case 'gateway':
        return '🚪';
      case 'client':
        return '👤';
      default:
        return '⬚';
    }
  };

  const showAlignmentTools = selectedIds.size >= 2;

  return (
    <div
      style={{
        width: 240,
        background: '#ffffff',
        borderRight: '1px solid #e0e0e0',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: 16,
          borderBottom: '1px solid #e0e0e0',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: '#333',
          }}
        >
          架构图编辑器
        </h1>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            marginTop: 8,
            fontSize: 12,
            color: '#666',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: connected ? '#4CAF50' : '#f44336',
              marginRight: 6,
            }}
          />
          {connected ? '已连接' : '未连接'}
          <span
            style={{
              display: 'inline-block',
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: userColor,
              marginLeft: 'auto',
              marginRight: 6,
            }}
          />
          {userName}
        </div>
      </div>

      {showAlignmentTools && (
        <div
          style={{
            padding: 12,
            borderBottom: '1px solid #e0e0e0',
          }}
        >
          <h3
            style={{
              margin: '0 0 8px 0',
              fontSize: 13,
              fontWeight: 600,
              color: '#333',
            }}
          >
            对齐 ({selectedIds.size} 个选中)
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            <button
              title="左对齐"
              style={toolButtonStyle}
              onClick={() => onAlign('left')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⫷
            </button>
            <button
              title="水平居中"
              style={toolButtonStyle}
              onClick={() => onAlign('center-h')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ↔
            </button>
            <button
              title="右对齐"
              style={toolButtonStyle}
              onClick={() => onAlign('right')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⫸
            </button>
            <button
              title="顶部对齐"
              style={toolButtonStyle}
              onClick={() => onAlign('top')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⫿
            </button>
            <button
              title="垂直居中"
              style={toolButtonStyle}
              onClick={() => onAlign('center-v')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ↕
            </button>
            <button
              title="底部对齐"
              style={toolButtonStyle}
              onClick={() => onAlign('bottom')}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⫾
            </button>
          </div>
          <h3
            style={{
              margin: '10px 0 8px 0',
              fontSize: 13,
              fontWeight: 600,
              color: '#333',
            }}
          >
            分布
          </h3>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              title="水平等距"
              style={toolButtonStyle}
              onClick={() => onDistribute('horizontal')}
              disabled={selectedIds.size < 3}
              onMouseEnter={(e) => { if (!e.currentTarget.disabled) { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; } }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⋮⋮⋮
            </button>
            <button
              title="垂直等距"
              style={toolButtonStyle}
              onClick={() => onDistribute('vertical')}
              disabled={selectedIds.size < 3}
              onMouseEnter={(e) => { if (!e.currentTarget.disabled) { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; } }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⋯⋯⋯
            </button>
            <button
              title="吸附到网格"
              style={toolButtonStyle}
              onClick={onSnapToGrid}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3f2fd'; e.currentTarget.style.borderColor = '#1976D2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#ddd'; }}
            >
              ⊞
            </button>
          </div>
        </div>
      )}

      <div
        style={{
          padding: 12,
          borderBottom: '1px solid #e0e0e0',
        }}
      >
        <h3
          style={{
            margin: '0 0 12px 0',
            fontSize: 14,
            fontWeight: 600,
            color: '#333',
          }}
        >
          组件列表
        </h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
          }}
        >
          {componentTypes.map((type) => {
            const config = COMPONENT_CONFIG[type];
            return (
              <div
                key={type}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('componentType', type);
                  onDragStart(type);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: 12,
                  background: config.color + '20',
                  border: `2px solid ${config.color}40`,
                  borderRadius: 8,
                  cursor: 'grab',
                  transition: 'all 0.2s',
                  userSelect: 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <span style={{ fontSize: 24, marginBottom: 4 }}>{getIconForType(type)}</span>
                <span style={{ fontSize: 12, color: '#333', fontWeight: 500 }}>{config.label}</span>
              </div>
            );
          })}
        </div>
        <p
          style={{
            fontSize: 11,
            color: '#888',
            marginTop: 12,
            marginBottom: 0,
            lineHeight: 1.5,
          }}
        >
          拖拽组件到画布上进行放置
        </p>
      </div>

      <div
        style={{
          padding: 12,
          borderBottom: '1px solid #e0e0e0',
        }}
      >
        <h3
          style={{
            margin: '0 0 12px 0',
            fontSize: 14,
            fontWeight: 600,
            color: '#333',
          }}
        >
          导出
        </h3>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <button
            onClick={handleExportPNG}
            style={{
              padding: '10px 16px',
              background: '#1976D2',
              color: 'white',
              border: 'none',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#1565C0';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#1976D2';
            }}
          >
            📥 导出 PNG
          </button>
          <button
            onClick={handleExportSVG}
            style={{
              padding: '10px 16px',
              background: '#388E3C',
              color: 'white',
              border: 'none',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#2E7D32';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#388E3C';
            }}
          >
            📤 导出 SVG
          </button>
          <button
            onClick={onVersionHistory}
            style={{
              padding: '10px 16px',
              background: '#7B1FA2',
              color: 'white',
              border: 'none',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#6A1B9A';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#7B1FA2';
            }}
          >
            📋 版本历史
          </button>
        </div>
      </div>

      {remoteUsers.length > 0 && (
        <div
          style={{
            padding: 12,
            flex: 1,
            overflowY: 'auto',
          }}
        >
          <h3
            style={{
              margin: '0 0 12px 0',
              fontSize: 14,
              fontWeight: 600,
              color: '#333',
            }}
          >
            在线用户 ({remoteUsers.length + 1})
          </h3>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 10px',
              background: '#f5f5f5',
              borderRadius: 6,
              marginBottom: 6,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: userColor,
                marginRight: 8,
              }}
            />
            <span style={{ fontSize: 13, color: '#333' }}>{userName} (你)</span>
          </div>
          {remoteUsers.map((user) => (
            <div
              key={user.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 10px',
                background: '#f5f5f5',
                borderRadius: 6,
                marginBottom: 6,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: user.color,
                  marginRight: 8,
                }}
              />
              <span style={{ fontSize: 13, color: '#333' }}>{user.name}</span>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          padding: 12,
          borderTop: '1px solid #e0e0e0',
          fontSize: 11,
          color: '#888',
          lineHeight: 1.6,
        }}
      >
        <strong>操作提示：</strong>
        <br />
        • 单击选中组件
        <br />
        • Shift+点击 多选
        <br />
        • 拖拽空白框选
        <br />
        • 拖拽移动组件
        <br />
        • 双击开始连线
        <br />
        • 右键/Delete 删除
        <br />
        • Alt+拖拽平移画布
        <br />
        • 滚轮缩放
      </div>
    </div>
  );
};
