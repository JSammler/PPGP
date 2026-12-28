/** Ustawa budżetowa: układanie projektu i to, co obowiązuje. */
import { useState } from 'react';
import { Info, Karta, Kropka, Liczba, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, dziesiate, ETAP, GLOS, zeZnakiem } from '../format.ts';
import { Wklady } from '../wykresy.tsx';
import { Glosy } from './Parlament.tsx';

type D = -1 | 0 | 1;
const POLOZENIE = ['duże cięcie', 'cięcie', 'bez zmian', 'więcej', 'dużo więcej'];
/** Suwaki z odpowiedzią na żywo: obok od razu widać, co na to grupy społeczne i rynki. */
function Projekt({ rok, start }: { rok: number; start: { deficyt: D; wiecej: string[]; mniej: string[] } }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [deficyt, ustawDeficyt] = useState(start.deficyt);
  const [s, ustaw] = useState<Record<string, number>>(() => Object.fromEntries([...start.wiecej.map((p) => [p, 1]), ...start.mniej.map((p) => [p, -1])]));
  const niezerowe = Object.fromEntries(Object.entries(s).filter(([, x]) => x));
  const b = { deficyt, suwaki: niezerowe, wiecej: Object.keys(niezerowe).filter((p) => niezerowe[p]! > 0), mniej: Object.keys(niezerowe).filter((p) => niezerowe[p]! < 0) };
  const o = uzyjDanych('ocenaBudzetu', { rok, ...b });
  const [suma, limit] = [Object.values(s).reduce((a, x) => a + x, 0), sl.bilansBudzetu[String(deficyt)] ?? 0];
  const grupy = o ? Object.entries(o.reakcja.grupy).filter(([, x]) => Math.abs(x) >= 0.2).sort((x, y) => y[1] - x[1]) : [];
  const rynki = o?.reakcja.rynki ?? 50;
  return <Karta tytul={`Projekt budżetu na ${rok} r.`} klasa="budzet" dodatek={<Info>Więcej pieniędzy przez cały rok powoli zmniejsza problem, a cięcia go powiększają. Grupy, które zyskują albo tracą, od razu to zauważą. Wyższy deficyt przyspiesza wzrost długu.</Info>}>
    <div className="wiersz" role="group" aria-label="Deficyt">{([[-1, 'Oszczędny'], [0, 'Zrównoważony'], [1, 'Rozwojowy, na kredyt']] as const).map(([d, n]) => <button key={d} type="button" aria-pressed={deficyt === d} onClick={() => ustawDeficyt(d)}>{n}</button>)}</div>
    <p className={suma > limit ? 'zle' : 'drobne'} role="status"><b>Rachunek: {suma > 0 ? '+' : ''}{suma} z dozwolonych {limit > 0 ? '+' : ''}{limit}.</b> {suma > limit ? 'Brakuje pieniędzy. Przytnij coś albo zwiększ deficyt.' : suma < limit ? 'Zostaje trochę miejsca na podwyżki.' : 'Budżet się spina co do złotówki.'}</p>
    <div className="budzet-siatka"><ul className="suwaki">{v.spoleczenstwo.problemy.filter((p) => p.id !== 'finanse').map((p) => { const x = s[p.id] ?? 0; return <li key={p.id} className={x > 0 ? 'wiecej' : x < 0 ? 'mniej' : ''}><label htmlFor={`b-${p.id}`}>{p.nazwa} <small>problem {p.poziom}</small></label><input id={`b-${p.id}`} type="range" min={-2} max={2} step={1} value={x} aria-valuetext={POLOZENIE[x + 2]} onChange={(e) => ustaw({ ...s, [p.id]: Number(e.target.value) })} /><output htmlFor={`b-${p.id}`}>{POLOZENIE[x + 2]}</output></li>; })}</ul>
      <div className="reakcje" aria-live="polite"><h3>Rynki finansowe</h3><p><Pasek ile={rynki} kolor={rynki < 40 ? 'var(--zle)' : rynki > 60 ? 'var(--dobrze)' : 'var(--ryzyko)'} opis={`Zaufanie rynków: ${rynki} na 100`} /></p><p>{rynki < 40 ? 'Inwestorzy żądają dopłaty za ryzyko.' : rynki > 60 ? 'Inwestorzy kupują obligacje bez marudzenia.' : 'Inwestorzy czekają i liczą.'} <span className="drobne">Rentowność obligacji ok. {dziesiate(o?.reakcja.rentownosc ?? 0)}%.</span></p>
        <h3>Grupy społeczne</h3>{grupy.length ? <Wklady dane={grupy.map(([g, x]) => ({ nazwa: v.spoleczenstwo.grupy.find((y) => y.id === g)?.nazwa ?? g, ile: x, tekst: zeZnakiem(x) }))} /> : <p className="drobne">Nikt się nie cieszy i nikt nie protestuje.</p>}</div></div>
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
