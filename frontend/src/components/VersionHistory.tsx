import React, { useState } from 'react';
import { SnapshotInfo } from '../store/useYjsStore';

interface VersionHistoryProps {
  open: boolean;
  snapshots: SnapshotInfo[];
  previewSnapshot: SnapshotInfo | null;
  isPreviewMode: boolean;
  onClose: () => void;
  onCreateSnapshot: (name: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onLoadPreviewSnapshot: (snapshotId: string) => void;
  onClearPreview: () => void;
  loading: boolean;
}

export const VersionHistory: React.FC<VersionHistoryProps> = ({
  open,
  snapshots,
  previewSnapshot,
  isPreviewMode,
  onClose,
  onCreateSnapshot,
  onRestoreSnapshot,
  onLoadPreviewSnapshot,
  onClearPreview,
  loading,
}) => {
  const [snapshotName, setSnapshotName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = () => {
    const name = snapshotName.trim();
    if (name) {
      onCreateSnapshot(name);
      setSnapshotName('');
      setShowCreateForm(false);
    }
  };

  const handleRestore = (snapshotId: string) => {
    onRestoreSnapshot(snapshotId);
    setConfirmRestoreId(null);
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  return (
    <div
      style={{
        width: 320,
        background: '#ffffff',
        borderLeft: '1px solid #e0e0e0',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #e0e0e0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 16,
            fontWeight: 600,
            color: '#333',
          }}
        >
          版本历史
        </h2>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            fontSize: 18,
            cursor: 'pointer',
            color: '#666',
            padding: '2px 6px',
            borderRadius: 4,
            lineHeight: 1,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#f0f0f0';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'none';
          }}
        >
          ✕
        </button>
      </div>

      {isPreviewMode && previewSnapshot && (
        <div
          style={{
            padding: '10px 16px',
            background: '#FFF3E0',
            borderBottom: '1px solid #FFE0B2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
            color: '#E65100',
          }}
        >
          <span>
            正在预览：{previewSnapshot.name || '未命名快照'}
          </span>
          <button
            onClick={onClearPreview}
            style={{
              background: '#FF9800',
              color: '#fff',
              border: 'none',
              borderRadius: 4,
              padding: '4px 10px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            返回当前版本
          </button>
        </div>
      )}

      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #e0e0e0',
        }}
      >
        {!showCreateForm ? (
          <button
            onClick={() => setShowCreateForm(true)}
            style={{
              width: '100%',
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
            创建快照
          </button>
        ) : (
          <div>
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder="输入快照名称"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: 6,
                fontSize: 14,
                boxSizing: 'border-box',
                outline: 'none',
                marginBottom: 8,
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') {
                  setShowCreateForm(false);
                  setSnapshotName('');
                }
              }}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleCreate}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  background: '#1976D2',
                  color: 'white',
                  border: 'none',
                  borderRadius: 6,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                确认
              </button>
              <button
                onClick={() => {
                  setShowCreateForm(false);
                  setSnapshotName('');
                }}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  background: '#f5f5f5',
                  color: '#333',
                  border: '1px solid #ddd',
                  borderRadius: 6,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                取消
              </button>
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 16px',
        }}
      >
        {loading && (
          <div style={{ textAlign: 'center', color: '#888', fontSize: 13, padding: 20 }}>
            加载中...
          </div>
        )}

        {!loading && snapshots.length === 0 && (
          <div style={{ textAlign: 'center', color: '#888', fontSize: 13, padding: 20 }}>
            暂无快照
            <br />
            点击"创建快照"保存当前版本
          </div>
        )}

        {snapshots.map((snapshot, index) => (
          <div key={snapshot.id}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '10px 0',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: previewSnapshot?.id === snapshot.id ? '#FF9800' : '#1976D2',
                    border: '2px solid #fff',
                    boxShadow: '0 0 0 2px ' + (previewSnapshot?.id === snapshot.id ? '#FF9800' : '#1976D2'),
                  }}
                />
                {index < snapshots.length - 1 && (
                  <div
                    style={{
                      width: 2,
                      flex: 1,
                      background: '#e0e0e0',
                      minHeight: 24,
                      marginTop: 4,
                    }}
                  />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 500,
                    color: '#333',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {snapshot.name || '未命名快照'}
                </div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>
                  {formatTime(snapshot.createdAt)}
                </div>
                {snapshot.createdBy && (
                  <div style={{ fontSize: 12, color: '#888', marginTop: 1 }}>
                    创建者：{snapshot.createdBy}
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    marginTop: 8,
                  }}
                >
                  <button
                    onClick={() => onLoadPreviewSnapshot(snapshot.id)}
                    style={{
                      padding: '4px 10px',
                      background: '#f5f5f5',
                      border: '1px solid #ddd',
                      borderRadius: 4,
                      fontSize: 12,
                      cursor: 'pointer',
                      color: '#333',
                    }}
                  >
                    预览
                  </button>
                  {confirmRestoreId === snapshot.id ? (
                    <>
                      <button
                        onClick={() => handleRestore(snapshot.id)}
                        style={{
                          padding: '4px 10px',
                          background: '#f44336',
                          border: 'none',
                          borderRadius: 4,
                          fontSize: 12,
                          cursor: 'pointer',
                          color: '#fff',
                        }}
                      >
                        确认恢复
                      </button>
                      <button
                        onClick={() => setConfirmRestoreId(null)}
                        style={{
                          padding: '4px 10px',
                          background: '#f5f5f5',
                          border: '1px solid #ddd',
                          borderRadius: 4,
                          fontSize: 12,
                          cursor: 'pointer',
                          color: '#333',
                        }}
                      >
                        取消
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setConfirmRestoreId(snapshot.id)}
                      style={{
                        padding: '4px 10px',
                        background: '#fff',
                        border: '1px solid #FF9800',
                        borderRadius: 4,
                        fontSize: 12,
                        cursor: 'pointer',
                        color: '#FF9800',
                      }}
                    >
                      恢复到此版本
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
