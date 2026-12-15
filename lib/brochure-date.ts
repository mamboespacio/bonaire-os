const months = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function dateParts(value: string) {
  const numeric = value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
  const parts = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(numeric);
  const named = /^(\d{1,2}) de ([a-z]+)(?: de)? (\d{4})$/i.exec(value);
  const match = parts ?? named;
  if (!match) return null;
  const [, day, rawMonth, year] = match;
  const month = parts ? Number(rawMonth) : months.findIndex(name => name.toLowerCase() === rawMonth.toLowerCase()) + 1;
  const date = new Date(Date.UTC(Number(year), month - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== Number(day)) return null;
  return { day, month, year };
}

export function datePickerValue(value: string) {
  const parts = dateParts(value);
  return parts ? `${parts.year}-${String(parts.month).padStart(2, '0')}-${parts.day.padStart(2, '0')}` : '';
}

export function formatHeroDate(value: string) {
  const parts = dateParts(value);
  return parts ? `${Number(parts.day)} de ${months[parts.month - 1]} ${parts.year}` : value;
}
