/** Co da się załatwić poza Sejmem: w Pałacu, na posiedzeniu rządu, w urzędzie marszałkowskim i w ambasadzie. Te same polecenia są w zwykłym menu. */
import type { WidokDyplomacji, WidokParlamentu } from '../../../engine/src/index.ts';
import { Info, Karta, Kropka, Stan, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, ETAP, ile, TYGODNIE } from '../format.ts';
import { stosunki, Wizyty } from './Dyplomacja.tsx';
import type { Otworz } from './Pokoje.tsx';
import { Jednostka } from './Samorzad.tsx';

/** Stolik w Pałacu: ustawy, które mają już decyzję głowy państwa. */
export function PodpisaneUstawy({ p, otworz }: { p: WidokParlamentu; otworz: Otworz }) {
  const partia = uzyjPartii();
  const l = p.druki.flatMap((d) => (d.decyzja ? [{ d, x: d.decyzja }] : [])).sort((a, b) => b.x.data.localeCompare(a.x.data)).slice(0, 8);
  const CO: Record<string, readonly [string, string]> = { podpis: ['dobrze', 'podpisana'], weto: ['zle', 'zawetowana'] };
  return <>{l.length ? <ul className="programy">{l.map(({ d, x }) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b><small>druk {d.id}, <span className={CO[x.co]?.[0]}>{CO[x.co]?.[1] ?? 'odesłana do Trybunału'}</span> {dataDluga(x.data)}</small></li>)}</ul> : <p>Pióro leży obok pustej teczki. Żadna ustawa z tej kadencji nie doczekała się jeszcze decyzji.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('parlament', 'obrady')}>Wszystkie projekty</button></p></>;
}

/** Porządek posiedzenia powstaje z tego, co naprawdę leży na stole rządu. Opozycja widzi tylko komunikat po obradach. */
export function PosiedzenieRzadu({ p, otworz }: { p: WidokParlamentu; otworz: Otworz }) {
  const partia = uzyjPartii();
  const r = uzyjDanych('rzad');
  const u = uzyjDanych('unia');
  if (!r || !u) return <Stan tytul="Posiedzenie rządu" />;
  const projekty = p.druki.filter((d) => d.trwa && d.tryb.startsWith('projekt rządowy')).slice(0, 6);
  const klopoty = r.resorty.flatMap((x) => x.problemy.map((q) => ({ ...q, resort: x.nazwa }))).sort((a, b) => b.zmiana - a.zmiana || b.poziom - a.poziom).filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i).slice(0, 3);
  return <>
    <p>{r.wRzadzie ? `${r.jestemSzefem ? 'Prowadzicie obrady.' : 'Wasi ministrowie siedzą przy stole.'} Porządek posiedzenia:` : 'Posiedzenie jest zamknięte, a Twoja partia nie należy do rządu. Po obradach centrum informacyjne wydaje taki komunikat:'}</p>
    {r.ustepuje && <p className="wyroznione">Rząd podał się do dymisji i tylko administruje.</p>}
    <h3>1. Projekty rządowe w parlamencie</h3>
    {projekty.length ? <ul className="programy">{projekty.map((d) => <li key={d.id}><b>{d.nazwa}</b><small>druk {d.id}, {ETAP[d.etap]}{d.tygodni > 0 && `, jeszcze ${ile(d.tygodni, TYGODNIE)}`}</small></li>)}</ul> : <p className="drobne">Rząd nie ma teraz w parlamencie żadnego projektu.</p>}
    <h3>2. Prawo unijne do wdrożenia</h3>
    {u.wdrozenia.length ? <ul className="programy">{u.wdrozenia.map((x) => <li key={x.nr}><b>{x.nazwa}</b><small>potrzebna ustawa: {x.ustawa}. {x.zostalo > 0 ? `Termin za ${ile(x.zostalo, TYGODNIE)}` : <span className="zle">Po terminie: {x.etap}</span>}{x.druk ? `, prace trwają (druk ${x.druk})` : ''}</small></li>)}</ul> : <p className="drobne">Bez zaległości.</p>}
    {r.wRzadzie && <><h3>3. Z czym przychodzą ministrowie</h3><ul className="programy">{klopoty.map((x) => <li key={`${x.resort}${x.id}`}><b>{x.nazwa}</b><small>{x.resort}. Skala problemu {x.poziom} na 100{x.zmiana ? `, ${x.zmiana > 0 ? 'rośnie' : 'maleje'}` : ', bez zmian'}</small></li>)}</ul>
      <h3>4. Pieniądze i koalicja</h3><p>Nowe programy kosztują {r.koszt.toLocaleString('pl-PL')} mld zł rocznie z {r.budzet} mld, na które zgadza się minister finansów.</p>
      <ul className="programy">{r.koalicjanci.filter((k) => k.zadowolenie !== null).map((k) => <li key={k.partia}><b><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.nazwa}</b><small className={k.zadowolenie! < 30 ? 'zle' : ''}>zadowolenie z koalicji {k.zadowolenie} na 100</small></li>)}</ul></>}
    <p className="przyciski lewo">{r.wRzadzie ? <><button type="button" className="glowny" onClick={() => otworz('rzad', 'programy')}>Programy rządu</button><button type="button" onClick={() => otworz('rzad', 'budzet')}>Budżet</button><button type="button" onClick={() => otworz('rzad', 'ministerstwa')}>Ministerstwa</button><button type="button" onClick={() => otworz('parlament', 'nowy')}>Napisz projekt ustawy</button></> : <><button type="button" onClick={() => otworz('rzad', 'ministerstwa')}>Oceń ministrów</button><button type="button" onClick={() => otworz('rzad', 'koalicja')}>Co może opozycja</button></>}</p></>;
}

/** `czesc`: na sali widać radnych, a w gabinecie pieniądze i kierunek. */
export function Sejmik({ id, czesc, otworz }: { id: string; czesc: 'rada' | 'urzad'; otworz: Otworz }) {
  const w = uzyjDanych('samorzad');
  if (!w) return <Stan tytul="Sejmik" />;
  return <><Jednostka id={id} w={w} czesc={czesc} /><p className="przyciski lewo"><button type="button" onClick={() => otworz('samorzad')}>Cały samorząd</button></p></>;
}
export function WyborSejmiku({ jedz }: { jedz: (id: string, nazwa: string) => void }) {
  const w = uzyjDanych('samorzad');
  const partia = uzyjPartii();
  if (!w) return <Stan tytul="Urzędy marszałkowskie" />;
  return <ul className="wybor-miejsc">{w.jednostki.filter((j) => j.rodzaj === 'region').map((j) => <li key={j.id}><button type="button" onClick={() => jedz(j.id, j.nazwa)}><b>{j.nazwa}</b><small>{j.szef ? <><Kropka kolor={partia(j.szef.partia)?.kolor ?? '#888'} />{j.szef.nazwa}</> : 'bez marszałka'}{j.moje ? `, Wasi radni: ${j.moje} z ${j.razem}` : ''}</small></button></li>)}</ul>;
}

type Wizyta = WidokDyplomacji['wizyty'][number];
/** Wyjazdy naszych ludzi, które ambasada może jeszcze przygotować. */
export const naszeWyjazdy = (d: WidokDyplomacji, gracz: string): Wizyta[] => d.wizyty.filter((x) => x.stan === 'plan' && x.kierunek === 'tam' && x.partia === gracz);
export function ProgramWizyty({ x, d }: { x: Wizyta; d: WidokDyplomacji }) {
  const { rob, zajete } = uzyjGry();
  return <ul className="wybor-miejsc">{d.programy.map((q) => <li key={q.id}><button type="button" aria-pressed={x.program === q.id} disabled={zajete || x.program === q.id} onClick={() => void rob('programWizyty', { nr: x.nr, program: q.id })}><b>{x.program === q.id && '✓ '}{q.nazwa}</b><small>{q.opis}</small></button></li>)}</ul>;
}
export function SalaRozmow({ kraj }: { kraj: string }) {
  const { v } = uzyjGry();
  const d = uzyjDanych('dyplomacja');
  if (!d) return <Stan tytul="Program wizyty" />;
  const plan = naszeWyjazdy(d, v.gracz).filter((x) => x.panstwo === kraj);
  const byla = d.wizyty.find((x) => x.stan === 'odbyta' && x.panstwo === kraj);
  return <>{plan.map((x) => <section key={x.nr}><h3>{x.ktoNazwa}: {x.tematNazwa} <Info>Program nic nie kosztuje i można go zmieniać do dnia wizyty. Bez wyboru wizyta będzie zwyczajna.</Info></h3><p className="drobne">{x.zostalo > 0 ? `Przyjazd za ${ile(x.zostalo, TYGODNIE)}.` : 'Przyjazd w tym tygodniu.'}</p><ProgramWizyty x={x} d={d} /></section>)}
    {!plan.length && <p>Nikt z Waszych ludzi się tu nie wybiera. Wyjazd umówisz w gabinecie ambasadora.</p>}
    {byla && <><h3>Ostatnia wizyta</h3><p>{byla.wynik}</p></>}</>;
}
export function GabinetAmbasadora({ kraj }: { kraj: string }) {
  const d = uzyjDanych('dyplomacja');
  const x = d?.placowki.find((y) => y.id === kraj);
  if (!d || !x) return <Stan tytul="Ambasada" />;
  return <><p>{x.ambasador ? <>Placówką kieruje <b>{x.ambasador.nazwa}</b>, umiejętności {x.ambasador.klasa} na 100.</> : 'Placówką kieruje chargé d’affaires, bo ambasadora nie powołano. Bez niego łatwiej o wpadkę.'} {x.nazwa}, stosunki: <b>{stosunki(x.stosunki)}</b>.</p><Wizyty d={d} kraj0={kraj} /></>;
}
export function WyborAmbasady({ jedz }: { jedz: (id: string, stolica: string) => void }) {
  const { v } = uzyjGry();
  const d = uzyjDanych('dyplomacja');
  if (!d) return <Stan tytul="Ambasady" />;
  const plan = naszeWyjazdy(d, v.gracz);
  const l = [...d.placowki].sort((a, b) => Number(plan.some((x) => x.panstwo === b.id)) - Number(plan.some((x) => x.panstwo === a.id)) || b.ranga - a.ranga || a.nazwa.localeCompare(b.nazwa, 'pl'));
  return <ul className="wybor-miejsc">{l.map((x) => { const w = plan.find((y) => y.panstwo === x.id); return <li key={x.id}><button type="button" onClick={() => jedz(x.id, x.stolica)}><b>{x.nazwa}</b><small>{x.stolica}{w ? <span className="dobrze">, wizyta {w.zostalo > 0 ? `za ${ile(w.zostalo, TYGODNIE)}` : 'w tym tygodniu'}</span> : `, stosunki ${stosunki(x.stosunki)}`}</small></button></li>; })}</ul>;
}
/** Karta na biurku: zbliża się wyjazd, a program jest jeszcze pusty. Wyjazdy samych ministrów przygotowuje resort. */
export function DoAmbasady() {
  const { v, doSejmu } = uzyjGry();
  const d = uzyjDanych('dyplomacja');
  if (!d || v.faza === 'po') return null;
  const x = naszeWyjazdy(d, v.gracz).find((y) => y.kto !== 'minister' && !y.program);
  const gdzie = x && d.placowki.find((y) => y.id === x.panstwo);
  if (!x || !gdzie) return null;
  return <Karta tytul={`Zbliża się wizyta: ${gdzie.stolica}`} klasa="wydarzenie"><p>{x.ktoNazwa.charAt(0).toUpperCase() + x.ktoNazwa.slice(1)}, temat: {x.tematNazwa.toLowerCase()}. {x.zostalo > 0 ? `Wyjazd za ${ile(x.zostalo, TYGODNIE)}` : 'Wyjazd w tym tygodniu'}, a ambasada pyta o program.</p>
    <p className="przyciski lewo"><button type="button" className="glowny" onClick={() => doSejmu(`ambasada/${x.panstwo}`)}>Jedź do ambasady</button></p>
    <details><summary>Ułóż program bez wyjazdu</summary><ProgramWizyty x={x} d={d} /></details></Karta>;
}
