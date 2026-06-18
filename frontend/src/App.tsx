import React, { useState, useEffect } from 'react';
import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { CloudImport } from './components/CloudImport';
import { VersionHistory } from './components/VersionHistory';
import { useYjsStore, EditLock } from './store/useYjsStore';
import { ComponentType, AlignmentType, DistributionType } from './types';

function App() {
  const {
    components,
    connections,
    remoteUsers,
    editLocks,
    connected,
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
  } = useYjsStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cloudImportOpen, setCloudImportOpen] = useState(false);
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);
  const [draggingComponent, setDraggingComponent] = useState<{
    type: ComponentType;
    x: number;
    y: number;
  } | null>(null);

  const handleDragStart = (type: ComponentType) => {
    setDraggingComponent({ type, x: 0, y: 0 });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingComponent) {
      setDraggingComponent((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY } : null
      );
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingComponent(null);
  };

  const handleAlign = (alignment: AlignmentType) => {
    alignComponents(Array.from(selectedIds), alignment);
  };

  const handleDistribute = (distribution: DistributionType) => {
    distributeComponents(Array.from(selectedIds), distribution);
  };

  const handleSnapToGrid = () => {
    snapToGrid(Array.from(selectedIds), 20);
  };

  useEffect(() => {
    if (versionHistoryOpen) {
      loadSnapshots();
    }
  }, [versionHistoryOpen, loadSnapshots]);

  const handleOpenVersionHistory = () => {
    setVersionHistoryOpen(true);
  };

  const handleCloseVersionHistory = () => {
    setVersionHistoryOpen(false);
    if (isPreviewMode) {
      clearPreview();
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <Toolbar
        components={components}
        connections={connections}
        remoteUsers={remoteUsers}
        editLocks={editLocks}
        connected={connected}
        userName={userName}
        userColor={userColor}
        onDragStart={handleDragStart}
        onCloudImport={() => setCloudImportOpen(true)}
        selectedIds={selectedIds}
        onAlign={handleAlign}
        onDistribute={handleDistribute}
        onSnapToGrid={handleSnapToGrid}
        onVersionHistory={handleOpenVersionHistory}
      />
      <Canvas
        components={components}
        connections={connections}
        remoteUsers={remoteUsers}
        editLocks={editLocks}
        userColor={userColor}
        onAddComponent={addComponent}
        onUpdateComponent={updateComponent}
        onDeleteComponent={deleteComponent}
        onAddConnection={addConnection}
        onUpdateConnection={updateConnection}
        onUpdateCursor={updateCursor}
        onUpdateSelectedId={updateSelectedId}
        onAcquireEditLock={acquireEditLock}
        onReleaseEditLock={releaseEditLock}
        isComponentLockedByOther={isComponentLockedByOther}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        draggingComponent={draggingComponent}
        setDraggingComponent={setDraggingComponent}
        onBatchUpdateComponents={batchUpdateComponents}
      />
      <CloudImport
        open={cloudImportOpen}
        onClose={() => setCloudImportOpen(false)}
        onImport={importCloudTopology}
      />
      <VersionHistory
        open={versionHistoryOpen}
        snapshots={snapshots}
        previewSnapshot={previewSnapshot}
        isPreviewMode={isPreviewMode}
        onClose={handleCloseVersionHistory}
        onCreateSnapshot={createSnapshot}
        onRestoreSnapshot={restoreSnapshot}
        onLoadPreviewSnapshot={loadPreviewSnapshot}
        onClearPreview={clearPreview}
        loading={snapshotLoading}
      />
    </div>
  );
}

export default App;
