import { useState } from 'react';
import type { Slowniki, WidokRzadu } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Liczba, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki, Zmiana } from '../czesci.tsx';
import { dziesiate, ile, koszt, MANDATY, TYGODNIE } from '../format.ts';
import { Glosy } from './Parlament.tsx';
import { Budzet } from './Budzet.tsx';
import { Dyplomacja } from './Dyplomacja.tsx';
import { MinioneKryzysy, PasekKryzysu } from './Kryzys.tsx';
import { Spolki } from './Spolki.tsx';

type Proces = NonNullable<WidokRzadu['proces']>;
type Partner = Proces['partnerzy'][number];
type Oferta = Partner['prosi'] & { marszalek?: boolean; sumienie?: boolean; rezygnacje?: string[] };
const zmienListe = (l: readonly string[], id: string): string[] => (l.includes(id) ? l.filter((y) => y !== id) : [...l, id]);
/** Treść oferty w kilku krótkich liniach. */
function opisz(sl: Slowniki, o: Oferta, r: WidokRzadu): [string, string][] {
  const programy = (l: readonly string[]): string => l.map((x) => sl.programy.find((y) => y.id === x)?.nazwa).join(', ');
  return [['Ministerstwa', o.teki.map((t) => r.resorty.find((x) => x.id === t)?.nazwa.replace('Ministerstwo ', '')).join(', ') || 'żadne'], ['Postulaty', programy(o.postulaty) || 'żadne'],
    ...(o.marszalek ? [['Izba', 'fotel marszałka Sejmu'] as [string, string]] : []), ...(o.sumienie ? [['Światopogląd', 'wolne głosowania'] as [string, string]] : []), ...(o.rezygnacje?.length ? [['Rząd nie ruszy', programy(o.rezygnacje)] as [string, string]] : [])];
}
function Warunki({ o, r }: { o: Oferta; r: WidokRzadu }) {
  const { sl } = uzyjGry();
  return <dl className="warunki">{opisz(sl, o, r).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>;
}
const Historia = ({ historia }: { historia: readonly { kto: string; tekst: string }[] }) => { const partia = uzyjPartii(); return <ol className="historia-rozmow">{historia.map((h, i) => <li key={i}><b>{partia(h.kto)?.skrot}:</b> {h.tekst}</li>)}</ol>; };
const Cierpliwosc = ({ ile: n }: { ile: number }) => <span className="drobne">cierpliwość <span aria-label={`${n} z 3`}>{'●'.repeat(n)}{'○'.repeat(3 - n)}</span></span>;
/** Formularz oferty: ten sam, gdy dajemy, i gdy żądamy. */
function Formularz({ o, ustaw, r, wolneTeki, postulaty, linie, komu }: { o: Oferta; ustaw: (o: Oferta) => void; r: WidokRzadu; wolneTeki: (id: string) => boolean; postulaty: readonly string[]; linie: readonly string[]; komu: string }) {
  const { sl } = uzyjGry();
  const program = (t: string) => sl.programy.find((y) => y.id === t)!;
  return <><fieldset className="pola"><legend>Ministerstwa dla: {komu}</legend>{r.resorty.filter((t) => wolneTeki(t.id)).map((t) => <label key={t.id}><input type="checkbox" checked={o.teki.includes(t.id)} onChange={() => ustaw({ ...o, teki: zmienListe(o.teki, t.id) })} />{t.nazwa.replace('Ministerstwo ', '')}</label>)}</fieldset>
    <fieldset className="pola"><legend>Postulaty zapisane w umowie</legend>{postulaty.map((t) => <label key={t} title={program(t).opis}><input type="checkbox" checked={o.postulaty.includes(t)} onChange={() => ustaw({ ...o, postulaty: zmienListe(o.postulaty, t) })} />{program(t).nazwa} ({koszt(program(t).kosztMld)})</label>)}</fieldset>
    <fieldset className="pola"><legend>Pozostałe warunki</legend><label><input type="checkbox" checked={!!o.marszalek} onChange={() => ustaw({ ...o, marszalek: !o.marszalek })} />Fotel marszałka Sejmu</label><label><input type="checkbox" checked={!!o.sumienie} onChange={() => ustaw({ ...o, sumienie: !o.sumienie })} />Wolne głosowania w sprawach światopoglądowych</label>
      {linie.map((t) => <label key={t} title={program(t).opis}><input type="checkbox" checked={!!o.rezygnacje?.includes(t)} onChange={() => ustaw({ ...o, rezygnacje: zmienListe(o.rezygnacje ?? [], t) })} />Rząd nie ruszy: {program(t).nazwa}</label>)}</fieldset></>;
}
/** Stół z jednym partnerem: ich żądania, nasza oferta i przebieg rozmów. */
function Rozmowy({ x, r }: { x: Partner; r: WidokRzadu }) {
  const { v, rob, zajete } = uzyjGry();
  const p = uzyjPartii()(x.partia)!;
  const [o, ustaw] = useState<Oferta>({ teki: x.prosi.teki, postulaty: x.prosi.postulaty.slice(0, 2), marszalek: false, sumienie: false, rezygnacje: [] });
  const zajeteTeki = new Set(r.proces!.oferty.filter((y) => y.zgoda).flatMap((y) => y.teki));
  const n = x.rozmowy;
  const zerwane = n && n.cierpliwosc <= 0;
  return <details className="rozmowy" open={!!n && !zerwane}><summary><Kropka kolor={p.kolor} /><b>{p.nazwa}</b> <span className="drobne">{ile(x.mandaty, MANDATY)} · {zerwane ? 'zerwali rozmowy' : x.nastawienie} </span>{n && !zerwane && <Cierpliwosc ile={n.cierpliwosc} />}</summary>
    <ul className="powody">{x.powody.map((q) => <li key={q.tekst} className={q.za ? 'dobrze' : 'zle'}>{q.za ? '＋' : '−'} {q.tekst}</li>)}</ul>
    {!n && <button type="button" className="glowny" disabled={zajete} onClick={() => void rob('doStolu', { partner: x.partia })}>Zaproś do stołu</button>}
    {n && <div className="dwie bez-dolu"><div>{!zerwane && <><h3>Czego chcą</h3><Warunki o={n.propozycja} r={r} /><button type="button" disabled={zajete} onClick={() => void rob('przyjmijZadania', { partner: x.partia })}>Podpisz na ich warunkach</button></>}<h3>Przebieg rozmów</h3><Historia historia={n.historia} /></div>
      {!zerwane && <div><h3>Nasza oferta</h3><Formularz o={o} ustaw={ustaw} r={r} komu={p.skrot} wolneTeki={(t) => !zajeteTeki.has(t)} postulaty={[...new Set([...x.prosi.postulaty, ...n.propozycja.postulaty])]} linie={[...new Set([...x.linie, ...(n.propozycja.rezygnacje ?? [])])]} />
        <div className="wiersz"><button type="button" className="glowny" disabled={zajete} onClick={() => void rob('zapros', { partner: x.partia, oferta: { ...o, teki: o.teki.filter((t) => !zajeteTeki.has(t)) } })}>Złóż ofertę</button><button type="button" className="cichy" onClick={() => ustaw({ ...n.propozycja })}>Przepisz ich żądania</button></div><p className="drobne">{partiaSkrot(v)} rezygnuje z tego, co zapisze w umowie. Złamana umowa kosztuje zaufanie partnera i wiarygodność.</p></div>}</div>}
  </details>;
}
const partiaSkrot = (v: { gracz: string; partie: readonly { id: string; skrot: string }[] }): string => v.partie.find((p) => p.id === v.gracz)!.skrot;
/** To nas zapraszają do rządu: możemy podpisać, żądać więcej albo odmówić. */
function Zaproszenie({ r }: { r: WidokRzadu }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const z = r.proces!.zaproszenie!;
  const [o, ustaw] = useState<Oferta>(z.oferta);
  const szef = partia(r.proces!.kandydat)!;
  const cierpliwosc = z.rozmowy?.cierpliwosc ?? 3;
  return <div className="dwie bez-dolu"><div><h3>{szef.nazwa} daje <Cierpliwosc ile={Math.max(0, cierpliwosc)} /></h3><Warunki o={z.oferta} r={r} />
    <div className="wiersz"><button type="button" className="glowny" disabled={zajete} onClick={() => void rob('odpowiedzRzad', { tak: true })}>Podpisujemy</button><button type="button" className="zly" disabled={zajete} onClick={() => void rob('odpowiedzRzad', { tak: false })}>Zostajemy w opozycji</button></div>
    {z.rozmowy && <><h3>Przebieg rozmów</h3><Historia historia={z.rozmowy.historia} /></>}</div>
    <div><h3>Czego chcemy</h3><Formularz o={o} ustaw={ustaw} r={r} komu={partiaSkrot(v)} wolneTeki={() => true} postulaty={[...new Set([...z.oferta.postulaty, ...z.postulaty])]} linie={[...new Set([...(z.oferta.rezygnacje ?? []), ...z.linie])]} /><button type="button" disabled={zajete || cierpliwosc <= 0} onClick={() => void rob('negocjujRzad', { chcemy: o })}>Postaw warunki</button></div></div>;
}
function Tworzenie({ r }: { r: WidokRzadu }) {
  const { naSale, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const p = r.proces!;
  return <Karta klasa="wydarzenie" tytul="Trwa tworzenie rządu" dodatek={<span className="termin">krok {p.krok} z 3, głosowanie za {ile(Math.max(0, p.tygodni), TYGODNIE)}</span>}>
    <p>{p.tworze ? 'Misję ma Twoja partia. Zbierz koalicję, a potem wygłoś exposé i poproś Sejm o wotum zaufania.' : `Rząd próbuje złożyć ${partia(p.kandydat)?.nazwa}.`} {p.krok === 2 ? 'W tym kroku kandydata wybiera Sejm.' : p.krok === 3 ? 'To ostatnia próba: wystarczy więcej głosów za niż przeciw. Jeśli się nie uda, będą nowe wybory.' : ''}</p>
    <p>Skład: {p.sklad.map((x) => partia(x)?.skrot).join(', ')}, razem <b>{ile(p.mandaty, MANDATY)}</b>. Większość to {r.wiekszosc}.</p>
    <Glosy nazwa="Prognoza wotum zaufania" g={p.prognoza} />
    {p.zaproszenie && <Zaproszenie key={p.kandydat} r={r} />}
    {p.tworze && <><h3>Z kim rozmawiać</h3>{p.partnerzy.map((x) => <Rozmowy key={`${p.krok}/${x.partia}`} x={x} r={r} />)}{!p.partnerzy.length && <p className="drobne">Wszystkie kluby są już w koalicji.</p>}<p className="przyciski"><button type="button" className="glowny" disabled={zajete} onClick={() => naSale()}>Exposé i głosowanie</button></p></>}
  </Karta>;
}
export function Resort({ x, r }: { x: WidokRzadu['resorty'][number]; r: WidokRzadu }) {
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
        {wRzadzie && <><button type="button" className="maly" disabled={zajete || m.przeszkoda !== null} onClick={() => void rob('program', { id: m.id })}>{m.d.tryb === 'ustawa' ? 'Wyślij do Sejmu' : 'Przyjmij'}</button>{m.przeszkoda && <span className="powod">{m.przeszkoda}</span>}{!m.przeszkoda && m.uwaga && <span className="powod">{m.uwaga} Może znów przepaść.</span>}</>}</li>; })}</ul>
    </Karta></>;
}
export function Rzad({ start = 'koalicja' }: { start?: string }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [z, ustawZ] = useState(start);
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
    <Zakladki lista={[['koalicja', 'Koalicja'], ['ministerstwa', 'Ministerstwa'], ['programy', 'Programy'], ['budzet', 'Budżet'], ['dyplomacja', 'Dyplomacja'], ['spolki', 'Spółki państwowe'], ['kryzysy', 'Kryzysy']]} wybrana={z} wybierz={ustawZ} />
    {z === 'koalicja' && <div className="dwie">
      <Karta tytul="Partie w rządzie"><ul className="programy">{r.koalicjanci.map((k) => <li key={k.partia}><b><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.nazwa} <small>{ile(k.mandaty, MANDATY)}{k.partia === r.szef.partia ? ' · szef rządu' : ''}</small></b>
        {k.zadowolenie !== null && <small>Zadowolenie z koalicji: {k.zadowolenie} <Pasek ile={k.zadowolenie} znacznik={30} opis={`Zadowolenie: ${k.zadowolenie}`} /> {k.zadowolenie < 30 ? 'grozi wyjściem' : ''}</small>}
        {k.umowa && <small>Umowa koalicyjna: {k.umowa.marszalek ? 'fotel marszałka, ' : ''}{k.umowa.sumienie ? 'wolne głosowania w sprawach światopoglądowych, ' : ''}{k.umowa.rezygnacje?.length ? `rząd nie rusza: ${k.umowa.rezygnacje.map((x) => sl.programy.find((y) => y.id === x)?.nazwa).join(', ')}, ` : ''}{ile(k.umowa.postulaty.length, ['postulat', 'postulaty', 'postulatów'])}</small>}
        {k.postulaty.length > 0 && <small>Postulaty z umowy: {k.postulaty.map((p) => `${p.nazwa}${p.spelniony ? ' ✓' : ''}`).join(', ')}</small>}</li>)}</ul></Karta>
      <Karta tytul={r.jestemSzefem ? 'Szef rządu może' : r.wRzadzie ? 'Jako koalicjant możecie' : 'Opozycja może'}>
        {r.jestemSzefem && <><p>Prośba o wotum zaufania uspokaja koalicjantów. Przegrane głosowanie oznacza dymisję.</p><p className="przyciski lewo"><button type="button" disabled={zajete} onClick={() => void rob('rzadowe', { co: 'zaufanie' })}>Poproś Sejm o zaufanie</button>{potwierdz('dymisja', 'Podaj rząd do dymisji')}</p></>}
        {r.wRzadzie && !r.jestemSzefem && <><p>Wyjście z koalicji daje wolne ręce, ale rząd może stracić większość, a dotychczasowi partnerzy tego nie zapomną.</p><p>{potwierdz('wyjscie', 'Wyjdź z koalicji')}</p></>}
        {!r.wRzadzie && <><p>Wotum nieufności odwołuje rząd i od razu wybiera nowego szefa. Potrzeba większości wszystkich posłów.</p>{r.nieufnosc ? <p className="powod">{r.nieufnosc}</p> : <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('nieufnosc', { kandydat }); }}><label>Kandydat na szefa rządu <select value={kandydat} onChange={(e) => ustawKandydata(e.target.value)}><option value="" disabled>Wybierz…</option>{v.partie.filter((p) => v.mandatyKlubow[p.id] && !p.zbiorcza && p.id !== r.szef.partia).map((p) => <option key={p.id} value={p.id}>{p.lider} ({p.skrot})</option>)}</select></label><button type="submit" disabled={zajete || !kandydat}>Złóż wniosek</button></form>}<p className="drobne">O odwołanie pojedynczego ministra wystąpisz w zakładce „Ministerstwa”.</p></>}
      </Karta></div>}
    {z === 'ministerstwa' && <><p className="drobne">Minister z dużymi kompetencjami z tygodnia na tydzień poprawia sytuację w swojej dziedzinie. Słaby ją pogarsza.</p><ul className="resorty">{r.resorty.map((x) => <Resort key={x.id} x={x} r={r} />)}</ul></>}
    {z === 'budzet' && <Budzet />}
    {z === 'dyplomacja' && <Dyplomacja />}
    {z === 'spolki' && <Spolki />}
    {z === 'kryzysy' && <><PasekKryzysu /><MinioneKryzysy /><p className="drobne">Powódź, blackout czy strajk na kolei potrafią trwać wiele tygodni. Rząd podejmuje decyzje na każdym etapie, a opozycja wybiera, czy pomagać, pytać, czy atakować.</p></>}
    {z === 'programy' && <Programy wRzadzie={r.wRzadzie} />}
  </>;
}
