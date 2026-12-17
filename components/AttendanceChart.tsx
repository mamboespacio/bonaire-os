'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// Only compare attendance explicitly recorded in the historical editions sheet.
export default function AttendanceChart({editions}: {editions: unknown[][]}) {
  const data = editions.slice(1).flatMap(row => {
    const count = Number(row[1]);
    return row[0] && Number.isFinite(count) && count > 0 ? [{ edition: String(row[0]), asistentes: count }] : [];
  });
  if (data.length < 2) return null;
  return <section className="chart-card" aria-label="Asistencia registrada por edición">
    <h2 className="!mt-0">Asistencia registrada</h2>
    <p className="muted">Ediciones con asistencia registrada en la planilla histórica.</p>
    <div className="overflow-x-auto">
      <div style={{height: 248, minWidth: Math.max(300, data.length * 75)}}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{top:10, right:10, left:0, bottom:65}}>
            <CartesianGrid stroke="#e1dfd5" vertical={false}/>
            <XAxis dataKey="edition" tick={{fontSize:11}} interval={0} angle={-30} textAnchor="end" height={45} tickLine={false}/>
            <YAxis allowDecimals={false} width={44} tick={{fontSize:11}} axisLine={false} tickLine={false}/>
            <Tooltip formatter={(value) => [Number(value).toLocaleString('es-AR'), 'Asistentes']} cursor={{fill:'#f3f0e7'}}/>
            <Bar dataKey="asistentes" fill="#e6b723" radius={[4,4,0,0]} maxBarSize={38}/>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <details className="text-xs text-muted-foreground">
      <summary>Ver valores</summary>
      <ul className="mt-2 space-y-1">{data.map(({edition, asistentes}, i) => <li key={i}>{edition}: {asistentes.toLocaleString('es-AR')}</li>)}</ul>
    </details>
  </section>;
}
