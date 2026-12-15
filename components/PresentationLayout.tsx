import { brochureDetails, validBrochureCapacity, type EventBrochure } from '../lib/event-brochure';
import { originalImage } from '../lib/website/content';

export default function PresentationLayout({ content, standalone }: { content: EventBrochure; standalone: boolean }) {
  const title = content.title.trim() || (standalone ? 'Título de la presentación' : 'Nombre del evento');
  const details = brochureDetails.filter(field => content[field.key].trim());
  const hasDetails = details.length > 0 || content.program.trim() || content.contact.trim();

  return <article className="brochure-sheet" aria-label="Vista previa del brochure">
    <section className="bonaire-index-cover brochure-hero">
      <div className="hero-image">
        <img src={originalImage('hero')} alt="" />
        <div className="hero-overlay">
          <div>
            <div className="hero-wordmark"><img src="/bonaire-logo.svg" alt="Bonaire" /></div>
            <div className="hero-event-caption">
              <h2>{title}</h2>
              {content.city.trim() && <span>{content.city}</span>}
            </div>
          </div>
        </div>
      </div>
    </section>
    {content.description.trim() && <section className="brochure-intro">
      <p>{content.description}</p>
    </section>}
    {hasDetails && <section className="brochure-information">
      {details.length > 0 && <dl className="brochure-meta">
        {details.map(({ key, label }) => <div key={key}>
          <dt>{label}</dt>
          <dd>{key === 'capacity' && validBrochureCapacity(content.capacity)
            ? Number(content.capacity).toLocaleString('es-AR') : content[key]}</dd>
        </div>)}
      </dl>}
      {content.program.trim() && <section>
        <h3>{standalone ? 'Detalles' : 'Programación'}</h3>
        <p>{content.program}</p>
      </section>}
      {content.contact.trim() && <section>
        <h3>Contacto</h3>
        <p>{content.contact}</p>
      </section>}
    </section>}
    <div className="brochure-end"><img src="/bonaire-logo.svg" alt="" /></div>
  </article>;
}
