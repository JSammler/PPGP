import { memo, useMemo, useState, type ReactNode } from 'react';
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

/** Środki powiatów i województw w układzie rysunku: do znaczników i strzałek. */
const SRODKI = new Map<string, [number, number]>();
{
  const woj = new Map<string, [number, number, number]>();
  for (const f of feature(topo, topo.objects.powiaty).features) {
    const g = f.geometry;
    const r = (g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0]?.[0] : undefined)?.map((p) => pkt(p).split(' ').map(Number) as [number, number]);
    if (!r?.length) continue;
    const [xs, ys] = [r.map((p) => p[0]), r.map((p) => p[1])];
    const s: [number, number] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    SRODKI.set(f.properties.t, s);
    const w = woj.get(f.properties.t.slice(0, 2)) ?? [0, 0, 0];
    woj.set(f.properties.t.slice(0, 2), [w[0] + s[0], w[1] + s[1], w[2] + 1]);
  }
  for (const [id, [x, y, n]] of woj) SRODKI.set(id, [x / n, y / n]);
}
/** Środek miejsca: powiatu, a gdy go nie ma na mapie, jego województwa. */
export const srodek = (id: string): [number, number] => SRODKI.get(id) ?? SRODKI.get(id.slice(0, 4)) ?? SRODKI.get(id.slice(0, 2)) ?? [229, 217];

interface MapaProps {
  jednostki: readonly { id: string; nazwa: string }[];
  kolor: (i: number) => string; opis: (i: number) => { tytul: string; wiersze: readonly (readonly [string, string])[] };
  wybrana?: string | null; wybierz?: (id: string) => void; nazwa: string; mala?: boolean; /** Znaczniki rysowane na wierzchu. */ nakladka?: ReactNode;
}
const Ksztalty = memo(function Ksztalty({ jednostki, kolory }: { jednostki: MapaProps['jednostki']; kolory: string }) {
  const k = kolory.split(';');
  return <>{jednostki.map((j, i) => (KSZTALTY.has(j.id) ? <path key={j.id} data-i={i} d={KSZTALTY.get(j.id)} fill={k[i]} className="powiat" /> : null))}</>;
});
export function Mapa({ jednostki, kolor, opis, wybrana, wybierz, nazwa, mala, nakladka }: MapaProps) {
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
      {nakladka}
    </svg>
    {o && <div className="odczyt" style={{ left: Math.max(0, nad.x + (nad.x > 260 ? -210 : 16)), top: nad.y + 12 }}><b>{o.tytul}</b>{o.wiersze.map(([a, b]) => <div key={a}><strong>{b}</strong> {a}</div>)}</div>}
  </div>;
}
/** Odcienie jednego koloru: od jasnego (mało) do ciemnego (dużo). Czytelne też bez rozróżniania barw. */
export const odcien = (x: number): string => `color-mix(in oklab, var(--skala-do) ${Math.round(100 * Math.max(0, Math.min(1, x)))}%, var(--skala-od))`;
export function Skala({ od, do: d }: { od: string; do: string }) { return <div className="skala"><span>{od}</span><i /><span>{d}</span></div>; }
