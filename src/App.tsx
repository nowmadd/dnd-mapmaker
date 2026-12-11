import { useEffect, useState } from 'react';
import AdminPage from './components/AdminPage';
import { DragPreview } from './components/AssetPanel';
import SidePanel from './components/SidePanel';
import ExportDialog from './components/ExportDialog';
import MapCanvas, { fitView } from './components/MapCanvas';
import Toolbar from './components/Toolbar';
import TopBar from './components/TopBar';
import { PageGuideBadge } from './components/PageGuide';
import { saveDocToFile } from './model/io';
import {
  deleteSelection,
  duplicateSelection,
  flipSelection,
  redo,
  reorderSelection,
  rotateSelection,
  setTool,
  undo,
  useStore,
  type Tool,
} from './model/store';

const TOOL_KEYS: Record<string, Tool> = { v: 'select', h: 'pan', m: 'room', b: 'brush', e: 'erase' };

function useShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return;
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === 'y') {
        e.preventDefault();
        redo();
      } else if (mod && k === 'd') {
        e.preventDefault();
        duplicateSelection();
      } else if (mod && k === 's') {
        e.preventDefault();
        saveDocToFile(useStore.getState().doc);
      } else if (mod) {
        return;
      } else if (k === 'delete' || k === 'backspace') {
        e.preventDefault();
        deleteSelection();
      } else if (k === 'r') {
        rotateSelection(e.shiftKey ? -90 : 90);
      } else if (k === 'f') {
        flipSelection();
      } else if (k === ']') {
        reorderSelection('front');
      } else if (k === '[') {
        reorderSelection('back');
      } else if (k === '0') {
        fitView();
      } else if (k === 'escape') {
        useStore.setState({ selection: [] });
        if (useStore.getState().tool === 'place' || useStore.getState().tool === 'pages') setTool('select');
      } else if (k === 'p' && useStore.getState().pageGuide.paper) {
        setTool('pages');
      } else if (TOOL_KEYS[k]) {
        setTool(TOOL_KEYS[k]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

function useHashRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

export default function App() {
  const route = useHashRoute();
  const isAdmin = route.startsWith('#/admin');
  const [exporting, setExporting] = useState(false);
  const placing = useStore((s) => s.placing);
  const tool = useStore((s) => s.tool);
  const empty = useStore((s) => !Object.keys(s.doc.cells).length && !s.doc.objects.length);
  useShortcuts(!isAdmin && !exporting);

  if (isAdmin) return <AdminPage />;

  return (
    <div className="app">
      <TopBar onExport={() => setExporting(true)} />
      <div className="workspace">
        <Toolbar />
        <main className="stage">
          <MapCanvas />
          <PageGuideBadge />
          {tool === 'pages' && (
            <div className="stage-hint">
              Drag to move the printed pages · <kbd>V</kbd> or <kbd>Esc</kbd> when done
            </div>
          )}
          {placing && (
            <div className="stage-hint">
              Click the map to place <b>{placing.name}</b> · <kbd>Esc</kbd> to stop
            </div>
          )}
          {empty && !placing && (
            <div className="stage-hint">
              Pick the <b>Room</b> tool and drag on the grid to draw your first room. Then drag doors, trees and more from the
              right.
            </div>
          )}
        </main>
        <SidePanel />
      </div>
      <DragPreview />
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </div>
  );
}
