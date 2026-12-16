'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

type Presentation = { id: string; name: string };

export default function Presentations() {
  const router = useRouter();
  const [presentations, setPresentations] = useState<Presentation[]>();
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/bonaire/presentations', { cache: 'no-store', signal: request.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setPresentations(data.presentations);
      })
      .catch(reason => {
        if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudo cargar la lista.');
      });
    return () => request.abort();
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || creating) return;
    setError('');
    setCreating(true);
    try {
      const response = await fetch('/api/bonaire/presentations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: title }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      router.push(`/os/presentations/${encodeURIComponent(data.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo crear la presentación.');
      setCreating(false);
    }
  }

  return <main>
    <header><a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a></header>
    <nav aria-label="Módulos">
      <a href="/os/events">Eventos</a><a href="/os/presentations" className="active" aria-current="page">Presentaciones</a><a href="/os/website">Website</a>
    </nav>
    <section className="hero"><h1>Presentaciones</h1><a href="/os/presentations/catalog">Administrar Sponsors y Partners ↗</a></section>
    <form onSubmit={create}>
      <label>Título de la presentación<input required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <button className="primary" disabled={creating || !title.trim()}>{creating ? 'Creando…' : 'Crear presentación'}</button>
    </form>
    {error && <p className="notice" role="alert">{error}</p>}
    {presentations ? <section>
      <h2>Presentaciones guardadas</h2>
      {presentations.length ? <div className="eventgrid">
        {presentations.map(({ id, name }) => <a key={id} className="file" href={`/os/presentations/${encodeURIComponent(id)}`}>{name}<span>↗</span></a>)}
      </div> : <p className="muted">Todavía no hay presentaciones.</p>}
    </section> : !error && <p className="muted" role="status">Cargando…</p>}
  </main>;
}
