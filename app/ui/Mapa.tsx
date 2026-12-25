import { memo, useMemo, useState } from 'react';
import { feature, mesh } from 'topojson-client';
import topo from 'virtual:mapa';

const SKALA = 74;
const pkt = ([x, y]: readonly number[]): string => `${((x! - 14.12) * SKALA * 0.6157).toFixed(1)} ${((54.85 - y!) * SKALA).toFixed(1)}`;
const ring = (r: readonly (readonly number[])[]): string => `M${r.map(pkt).join('L')}Z`;
const KSZTALTY = new Map(feature(topo, topo.objects.powiaty).features.map((f) => {
  const g = f.geometry;
  return [f.properties.t, g.type === 'Polygon' ? g.coordinates.map(ring).join('') : g.type === 'MultiPolygon' ? g.coordinates.flat().map(ring).join('') : ''] as const;
}));
const granice = (rozne: (a: string, b: string) => boolean): string => mesh(topo, topo.objects.powiaty, (a, b) => a === b || rozne((a as unknown as { properties: { t: string } }).properties.t, (b as unknown as { properties: { t: string } }).properties.t)).coordinates.map((l) => `M${l.map(pkt).join('L')}`).join('');
const WOJEWODZTWA = granice((a, b) => a.slice(0, 2) !== b.slice(0, 2));

export interface MapaProps {
  jednostki: readonly { id: string; nazwa: string }[];
  kolor: (i: number) => string; opis: (i: number) => { tytul: string; wiersze: readonly (readonly [string, string])[] };
  wybrana?: string | null; wybierz?: (id: string) => void; nazwa: string; mala?: boolean;
}
const Ksztalty = memo(function Ksztalty({ jednostki, kolory }: { jednostki: MapaProps['jednostki']; kolory: string }) {
  const k = kolory.split(';');
  return <>{jednostki.map((j, i) => (KSZTALTY.has(j.id) ? <path key={j.id} data-i={i} d={KSZTALTY.get(j.id)} fill={k[i]} className="powiat" /> : null))}</>;
});
export function Mapa({ jednostki, kolor, opis, wybrana, wybierz, nazwa, mala }: MapaProps) {
  const [nad, ustaw] = useState<{ i: number; x: number; y: number } | null>(null);
  const kolory = useMemo(() => jednostki.map((_, i) => kolor(i)).join(';'), [jednostki, kolor]);
  const o = nad && opis(nad.i);
  const w = wybrana && KSZTALTY.get(wybrana);
  return <div className={`mapa${mala ? ' mala' : ''}`}>
    <svg viewBox="-4 -4 466 442" role="img" aria-label={nazwa}
      onPointerMove={(e) => { const i = (e.target as SVGElement).dataset?.['i']; const r = e.currentTarget.parentElement!.getBoundingClientRect(); ustaw(i === undefined ? null : { i: Number(i), x: e.clientX - r.left, y: e.clientY - r.top }); }} onPointerLeave={() => ustaw(null)}
      onClick={(e) => { const i = (e.target as SVGElement).dataset?.['i']; if (i !== undefined) wybierz?.(jednostki[Number(i)]!.id); }}>
      <Ksztalty jednostki={jednostki} kolory={kolory} />
      <path d={WOJEWODZTWA} className="wojewodztwa" />
      {nad && <path d={KSZTALTY.get(jednostki[nad.i]!.id)} className="nad" />}
      {w && <path d={w} className="wybrana" />}
    </svg>
    {o && <div className="odczyt" style={{ left: Math.max(0, nad.x + (nad.x > 260 ? -210 : 16)), top: nad.y + 12 }}><b>{o.tytul}</b>{o.wiersze.map(([a, b]) => <div key={a}><strong>{b}</strong> {a}</div>)}</div>}
  </div>;
}
/** Odcienie jednego koloru: od jasnego (mało) do ciemnego (dużo). Czytelne też bez rozróżniania barw. */
export const odcien = (x: number): string => `color-mix(in oklab, var(--skala-do) ${Math.round(100 * Math.max(0, Math.min(1, x)))}%, var(--skala-od))`;
export function Skala({ od, do: d }: { od: string; do: string }) { return <div className="skala"><span>{od}</span><i /><span>{d}</span></div>; }
