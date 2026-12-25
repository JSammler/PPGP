import { useState } from 'react';
import type { WidokRzadu } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Liczba, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki, Zmiana } from '../czesci.tsx';
import { dziesiate, ile, koszt, MANDATY, TYGODNIE } from '../format.ts';
import { Glosy } from './Parlament.tsx';
import { Budzet } from './Budzet.tsx';

type Partner = NonNullable<WidokRzadu['proces']>['partnerzy'][number];
/** Jedna oferta koalicyjna: ministerstwa i postulaty. */
function Rozmowy({ x, r }: { x: Partner; r: WidokRzadu }) {
  const { sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [teki, ustawTeki] = useState<string[]>(x.prosi.teki);
  const [post, ustawPost] = useState<string[]>(x.prosi.postulaty.slice(0, 2));
  const zajeteTeki = new Set(r.proces!.oferty.filter((o) => o.zgoda).flatMap((o) => o.teki));
  const zmien = (l: string[], id: string): string[] => (l.includes(id) ? l.filter((y) => y !== id) : [...l, id]);
  return <details className="rozmowy"><summary><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} /><b>{partia(x.partia)?.nazwa}</b> <span className="drobne">{ile(x.mandaty, MANDATY)} · {x.nastawienie}{x.proby ? ` · odmówili ${x.proby} z 3 razy` : ''}</span></summary>
    <ul className="powody">{x.powody.map((p) => <li key={p.tekst} className={p.za ? 'dobrze' : 'zle'}>{p.za ? '＋' : '−'} {p.tekst}</li>)}</ul>
    <fieldset className="pola"><legend>Ministerstwa dla nich <small>(prosili o zaznaczone na początku)</small></legend>{r.resorty.filter((t) => !zajeteTeki.has(t.id)).map((t) => <label key={t.id}><input type="checkbox" checked={teki.includes(t.id)} onChange={() => ustawTeki(zmien(teki, t.id))} />{t.nazwa.replace('Ministerstwo ', '')}</label>)}</fieldset>
    <fieldset className="pola"><legend>Ich postulaty w umowie</legend>{x.prosi.postulaty.map((t) => { const p = sl.programy.find((y) => y.id === t)!; return <label key={t} title={p.opis}><input type="checkbox" checked={post.includes(t)} onChange={() => ustawPost(zmien(post, t))} />{p.nazwa} ({koszt(p.kosztMld)})</label>; })}</fieldset>
    <button type="button" className="glowny" disabled={zajete} onClick={() => void rob('zapros', { partner: x.partia, teki: teki.filter((t) => !zajeteTeki.has(t)), postulaty: post })}>Złóż ofertę</button></details>;
}
function Tworzenie({ r }: { r: WidokRzadu }) {
  const { naSale, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const p = r.proces!;
  return <Karta klasa="wydarzenie" tytul="Trwa tworzenie rządu" dodatek={<span className="termin">krok {p.krok} z 3, głosowanie za {ile(Math.max(0, p.tygodni), TYGODNIE)}</span>}>
    <p>{p.tworze ? 'Misję ma Twoja partia. Zbierz koalicję, a potem wygłoś exposé i poproś Sejm o wotum zaufania.' : `Rząd próbuje złożyć ${partia(p.kandydat)?.nazwa}.`} {p.krok === 2 ? 'W tym kroku kandydata wybiera Sejm.' : p.krok === 3 ? 'To ostatnia próba: wystarczy więcej głosów za niż przeciw. Jeśli się nie uda, będą nowe wybory.' : ''}</p>
    <p>Skład: {p.sklad.map((x) => partia(x)?.skrot).join(', ')}, razem <b>{ile(p.mandaty, MANDATY)}</b>. Większość to {r.wiekszosc}.</p>
    <Glosy nazwa="Prognoza wotum zaufania" g={p.prognoza} />
    {p.tworze && <><h3>Z kim rozmawiać</h3>{p.partnerzy.map((x) => <Rozmowy key={`${p.krok}/${x.partia}`} x={x} r={r} />)}{!p.partnerzy.length && <p className="drobne">Wszystkie kluby są już w koalicji.</p>}<p className="przyciski"><button type="button" className="glowny" disabled={zajete} onClick={() => naSale()}>Exposé i głosowanie</button></p></>}
  </Karta>;
}
function Resort({ x, r }: { x: WidokRzadu['resorty'][number]; r: WidokRzadu }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [kto, ustawKto] = useState('');
  const nasz = x.partia === v.gracz || (!x.minister && r.wRzadzie);
  return <li className="resort"><header><b>{x.nazwa}</b>{x.minister ? <Czlowiek {...x.minister} /> : <span className="zle">stanowisko puste</span>}</header>
    {x.kompetencje !== null && <small>Kompetencje ministra: {x.kompetencje}. <Pasek ile={x.kompetencje} opis={`Kompetencje: ${x.kompetencje}`} znacznik={50} /></small>}
    <ul>{x.problemy.map((p) => <li key={p.id}>{p.nazwa}: <b>{p.poziom}</b> <Zmiana x={p.zmiana} dobrze={-1} f={(n) => String(Math.round(n))} bez="bez zmian" />{x.priorytet === p.id && x.problemy.length > 1 && <span className="etykieta">priorytet</span>}</li>)}</ul>
    {x.programy.length > 0 && <small>Programy: {x.programy.join(', ')}</small>}
    {nasz && !r.ustepuje && <div className="wiersz">{x.problemy.length > 1 && <label className="drobne">Priorytet <select value={x.priorytet ?? ''} disabled={zajete} onChange={(e) => void rob('priorytet', { resort: x.id, problem: e.target.value })}>{x.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>}
      <label className="drobne">Zmiana <select value={kto} onChange={(e) => ustawKto(e.target.value)}><option value="">nowy minister…</option>{r.kandydaci.map((k) => <option key={k.id} value={k.id}>{k.nazwa} (kompetencje {k.kompetencje})</option>)}</select></label>{kto && <button type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => { void rob('minister', { resort: x.id, kto }); ustawKto(''); }}>Powołaj</button>}</div>}
    {!r.wRzadzie && x.minister && !r.ustepuje && <button type="button" className="maly" disabled={zajete} onClick={() => void rob('odwolajMinistra', { resort: x.id })}>Wniosek o odwołanie</button>}
    <span className="ukryte">{partia(x.partia)?.nazwa}</span></li>;
}
function Programy({ wRzadzie }: { wRzadzie: boolean }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [filtr, ustaw] = useState('');
  const [tylko, ustawTylko] = useState(true);
  const r = v.rzad;
  const lista = r.mozliwe.map((m) => ({ ...m, d: sl.programy.find((p) => p.id === m.id)! })).filter((m) => (!filtr || m.d.problem === filtr) && !r.programy.some((p) => p.id === m.id) && (!wRzadzie || !tylko || m.przeszkoda === null));
  return <><Karta tytul="Działające programy">{r.programy.length ? <ul className="programy siatka">{r.programy.map((p) => { const d = sl.programy.find((x) => x.id === p.id)!; return <li key={p.id}><b><Kropka kolor={partia(p.kto)?.kolor ?? '#888'} />{d.nazwa}</b><p>{d.opis}</p><Pasek ile={p.postep} opis={`Postęp: ${p.postep}%`} /><small>{p.zaTygodni ? `pierwsze skutki za ${ile(p.zaTygodni, TYGODNIE)}` : p.postep >= 100 ? 'działa w pełni' : `działa w ${p.postep}%`} · {koszt(d.kosztMld)} · {sl.problemy.find((x) => x.id === d.problem)?.nazwa}</small></li>; })}</ul> : <p className="drobne">Od początku gry nie ruszył żaden nowy program.</p>}</Karta>
    <Karta tytul={wRzadzie ? 'Co może przyjąć rząd' : 'Co rząd mógłby zrobić'} dodatek={<span className="wiersz drobne">{wRzadzie && <label><input type="checkbox" checked={tylko} onChange={(e) => ustawTylko(e.target.checked)} />tylko możliwe teraz</label>}<label>Problem <select value={filtr} onChange={(e) => ustaw(e.target.value)}><option value="">wszystkie</option>{sl.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label></span>}>
      {!lista.length && <p>{r.mozliwe.find((m) => /posiedzenie/.test(m.przeszkoda ?? ''))?.przeszkoda ?? 'Teraz nic nie da się przyjąć. Wyłącz filtr, żeby zobaczyć powody.'}</p>}
      <ul className="programy siatka">{lista.map((m) => { const os = sl.osie.find((o) => o.id === m.d.os)!; return <li key={m.id}><b>{m.d.nazwa}</b><p>{m.d.opis}</p><small>{sl.problemy.find((x) => x.id === m.d.problem)?.nazwa} · {koszt(m.d.kosztMld)} · {m.d.tryb === 'ustawa' ? 'wymaga ustawy' : 'rozporządzenie'} <Info nazwa="Kierunek">{os.nazwa}: {m.d.kierunek < 3.5 ? os.lewy.toLowerCase() : m.d.kierunek > 4.5 ? os.prawy.toLowerCase() : 'środek skali'}. Pierwsze skutki ok. {ile(m.d.opoznienie, TYGODNIE)} po wejściu w życie.</Info></small>
        {m.przeciw.length > 0 && <small className="zle">Przeciw: {m.przeciw.map((x) => partia(x)?.skrot).join(', ')}</small>}
        {wRzadzie && <><button type="button" className="maly" disabled={zajete || m.przeszkoda !== null} onClick={() => void rob('program', { id: m.id })}>{m.d.tryb === 'ustawa' ? 'Wyślij do Sejmu' : 'Przyjmij'}</button>{m.przeszkoda && <span className="powod">{m.przeszkoda}</span>}</>}</li>; })}</ul>
    </Karta></>;
}
export function Rzad() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [z, ustawZ] = useState('koalicja');
  const [kandydat, ustawKandydata] = useState('');
  const [pewne, ustawPewne] = useState('');
  const r = uzyjDanych('rzad');
  if (!r) return <Stan tytul="Rząd" />;
  const potwierdz = (co: 'dymisja' | 'wyjscie', tekst: string) => <button type="button" className="zly" disabled={zajete} onClick={() => { if (pewne === co) { ustawPewne(''); void rob('rzadowe', { co }); } else ustawPewne(co); }}>{pewne === co ? `Na pewno? ${tekst}` : tekst}</button>;
  return <><h1>Rząd</h1>
    <dl className="liczby">
      <Liczba nazwa="Szef rządu" wartosc={r.szef.osoba ? <Czlowiek {...r.szef.osoba} /> : 'brak'} />
      <Liczba nazwa="Ocena rządu" wartosc={dziesiate(v.rzad.ocena)} zmiana={<Zmiana x={v.rzad.zmiana} f={dziesiate} bez="bez zmian" />} info="50 to ocena obojętna. Rządzenie samo w sobie zużywa kredyt zaufania, a poprawa problemów go odbudowuje." />
      <Liczba nazwa="Głosy koalicji w Sejmie" wartosc={r.zaplecze} zmiana={`większość ${r.wiekszosc}`} zla={r.zaplecze < r.wiekszosc} info="Mandaty partii rządzących i niezrzeszonych, którzy zwykle głosują z rządem." />
      <Liczba nazwa="Koszt nowych programów" wartosc={`${r.koszt.toLocaleString('pl-PL')} mld zł`} zmiana={`z ${r.budzet}`} info="Rocznie. Minister finansów nie zgodzi się na więcej. Limit maleje, gdy rośnie dług państwa." />
    </dl>
    {r.ustepuje && !r.proces && <p className="wstep">Rząd podał się do dymisji i tylko administruje.</p>}
    {r.proces && <Tworzenie r={r} />}
    <Zakladki lista={[['koalicja', 'Koalicja'], ['ministerstwa', 'Ministerstwa'], ['programy', 'Programy'], ['budzet', 'Budżet']]} wybrana={z} wybierz={ustawZ} />
    {z === 'koalicja' && <div className="dwie">
      <Karta tytul="Partie w rządzie"><ul className="programy">{r.koalicjanci.map((k) => <li key={k.partia}><b><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.nazwa} <small>{ile(k.mandaty, MANDATY)}{k.partia === r.szef.partia ? ' · szef rządu' : ''}</small></b>
        {k.zadowolenie !== null && <small>Zadowolenie z koalicji: {k.zadowolenie} <Pasek ile={k.zadowolenie} znacznik={30} opis={`Zadowolenie: ${k.zadowolenie}`} /> {k.zadowolenie < 30 ? 'grozi wyjściem' : ''}</small>}
        {k.postulaty.length > 0 && <small>Postulaty z umowy: {k.postulaty.map((p) => `${p.nazwa}${p.spelniony ? ' ✓' : ''}`).join(', ')}</small>}</li>)}</ul></Karta>
      <Karta tytul={r.jestemSzefem ? 'Szef rządu może' : r.wRzadzie ? 'Jako koalicjant możecie' : 'Opozycja może'}>
        {r.jestemSzefem && <><p>Prośba o wotum zaufania uspokaja koalicjantów. Przegrane głosowanie oznacza dymisję.</p><p className="przyciski lewo"><button type="button" disabled={zajete} onClick={() => void rob('rzadowe', { co: 'zaufanie' })}>Poproś Sejm o zaufanie</button>{potwierdz('dymisja', 'Podaj rząd do dymisji')}</p></>}
        {r.wRzadzie && !r.jestemSzefem && <><p>Wyjście z koalicji daje wolne ręce, ale rząd może stracić większość, a dotychczasowi partnerzy tego nie zapomną.</p><p>{potwierdz('wyjscie', 'Wyjdź z koalicji')}</p></>}
        {!r.wRzadzie && <><p>Wotum nieufności odwołuje rząd i od razu wybiera nowego szefa. Potrzeba większości wszystkich posłów.</p>{r.nieufnosc ? <p className="powod">{r.nieufnosc}</p> : <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('nieufnosc', { kandydat }); }}><label>Kandydat na szefa rządu <select value={kandydat} onChange={(e) => ustawKandydata(e.target.value)}><option value="" disabled>Wybierz…</option>{v.partie.filter((p) => v.mandatyKlubow[p.id] && !p.zbiorcza && p.id !== r.szef.partia).map((p) => <option key={p.id} value={p.id}>{p.lider} ({p.skrot})</option>)}</select></label><button type="submit" disabled={zajete || !kandydat}>Złóż wniosek</button></form>}<p className="drobne">O odwołanie pojedynczego ministra wystąpisz w zakładce „Ministerstwa”.</p></>}
      </Karta></div>}
    {z === 'ministerstwa' && <><p className="drobne">Minister z dużymi kompetencjami z tygodnia na tydzień poprawia sytuację w swojej dziedzinie. Słaby ją pogarsza.</p><ul className="resorty">{r.resorty.map((x) => <Resort key={x.id} x={x} r={r} />)}</ul></>}
    {z === 'budzet' && <Budzet />}
    {z === 'programy' && <Programy wRzadzie={r.wRzadzie} />}
  </>;
}
