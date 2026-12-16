'use client';

import type { CatalogEntry } from '../lib/presentation-organizations';
import BrochureOrganizations from './BrochureOrganizations';
import PresentationSharing from './PresentationSharing';
import { datePickerValue } from '../lib/brochure-date';
import { useEffect, useState, type FormEvent } from 'react';
import { brochureFields, capacityError, capacityPattern, validBrochureCapacity, type BrochureSections, type EventBrochure } from '../lib/event-brochure';

type EditorData = { content: EventBrochure; revision: string | null; slug?: string | null };

async function brochureApi(path: string, state?: EditorData): Promise<EditorData> {
  const response = await fetch(path, {
    cache: 'no-store',
    ...(state && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'No se pudo abrir el brochure.');
  return result;
}

export default function EventBrochureEditor({ id, standalone = false }: { id: string; standalone?: boolean }) {
  const path = `/api/bonaire/${standalone ? 'presentations' : 'brochure'}/${encodeURIComponent(id)}`;
  const [state, setState] = useState<EditorData>();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadCatalog() {
      try {
        const entries = await Promise.all(['sponsors', 'partners'].map(async module => {
          const response = await fetch(`/api/bonaire/${module}`, { signal: controller.signal, cache: 'no-store' });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          return data.entries as CatalogEntry[];
        }));
        setCatalog(entries.flat());
        setCatalogError('');
      } catch (error) {
        if (!controller.signal.aborted) setCatalogError(error instanceof Error ? error.message : 'No se pudo abrir el catálogo.');
      }
    }
    void loadCatalog();
    window.addEventListener('focus', loadCatalog);
    return () => {
      controller.abort();
      window.removeEventListener('focus', loadCatalog);
    };
  }, []);

  useEffect(() => {
    let active = true;
    brochureApi(path)
      .then(data => { if (active) setState(data); })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [path]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!state || !dirty) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setState(await brochureApi(path, state));
      setDirty(false);
      setNotice(standalone ? 'Presentación guardada en Drive.' : 'Brochure guardado en Drive.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el brochure.');
    } finally {
      setBusy(false);
    }
  }

  function updateContent(fields: Partial<EventBrochure>) {
    setState(current => current && { ...current, content: { ...current.content, ...fields } });
    setDirty(true);
    setNotice('');
  }

  function changeSection(key: keyof BrochureSections, checked: boolean) {
    if (state) updateContent({ sections: { ...state.content.sections, [key]: checked } });
  }

  const content = state?.content;
  const dateValue = datePickerValue(content?.date ?? '');
  const legacyDate = !dateValue && content?.date;
  const validCapacity = validBrochureCapacity(content?.capacity ?? '');
  const documentPath = state?.slug ? `/${state.slug}` : `${path}?format=html`;
  const exportPath = state?.slug ? `/${state.slug}?format=pdf` : `${path}?format=pdf`;
  const complete = Boolean(content?.title.trim() && (standalone || content?.description.trim()) && validCapacity);

  return <main className="event-brochure">
    <header className="brochure-header">
      <a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a>
      <a href={standalone ? "/os/presentations" : "/os/events"}>← {standalone ? "Presentaciones" : "Eventos"}</a>
    </header>
    <h1 className="brochure-page-title">{standalone ? "Editar presentación" : "Brochure del evento"}</h1>
    {error && <p className="notice brochure-message" role="alert">{error}</p>}
    <p className="muted brochure-message" role="status">{busy ? 'Trabajando con Drive…' : notice}</p>
    {state && content && (
      <form className="brochure-form" onSubmit={save}>
        <fieldset disabled={busy}>
          {brochureFields.map(field => {
            if (field.key === 'date') return <div key={field.key}>
              <label>{field.label}
                <input type="date" value={dateValue} onChange={event => updateContent({ date: event.target.value })} />
              </label>
              {legacyDate && <p className="muted">Fecha guardada: {legacyDate}{' '}
                <button className="ghost" type="button" onClick={() => updateContent({ date: '' })}>Quitar fecha</button>
              </p>}
            </div>;
            const attrs = {
              value: content[field.key],
              maxLength: field.max,
              ...(field.key === 'capacity' && { inputMode: 'numeric' as const, pattern: capacityPattern }),
              required: 'required' in field && (!standalone || field.key === 'title'),
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                updateContent({ [field.key]: event.target.value });
              },
            };
            const label = standalone && field.key === "program" ? "Detalles" : field.label;
            return <label key={field.key}>{label}
              {'rows' in field ? <textarea {...attrs} rows={field.rows} /> : <input {...attrs} />}
              {field.key === 'capacity' && !validCapacity && <span className="muted">{capacityError}</span>}
            </label>;
          })}
          <fieldset className="brochure-sections">
            <legend>Secciones de la presentación</legend>
            <label className="check"><input type="checkbox" checked={content.sections.archive}
              onChange={event => changeSection('archive', event.target.checked)} />Archivo</label>
            <label className="check"><input type="checkbox" checked={content.sections.pastEvent}
              onChange={event => changeSection('pastEvent', event.target.checked)} />Evento pasado</label>
            <label className="check"><input type="checkbox" checked={content.sections.sponsors}
              onChange={event => changeSection('sponsors', event.target.checked)} />Mostrar Sponsors</label>
            <label className="check"><input type="checkbox" checked={content.sections.partners}
              onChange={event => changeSection('partners', event.target.checked)} />Mostrar Partners</label>
          </fieldset>
          <p><a href="/os/sponsors" target="_blank" rel="noreferrer">Administrar Sponsors ↗</a> · <a href="/os/partners" target="_blank" rel="noreferrer">Administrar Partners ↗</a></p>
          {catalogError && <p className="notice" role="alert">{catalogError}</p>}
          {catalog && <>
            <BrochureOrganizations label="Sponsors" options={catalog.filter(entry => entry.kind === 'sponsor')}
              selected={content.sponsorIds} legacy={content.sponsors}
              onChange={sponsorIds => updateContent({ sponsorIds })}
              onRemoveLegacy={index => updateContent({ sponsors: content.sponsors.filter((_, position) => position !== index) })} />
            <BrochureOrganizations label="Partners" options={catalog.filter(entry => entry.kind === 'partner')}
              selected={content.partnerIds} legacy={content.partners}
              onChange={partnerIds => updateContent({ partnerIds })}
              onRemoveLegacy={index => updateContent({ partners: content.partners.filter((_, position) => position !== index) })} />
          </>}
          <div className="brochure-actions">
            <button className="primary" type="submit" disabled={!complete || !dirty}>Guardar</button>
            {state.revision && !dirty && !busy && <>
              <a href={documentPath} target="_blank" rel="noreferrer">Abrir versión ↗</a>
              <a href={exportPath} target="_blank" rel="noreferrer">Exportar PDF ↗</a>
            </>}
          </div>
          {dirty && <p className="muted">Guardá los cambios para abrir o exportar esta versión.</p>}
          {standalone && state.revision && <PresentationSharing path={path} revision={state.revision} dirty={dirty} />}
        </fieldset>
      </form>
    )}
  </main>;
}
