/** Miejsca na podpisy na końcu dokumentu. Gracz podpisuje się myszką, rysikiem albo palcem, jak ołówkiem po papierze. */
import { useRef, useState, type PointerEvent } from 'react';
import type { Raport } from './Dokument.tsx';
import { dataDluga } from './format.ts';
import { uzyjGry } from './czesci.tsx';
import { zagraj } from './dzwiek.ts';

type Strona = Raport['strony'][number];
const [SZER, WYS] = [600, 180];
const LIMIT = 20_000;
/** Dwie kreski jedna na drugiej, druga ziarnista: razem wyglądają jak grafit, a nie jak długopis. */
const Kreski = ({ d }: { d: string }) => <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke="#3b3d44" strokeOpacity=".82" strokeWidth="3" /><path d={d} stroke="#191a1f" strokeOpacity=".5" strokeWidth="1.5" strokeDasharray="5 1.4 2 .8" /></g>;

function Pole({ id, x }: { id: string; x: Strona }) {
  const { rob, zajete } = uzyjGry();
  const [kreski, ustaw] = useState<string[]>([]);
  const [rysuje, ustawRysuje] = useState(false);
  const pole = useRef<SVGSVGElement>(null);
  const ostatni = useRef<[number, number]>([0, 0]);
  const punkt = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = pole.current!.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(SZER - 1, ((e.clientX - r.left) / r.width) * SZER))), Math.round(Math.max(0, Math.min(WYS - 1, ((e.clientY - r.top) / r.height) * WYS)))];
  };
  const start = (e: PointerEvent<SVGSVGElement>): void => {
    if (e.button !== 0 || zajete) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    const [a, b] = punkt(e); ostatni.current = [a, b]; ustawRysuje(true);
    ustaw((l) => [...l, `M${a} ${b}L${a} ${b}`]);
  };
  const ruch = (e: PointerEvent<SVGSVGElement>): void => {
    if (!rysuje) return;
    // Przeglądarka skleja szybkie ruchy; bierzemy też punkty pośrednie, żeby zamaszysty podpis nie był kanciasty
    let dalej = '';
    for (const y of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) { const [a, b] = punkt(y); if (Math.hypot(a - ostatni.current[0], b - ostatni.current[1]) < 2.5) continue; ostatni.current = [a, b]; dalej += `L${a} ${b}`; }
    if (dalej) ustaw((l) => (l.join('').length + dalej.length > LIMIT ? l : [...l.slice(0, -1), l.at(-1)! + dalej]));
  };
  const zloz = (d: { kreski: string | null; sam?: boolean }): void => { if (d.kreski || d.sam) zagraj('papier'); if (!d.kreski && !d.sam) ustaw([]); void rob('podpis', { id, ...d }); };
  if (x.podpis) return <><Gotowy x={x} /><p className="podpis-przyciski"><button type="button" className="cichy" disabled={zajete} onClick={() => zloz({ kreski: null })}>Wymaż i podpisz od nowa</button></p></>;
  return <><div className="podpis-kartka czeka-na-podpis"><svg ref={pole} viewBox={`0 0 ${SZER} ${WYS}`} role="img" aria-label="Pole podpisu. Rysuj myszką lub palcem albo użyj przycisku „Podpisz za mnie”." onPointerDown={start} onPointerMove={ruch} onPointerUp={() => ustawRysuje(false)} onPointerCancel={() => ustawRysuje(false)}>{!kreski.length && <text x={SZER / 2} y={WYS / 2 + 8} textAnchor="middle">Podpisz się tutaj</text>}<Kreski d={kreski.join('')} /></svg></div>
    <Opis x={x} />
    <p className="podpis-przyciski"><button type="button" className="glowny" disabled={zajete || !kreski.length} onClick={() => zloz({ kreski: kreski.join('') })}>Złóż podpis</button><button type="button" disabled={!kreski.length} onClick={() => ustaw((l) => l.slice(0, -1))}>Cofnij kreskę</button><button type="button" disabled={!kreski.length} onClick={() => ustaw([])}>Wyczyść</button><button type="button" className="cichy" disabled={zajete} onClick={() => zloz({ kreski: null, sam: true })}>Podpisz za mnie</button></p></>;
}
const Opis = ({ x }: { x: Strona }) => <p className="podpis-kto"><b>{x.kto}</b><span>{x.rola}</span>{x.podpis && <time>{dataDluga(x.podpis.data)}</time>}</p>;
const Gotowy = ({ x }: { x: Strona }) => <><div className="podpis-kartka"><svg viewBox={`0 0 ${SZER} ${WYS}`} role="img" aria-label={x.podpis ? `Podpis: ${x.kto}` : 'Brak podpisu'}>{x.podpis && <Kreski d={x.podpis.kreski} />}</svg></div><Opis x={x} /></>;
/** W druku zostają same podpisy, bez przycisków. */
export function Podpisy({ r, druk }: { r: Raport; druk: boolean }) {
  return <section className="podpisy-dok"><h2>Podpisy</h2><div>{r.strony.map((x) => <div key={x.kto + x.rola}>{x.nasza && !druk ? <Pole id={r.id} x={x} /> : <Gotowy x={x} />}</div>)}</div></section>;
}
