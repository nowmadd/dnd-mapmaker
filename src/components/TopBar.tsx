import { useEffect, useRef, useState } from 'react';
import { newDoc, openDocFromFile, saveDocToFile } from '../model/io';
import { apply, replaceDoc, useStore } from '../model/store';
import { fitView } from './MapCanvas';

export default function TopBar({ onExport }: { onExport: () => void }) {
  const name = useStore((s) => s.doc.name);
  const [draft, setDraft] = useState(name);
  const [help, setHelp] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(name), [name]);

  const commitName = () => {
    const n = draft.trim() || 'Untitled map';
    if (n !== name) apply((d) => ({ ...d, name: n }));
    else setDraft(n);
  };

  const onNew = () => {
    const s = useStore.getState();
    const empty = !Object.keys(s.doc.cells).length && !s.doc.objects.length;
    if (!empty && !confirm('Start a new map? Unsaved changes to this map will be lost (save it first if you want to keep it).')) return;
    replaceDoc(newDoc());
    fitView();
  };

  const onOpen = async (file: File | undefined) => {
    if (!file) return;
    try {
      replaceDoc(await openDocFromFile(file));
      requestAnimationFrame(fitView);
    } catch (err) {
      alert(`Could not open map: ${(err as Error).message}`);
    }
  };

  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo" />
        D&amp;D Map Creator
      </div>
      <input
        className="name-input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label="Map name"
      />
      <div className="spacer" />
      <button onClick={onNew}>New</button>
      <button onClick={() => fileRef.current?.click()}>Open</button>
      <button onClick={() => saveDocToFile(useStore.getState().doc)} title="Save map file (Ctrl+S)">
        Save
      </button>
      <button className="primary" onClick={onExport}>
        Export / Print
      </button>
      <button className="ghost" onClick={() => setHelp((h) => !h)} title="Shortcuts">
        ?
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          onOpen(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {help && (
        <div className="help-pop" onClick={() => setHelp(false)}>
          <h4>How to use</h4>
          <ul>
            <li><b>Room</b> tool: drag a rectangle to paint the selected terrain. Dungeon floor gets walls automatically.</li>
            <li><b>Drag</b> symbols and assets from the right panel onto the map (or click one, then click the map).</li>
            <li><b>Select</b>: drag to move, corner handles resize (Shift keeps shape), top handle rotates. Hold <b>Alt</b> to turn off snapping.</li>
            <li><b>Layers</b> tab (right): reorder, rename, hide, lock, or type an exact size and position for any element.</li>
            <li><b>Page guide</b>: shows the printed pages; <b>Move</b> drags them, <b>Center</b> fits them around the map.</li>
            <li>Pan: Space + drag, right-drag or the Hand tool. Zoom: mouse wheel.</li>
          </ul>
          <h4>Shortcuts</h4>
          <ul className="keys">
            <li><kbd>V</kbd> select <kbd>H</kbd> pan <kbd>M</kbd> room <kbd>B</kbd> brush <kbd>E</kbd> erase <kbd>P</kbd> move pages</li>
            <li><kbd>R</kbd> rotate <kbd>F</kbd> flip <kbd>Del</kbd> delete <kbd>Ctrl+D</kbd> duplicate</li>
            <li><kbd>[</kbd> / <kbd>]</kbd> send back / bring front <kbd>0</kbd> fit view</li>
            <li><kbd>Ctrl+Z</kbd> undo <kbd>Ctrl+Y</kbd> redo <kbd>Ctrl+S</kbd> save <kbd>Esc</kbd> cancel</li>
          </ul>
          <p className="muted">Your map is also autosaved in this browser.</p>
        </div>
      )}
    </header>
  );
}
