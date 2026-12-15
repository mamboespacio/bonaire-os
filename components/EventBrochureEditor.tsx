'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { brochureDetails, brochureFields, capacityError, capacityPattern, validBrochureCapacity, type EventBrochure } from '../lib/event-brochure';

type EditorData = { content: EventBrochure; revision: string | null };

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

  const content = state?.content;
  const validCapacity = validBrochureCapacity(content?.capacity ?? '');
  const complete = Boolean(content?.title.trim() && (standalone || content?.description.trim()) && validCapacity);
  const details = content ? brochureDetails.filter(field => content[field.key].trim()) : [];

  function printBrochure() {
    if (!content) return;
    const previousTitle = document.title;
    document.title = `Bonaire - ${content.title}`;
    window.addEventListener('afterprint', () => { document.title = previousTitle; }, { once: true });
    window.print();
  }

  return <main className="event-brochure">
    <header className="brochure-header">
      <a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a>
      <a href={standalone ? "/os/presentations" : "/os/events"}>← {standalone ? "Presentaciones" : "Eventos"}</a>
    </header>
    <h1 className="brochure-page-title">{standalone ? "Editar presentación" : "Brochure del evento"}</h1>
    {error && <p className="notice brochure-message" role="alert">{error}</p>}
    <p className="muted brochure-message" role="status">{busy ? 'Trabajando con Drive…' : notice}</p>
    {state && content && <div className="brochure-workspace">
      <form className="brochure-form" onSubmit={save}>
        <fieldset disabled={busy}>
          {brochureFields.map(field => {
            const attrs = {
              value: content[field.key],
              maxLength: field.max,
              ...(field.key === 'capacity' && { inputMode: 'numeric' as const, pattern: capacityPattern }),
              required: 'required' in field && (!standalone || field.key === 'title'),
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                setState({ ...state, content: { ...content, [field.key]: event.target.value } });
                setDirty(true);
                setNotice('');
              },
            };
            const label = standalone && field.key === "program" ? "Detalles" : field.label;
            return <label key={field.key}>{label}
              {'rows' in field ? <textarea {...attrs} rows={field.rows} /> : <input {...attrs} />}
              {field.key === 'capacity' && !validCapacity && <span className="muted">{capacityError}</span>}
            </label>;
          })}
          <div className="brochure-actions">
            <button className="primary" type="submit" disabled={!complete || !dirty}>Guardar</button>
            <button className="ghost" type="button" disabled={!complete} onClick={printBrochure}>Exportar PDF</button>
          </div>
          <p className="muted">Para exportar, elegí «Guardar como PDF» en el menú de impresión.</p>
        </fieldset>
      </form>
      <article className="brochure-sheet" aria-label="Vista previa del brochure">
        <img className="brochure-mark" src="/bonaire-logo.svg" alt="Bonaire" />
        <h2>{content.title.trim() || (standalone ? 'Título de la presentación' : 'Nombre del evento')}</h2>
        {details.length > 0 && <dl className="brochure-meta">
          {details.map(field => <div key={field.key}>
            <dt>{field.label}</dt>
            <dd>{field.key === 'capacity' && validCapacity ? Number(content.capacity).toLocaleString('es-AR') : content[field.key]}</dd>
          </div>)}
        </dl>}
        <img className="brochure-cover" src="/assets/hero-bg.jpg" alt="" />
        {content.description.trim() && <p className="brochure-description">{content.description}</p>}
        {content.program.trim() && <section><h3>{standalone ? "Detalles" : "Programación"}</h3><p>{content.program}</p></section>}
        {content.contact.trim() && <section><h3>Contacto</h3><p>{content.contact}</p></section>}
      </article>
    </div>}
  </main>;
}
