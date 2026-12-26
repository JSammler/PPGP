/** Ustawa budżetowa: układanie projektu i to, co obowiązuje. */
import { useState } from 'react';
import { Info, Karta, Kropka, Liczba, Stan, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, dziesiate, ETAP, GLOS } from '../format.ts';
import { Glosy } from './Parlament.tsx';

type D = -1 | 0 | 1;
function Projekt({ rok, start }: { rok: number; start: { deficyt: D; wiecej: string[]; mniej: string[] } }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [b, ustaw] = useState(start);
  const o = uzyjDanych('ocenaBudzetu', { rok, ...b });
  const stan = (id: string): string => (b.wiecej.includes(id) ? 'wiecej' : b.mniej.includes(id) ? 'mniej' : '');
  const zmien = (id: string, x: string): void => ustaw({ ...b, wiecej: [...b.wiecej.filter((y) => y !== id), ...(x === 'wiecej' ? [id] : [])], mniej: [...b.mniej.filter((y) => y !== id), ...(x === 'mniej' ? [id] : [])] });
  const l = sl.limitBudzetu[String(b.deficyt)]!;
  return <Karta tytul={`Projekt budżetu na ${rok} r.`} dodatek={<Info>Więcej pieniędzy przez cały rok powoli zmniejsza problem, a cięcia go powiększają. Grupy, które zyskują albo tracą, od razu to zauważą. Wyższy deficyt przyspiesza wzrost długu.</Info>}>
    <div className="wiersz" role="group" aria-label="Deficyt">{([[-1, 'Oszczędny'], [0, 'Zrównoważony'], [1, 'Rozwojowy, na kredyt']] as const).map(([d, n]) => <button key={d} type="button" aria-pressed={b.deficyt === d} onClick={() => ustaw({ ...b, deficyt: d })}>{n}</button>)}</div>
    <p className="drobne">Przy tym deficycie możesz dofinansować tyle dziedzin: {l[0]}{l[1] ? `, a przyciąć trzeba co najmniej tyle: ${l[1]}` : ''}. Każde dodatkowe cięcie pozwala dofinansować jedną dziedzinę więcej.</p>
    <ul className="dziedziny">{v.spoleczenstwo.problemy.filter((p) => p.id !== 'finanse').map((p) => <li key={p.id} className={stan(p.id)}><span>{p.nazwa} <small>{p.poziom}</small></span><select aria-label={p.nazwa} value={stan(p.id)} onChange={(e) => zmien(p.id, e.target.value)}><option value="">bez zmian</option><option value="wiecej">▲ więcej</option><option value="mniej">▼ mniej</option></select></li>)}</ul>
    {o?.blad && <p className="powod" role="alert">{o.blad}</p>}
    {o?.prognoza && <><Glosy nazwa="Prognoza głosowania nad budżetem" g={o.prognoza} /><details><summary>Co powiedzą kluby</summary><ul className="kluby">{o.kluby.map((k) => <li key={k.partia}><b><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.skrot}</b><span className={`glos ${k.glos}`}>{GLOS[k.glos]}</span><span className="drobne">{k.powody.map((p) => `${p.za ? '+' : '−'} ${p.tekst}`).join(' · ')}</span></li>)}</ul></details></>}
    <p className="przyciski"><button type="button" className="glowny" disabled={zajete || !o || o.blad !== null} onClick={() => void rob('zlozBudzet', b)}>Złóż projekt w Sejmie</button></p></Karta>;
}
export function Budzet() {
  const { sl } = uzyjGry();
  const partia = uzyjPartii();
  const b = uzyjDanych('budzet');
  if (!b) return <Stan tytul="Budżet" />;
  const n = (l: readonly string[]): string => l.map((id) => sl.problemy.find((p) => p.id === id)?.nazwa ?? id).join(', ') || 'bez zmian';
  return <><dl className="liczby"><Liczba nazwa="Deficyt" wartosc={`${dziesiate(b.deficyt)}% PKB`} info="O tyle wydatki państwa przewyższają dochody w ciągu roku, w stosunku do wielkości gospodarki." /><Liczba nazwa="Dług publiczny" wartosc={`${dziesiate(b.dlug)}% PKB`} /></dl>
    {b.moge && b.propozycja ? <Projekt key={b.rok} rok={b.rok!} start={b.propozycja} /> : <p className="wstep">{b.rok !== null ? 'Projekt budżetu szykuje teraz szef rządu.' : 'Projekt na następny rok rząd składa w Sejmie do 30 września. Potem głosują komisja finansów, Sejm i Senat. Prezydent nie może zawetować budżetu.'} Gdy Sejm odrzuci budżet {b.proby.limit} razy, rząd zostaje rozwiązany i odbywają się wybory.{b.proby.stracone > 0 && <b> Stracone próby: {b.proby.stracone} z {b.proby.limit}.</b>}</p>}
    <Karta tytul="Budżety"><div className="przewijana"><table><thead><tr><th scope="col">Rok</th><th scope="col">Autor</th><th scope="col">Charakter</th><th scope="col">Więcej</th><th scope="col">Mniej</th><th scope="col">Złożony</th><th scope="col">Stan</th></tr></thead><tbody>{b.druki.map((d) => <tr key={d.id}><th scope="row">{d.rok}</th><td><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{partia(d.kto)?.skrot}</td><td>{d.nazwaDeficytu}</td><td>{n(d.wiecej)}</td><td>{n(d.mniej)}</td><td>{dataDluga(d.przedlozony)}</td><td>{ETAP[d.etap]}</td></tr>)}</tbody></table></div></Karta></>;
}
