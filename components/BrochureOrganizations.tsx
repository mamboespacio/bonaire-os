import { brochureOrganizationLimit, type BrochureOrganization } from '../lib/event-brochure';
import type { CatalogEntry } from '../lib/presentation-organizations';

type Props = {
  label: string;
  options: CatalogEntry[];
  selected: string[];
  legacy?: BrochureOrganization[];
  onChange: (selected: string[]) => void;
  onRemoveLegacy?: (index: number) => void;
};

export default function BrochureOrganizations({ label, options, selected, legacy = [], onChange, onRemoveLegacy }: Props) {
  const atLimit = selected.length + legacy.length >= brochureOrganizationLimit;
  const missing = selected.filter(id => !options.some(entry => entry.id === id));

  return <fieldset className="brochure-sections brochure-organizations">
    <legend>{label}</legend>
    {!options.length && !legacy.length && !missing.length && <p className="muted">Todavía no hay entradas disponibles.</p>}
    {options.map(({ id, name }) => <label className="check" key={id}>
      <input type="checkbox" checked={selected.includes(id)} disabled={atLimit && !selected.includes(id)}
        onChange={event => onChange(event.target.checked ? [...selected, id] : selected.filter(value => value !== id))} />{name}
    </label>)}
    {legacy.map((entry, index) => <label className="check" key={index}>
      <input type="checkbox" checked onChange={() => onRemoveLegacy?.(index)} />{entry.name} (guardado en esta presentación)
    </label>)}
    {missing.map(id => <label className="check" key={id}>
      <input type="checkbox" checked onChange={() => onChange(selected.filter(value => value !== id))} />Entrada seleccionada sin datos disponibles
    </label>)}
  </fieldset>;
}
