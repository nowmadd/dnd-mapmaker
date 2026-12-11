import { useState } from 'react';
import { useStore } from '../model/store';
import AssetPanel from './AssetPanel';
import LayersPanel from './LayersPanel';

/** Right sidebar: elements to drag onto the map, and the layers already placed. */
export default function SidePanel() {
  const [tab, setTab] = useState<'elements' | 'layers'>('elements');
  const count = useStore((s) => s.doc.objects.length);
  return (
    <aside className="side-panel">
      <div className="side-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'elements'} className={tab === 'elements' ? 'active' : ''} onClick={() => setTab('elements')}>
          Elements
        </button>
        <button role="tab" aria-selected={tab === 'layers'} className={tab === 'layers' ? 'active' : ''} onClick={() => setTab('layers')}>
          Layers <span className="count">{count}</span>
        </button>
      </div>
      {tab === 'elements' ? <AssetPanel /> : <LayersPanel />}
    </aside>
  );
}
