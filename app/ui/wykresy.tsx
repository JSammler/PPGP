import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { dziesiate } from './format.ts';

function uzyjSzerokosci(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, ustaw] = useState(640);
  useEffect(() => { const o = new ResizeObserver(([e]) => ustaw(Math.max(280, e!.contentRect.width))); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return [ref, w];
}
export interface Seria { id: string; nazwa: string; kolor: string; punkty: (number | null)[]; gruba?: boolean }

/** Linie w czasie: podpisy na końcach, celownik z odczytem wszystkich serii, tabela pod wykresem. */
export function Linie({ serie, x, wysokosc = 300, opis, prog, f = dziesiate, jednostka = '%', podpisX }: { serie: readonly Seria[]; x: readonly string[]; wysokosc?: number; opis: string; prog?: { y: number; tekst: string }; f?: (x: number) => string; jednostka?: string; podpisX: (x: string) => string }) {
  const [ref, w] = uzyjSzerokosci();
  const [i, ustawI] = useState<number | null>(null);
  const [l, p, g, d] = [34, 86, 10, 24];
  const wart = serie.flatMap((s) => s.punkty.filter((v): v is number => v !== null));
  const maks = Math.max(...wart, prog?.y ?? 0, 1);
  const krok = [1, 2, 5, 10, 20, 25, 50].find((k) => maks / k <= 5) ?? 100;
  const gora = Math.ceil((maks * 1.04) / krok) * krok;
  const sx = (n: number): number => l + ((w - l - p) * n) / Math.max(1, x.length - 1);
  const sy = (v: number): number => g + (wysokosc - g - d) * (1 - v / gora);
  const konce = serie.flatMap((s) => { const v = s.punkty.at(-1); return v == null ? [] : [{ s, v, y: sy(v) }]; }).sort((a, b) => a.y - b.y);
  // Podpisy nie mogą na siebie nachodzić
  for (let k = 1; k < konce.length; k++) konce[k]!.y = Math.max(konce[k]!.y, konce[k - 1]!.y + 13);
  let dol = wysokosc - d + 4;
  for (let k = konce.length - 1; k >= 0; k--) { konce[k]!.y = Math.min(konce[k]!.y, dol); dol = konce[k]!.y - 13; }
  const ruch = (e: PointerEvent<SVGSVGElement>): void => { const r = e.currentTarget.getBoundingClientRect(); ustawI(Math.max(0, Math.min(x.length - 1, Math.round(((e.clientX - r.left - l) / (w - l - p)) * (x.length - 1))))); };
  const co = Math.max(1, Math.ceil(x.length / Math.max(2, Math.floor((w - l - p) / 80))));
  return <div className="wykres" ref={ref}>
    <svg width={w} height={wysokosc} role="img" aria-label={opis} tabIndex={0} onPointerMove={ruch} onPointerLeave={() => ustawI(null)} onBlur={() => ustawI(null)}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); ustawI((q) => Math.max(0, Math.min(x.length - 1, (q ?? x.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1)))); } }}>
      {Array.from({ length: Math.round(gora / krok) + 1 }, (_, k) => k * krok).map((v) => <g key={v}><line x1={l} x2={w - p} y1={sy(v)} y2={sy(v)} className={v ? 'siatka' : 'os'} /><text x={l - 6} y={sy(v) + 4} textAnchor="end">{v}</text></g>)}
      {x.map((t, k) => (k % co === 0 && (k === 0 || sx(k) < w - p + 1) ? <text key={t} x={sx(k)} y={wysokosc - 6} textAnchor={k ? 'middle' : 'start'}>{podpisX(t)}</text> : null))}
      {prog && <g><line x1={l} x2={w - p} y1={sy(prog.y)} y2={sy(prog.y)} className="prog" /><text x={l + 4} y={sy(prog.y) - 4}>{prog.tekst}</text></g>}
      {serie.map((s) => {
        let dalej = false;
        const t = s.punkty.map((v, k) => { if (v === null) { dalej = false; return ''; } const c = `${dalej ? 'L' : 'M'}${sx(k).toFixed(1)} ${sy(v).toFixed(1)}`; dalej = true; return c; }).join('');
        return <path key={s.id} d={t} fill="none" stroke={s.kolor} strokeWidth={s.gruba ? 3.500 : 2} strokeLinejoin="round" strokeLinecap="round" className="linia" />;
      })}
      {konce.map(({ s, v, y }) => <g key={s.id}><circle cx={sx(x.length - 1)} cy={sy(v)} r={s.gruba ? 5 : 4} fill={s.kolor} className="obrys" /><line x1={sx(x.length - 1) + 7} x2={w - p + 14} y1={sy(v)} y2={y} stroke={s.kolor} strokeWidth={1} /><text x={w - p + 17} y={y + 4} className={s.gruba ? 'mocny' : 'podpis'}>{s.nazwa} {f(v)}</text></g>)}
      {i !== null && <line x1={sx(i)} x2={sx(i)} y1={g} y2={wysokosc - d} className="celownik" />}
    </svg>
    {i !== null && <div className="odczyt" style={sx(i) > w / 2 ? { right: w - sx(i) + 10 } : { left: sx(i) + 10 }}><b>{podpisX(x[i]!)}</b>
      {[...serie].filter((s) => s.punkty[i] != null).sort((a, b) => b.punkty[i]! - a.punkty[i]!).map((s) => <div key={s.id}><i style={{ background: s.kolor }} /><strong>{f(s.punkty[i]!)}{jednostka}</strong> {s.nazwa}</div>)}</div>}
  </div>;
}

export interface Slupek { id: string; nazwa: string; kolor: string; ile: number; tekst: string; od?: number; do?: number; dymek?: string; mocny?: boolean }
/** Poziome słupki z podpisem i wartością przy każdym; opcjonalnie przedział i linia odniesienia. */
export function Slupki({ dane, max, linia, opis }: { dane: readonly Slupek[]; max?: number; linia?: { ile: number; tekst: string }; opis: string }) {
  const m = max ?? Math.max(1, ...dane.map((x) => Math.max(x.ile, x.do ?? 0)));
  const pr = (x: number): string => `${Math.min(100, (100 * x) / m)}%`;
  return <div className="slupki" role="list" aria-label={opis}>
    {dane.map((x) => <div key={x.id} role="listitem" className={x.mocny ? 'mocny' : ''} title={x.dymek ?? `${x.nazwa}: ${x.tekst}`}>
      <span className="nazwa">{x.nazwa}</span>
      <span className="tor"><i style={{ width: pr(x.ile), background: x.kolor }} />{x.od !== undefined && x.do !== undefined && <em style={{ left: pr(x.od), width: `calc(${pr(x.do)} - ${pr(x.od)})` }} />}{linia && linia.ile <= m && <u style={{ left: pr(linia.ile) }} />}</span>
      <span className="wart">{x.tekst}</span>
    </div>)}
    {linia && <p className="drobne">Pionowa kreska: {linia.tekst}</p>}
  </div>;
}
/** Wkłady dodatnie i ujemne wokół zera. */
export function Wklady({ dane }: { dane: readonly { nazwa: string; ile: number; tekst: string; dymek?: string }[] }) {
  const m = Math.max(0.1, ...dane.map((x) => Math.abs(x.ile)));
  return <div className="wklady" role="list">{dane.map((x) => <div key={x.nazwa} role="listitem" title={x.dymek}><span className="nazwa">{x.nazwa}</span><span className="tor"><i className={x.ile > 0 ? 'plus' : 'minus'} style={{ width: `${(50 * Math.abs(x.ile)) / m}%`, [x.ile > 0 ? 'left' : 'right']: '50%' }} /></span><span className="wart">{x.tekst}</span></div>)}</div>;
}
/** Półkole miejsc na sali. Kolejność według pozycji gospodarczej nic by nie znaczyła, więc od największej partii. */
export function Sala({ kluby, razem }: { kluby: readonly { id: string; nazwa: string; kolor: string; ile: number; strona: number }[]; razem: number }) {
  // Mała izba dostaje mniej rzędów i większe kropki
  const rzedy = Math.max(razem < 60 ? 3 : 4, Math.min(10, Math.round(Math.sqrt(razem / 4.6))));
  const odstep = 153 / (rzedy - 1);
  const pr = Array.from({ length: rzedy }, (_, i) => 90 + i * odstep);
  const suma = pr.reduce((a, b) => a + b, 0);
  const miejsca = pr.flatMap((r) => { const n = Math.round((razem * r) / suma); return Array.from({ length: n }, (_, k) => ({ r, a: Math.PI * (k / (n - 1)) })); });
  while (miejsca.length < razem) miejsca.push({ r: pr.at(-1)! + 14, a: (miejsca.length * 0.3) % Math.PI });
  miejsca.length = razem;
  miejsca.sort((x, y) => y.a - x.a || x.r - y.r);
  const kolory = [...kluby].sort((a, b) => a.strona - b.strona).flatMap((k) => Array.from({ length: k.ile }, () => k));
  return <svg viewBox={`-262 -258 524 ${razem < 60 ? 276 : 268}`} className="sala" role="img" aria-label={`Podział miejsc: ${kluby.map((k) => `${k.nazwa} ${k.ile}`).join(', ')}`}>
    {miejsca.map((m, i) => { const k = kolory[i]; return <circle key={i} cx={-m.r * Math.cos(Math.PI - m.a) * 1} cy={-m.r * Math.sin(m.a)} r={Math.min(razem < 60 ? 15 : 10, odstep * 0.35)} fill={k?.kolor ?? 'var(--linia)'}><title>{k?.nazwa ?? 'nieobsadzone'}</title></circle>; })}
    <text x={0} y={-14} textAnchor="middle" className="srodek">{razem}</text>
  </svg>;
}
