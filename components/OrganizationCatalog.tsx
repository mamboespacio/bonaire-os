'use client';

import OsNavigation from './OsNavigation';
import { useEffect, useState, type FormEvent } from 'react';
import type { BrochureOrganization } from '../lib/event-brochure';
import type { CatalogEntry, OrganizationKind } from '../lib/presentation-organizations';

const endpoint = '/api/bonaire/organizations';
const blank = { name: '', image: '', description: '', website: '' };
type CatalogForm = BrochureOrganization & { kind: OrganizationKind; id?: string };

export default function OrganizationCatalog() {
  const [entries, setEntries] = useState<CatalogEntry[]>([]);
  const [form, setForm] = useState<CatalogForm>({ ...blank, kind: 'sponsor' });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error);
      setEntries(current => [...current.filter(entry => entry.id !== saved.id), saved]
        .sort((a, b) => a.name.localeCompare(b.name, 'es')));
      setForm({ ...blank, kind: form.kind });
      setNotice('Entrada guardada en el catálogo.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar la entrada.');
    } finally {
      setBusy(false);
    }
  }

  return <main>
    <header><a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a></header>
    <OsNavigation active="organizations" />
    <section className="hero"><h1>Sponsors y Partners</h1></section>
    <form className="brochure-form" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>{form.id ? 'Editar entrada' : 'Agregar entrada'}</legend>
        <label>Tipo
          <select disabled={Boolean(form.id)} value={form.kind}
            onChange={event => setForm({ ...form, kind: event.target.value as OrganizationKind })}>
            <option value="sponsor">Sponsor</option><option value="partner">Partner</option>
          </select>
        </label>
        <label>Nombre<input required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label>URL de la imagen<input required type="url" maxLength={750} value={form.image} onChange={event => setForm({ ...form, image: event.target.value })} /></label>
        {form.kind === 'partner' && <>
          <label>Descripción<textarea required rows={3} maxLength={1200} value={form.description ?? ''}
            onChange={event => setForm({ ...form, description: event.target.value })} /></label>
          <label>Website (opcional)<input type="url" maxLength={750} value={form.website ?? ''}
            onChange={event => setForm({ ...form, website: event.target.value })} /></label>
        </>}
        <div className="brochure-actions">
          <button className="primary">Guardar</button>
          {form.id && <button className="ghost" type="button" onClick={() => setForm({ ...blank, kind: form.kind })}>Cancelar</button>}
        </div>
      </fieldset>
    </form>
    {error && <p className="notice" role="alert">{error}</p>}
    <p className="muted" role="status">{busy ? 'Trabajando con Drive…' : notice}</p>
    {(['sponsor', 'partner'] as const).map(kind => <section key={kind}>
      <h2>{kind === 'partner' ? 'Partners' : 'Sponsors'}</h2>
      {entries.filter(entry => entry.kind === kind).map(entry => <div className="file" key={entry.id}>
        {entry.name}
        <span><button className="ghost" type="button" disabled={busy} onClick={() => setForm(entry)}>Editar</button></span>
      </div>)}
    </section>)}
  </main>;
}
