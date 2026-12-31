import { useState } from 'react';
import { Info, Karta, uzyjGry } from '../czesci.tsx';
import { CECHA, dataKrotka, DNI, ile, koszt, liczba, zeZnakiem, zl } from '../format.ts';
import { CelKwartalu, GrafikLidera } from './Grafik.tsx';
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
    case 'program': return sl.problemy.flatMap((p) => sl.programy.filter((x) => x.problem === p.id && !x.ue && !v.moja.obietnice.some((o) => o.program === x.id)).map((x) => ({ grupa: p.nazwa, id: x.id, nazwa: `${x.nazwa} (${koszt(x.kosztMld)})` })));
    default: return [];
  }
}
export function KartaAkcji({ a }: { a: Akcja }) {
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
  const [budzet, ustaw] = useState(v.plan.budzet ?? v.budzetSztabu);
  const auto = v.plan.budzet === null;
  const zapisz = (id: string, b: number | null, lider = v.plan.lider): void => { if (id !== v.plan.id || b !== v.plan.budzet || lider !== v.plan.lider) void rob('plan', { id, budzet: b, lider }); };
  return <Karta tytul="Plan sztabu" dodatek={<Info>Wybierz kierunek, a sztab i lider zrobią resztę: trasy, konwencje, spoty, zbiórki, szkolenia. To, co zlecisz ręcznie, ma pierwszeństwo. Dni i pieniądze, które zostaną, partia wykorzysta sama.</Info>}>
    <div className="opcje">{sl.plany.map((p) => <button key={p.id} type="button" aria-pressed={v.plan.id === p.id} disabled={zajete} onClick={() => zapisz(p.id, v.plan.budzet)}><b>{p.nazwa}</b><span>{p.opis}</span></button>)}</div>
    {v.plan.id !== 'brak' && <div className="wiersz odstep">
      <label><input type="checkbox" checked={v.plan.lider} disabled={zajete} onChange={(e) => zapisz(v.plan.id, v.plan.budzet, e.target.checked)} /> Lider też działa samodzielnie</label>
      <label><input type="checkbox" checked={auto} disabled={zajete} onChange={(e) => zapisz(v.plan.id, e.target.checked ? null : budzet)} /> Sztab sam ustala wydatki{auto ? ` (teraz ok. ${zl(v.budzetSztabu)} na tydzień)` : ''}</label>
      {!auto && <label>Najwyżej na tydzień: <b>{zl(budzet)}</b> <input type="range" min={0} max={5_000_000} step={50_000} value={budzet} onChange={(e) => ustaw(Number(e.target.value))} onPointerUp={() => zapisz(v.plan.id, budzet)} onKeyUp={() => zapisz(v.plan.id, budzet)} onBlur={() => zapisz(v.plan.id, budzet)} /></label>}
    </div>}</Karta>;
}
/** Co partia zrobiła sama: bez tego praca sztabu byłaby niewidoczna. */
export function RaportSztabu({ tygodni }: { tygodni: number }) {
  const { v, idz } = uzyjGry();
  const nazwaCelu = uzyjNazwyCelu();
  const nowe = [...v.raporty].reverse();
  // Na pulpicie jeden wspólny raport z całej tury, na ekranie działań tydzień po tygodniu
  const z = nowe.filter((r) => r.tydzien > v.tydzien - 4 && r.tydzien < v.tydzien).slice(0, 3);
  const raporty = tygodni === 1 ? (z.length ? [{ ...z[0]!, data: z.at(-1)!.data, wpisy: [...z].reverse().flatMap((r) => r.wpisy) }] : nowe.slice(0, 1)) : nowe.slice(0, tygodni);
  const suma = (r: Widok['raporty'][number]): number => r.wpisy.reduce((a, x) => a + x.koszt, 0);
  return <Karta tytul={tygodni > 1 ? 'Raporty tygodniowe' : 'Co zrobił sztab i lider'} dodatek={tygodni === 1 ? <button type="button" className="lacze" onClick={() => idz('dzialania')}>Zmień plan</button> : undefined}>
    {!raporty.length && <p className="drobne">{v.plan.id === 'brak' ? 'Sztab czeka na polecenia. Wybierz plan, żeby działał sam.' : 'Pierwszy raport pojawi się po zakończeniu tury.'}</p>}
    {raporty.map((r, i) => { const poprzedni = v.raporty[v.raporty.length - 1 - i - (tygodni === 1 ? Math.max(1, z.length) : 1)]; return <details key={r.tydzien} open={i === 0} className="raport"><summary>{tygodni === 1 ? 'Od' : 'Tydzień od'} {dataKrotka(r.data)}: {ile(r.wpisy.length, DZIALAN)}, {zl(suma(r))}</summary>
      {r.wpisy.length ? <ul>{(tygodni === 1 ? [...r.wpisy].sort((a, b) => b.koszt + 20_000 * (b.dni ?? 0) - a.koszt - 20_000 * (a.dni ?? 0)).slice(0, 5) : r.wpisy).map((x, n) => <li key={n}><span className={`kto kto-${x.kto}`}>{x.kto === 'lider' ? 'Lider' : 'Sztab'}</span><div><b>{x.nazwa}{x.cel ? `: ${nazwaCelu(x.akcja, x.cel)}` : ''}</b> <small>{x.koszt ? zl(x.koszt) : 'bez kosztów'}{x.dni ? `, ${ile(x.dni, DNI)}` : ''}</small><p>{x.opis}</p></div></li>)}</ul> : <p className="drobne">Nic. Zabrakło pieniędzy, dni albo ludzi.</p>}
      {tygodni === 1 && r.wpisy.length > 5 && <p className="drobne">Pozostałe: {ile(r.wpisy.length - 5, DZIALAN)}. Pełna lista jest w zakładce Działania.</p>}
      {poprzedni && <p className="drobne">Od poprzedniego raportu: członkowie {zeZnakiem(r.czlonkowie - poprzedni.czlonkowie, liczba)}, struktury {zeZnakiem(r.struktury - poprzedni.struktury)}.</p>}</details>; })}
  </Karta>;
}
function uzyjNazwyCelu(): (akcja: string, cel: string) => string {
  const { v, sl } = uzyjGry();
  return (_, c) => c === 'kraj' ? 'cały kraj' : sl.wojewodztwa.find((x) => x.id === c)?.nazwa ?? v.partie.find((x) => x.id === c)?.nazwa ?? sl.media.find((x) => x.id === c)?.nazwa ?? sl.problemy.find((x) => x.id === c)?.nazwa ?? sl.programy.find((x) => x.id === c)?.nazwa ?? CECHA[c]?.[0].toLowerCase() ?? sl.osie.filter((o) => c.startsWith(o.id)).map((o) => (c.endsWith('+') ? o.prawy : o.lewy))[0] ?? c;
}
const DZIALAN = ['działanie', 'działania', 'działań'] as const;
export function Dzialania() {
  const { v } = uzyjGry();
  return <><h1>Działania</h1>
    {v.faza === 'kampania' && <p className="wstep">Wydatki kampanijne: <b>{zl(v.moja.wydatkiKampanii)}</b> z dozwolonych {zl(v.moja.limitWydatkow)}. <Info nazwa="Skąd limit">Limit wynika z Kodeksu wyborczego: stawka za każdego wyborcę w okręgach, w których komitet wystawia kandydatów.</Info></p>}
    <div className="dwie"><GrafikLidera /><div className="kolumna"><PlanSztabu /><CelKwartalu /></div></div>
    <RaportSztabu tygodni={8} />
    <h2>Zlecenia ręczne</h2><p className="drobne">Nie musisz tu nic robić. Zlecaj tylko to, na czym Ci szczególnie zależy. W tej turze: {ile(Math.max(0, v.moja.dni), DNI)} lidera i {Math.max(0, v.moja.sztab)} wolnych zadań sztabu.</p>
    {GRUPY.map(([n, opis, id]) => <section key={n} className="grupa-akcji"><h2>{n}</h2><p className="drobne">{opis}</p><div className="siatka-akcji">{v.akcje.filter((a) => id.includes(a.id) || a.grupa === n.split(' ')[0]!.toLowerCase()).map((a) => <KartaAkcji key={a.id} a={a} />)}</div></section>)}
  </>;
}
