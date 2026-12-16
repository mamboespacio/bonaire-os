'use client';

import { organizationImageId, organizationUploadLimit } from '../lib/organization-image-ref';
import OsNavigation from './OsNavigation';
import { useEffect, useState, type FormEvent } from 'react';
import type { BrochureOrganization } from '../lib/event-brochure';
import type { CatalogEntry, OrganizationKind } from '../lib/presentation-organizations';

const blank = { name: '', image: '', description: '', website: '' };
type CatalogForm = BrochureOrganization & { id?: string };

export default function OrganizationCatalog({ kind }: { kind: OrganizationKind }) {
  const module = kind === 'partner' ? 'partners' : 'sponsors';
  const label = kind === 'partner' ? 'Partners' : 'Sponsors';
  const endpoint = `/api/bonaire/${module}`;
  const [entries, setEntries] = useState<CatalogEntry[]>([]);
  const [form, setForm] = useState<CatalogForm>(blank);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setEntries(data.entries);
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [endpoint]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let image = form.image;
      if (imageFile) {
        if (imageFile.size > organizationUploadLimit) throw new Error('La imagen puede pesar hasta 4 MB.');
        const body = new FormData();
        body.append('image', imageFile);
        const upload = await fetch('/api/bonaire/organization-images', { method: 'POST', body });
        const data = await upload.json();
        if (!upload.ok) throw new Error(data.error);
        image = data.image;
        setForm(current => ({ ...current, image }));
        setImageFile(null);
      }
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, image }),
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error);
      setEntries(current => [...current.filter(entry => entry.id !== saved.id), saved]
        .sort((a, b) => a.name.localeCompare(b.name, 'es')));
      setForm(blank);
      setNotice('Entrada guardada en el catálogo.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar la entrada.');
    } finally {
      setBusy(false);
    }
  }

  return <main>
    <header><a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a></header>
    <OsNavigation active={module} />
    <section className="hero"><h1>{label}</h1></section>
    <form className="brochure-form" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>{form.id ? 'Editar entrada' : 'Agregar entrada'}</legend>
        <label>Nombre<input required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label>{form.image ? 'Reemplazar imagen' : 'Subir imagen'}
          <input key={form.image || form.id || 'new'} required={!form.image} type="file" accept="image/png,image/jpeg,image/webp,image/avif"
            onChange={event => setImageFile(event.target.files?.[0] ?? null)} />
        </label>
        {form.image && <p className="muted">{organizationImageId(form.image) ? 'Imagen guardada en Drive.' : 'Subí una imagen a Drive para incluirla en enlaces públicos.'}</p>}
        {kind === 'partner' && <>
          <label>Descripción (opcional)<textarea rows={3} maxLength={1200} value={form.description ?? ''}
            onChange={event => setForm({ ...form, description: event.target.value })} /></label>
          <label>Website (opcional)<input type="url" maxLength={750} value={form.website ?? ''}
            onChange={event => setForm({ ...form, website: event.target.value })} /></label>
        </>}
        <div className="brochure-actions">
          <button className="primary">Guardar</button>
          {form.id && <button className="ghost" type="button" onClick={() => { setForm(blank); setImageFile(null); }}>Cancelar</button>}
        </div>
      </fieldset>
    </form>
    {error && <p className="notice" role="alert">{error}</p>}
    <p className="muted" role="status">{busy ? 'Trabajando con Drive…' : notice}</p>
    <section>
      <h2>{label} guardados</h2>
      {entries.map(entry => <div className="file" key={entry.id}>
        {entry.name}
        <span><button className="ghost" type="button" disabled={busy} onClick={() => { setForm(entry); setImageFile(null); }}>Editar</button></span>
      </div>)}
    </section>
  </main>;
}
