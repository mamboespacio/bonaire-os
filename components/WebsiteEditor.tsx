'use client';

import { useEffect, useState } from 'react';
import {
  initialContent, locales, mediaPath, orderedCopyKeys, originalImage, slots,
  type Locale, type Slot, type WebsiteContent,
} from '../lib/website/content';

type PhotoEntry = { id: string; name: string; folder: boolean };
type PhotoPage = { entries: PhotoEntry[]; nextPage?: string };
type EditorData = { content: WebsiteContent; revision: string | null; publishedAt: string | null };

const imageLabels: Record<Slot, string> = {
  hero: 'Portada',
  artweekCrowd: 'Artweek · Público',
  artweekLive: 'Artweek · Música en vivo',
  artweekAtmosphere: 'Artweek · Atmósfera',
};

const groups = [
  { label: 'Menú', keys: /^nav/ },
  { label: 'Portada e introducción', keys: /^(hero|intro)/ },
  { label: 'Artweek', keys: /^(artweek|coprod)/ },
  { label: 'Por qué Bonaire', keys: /^(why|trusted)/ },
  { label: 'Comunidad', keys: /^community/ },
  { label: 'Sponsors', keys: /^(sponsor|tier)/ },
  { label: 'Archivo', keys: /^(archive|back|video)/ },
];

async function websiteApi<T>(suffix = '', body?: object): Promise<T> {
  const result = await fetch('/api/website' + suffix, {
    cache: 'no-store',
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bonaire-Website': '1' },
      body: JSON.stringify(body),
    }),
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || 'Website no está disponible.');
  return data as T;
}

export default function WebsiteEditor() {
  const [state, setState] = useState<EditorData | null>(null);
  const [locale, setLocale] = useState<Locale>('es');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [picker, setPicker] = useState<Slot | null>(null);
  const [trail, setTrail] = useState<PhotoEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoPage | null>(null);
  const [candidate, setCandidate] = useState<PhotoEntry | null>(null);
  const [candidateError, setCandidateError] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    websiteApi<EditorData>().then(data => { if (active) setState(data); })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function update(edit: (content: WebsiteContent) => void) {
    setState(previous => {
      if (!previous) return previous;
      const content = structuredClone(previous.content);
      edit(content);
      return { ...previous, content };
    });
    setDirty(true);
    setConfirm(false);
    setNotice('');
  }

  async function run(action: () => Promise<void>) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ocurrió un error en Website.');
    } finally {
      setBusy(false);
    }
  }

  async function browse(slot: Slot, path: PhotoEntry[], page?: string) {
    const params = new URLSearchParams({ mode: 'photos' });
    const folder = path.at(-1);
    if (folder) params.set('folder', folder.id);
    if (page) params.set('page', page);
    await run(async () => {
      const data = await websiteApi<PhotoPage>('?' + params);
      setPicker(slot);
      if (!page) setCandidate(null);
      setTrail(path);
      setPhotos(previous => page && previous ? { ...data, entries: [...previous.entries, ...data.entries] } : data);
    });
  }

  function inspectPhoto(entry: PhotoEntry) {
    setCandidate(entry);
    setCandidateError(false);
  }

  async function selectPhoto(slot: Slot, id: string) {
    await run(async () => {
      const { asset } = await websiteApi<{ asset: string }>('', { action: 'optimize', id });
      update(content => { content.images[slot].asset = asset; });
      setPicker(null);
      setNotice('Foto optimizada. Guardá el borrador para verla en la landing de prueba.');
    });
  }

  async function save() {
    if (!state) return;
    await run(async () => {
      const { revision } = await websiteApi<{ revision: string }>('', { action: 'save', revision: state.revision, content: state.content });
      setState({ ...state, revision });
      setDirty(false);
      setNotice('Borrador guardado.');
    });
  }

  async function publish() {
    if (!state?.revision || dirty) return;
    setConfirm(false);
    await run(async () => {
      const { publishedAt } = await websiteApi<{ publishedAt: string }>('', { action: 'publish', revision: state.revision });
      setState({ ...state, publishedAt });
      setNotice('Landing publicada.');
    });
  }

  return <main className="website-editor">
    <header><a className="brand brand-link" href="/os">BONAIRE<span> OS.</span></a></header>
    <nav aria-label="Módulos"><a href="/os/events">Eventos</a><a href="/os/beverages">Bebidas</a><a href="/os/website" className="active" aria-current="page">Website</a></nav>
    <section className="hero">
      <h1>Website</h1>
      <p>Homepage · Textos y fotos en español e inglés.</p>
    </section>
    {error && <p className="notice" role="alert">{error}</p>}
    <p className="muted" role="status">{busy ? 'Trabajando con Google Drive…' : notice}</p>
    {state && <>
      <div className="website-actions">
        <button className="primary" disabled={busy || (!dirty && !!state.revision)} onClick={save}>Guardar borrador</button>
        {state.revision && <a className="ghost" href="/api/website/preview" target="_blank" rel="noreferrer">Vista previa del borrador ↗</a>}
        <button className="ghost" disabled={busy || dirty || !state.revision} onClick={() => setConfirm(true)}>Publicar</button>
      </div>
      <p className="muted">{dirty ? 'Cambios sin guardar. ' : ''}{state.publishedAt ? `Última publicación: ${new Date(state.publishedAt).toLocaleString('es-AR')}` : 'La landing usa el contenido original.'}</p>
      {confirm && <div className="notice">
        <p>El borrador guardado reemplazará el contenido de la landing pública.</p>
        <div className="website-actions">
          <button className="primary" disabled={busy} onClick={publish}>Confirmar publicación</button>
          <button className="ghost" onClick={() => setConfirm(false)}>Cancelar</button>
        </div>
      </div>}
      <fieldset disabled={busy}>
        <label className="website-language">Idioma de edición
          <select value={locale} onChange={event => setLocale(event.target.value as Locale)}>
            {locales.map(language => <option key={language} value={language}>{language === 'es' ? 'Español' : 'English'}</option>)}
          </select>
        </label>
        <h2>Fotografías</h2>
        <div className="website-photos">
          {slots.map(slot => {
            const image = state.content.images[slot];
            return <section key={slot} className="panel">
              <h3>{imageLabels[slot]}</h3>
              <img loading="lazy" src={image.asset ? mediaPath(image.asset, 480, true) : originalImage(slot)} alt={image.alt[locale]} />
              <label>Texto alternativo
                <input value={image.alt[locale]} maxLength={200} onChange={event => update(content => { content.images[slot].alt[locale] = event.target.value; })} />
              </label>
              <div className="website-actions">
                <button className="ghost" onClick={() => browse(slot, [])}>Elegir de Drive</button>
                {image.asset && <button className="ghost" onClick={() => update(content => { content.images[slot].asset = null; })}>Restaurar foto original</button>}
              </div>
              {picker === slot && photos && <section className="website-picker" aria-label="Fotos de Google Drive">
                <div className="website-actions">
                  {trail.length > 0 && <button className="ghost" onClick={() => browse(slot, trail.slice(0, -1))}>← Volver</button>}
                  <button className="ghost" onClick={() => setPicker(null)}>Cerrar selector</button>
                </div>
                <p className="muted">{trail.map(entry => entry.name).join(' / ') || 'Sandbox'}</p>
                {!photos.entries.length && <p>No hay fotos compatibles en esta carpeta.</p>}
                <ul>{photos.entries.map(entry => <li key={entry.id}>
                  <button className="ghost" onClick={() => entry.folder ? browse(slot, [...trail, entry]) : inspectPhoto(entry)}>
                    {entry.folder ? 'Carpeta · ' : 'Foto · '}{entry.name}
                  </button>
                </li>)}</ul>
                {candidate && <div>
                  <p>{candidate.name}</p>
                  {candidateError ? <p role="alert">No se pudo mostrar la foto.</p> :
                    <img key={candidate.id} src={`/api/website?mode=thumbnail&photo=${encodeURIComponent(candidate.id)}`}
                      alt={`Vista previa de ${candidate.name}`} onError={() => setCandidateError(true)} />}
                  <button className="primary" disabled={candidateError} onClick={() => selectPhoto(slot, candidate.id)}>Usar esta foto</button>
                </div>}
                {photos.nextPage && <button className="ghost" onClick={() => browse(slot, trail, photos.nextPage)}>Cargar más</button>}
              </section>}
            </section>;
          })}
        </div>
        <h2>Textos</h2>
        {groups.map(group => <details className="panel website-copy" key={group.label}>
          <summary>{group.label}</summary>
          {orderedCopyKeys().filter(key => group.keys.test(key)).map(key => <label key={key}>
            {initialContent.copy.es[key].length > 85 ? initialContent.copy.es[key].slice(0, 82) + '…' : initialContent.copy.es[key]}
            <textarea rows={initialContent.copy[locale][key].length > 100 ? 4 : 2} maxLength={1500}
              value={state.content.copy[locale][key]} onChange={event => update(content => { content.copy[locale][key] = event.target.value; })} />
          </label>)}
        </details>)}
      </fieldset>
    </>}
  </main>;
}
