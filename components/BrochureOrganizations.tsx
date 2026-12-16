import { brochureOrganizationLimit, type BrochureOrganization } from '../lib/event-brochure';

type Props = {
  partners?: boolean;
  entries: BrochureOrganization[];
  onChange: (entries: BrochureOrganization[]) => void;
};

export default function BrochureOrganizations({ partners = false, entries, onChange }: Props) {
  const label = partners ? 'Partners' : 'Sponsors';
  const itemLabel = partners ? 'partner' : 'sponsor';

  function edit(index: number, values: Partial<BrochureOrganization>) {
    onChange(entries.map((entry, position) => position === index ? { ...entry, ...values } : entry));
  }

  return <fieldset className="brochure-sections brochure-organizations">
    <legend>{label}</legend>
    {entries.map((entry, index) => <fieldset className="brochure-organization" key={index}>
      <legend>{partners ? 'Partner' : 'Sponsor'} {index + 1}</legend>
      <label>Nombre
        <input required maxLength={120} value={entry.name} onChange={event => edit(index, { name: event.target.value })} />
      </label>
      <label>URL de la imagen
        <input required type="url" maxLength={750} placeholder="https://" value={entry.image}
          onChange={event => edit(index, { image: event.target.value })} />
      </label>
      {partners && <>
        <label>Descripción
          <textarea required maxLength={1200} rows={3} value={entry.description ?? ''}
            onChange={event => edit(index, { description: event.target.value })} />
        </label>
        <label>Website (opcional)
          <input type="url" maxLength={750} placeholder="https://" value={entry.website ?? ''}
            onChange={event => edit(index, { website: event.target.value })} />
        </label>
      </>}
      <button className="ghost" type="button" onClick={() => onChange(entries.filter((_, position) => position !== index))}>
        Quitar {itemLabel}
      </button>
    </fieldset>)}
    <button className="ghost" type="button" disabled={entries.length >= brochureOrganizationLimit}
      onClick={() => onChange([...entries, { name: '', image: '' }])}>Agregar {itemLabel}</button>
  </fieldset>;
}
