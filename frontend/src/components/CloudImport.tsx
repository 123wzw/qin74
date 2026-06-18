import React, { useState } from 'react';

interface CloudImportProps {
  open: boolean;
  onClose: () => void;
  onImport: (data: any) => void;
}

type Provider = 'aws' | 'azure';
type ImportMode = 'json' | 'api';

const AWS_EXAMPLE = JSON.stringify(
  {
    provider: 'aws',
    resources: [
      { id: 'i-123', type: 'ec2', name: 'web-server' },
      { id: 'db-1', type: 'rds', name: 'main-db' },
    ],
    connections: [{ from: 'i-123', to: 'db-1' }],
  },
  null,
  2
);

const AZURE_EXAMPLE = JSON.stringify(
  {
    provider: 'azure',
    resources: [
      { id: 'vm-1', type: 'vm', name: 'app-server' },
      { id: 'sql-1', type: 'sql', name: 'sql-db' },
    ],
    connections: [{ from: 'vm-1', to: 'sql-1' }],
  },
  null,
  2
);

export const CloudImport: React.FC<CloudImportProps> = ({ open, onClose, onImport }) => {
  const [provider, setProvider] = useState<Provider>('aws');
  const [mode, setMode] = useState<ImportMode>('json');
  const [jsonText, setJsonText] = useState('');
  const [preview, setPreview] = useState<{ componentCount: number; connectionCount: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [awsAccessKey, setAwsAccessKey] = useState('');
  const [awsSecretKey, setAwsSecretKey] = useState('');
  const [awsRegion, setAwsRegion] = useState('us-east-1');

  const [azureTenantId, setAzureTenantId] = useState('');
  const [azureClientId, setAzureClientId] = useState('');
  const [azureClientSecret, setAzureClientSecret] = useState('');
  const [azureSubscriptionId, setAzureSubscriptionId] = useState('');

  const handlePreview = () => {
    setError('');
    setPreview(null);

    if (mode === 'json') {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed.resources || !Array.isArray(parsed.resources)) {
          setError('JSON 格式错误：缺少 resources 数组');
          return;
        }
        if (!parsed.connections || !Array.isArray(parsed.connections)) {
          setError('JSON 格式错误：缺少 connections 数组');
          return;
        }
        parsed.provider = provider;
        setPreview({
          componentCount: parsed.resources.length,
          connectionCount: parsed.connections.length,
        });
      } catch {
        setError('JSON 解析失败，请检查格式');
      }
    } else {
      if (provider === 'aws') {
        if (!awsAccessKey || !awsSecretKey) {
          setError('请填写 AWS Access Key 和 Secret Key');
          return;
        }
      } else {
        if (!azureTenantId || !azureClientId || !azureClientSecret) {
          setError('请填写 Azure Tenant ID、Client ID 和 Client Secret');
          return;
        }
      }
      setPreview({
        componentCount: -1,
        connectionCount: -1,
      });
    }
  };

  const handleImport = async () => {
    setLoading(true);
    setError('');

    try {
      let payload: any;

      if (mode === 'json') {
        payload = JSON.parse(jsonText);
        payload.provider = provider;
      } else {
        payload = {
          provider,
          credentials:
            provider === 'aws'
              ? { accessKey: awsAccessKey, secretKey: awsSecretKey, region: awsRegion }
              : {
                  tenantId: azureTenantId,
                  clientId: azureClientId,
                  clientSecret: azureClientSecret,
                  subscriptionId: azureSubscriptionId,
                },
        };
      }

      await onImport(payload);
      handleClose();
    } catch (e: any) {
      setError(e.message || '导入失败');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setJsonText('');
    setPreview(null);
    setError('');
    setMode('json');
    setLoading(false);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
      onClick={handleClose}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          width: 640,
          maxHeight: '90vh',
          overflow: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #e0e0e0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#333' }}>
            ☁️ 云资源导入
          </h2>
          <button
            onClick={handleClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 20,
              cursor: 'pointer',
              color: '#999',
              padding: 0,
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              云提供商
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => { setProvider('aws'); setPreview(null); setError(''); }}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  background: provider === 'aws' ? '#FF9900' : '#f5f5f5',
                  color: provider === 'aws' ? '#fff' : '#333',
                  border: `2px solid ${provider === 'aws' ? '#FF9900' : '#e0e0e0'}`,
                  borderRadius: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                AWS
              </button>
              <button
                onClick={() => { setProvider('azure'); setPreview(null); setError(''); }}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  background: provider === 'azure' ? '#0078D4' : '#f5f5f5',
                  color: provider === 'azure' ? '#fff' : '#333',
                  border: `2px solid ${provider === 'azure' ? '#0078D4' : '#e0e0e0'}`,
                  borderRadius: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                Azure
              </button>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              导入方式
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => { setMode('json'); setPreview(null); setError(''); }}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: mode === 'json' ? '#1976D2' : '#f5f5f5',
                  color: mode === 'json' ? '#fff' : '#333',
                  border: `2px solid ${mode === 'json' ? '#1976D2' : '#e0e0e0'}`,
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                📋 粘贴 JSON
              </button>
              <button
                onClick={() => { setMode('api'); setPreview(null); setError(''); }}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: mode === 'api' ? '#1976D2' : '#f5f5f5',
                  color: mode === 'api' ? '#fff' : '#333',
                  border: `2px solid ${mode === 'api' ? '#1976D2' : '#e0e0e0'}`,
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                🔑 API 凭证拉取
              </button>
            </div>
          </div>

          {mode === 'json' ? (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>
                  JSON 拓扑数据
                </label>
                <button
                  onClick={() => setJsonText(provider === 'aws' ? AWS_EXAMPLE : AZURE_EXAMPLE)}
                  style={{
                    fontSize: 11,
                    color: '#1976D2',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  填入示例数据
                </button>
              </div>
              <textarea
                value={jsonText}
                onChange={(e) => { setJsonText(e.target.value); setPreview(null); setError(''); }}
                placeholder={`粘贴 ${provider === 'aws' ? 'AWS' : 'Azure'} 资源拓扑 JSON...`}
                style={{
                  width: '100%',
                  height: 200,
                  padding: 12,
                  border: '1px solid #ddd',
                  borderRadius: 8,
                  fontSize: 12,
                  fontFamily: 'monospace',
                  resize: 'vertical',
                  boxSizing: 'border-box',
                  outline: 'none',
                }}
              />
            </div>
          ) : (
            <div style={{ marginBottom: 20 }}>
              {provider === 'aws' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Access Key ID
                    </label>
                    <input
                      type="text"
                      value={awsAccessKey}
                      onChange={(e) => setAwsAccessKey(e.target.value)}
                      placeholder="AKIAIOSFODNN7EXAMPLE"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Secret Access Key
                    </label>
                    <input
                      type="password"
                      value={awsSecretKey}
                      onChange={(e) => setAwsSecretKey(e.target.value)}
                      placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCY..."
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Region
                    </label>
                    <input
                      type="text"
                      value={awsRegion}
                      onChange={(e) => setAwsRegion(e.target.value)}
                      placeholder="us-east-1"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Tenant ID
                    </label>
                    <input
                      type="text"
                      value={azureTenantId}
                      onChange={(e) => setAzureTenantId(e.target.value)}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Client ID
                    </label>
                    <input
                      type="text"
                      value={azureClientId}
                      onChange={(e) => setAzureClientId(e.target.value)}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Client Secret
                    </label>
                    <input
                      type="password"
                      value={azureClientSecret}
                      onChange={(e) => setAzureClientSecret(e.target.value)}
                      placeholder="Azure Client Secret"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#555', marginBottom: 4 }}>
                      Subscription ID
                    </label>
                    <input
                      type="text"
                      value={azureSubscriptionId}
                      onChange={(e) => setAzureSubscriptionId(e.target.value)}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: 6,
                        fontSize: 13,
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              )}
              <div
                style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  background: '#FFF3E0',
                  borderRadius: 6,
                  fontSize: 12,
                  color: '#E65100',
                  lineHeight: 1.5,
                }}
              >
                ⚠️ API 凭证拉取功能需要后端支持，当前仅展示 UI 界面。
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                marginBottom: 16,
                padding: '10px 12px',
                background: '#FFEBEE',
                borderRadius: 6,
                fontSize: 13,
                color: '#C62828',
              }}
            >
              {error}
            </div>
          )}

          {preview && (
            <div
              style={{
                marginBottom: 16,
                padding: '16px',
                background: '#E8F5E9',
                borderRadius: 8,
                border: '1px solid #A5D6A7',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#2E7D32', marginBottom: 8 }}>
                📊 导入预览
              </div>
              <div style={{ display: 'flex', gap: 24 }}>
                <div>
                  <span style={{ fontSize: 24, fontWeight: 700, color: '#1B5E20' }}>
                    {preview.componentCount === -1 ? '?' : preview.componentCount}
                  </span>
                  <span style={{ fontSize: 12, color: '#388E3C', marginLeft: 4 }}>个组件</span>
                </div>
                <div>
                  <span style={{ fontSize: 24, fontWeight: 700, color: '#1B5E20' }}>
                    {preview.connectionCount === -1 ? '?' : preview.connectionCount}
                  </span>
                  <span style={{ fontSize: 12, color: '#388E3C', marginLeft: 4 }}>条连线</span>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button
              onClick={handlePreview}
              disabled={mode === 'json' && !jsonText.trim()}
              style={{
                flex: 1,
                padding: '10px 16px',
                background: mode === 'json' && !jsonText.trim() ? '#ccc' : '#FF9800',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                cursor: mode === 'json' && !jsonText.trim() ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
              }}
            >
              👁 预览
            </button>
            <button
              onClick={handleImport}
              disabled={!preview || loading}
              style={{
                flex: 1,
                padding: '10px 16px',
                background: !preview || loading ? '#ccc' : '#4CAF50',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                cursor: !preview || loading ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
              }}
            >
              {loading ? '⏳ 导入中...' : '📥 导入'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
