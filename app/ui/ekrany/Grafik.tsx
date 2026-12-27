import { Info, Karta, Pasek, uzyjGry } from '../czesci.tsx';
import { dataKrotka, ile, TYGODNIE } from '../format.ts';

type BlokCzasu = keyof ReturnType<typeof uzyjGry>['v']['grafik']['grafik'];
const IKONA: Record<BlokCzasu, string> = { teren: '🚌', media: '🎙️', izba: '🏛️', partia: '🤝', gminy: '🏘️', europa: '⭐', zbiorki: '💰', odpoczynek: '🛏️' };
const slowoFormy = (x: number): string => (x >= 72 ? 'w świetnej formie' : x >= 55 ? 'w dobrej formie' : x >= 40 ? 'widać zmęczenie' : 'na skraju sił');
/** Tydzień lidera z sześciu bloków. Raz ułożony działa zawsze. */
export function GrafikLidera() {
  const { v, rob, zajete } = uzyjGry();
  const g = v.grafik;
  const uklad = Object.fromEntries(g.bloki.map((b) => [b.id, g.grafik[b.id]])) as typeof g.grafik;
  const pasuje = g.gotowe.find((x) => g.bloki.every((b) => x.grafik[b.id] === uklad[b.id]));
  // Dokładając blok, zabieramy go stamtąd, gdzie jest ich najwięcej: suma zawsze się zgadza
  const zmien = (id: BlokCzasu, o: 1 | -1): void => {
    const n = { ...uklad, [id]: uklad[id] + o };
    const inne = g.bloki.filter((b) => b.id !== id && (o < 0 || n[b.id] > 0)).sort((a, b) => (o > 0 ? n[b.id] - n[a.id] : n[a.id] - n[b.id]));
    const x = o < 0 ? (id === 'odpoczynek' ? inne[0] : g.bloki.find((b) => b.id === 'odpoczynek')) : inne[0];
    if (!x) return;
    n[x.id] -= o;
    void rob('grafik', { grafik: n });
  };
  return <Karta tytul="Tydzień lidera" dodatek={<Info>Sześć bloków pracy, powtarzanych co tydzień. Grafik działa sam. Dni lidera, które widzisz przy zleceniach ręcznych, to rezerwa na sprawy wyjątkowe. Bez odpoczynku forma spada: rosną błędy i gafy.</Info>}>
    <div className={`forma ${g.ryzyko ? 'zla' : ''}`}><b>Forma {g.forma}</b><Pasek ile={g.forma} znacznik={40} kolor={g.forma < 40 ? 'var(--zle)' : g.forma < 55 ? 'var(--ryzyko)' : 'var(--dobrze)'} opis={`Forma lidera: ${g.forma} ze 100`} /><span>{slowoFormy(g.forma)}{g.ryzyko ? '. Grożą gafy, dodaj odpoczynek.' : '.'}</span></div>
    <div className="tydzien-lidera" aria-hidden>{g.bloki.flatMap((b) => Array.from({ length: uklad[b.id] }, (_, i) => <span key={`${b.id}${i}`} className={`b-${b.id}`}><i>{IKONA[b.id]}</i>{b.nazwa}</span>))}</div>
    <div className="filtry" role="group" aria-label="Gotowe grafiki">{g.gotowe.map((x) => <button key={x.id} type="button" aria-pressed={pasuje?.id === x.id} disabled={zajete} onClick={() => { if (pasuje?.id !== x.id) void rob('grafik', { grafik: x.grafik }); }}>{x.nazwa}</button>)}</div>
    <details open><summary>Ułóż po swojemu</summary><ul className="bloki">{g.bloki.map((b) => <li key={b.id}><span><b>{IKONA[b.id]} {b.nazwa}</b><small>{b.opis}</small></span><span className="wiersz"><button type="button" className="maly" aria-label={`${b.nazwa}: mniej`} disabled={zajete || uklad[b.id] === 0} onClick={() => zmien(b.id, -1)}>−</button><b>{uklad[b.id]}</b><button type="button" className="maly" aria-label={`${b.nazwa}: więcej`} disabled={zajete || uklad[b.id] >= g.blokow} onClick={() => zmien(b.id, 1)}>+</button></span></li>)}</ul></details>
  </Karta>;
}
export function CelKwartalu() {
  const { v } = uzyjGry();
  const { cel, minione } = v.grafik;
  if (!cel && !minione.length) return null;
  return <Karta tytul="Cel kwartału" dodatek={<Info>Co trzy miesiące zarząd wybiera jeden cel. Osiągnięty daje rozpęd, lepszą ocenę lidera i spokój w partii. Chybiony trochę kosztuje. Rywale też mają swoje.</Info>}>
    {cel ? <><p><b>{cel.nazwa}</b>: teraz {cel.teraz}, cel {cel.cel}.</p><Pasek ile={cel.postep} kolor={cel.postep >= 100 ? 'var(--dobrze)' : 'var(--akcent)'} opis={`Postęp: ${cel.postep}%`} /><p className="drobne">{cel.postep >= 100 ? 'Cel osiągnięty. Trzeba go utrzymać do końca kwartału.' : `Droga pokonana w ${cel.postep}%. Na start było ${cel.start}.`} Zostało: {ile(cel.tygodni, TYGODNIE)}.</p></> : <p className="drobne">Zarząd wybierze nowy cel na najbliższym posiedzeniu.</p>}
    {minione.length > 0 && <p className="drobne">Poprzednie: {minione.slice(0, 5).map((x, i) => <span key={x.data} className={x.udany ? 'dobrze' : 'zle'}>{i ? ', ' : ''}{x.udany ? '✓' : '✕'} {x.nazwa.toLowerCase()} ({dataKrotka(x.data)})</span>)}</p>}
  </Karta>;
}
