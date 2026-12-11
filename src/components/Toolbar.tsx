import {
  beginGesture,
  deleteSelection,
  duplicateSelection,
  endGesture,
  flipSelection,
  redo,
  reorderSelection,
  rotateSelection,
  setStyle,
  setTool,
  undo,
  useStore,
  type Tool,
} from '../model/store';
import { TERRAINS } from '../model/types';
import Icon from './Icon';
import { fitView, zoomBy } from './MapCanvas';
import { PageGuideControls } from './PageGuide';

const TOOLS: { id: Tool; icon: string; label: string; key: string }[] = [
  { id: 'select', icon: 'select', label: 'Select & move', key: 'V' },
  { id: 'pan', icon: 'pan', label: 'Pan', key: 'H' },
  { id: 'room', icon: 'room', label: 'Room / area (drag a rectangle)', key: 'M' },
  { id: 'brush', icon: 'brush', label: 'Brush', key: 'B' },
  { id: 'erase', icon: 'erase', label: 'Erase (Shift-drag for a rectangle)', key: 'E' },
];

export default function Toolbar() {
  const tool = useStore((s) => s.tool);
  const terrain = useStore((s) => s.terrain);
  const brushSize = useStore((s) => s.brushSize);
  const style = useStore((s) => s.doc.style);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const selCount = useStore((s) => s.selection.length);
  const paints = tool === 'room' || tool === 'brush';

  return (
    <aside className="toolbar">
      <section>
        <h3>Tools</h3>
        <div className="tool-grid">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={'icon-btn' + (tool === t.id ? ' active' : '')}
              title={`${t.label} (${t.key})`}
              onClick={() => setTool(t.id)}
            >
              <Icon name={t.icon} />
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Paint</h3>
        <div className="swatches">
          {TERRAINS.map((t) => (
            <button
              key={t.id}
              className={'swatch' + (terrain === t.id ? ' active' : '')}
              style={{ background: t.color }}
              title={t.label}
              onClick={() => {
                useStore.setState({ terrain: t.id });
                if (!paints) setTool('room');
              }}
            />
          ))}
        </div>
        <div className="hint">{TERRAINS.find((t) => t.id === terrain)?.label}</div>
        <div className="seg" title="Brush size in squares (used by the Brush and Erase tools)">
          {[0.5, 1, 2, 3].map((n) => (
            <button
              key={n}
              className={brushSize === n ? 'active' : ''}
              onClick={() => {
                useStore.setState({ brushSize: n });
                // Room paints a dragged rectangle; picking a size means "paint with the brush".
                if (tool !== 'brush' && tool !== 'erase') setTool('brush');
              }}
            >
              {n === 0.5 ? '½' : n}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>History</h3>
        <div className="row">
          <button className="icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">
            <Icon name="undo" />
          </button>
          <button className="icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">
            <Icon name="redo" />
          </button>
        </div>
      </section>

      <section>
        <h3>View</h3>
        <label className="slider">
          <span>
            1″ grid <b>{Math.round(style.gridOpacity * 100)}%</b>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(style.gridOpacity * 100)}
            onPointerDown={beginGesture}
            onPointerUp={endGesture}
            onKeyDown={beginGesture}
            onKeyUp={endGesture}
            onChange={(e) => setStyle({ gridOpacity: Number(e.target.value) / 100 }, true)}
          />
        </label>
        <label className="slider">
          <span>
            ½″ grid (dashed) <b>{Math.round((style.halfGridOpacity ?? 0) * 100)}%</b>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((style.halfGridOpacity ?? 0) * 100)}
            onPointerDown={beginGesture}
            onPointerUp={endGesture}
            onKeyDown={beginGesture}
            onKeyUp={endGesture}
            onChange={(e) => setStyle({ halfGridOpacity: Number(e.target.value) / 100 }, true)}
            title="Dashed lines every half square. 0% hides them."
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={style.hatching} onChange={(e) => setStyle({ hatching: e.target.checked })} />
          Wall hatching
        </label>
        <div className="row">
          <button className="icon-btn" onClick={() => zoomBy(1 / 1.25)} title="Zoom out">
            <Icon name="minus" />
          </button>
          <button className="icon-btn" onClick={fitView} title="Fit map to screen (0)">
            <Icon name="fit" />
          </button>
          <button className="icon-btn" onClick={() => zoomBy(1.25)} title="Zoom in">
            <Icon name="plus" />
          </button>
        </div>
      </section>

      <PageGuideControls />

      {selCount > 0 && (
        <section>
          <h3>Selected ({selCount})</h3>
          <div className="tool-grid">
            <button className="icon-btn" onClick={() => rotateSelection(90)} title="Rotate 90° (R)">
              <Icon name="rotate" />
            </button>
            <button className="icon-btn" onClick={flipSelection} title="Flip (F)">
              <Icon name="flip" />
            </button>
            <button className="icon-btn" onClick={() => reorderSelection('front')} title="Bring to front (])">
              <Icon name="front" />
            </button>
            <button className="icon-btn" onClick={() => reorderSelection('back')} title="Send to back ([)">
              <Icon name="back" />
            </button>
            <button className="icon-btn" onClick={duplicateSelection} title="Duplicate (Ctrl+D)">
              <Icon name="duplicate" />
            </button>
            <button className="icon-btn danger" onClick={deleteSelection} title="Delete (Del)">
              <Icon name="trash" />
            </button>
          </div>
        </section>
      )}
    </aside>
  );
}
