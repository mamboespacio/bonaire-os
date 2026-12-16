'use client';

import { useEffect, useState } from 'react';

export default function PresentationSharing({ path, revision, dirty }: { path: string; revision: string; dirty: boolean }) {
  const endpoint = path + '/share';
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setLink(data.link);
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [endpoint]);

  async function change(action: 'publish' | 'revoke') {
    if (action === 'publish' && !window.confirm('Cualquiera que tenga el enlace podrá ver esta versión. ¿Publicar?')) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, revision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setLink(data.link);
      setNotice(action === 'publish' ? 'Enlace público actualizado.' : 'Enlace desactivado.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo actualizar el enlace.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(new URL(link, window.location.origin).href);
      setNotice('Enlace copiado.');
    } catch {
      setNotice('Abrí el enlace público para copiarlo desde la barra de direcciones.');
    }
  }

  return <fieldset className="brochure-sections">
    <legend>Enlace público</legend>
    {link && <div className="brochure-actions">
      <a href={link} target="_blank" rel="noreferrer">Abrir enlace público ↗</a>
      <button className="ghost" type="button" disabled={busy} onClick={copyLink}>Copiar enlace</button>
    </div>}
    {dirty && <p className="muted">Guardá tus cambios antes de publicarlos.</p>}
    <div className="brochure-actions">
      <button className="ghost" type="button" disabled={busy || dirty} onClick={() => change('publish')}>
        {link ? 'Actualizar versión pública' : 'Publicar enlace'}
      </button>
      {link && <button className="ghost" type="button" disabled={busy} onClick={() => change('revoke')}>Desactivar enlace</button>}
    </div>
    {error && <p className="notice" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </fieldset>;
}
