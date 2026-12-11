import { useCallback, useEffect, useState } from 'react';
import { CATEGORIES, CLOUD_NAME, fetchLibrary } from '../assets/cloudinary';
import type { AssetCategory, ObjectTemplate } from '../model/types';

const PW_KEY = 'dnd-map-creator:admin-pw';

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function Login({ onOk }: { onOk: (pw: string) => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="admin-card login"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr('');
        try {
          await postJson('/api/sign-upload', { password: pw, verifyOnly: true });
          sessionStorage.setItem(PW_KEY, pw);
          onOk(pw);
        } catch (er) {
          setErr((er as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Admin sign in</h2>
      <input type="password" placeholder="Admin password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      {err && <div className="error">{err}</div>}
      <button className="primary" disabled={!pw || busy}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}

function UploadForm({ password, onUploaded }: { password: string; onUploaded: (t: ObjectTemplate) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('nature');
  const [w, setW] = useState(1);
  const [h, setH] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (f: File | null) => {
    setFile(f);
    setMsg(null);
    if (f && !name) setName(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const sig = await postJson('/api/sign-upload', { password, name, category, w, h });
      const form = new FormData();
      form.append('file', file);
      for (const k of ['api_key', 'timestamp', 'signature', 'folder', 'tags', 'context']) form.append(k, String(sig[k]));
      const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Upload failed');
      onUploaded({
        kind: 'asset',
        name,
        category,
        w,
        h,
        publicId: data.public_id,
        url: data.secure_url,
        thumbUrl: data.secure_url,
      });
      setMsg({ ok: true, text: `Uploaded “${name}”.` });
      setFile(null);
      setName('');
    } catch (er) {
      setMsg({ ok: false, text: (er as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-card upload" onSubmit={submit}>
      <h2>Upload asset</h2>
      <label
        className={'dropzone' + (preview ? ' has-file' : '')}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pickFile(e.dataTransfer.files?.[0] ?? null);
        }}
      >
        {preview ? <img src={preview} alt="" /> : <span>Drop a PNG / SVG / WebP here or click to choose.<br />Transparent backgrounds look best.</span>}
        <input type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" hidden onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
      </label>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Oak tree" required maxLength={60} />
      </label>
      <label>
        Category
        <select value={category} onChange={(e) => setCategory(e.target.value as AssetCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <label>
          Width (squares)
          <input type="number" min={0.5} max={20} step={0.5} value={w} onChange={(e) => setW(Number(e.target.value))} />
        </label>
        <label>
          Height (squares)
          <input type="number" min={0.5} max={20} step={0.5} value={h} onChange={(e) => setH(Number(e.target.value))} />
        </label>
      </div>
      <p className="muted">Default size when placed on the map. 1 square = 1 inch when printed. Users can resize it.</p>
      {msg && <div className={msg.ok ? 'success' : 'error'}>{msg.text}</div>}
      <button className="primary" disabled={!file || !name.trim() || busy}>
        {busy ? 'Uploading…' : 'Upload'}
      </button>
    </form>
  );
}

export default function AdminPage() {
  const [password, setPassword] = useState<string | null>(() => sessionStorage.getItem(PW_KEY));
  const [assets, setAssets] = useState<ObjectTemplate[]>([]);
  const [loadErr, setLoadErr] = useState('');

  const load = useCallback(() => {
    setLoadErr('');
    fetchLibrary(true)
      .then(setAssets)
      .catch((e: Error) => setLoadErr(e.message));
  }, []);

  useEffect(() => {
    if (password && CLOUD_NAME) load();
  }, [password, load]);

  const remove = async (t: ObjectTemplate) => {
    if (!confirm(`Delete “${t.name}”? Maps that use it will show an empty box instead.`)) return;
    try {
      await postJson('/api/delete-asset', { password, publicId: t.publicId });
      setAssets((a) => a.filter((x) => x.publicId !== t.publicId));
    } catch (e) {
      alert((e as Error).message);
    }
  };

  return (
    <div className="admin">
      <header className="topbar">
        <div className="brand">
          <span className="logo" />
          D&amp;D Map Creator — Admin
        </div>
        <div className="spacer" />
        {password && (
          <button
            onClick={() => {
              sessionStorage.removeItem(PW_KEY);
              setPassword(null);
            }}
          >
            Sign out
          </button>
        )}
        <a className="button" href="#/">
          Back to editor
        </a>
      </header>

      <main className="admin-main">
        {!CLOUD_NAME && <div className="error">VITE_CLOUDINARY_CLOUD_NAME is not set, so assets can’t be listed.</div>}
        {!password ? (
          <Login onOk={setPassword} />
        ) : (
          <>
            <UploadForm password={password} onUploaded={(t) => setAssets((a) => [t, ...a])} />
            <section className="admin-card library">
              <div className="panel-head">
                <h2>Library ({assets.length})</h2>
                <button onClick={load}>Refresh</button>
              </div>
              <p className="muted">
                New uploads can take a minute to show for everyone, because the public list is cached by Cloudinary’s CDN.
              </p>
              {loadErr && <div className="error">{loadErr}</div>}
              <div className="admin-grid">
                {assets.map((t) => (
                  <figure key={t.publicId}>
                    <img src={t.thumbUrl} alt="" />
                    <figcaption>
                      <b>{t.name}</b>
                      <span className="muted">
                        {t.category} · {t.w}×{t.h}
                      </span>
                    </figcaption>
                    <button className="danger small" onClick={() => remove(t)}>
                      Delete
                    </button>
                  </figure>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
