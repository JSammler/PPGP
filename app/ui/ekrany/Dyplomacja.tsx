/** Ambasadorowie, wizyty w obie strony i dokumenty, które wymagają dwóch podpisów. */
import { useState } from 'react';
import type { WidokDyplomacji } from '../../../engine/src/index.ts';
import { Info, Karta, Kropka, Liczba, Pasek, uzyjDanych, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { dataKrotka, ile, TYGODNIE } from '../format.ts';

const STAN = { czeka: ['…', 'czeka na podpis', ''], zgoda: ['✓', 'podpisany', 'dobrze'], odmowa: ['✕', 'odmowa', 'zle'] } as const;
export const stosunki = (x: number): string => (x > 45 ? 'bardzo dobre' : x > 15 ? 'dobre' : x > -15 ? 'chłodne' : x > -45 ? 'złe' : 'wrogie');
export const Ptaszek = ({ co, tak, opis }: { co: 'poprawki' | 'spolki' | 'dyplomacja'; tak: boolean; opis: string }) => { const { rob, zajete } = uzyjGry(); return <label className="wiersz"><input type="checkbox" checked={tak} disabled={zajete} onChange={(e) => void rob('automat', { co, tak: e.target.checked })} />{opis}</label>; };

function Ambasadorowie({ d }: { d: WidokDyplomacji }) {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [f, ustawF] = useState('');
  const [wybrana, ustaw] = useState<string | null>(null);
  const lista = d.placowki.filter((p) => !f || (f === 'puste' ? !p.ambasador : f === 'organizacje' ? p.organizacja : f === 'wazne' ? p.ranga === 3 : !!p.ambasador));
  const w = d.placowki.find((p) => p.id === wybrana);
  return <>
    <p>Kandydata zgłasza minister spraw zagranicznych, wniosek przyjmuje szef rządu, a powołuje i odwołuje prezydent. Akt powołania podpisuje też szef rządu. Gdy prezydent odmawia, placówką kieruje chargé d’affaires.</p>
    <div className="filtry"><label>Pokaż<select value={f} onChange={(e) => ustawF(e.target.value)}><option value="">wszystkie placówki</option><option value="wazne">najważniejsze</option><option value="puste">bez ambasadora</option><option value="obsadzone">z ambasadorem</option><option value="organizacje">przy organizacjach</option></select></label>
      {d.moj && <label>Kogo szuka ministerstwo<select value={d.nabor} disabled={zajete} onChange={(e) => void rob('naborDyplomatow', { nabor: e.target.value as WidokDyplomacji['nabor'] })}><option value="zawodowi">dyplomatów z zawodu</option><option value="mieszani">głównie dyplomatów</option><option value="partyjni">ludzi z partii</option></select></label>}</div>
    {d.moj && <Ptaszek co="dyplomacja" tak={d.automat} opis="Ministerstwo samo zgłasza kandydatów, planuje wyjazdy ministra i przygotowuje dokumenty" />}
    {w && <Karta tytul={w.nazwa} klasa="wydarzenie" dodatek={<button type="button" className="cichy" onClick={() => ustaw(null)}>Zamknij</button>}>
      {w.kandydaci.length ? <><p>Trzy osoby gotowe do wyjazdu. Dyplomatę z zawodu prezydent podpisze chętniej, a polityk zapewni wam lojalność.</p>
        <div className="opcje">{w.kandydaci.map((k, i) => <button key={k.nazwa} type="button" disabled={zajete} onClick={() => void rob('ambasador', { placowka: w.id, ktory: i }).then((x) => { if (x.ok) ustaw(null); })}><b>{k.nazwa}</b><span>{k.rodzaj === 'zawodowy' ? 'dyplomacja zawodowa' : `polityk, ${partia(k.partia ?? '')?.skrot ?? ''}`}. Umiejętności {k.klasa} na 100.</span></button>)}</div></> : <p>{w.wniosek ? `Na podpis czeka: ${w.wniosek}.` : 'Kandydatów zgłasza resort innej partii.'}</p>}</Karta>}
    <div><table className="ludzie"><thead><tr><th scope="col">Placówka</th><th scope="col">Kto kieruje</th><th scope="col">Skąd</th><th scope="col">Umiejętności</th><th scope="col">Stosunki</th>{d.moj && <th scope="col"><span className="ukryte">Działanie</span></th>}</tr></thead>
      <tbody>{lista.map((p) => <tr key={p.id}><th scope="row">{p.nazwa}<small> {p.stolica}</small></th>
        <td>{p.ambasador ? p.ambasador.nazwa : <span className="drobne">chargé d’affaires</span>}{p.wniosek && <small> wniosek: {p.wniosek}</small>}</td>
        <td>{p.ambasador ? p.ambasador.rodzaj === 'zawodowy' ? 'dyplomacja' : <><Kropka kolor={partia(p.ambasador.partia ?? '')?.kolor ?? '#888'} />{partia(p.ambasador.partia ?? '')?.skrot}</> : ''}</td>
        <td>{p.ambasador && <Pasek ile={p.ambasador.klasa} opis={`${p.ambasador.klasa} na 100`} />}</td><td>{stosunki(p.stosunki)}</td>
        {d.moj && <td>{!p.wniosek && <button type="button" className="maly" onClick={() => { ustaw(p.id); document.querySelector('main')?.scrollTo(0, 0); }}>{p.ambasador ? 'Zmień' : 'Wskaż'}</button>}</td>}</tr>)}</tbody></table></div>
    <p className="drobne">{d.zrodlo}</p></>;
}
export function Wizyty({ d, kraj0 = '' }: { d: WidokDyplomacji; /** Kraj wybrany od razu, gdy gracz siedzi w ambasadzie. */ kraj0?: string }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [kraj, ustawKraj] = useState(kraj0);
  const [kto, ustawKto] = useState(d.kto[0]?.id ?? 'lider');
  const [temat, ustawTemat] = useState(d.tematy[0]!.id);
  const p = d.placowki.find((x) => x.id === kraj);
  const osoba = d.kto.find((x) => x.id === kto) ?? d.kto[0]!;
  const plan = d.wizyty.filter((x) => x.stan === 'plan');
  const byly = d.wizyty.filter((x) => x.stan !== 'plan');
  return <div className="dwie"><Karta tytul="Zaplanuj wyjazd" dodatek={<Info>Wynik zależy od umiejętności jadącej osoby, stosunków z państwem i pracy ambasadora. Bez ambasadora łatwiej o wpadkę. Lider opozycji też może jeździć, ale osiągnie mniej.</Info>}>
    <form className="pola" onSubmit={(e) => { e.preventDefault(); void rob('wizyta', { panstwo: kraj, kto: osoba.id, temat }); }}>
      <label className="pole">Dokąd<select value={kraj} onChange={(e) => ustawKraj(e.target.value)}><option value="" disabled>Wybierz…</option>{[...d.placowki].sort((a, b) => b.ranga - a.ranga || a.nazwa.localeCompare(b.nazwa, 'pl')).map((x) => <option key={x.id} value={x.id}>{x.nazwa} ({stosunki(x.stosunki)}{x.ambasador ? '' : ', bez ambasadora'})</option>)}</select></label>
      <label className="pole">Kto jedzie<select value={osoba.id} onChange={(e) => ustawKto(e.target.value as typeof kto)}>{d.kto.map((x) => <option key={x.id} value={x.id}>{x.nazwa}{x.dni ? ' (dzień lidera)' : ''}</option>)}</select></label>
      <label className="pole">Temat<select value={temat} onChange={(e) => ustawTemat(e.target.value)}>{d.tematy.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
      <p className="drobne">{d.tematy.find((x) => x.id === temat)?.opis}{p && ` Stosunki: ${stosunki(p.stosunki)}.`}</p>
      <button type="submit" className="glowny" disabled={zajete || !kraj || v.moja.dni < osoba.dni}>Umów wizytę</button></form>
    {plan.length > 0 && <><h3>W planie</h3><ul className="programy">{plan.map((x) => <li key={x.nr}><b>{x.nazwa}</b><small>{x.ktoNazwa}{x.partia && ` (${partia(x.partia)?.skrot})`} · {x.tematNazwa} · {x.zostalo <= 0 ? 'w tym tygodniu' : `za ${ile(x.zostalo, TYGODNIE)}`}</small>{x.kierunek === 'tam' && x.partia === v.gracz && <label className="wiersz">Program<select value={x.program ?? ''} disabled={zajete} onChange={(e) => void rob('programWizyty', { nr: x.nr, program: e.target.value as WidokDyplomacji['programy'][number]['id'] })}><option value="" disabled>zwyczajny</option>{d.programy.map((q) => <option key={q.id} value={q.id} title={q.opis}>{q.nazwa}</option>)}</select></label>}</li>)}</ul></>}</Karta>
    <Karta tytul="Ostatnie wizyty">{byly.length ? <ul className="programy">{byly.slice(0, 14).map((x) => <li key={x.nr}><b>{x.kierunek === 'tam' ? '→' : '←'} {x.nazwa} <small>{x.data && dataKrotka(x.data)}</small></b><small>{x.kierunek === 'tam' ? `Jedzie: ${x.ktoNazwa}` : `Rozmówca u nas: ${x.ktoNazwa}`}{x.tematNazwa && ` · ${x.tematNazwa}`}</small><p>{x.wynik}</p></li>)}</ul> : <p className="drobne">Nikt jeszcze nie wyjeżdżał ani nie przyjeżdżał.</p>}<p className="drobne">Strzałka w prawo to nasz wyjazd, w lewo wizyta gościa. Zagraniczni politycy nie mają nazwisk.</p></Karta></div>;
}
function Podpisy({ d }: { d: WidokDyplomacji }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  return <><p>Akt urzędowy prezydenta jest ważny dopiero z podpisem szefa rządu, poza sprawami wymienionymi w Konstytucji. Z kolei ambasadora, ratyfikację czy użycie wojska za granicą musi podpisać prezydent, choć wniosek składa rząd.</p>
    <div className="dwie"><Karta tytul="Dokumenty w obiegu">{d.akty.length ? <ul className="programy">{d.akty.slice(0, 16).map((a) => { const [z, t, k] = STAN[a.stan]; return <li key={a.nr}><b>{a.nazwa}</b>{a.opis && <p>{a.opis}</p>}<small>{a.od === 'rzad' ? 'rząd → prezydent' : 'prezydent → szef rządu'} · <span className={k}>{z} {t}</span> · {dataKrotka(a.odpowiedz ?? a.data)}{a.szansa && a.nasz && ` · szansa ${a.szansa}`}</small>
      {a.stan === 'czeka' && a.nasz && (a.prosba ? <button type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('prosbaOPodpis', { nr: a.nr })}>Poproś osobiście (dzień lidera)</button> : <small>Rozmowa już się odbyła.</small>)}<small>{a.podstawa}</small></li>; })}</ul> : <p className="drobne">Żaden dokument nie czekał jeszcze na drugi podpis.</p>}</Karta>
      <Karta tytul={d.mozliwe.length ? 'Przygotuj dokument' : 'Kto podpisuje'}>{d.mozliwe.length ? <ul className="programy">{d.mozliwe.map((x) => <li key={x.id}><b>{x.nazwa}</b><p>{x.opis}</p><button type="button" className="maly" disabled={zajete || x.przeszkoda !== null} onClick={() => void rob('akt', { wzor: x.id })}>{x.od === 'rzad' ? 'Wyślij do prezydenta' : 'Poproś szefa rządu o kontrasygnatę'}</button>{x.przeszkoda && <span className="powod">{x.przeszkoda}</span>}</li>)}</ul>
        : <p>Dokumenty przygotowuje partia, która ma szefa rządu albo prezydenta. Dziś szef rządu jest z {partia(d.szef)?.skrot ?? 'nikogo'}, a prezydent ({d.glowa.nazwa}) z {partia(d.glowa.partia)?.skrot}.</p>}</Karta></div></>;
}
export function Dyplomacja() {
  const d = uzyjDanych('dyplomacja');
  const partia = uzyjPartii();
  const [z, ustaw] = useState('ambasadorowie');
  if (!d) return <p aria-busy>Wczytuję depesze…</p>;
  const czeka = d.akty.filter((a) => a.stan === 'czeka').length;
  return <><dl className="liczby"><Liczba nazwa="Minister spraw zagranicznych" wartosc={d.minister ?? 'brak'} {...(d.resort ? { zmiana: partia(d.resort)?.skrot } : {})} /><Liczba nazwa="Placówki z ambasadorem" wartosc={`${d.obsadzone} z ${d.placowki.length}`} zla={d.obsadzone < d.placowki.length / 2} info="Pozostałymi kierują dyplomaci niższej rangi. Mają gorszy dostęp do polityków kraju, w którym pracują." /><Liczba nazwa="Czeka na drugi podpis" wartosc={czeka} /></dl>
    <Zakladki lista={[['ambasadorowie', 'Ambasadorowie'], ['wizyty', 'Wizyty'], ['podpisy', `Podpisy i kontrasygnaty${czeka ? ` (${czeka})` : ''}`]]} wybrana={z} wybierz={ustaw} />
    {z === 'ambasadorowie' ? <Ambasadorowie d={d} /> : z === 'wizyty' ? <Wizyty d={d} /> : <Podpisy d={d} />}</>;
}
