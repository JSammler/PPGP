import { useState } from 'react';
import { Info, Karta, uzyjGry } from '../czesci.tsx';
import { CECHA, DNI, ile, koszt, zl } from '../format.ts';
import type { Widok } from '../../../engine/src/index.ts';

const GRUPY: readonly [string, string, readonly string[]][] = [
  ['Kampania', 'Przekonywanie wyborców. Skutki słabną z czasem, więc najmocniej działają tuż przed głosowaniem.', ['objazd', 'wywiad', 'internet', 'spot', 'plakaty', 'konwencja', 'mobilizacja', 'atak']],
  ['Organizacja', 'Ludzie, biura i pieniądze. Bez nich nie ma podpisów, kandydatów ani kampanii.', ['podpisy', 'struktury', 'werbunek', 'darowizny', 'szkolenie']],
  ['Program i wiedza', 'O czym mówi kraj i co obiecuje partia.', ['obietnica', 'temat', 'korekta', 'badanie']],
];
type Akcja = Widok['akcje'][number];

function uzyjCelow(a: Akcja): readonly { grupa?: string; id: string; nazwa: string; wylaczony?: boolean }[] {
  const { v, sl } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  switch (a.cel) {
    case 'wojewodztwo': return sl.wojewodztwa.map((w) => ({ id: w.id, nazwa: `${w.nazwa} (struktury ${v.moja.struktury[w.id]})` }));
    case 'zasieg': return [{ id: 'kraj', nazwa: 'Cały kraj' }, ...sl.wojewodztwa.map((w) => ({ id: w.id, nazwa: w.nazwa }))];
    case 'medium': return sl.media.map((m) => ({ id: m.id, nazwa: `${m.nazwa} (zasięg ${Math.round(100 * m.zasieg)}%)` }));
    case 'partia': return v.partie.filter((p) => p.id !== v.gracz && !p.zbiorcza && p.wycofana === null).map((p) => ({ id: p.id, nazwa: p.nazwa }));
    case 'problem': return [...v.spoleczenstwo.problemy].sort((x, y) => y.uwaga - x.uwaga).map((p) => ({ id: p.id, nazwa: `${p.nazwa} (uwaga ${p.uwaga})` }));
    case 'os': return sl.osie.flatMap((o, i) => [{ grupa: o.nazwa, id: `${o.id}-`, nazwa: `← ${o.lewy}`, wylaczony: ja.pozycje[i]! <= 1 }, { grupa: o.nazwa, id: `${o.id}+`, nazwa: `→ ${o.prawy}`, wylaczony: ja.pozycje[i]! >= 7 }]);
    case 'cecha': return sl.cechy.map((c) => ({ id: c, nazwa: `${CECHA[c]![0]} (${v.moja.lider.cechy[c]})` }));
    case 'program': return sl.problemy.flatMap((p) => sl.programy.filter((x) => x.problem === p.id && !v.moja.obietnice.some((o) => o.program === x.id)).map((x) => ({ grupa: p.nazwa, id: x.id, nazwa: `${x.nazwa} (${koszt(x.kosztMld)})` })));
    default: return [];
  }
}
function KartaAkcji({ a }: { a: Akcja }) {
  const { rob, zajete, sl } = uzyjGry();
  const cele = uzyjCelow(a);
  const [cel, ustawCel] = useState('');
  const grupy = [...new Set(cele.map((c) => c.grupa))];
  const program = a.cel === 'program' ? sl.programy.find((p) => p.id === cel) : undefined;
  const opcja = (c: (typeof cele)[number]) => <option key={c.id} value={c.id} disabled={!!c.wylaczony}>{c.nazwa}</option>;
  // Cel mógł zniknąć z listy po ostatnim działaniu
  const wazny = !a.cel || cele.some((c) => c.id === cel && !c.wylaczony);
  return <form className="akcja karta" onSubmit={(e) => { e.preventDefault(); void rob('akcja', { id: a.id, ...(a.cel ? { cel } : {}) }); }}>
    <header><h3>{a.nazwa}</h3>{a.cecha && <Info nazwa="Od czego zależy skutek">Skutek zależy od cechy lidera: {CECHA[a.cecha]![0].toLowerCase()}, oraz od przypadku.</Info>}</header>
    <p>{a.opis}</p>
    <ul className="koszty"><li>{a.koszt ? zl(a.koszt) : 'bez kosztów'}</li>{a.dni > 0 && <li>{ile(a.dni, DNI)} lidera</li>}{a.sztab > 0 && <li>sztab: {a.sztab}</li>}</ul>
    {a.cel && <select value={wazny ? cel : ''} aria-label={`${a.nazwa}: cel`} onChange={(e) => ustawCel(e.target.value)}><option value="" disabled>Wybierz…</option>{grupy.length > 1 ? grupy.map((g) => <optgroup key={g} label={g ?? ''}>{cele.filter((c) => c.grupa === g).map(opcja)}</optgroup>) : cele.map(opcja)}</select>}
    {program && <p className="drobne">{program.opis}</p>}
    <button type="submit" disabled={zajete || a.przeszkoda !== null || !wazny}>Wykonaj</button>
    {a.przeszkoda && <p className="powod">{a.przeszkoda}</p>}
  </form>;
}
/** Stałe zlecenie: rutynę wykonuje sztab, lider zajmuje się polityką. */
function PlanSztabu() {
  const { v, sl, rob, zajete } = uzyjGry();
  const [budzet, ustaw] = useState(v.plan.budzet);
  const zapisz = (id: string, b: number): void => { if (id !== v.plan.id || b !== v.plan.budzet) void rob('plan', { id, budzet: b }); };
  return <Karta tytul="Stały plan sztabu" dodatek={<Info>Co tydzień sztab sam wykonuje zadania z planu, których nie musi pilnować lider. Rejestracji i podpisów pilnuje zawsze. Pozostałe działania zlecasz ręcznie.</Info>}>
    <div className="opcje">{sl.plany.map((p) => <button key={p.id} type="button" aria-pressed={v.plan.id === p.id} disabled={zajete} onClick={() => zapisz(p.id, budzet)}><b>{p.nazwa}</b><span>{p.opis}</span></button>)}</div>
    <label className="wiersz odstep">Najwyżej na {v.dzienna ? 'turę' : 'tydzień'}: <b>{zl(budzet)}</b> <input type="range" min={0} max={2_000_000} step={20_000} value={budzet} onChange={(e) => ustaw(Number(e.target.value))} onPointerUp={() => zapisz(v.plan.id, budzet)} onKeyUp={() => zapisz(v.plan.id, budzet)} onBlur={() => zapisz(v.plan.id, budzet)} /></label></Karta>;
}
export function Dzialania() {
  const { v } = uzyjGry();
  return <><h1>Działania</h1>
    {v.faza === 'kampania' && <p className="wstep">Wydatki kampanijne: <b>{zl(v.moja.wydatkiKampanii)}</b> z dozwolonych {zl(v.moja.limitWydatkow)}. <Info nazwa="Skąd limit">Limit wynika z Kodeksu wyborczego: stawka za każdego wyborcę w okręgach, w których komitet wystawia kandydatów.</Info></p>}
    <PlanSztabu />
    {GRUPY.map(([n, opis, id]) => <section key={n} className="grupa-akcji"><h2>{n}</h2><p className="drobne">{opis}</p><div className="siatka-akcji">{id.map((x) => <KartaAkcji key={x} a={v.akcje.find((a) => a.id === x)!} />)}</div></section>)}
  </>;
}
