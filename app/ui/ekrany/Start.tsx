import { useEffect, useMemo, useState } from 'react';
import type { Polityk, Slowniki, Start as StartGry, Widok } from '../../../engine/src/index.ts';
import { wolaj } from '../klient.ts';
import { Info, Pasek, Wskazowki, Znak, ZNAKI } from '../czesci.tsx';
import { Scena } from '../Sceny.tsx';
import { CECHA, liczba, mala, procent, zl } from '../format.ts';
import { ListaZapisow, PanelUstawien, type uzyjUstawien } from './MenuGry.tsx';

type Nowa = Extract<StartGry, { rodzaj: 'nowa' }>['partia'];
const noweZiarno = (): string => Array.from(crypto.getRandomValues(new Uint32Array(2)), (x) => x.toString(36)).join('');

export function Start({ sl, zacznij, ustawienia }: { sl: Slowniki; zacznij: (v: Widok) => void; ustawienia: ReturnType<typeof uzyjUstawien> }) {
  const [krok, ustawKrok] = useState<'menu' | 'istniejaca' | 'nowa'>('menu');
  const [blad, ustawBlad] = useState('');
  const [ziarno, ustawZiarno] = useState(noweZiarno);
  const [czeka, ustawCzeka] = useState(false);
  const graj = (start: StartGry): void => { ustawCzeka(true); wolaj('nowa', { ziarno: ziarno.trim() || noweZiarno(), start }).then((x) => zacznij(x.widok), (e: Error) => { ustawBlad(e.message); ustawCzeka(false); }); };
  const poleZiarna = <details className="ziarno"><summary>Ziarno losowe</summary><label>Ta sama wartość i te same decyzje dają tę samą grę.<input value={ziarno} onChange={(e) => ustawZiarno(e.target.value)} maxLength={40} /></label></details>;
  return <main className="start"><Scena nazwa={krok === 'nowa' ? 'wiec' : krok === 'istniejaca' ? 'kongres' : 'izba'} kolor="#27425c" />
    <header><p className="nadtytul">Polska, 1 stycznia 2027</p><h1>{krok === 'menu' ? 'Poprowadź partię' : krok === 'istniejaca' ? 'Wybierz partię' : 'Załóż partię'}</h1>
      {krok !== 'menu' && <button type="button" className="cichy" onClick={() => { ustawKrok('menu'); ustawBlad(''); }}>← Wróć</button>}</header>
    {blad && <p className="zle" role="alert">{blad}</p>}
    {krok === 'menu' && <div className="dwie">
      <div>
        <button type="button" className="wielki" onClick={() => ustawKrok('istniejaca')}><b>Istniejąca partia</b><span>Obejmujesz ster ugrupowania z wyborcami, pieniędzmi, strukturami i przeszłością.</span></button>
        <button type="button" className="wielki" onClick={() => ustawKrok('nowa')}><b>Nowa partia</b><span>Zaczynasz od nazwy, programu i garstki ludzi. Potrzebujesz podpisów, sądu, pieniędzy i rozgłosu.</span></button>
        <p className="drobne">Jesienią 2027 r. kończy się kadencja Sejmu i Senatu. Partie są prawdziwe, ale wszyscy politycy, redakcje i pracownie sondażowe w grze są fikcyjni, a przebieg wydarzeń jest zmyślony.</p>
      </div>
      <div><h2>Zapisane gry</h2><ListaZapisow wczytaj={zacznij} /><h2>Ustawienia</h2><PanelUstawien ustawienia={ustawienia} /></div>
    </div>}
    {krok === 'istniejaca' && <Istniejaca sl={sl} graj={graj} czeka={czeka} pole={poleZiarna} />}
    {krok === 'nowa' && <NowaPartia sl={sl} graj={graj} czeka={czeka} pole={poleZiarna} />}
  </main>;
}

const TRUDNOSC: Record<string, string> = { latwy: 'łatwiejszy start', sredni: 'średni', trudny: 'trudny start' };
/** Inny pierwszy dzień: rozłam, skandal, pusta kasa. Bez wyboru gra zaczyna się zwyczajnie. */
function Scenariusze({ sl, dla, x, zmien, kolor }: { sl: Slowniki; dla: 'istniejaca' | 'nowa'; x: string; zmien: (x: string) => void; kolor: string }) {
  const l = [{ id: '', nazwa: 'Zwykły styczeń', opis: 'Kraj taki, jaki jest: bez trzęsienia ziemi na początek.', obraz: 'miasto', trudnosc: '' }, ...sl.scenariusze.filter((s) => s.dla === 'obie' || s.dla === dla)];
  return <fieldset className="scenariusze"><legend>Od czego zaczynasz</legend>{l.map((s) => <label key={s.id} className={x === s.id ? 'wybrany' : ''}><input type="radio" name="scenariusz" checked={x === s.id} onChange={() => zmien(s.id)} /><Scena nazwa={s.obraz} kolor={kolor} /><b>{s.nazwa}</b><span>{s.opis}</span>{s.trudnosc && <em>{TRUDNOSC[s.trudnosc]}</em>}</label>)}</fieldset>;
}
function Istniejaca({ sl, graj, czeka, pole }: { sl: Slowniki; graj: (s: StartGry) => void; czeka: boolean; pole: React.ReactNode }) {
  const [id, ustawId] = useState<string | null>(null);
  const [lider, ustawLidera] = useState({ wlasny: false, imie: '', nazwisko: '', plec: 'k' as 'k' | 'm' });
  const [scenariusz, ustawScenariusz] = useState('');
  const p = sl.partie.find((x) => x.id === id);
  const linia = (x: string): Slowniki['linie'][number] => sl.linie.find((l) => l.id === x)!;
  const gotowy = !lider.wlasny || (lider.imie.trim() && lider.nazwisko.trim());
  return <><div className="partie-start" role="radiogroup" aria-label="Partia">{[...sl.partie].sort((a, b) => b.sondaz - a.sondaz).map((x) => <button type="button" role="radio" aria-checked={id === x.id} key={x.id} onClick={() => ustawId(x.id)}>
    <Znak p={x} duzy /><span><b>{x.nazwa}</b><small>{linia(x.linia).nazwa}{x.rzadzi ? ' · w rządzie' : ''}</small></span>
    <dl><div><dt>Sondaże</dt><dd>{procent(x.sondaz)}</dd></div><div><dt>Kasa</dt><dd>{zl(x.kasa)}</dd></div><div><dt>Członkowie</dt><dd>{liczba(x.czlonkowie / 1000)} tys.</dd></div></dl>
  </button>)}</div>
  {p && <section className="karta"><header><h2>{p.nazwa}</h2></header><p>{linia(p.linia).opis}.</p>
    <p>{p.rzadzi ? 'Współrządzisz: możesz uruchamiać programy, ale odpowiadasz za stan państwa.' : 'Jesteś w opozycji: rozliczasz rząd, ale nie masz wpływu na budżet.'} {p.sondaz < 5 ? 'Partia jest pod progiem 5%. Bez wzrostu albo wspólnej listy wypadnie z Sejmu.' : ''}</p>
    <label className="tak"><input type="checkbox" checked={lider.wlasny} onChange={(e) => ustawLidera({ ...lider, wlasny: e.target.checked })} />Chcę nazwać lidera (inaczej gra wylosuje fikcyjną osobę)</label>
    {lider.wlasny && <div className="pola"><label>Imię<input value={lider.imie} maxLength={30} onChange={(e) => ustawLidera({ ...lider, imie: e.target.value })} /></label><label>Nazwisko<input value={lider.nazwisko} maxLength={40} onChange={(e) => ustawLidera({ ...lider, nazwisko: e.target.value })} /></label><Plec x={lider.plec} zmien={(plec) => ustawLidera({ ...lider, plec })} /></div>}
    <Scenariusze sl={sl} dla="istniejaca" x={scenariusz} zmien={ustawScenariusz} kolor={p.kolor} />
    {pole}<p className="przyciski"><button type="button" className="glowny" disabled={czeka || !gotowy} onClick={() => graj({ ...(scenariusz ? { scenariusz } : {}), rodzaj: 'istniejaca', partia: p.id, ...(lider.wlasny ? { lider: { imie: lider.imie.trim(), nazwisko: lider.nazwisko.trim(), plec: lider.plec } } : {}) })}>Zacznij grę</button></p>
  </section>}</>;
}
const Plec = ({ x, zmien }: { x: 'k' | 'm'; zmien: (x: 'k' | 'm') => void }) => <label>Płeć<select value={x} onChange={(e) => zmien(e.target.value as 'k' | 'm')}><option value="k">kobieta</option><option value="m">mężczyzna</option></select></label>;

function NowaPartia({ sl, graj, czeka, pole }: { sl: Slowniki; graj: (s: StartGry) => void; czeka: boolean; pole: React.ReactNode }) {
  const [d, ustaw] = useState<Nowa>(() => ({
    nazwa: '', skrot: '', kolor: sl.koloryPartii[0]!, linia: 'centryzm', logo: 'slonce', region: sl.wojewodztwa.find((w) => w.id === '14')?.id ?? sl.wojewodztwa[0]!.id, pozycje: sl.linie.find((l) => l.id === 'centryzm')!.pozycje,
    lider: { imie: '', nazwisko: '', plec: 'k', wiek: 45, przeszlosc: sl.przeszlosci[0]!.id, cechy: Object.fromEntries(sl.cechy.map((c) => [c, sl.punktyCech / sl.cechy.length])) as Polityk['cechy'] },
  }));
  const [scenariusz, ustawScenariusz] = useState('');
  const [bledy, ustawBledy] = useState<string[]>([]);
  const [proba, ustawProbe] = useState(false);
  useEffect(() => { let aktualne = true; void wolaj('sprawdzPartie', d).then((x) => { if (aktualne) ustawBledy(x); }); return () => { aktualne = false; }; }, [d]);
  const zmien = (x: Partial<Nowa>): void => ustaw({ ...d, ...x });
  const lider = (x: Partial<Polityk>): void => ustaw({ ...d, lider: { ...d.lider, ...x } });
  const linia = sl.linie.find((l) => l.id === d.linia)!;
  const zostalo = sl.punktyCech - sl.cechy.reduce((a, c) => a + d.lider.cechy[c], 0);
  const przeszlosc = sl.przeszlosci.find((x) => x.id === d.lider.przeszlosc)!;
  const rodziny = useMemo(() => [...new Set(sl.linie.map((l) => l.rodzina))], [sl]);
  const RODZINY: Record<string, string> = { liberalna: 'Liberalne', wolnosciowa: 'Wolnościowe', centrowa: 'Centrowe', lewicowa: 'Lewicowe', ludowa: 'Ludowe', centroprawicowa: 'Centroprawicowe', prawicowa: 'Prawicowe', narodowa: 'Narodowe', populistyczna: 'Populistyczne', samorzadowa: 'Samorządowe' };
  return <form className="kreator" onSubmit={(e) => { e.preventDefault(); ustawProbe(true); if (!bledy.length) graj({ ...(scenariusz ? { scenariusz } : {}), rodzaj: 'nowa', partia: { ...d, nazwa: d.nazwa.trim(), skrot: d.skrot.trim() } }); }}>
    <div className="kolumna">
      <section className="karta"><header><h2>Nazwa i znak</h2></header>
        <div className="pola"><label className="szeroko">Nazwa partii<input value={d.nazwa} maxLength={60} autoFocus onChange={(e) => zmien({ nazwa: e.target.value })} /></label><label>Skrót<input value={d.skrot} maxLength={8} onChange={(e) => zmien({ skrot: e.target.value })} /></label></div>
        <fieldset><legend>Znak</legend><div className="znaki">{Object.entries(ZNAKI).map(([id, [n]]) => <label key={id} title={n}><input type="radio" name="logo" checked={d.logo === id} onChange={() => zmien({ logo: id })} aria-label={n} /><Znak p={{ skrot: '', kolor: d.kolor, logo: id }} duzy /></label>)}</div></fieldset>
        <fieldset><legend>Kolor</legend><div className="znaki">{sl.koloryPartii.map((k) => <label key={k}><input type="radio" name="kolor" checked={d.kolor === k} onChange={() => zmien({ kolor: k })} aria-label={`Kolor ${k}`} /><span className="probka" style={{ background: k }} /></label>)}<label className="tak">własny <input type="color" value={d.kolor} onChange={(e) => zmien({ kolor: e.target.value })} aria-label="Własny kolor" /></label></div></fieldset>
      </section>
      <section className="karta"><header><h2>Program</h2></header>
        <label>Linia ideowa<select value={d.linia} onChange={(e) => zmien({ linia: e.target.value, pozycje: sl.linie.find((l) => l.id === e.target.value)!.pozycje })}>{rodziny.map((r) => <optgroup key={r} label={RODZINY[r] ?? r}>{sl.linie.filter((l) => l.rodzina === r).map((l) => <option key={l.id} value={l.id}>{l.nazwa}</option>)}</optgroup>)}</select></label>
        <p>{linia.opis}. {linia.stanowcze.length > 0 && <span className="drobne">Zmiana zdania w tych sprawach oburzy zwolenników: {linia.stanowcze.map((s) => mala(sl.osie.find((o) => o.id === s)!.nazwa)).join(', ')}.</span>}</p>
        <div className="osie">{sl.osie.map((o, i) => <label key={o.id}><b>{o.nazwa}</b><span>{o.lewy}</span><input type="range" min={1} max={7} step={0.1} value={d.pozycje![i]} aria-valuetext={`${d.pozycje![i]} w skali od 1 (${o.lewy}) do 7 (${o.prawy})`} onChange={(e) => zmien({ pozycje: d.pozycje!.map((x, j) => (j === i ? Number(e.target.value) : x)) })} /><span>{o.prawy}</span></label>)}</div>
      </section>
    </div>
    <div className="kolumna">
      <section className="karta"><header><h2>Lider</h2><button type="button" onClick={() => { void wolaj('losujLidera', { ziarno: noweZiarno() }).then(({ nazwa: _n, ...p }) => lider({ imie: p.imie, nazwisko: p.nazwisko, plec: p.plec, wiek: p.wiek, przeszlosc: p.przeszlosc })); }}>Wylosuj osobę</button></header>
        <div className="pola"><label>Imię<input value={d.lider.imie} maxLength={30} onChange={(e) => lider({ imie: e.target.value })} /></label><label>Nazwisko<input value={d.lider.nazwisko} maxLength={40} onChange={(e) => lider({ nazwisko: e.target.value })} /></label><Plec x={d.lider.plec} zmien={(plec) => lider({ plec })} /><label>Wiek<input type="number" min={25} max={85} value={d.lider.wiek} onChange={(e) => lider({ wiek: Number(e.target.value) })} /></label></div>
        <label>Przed polityką<select value={d.lider.przeszlosc} onChange={(e) => lider({ przeszlosc: e.target.value })}>{sl.przeszlosci.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
        <p>{przeszlosc.opis} <span className="drobne">{Object.entries(przeszlosc.cechy).map(([c, x]) => `${CECHA[c]![0]} ${x > 0 ? '+' : ''}${x}`).join(', ')}</span></p>
        <Wskazowki lista={przeszlosc.skutki.flatMap((s) => (s.co === 'kasa' ? [{ tekst: 'kasa', kierunek: s.zl > 0 ? 'plus' as const : 'minus' as const }] : s.co === 'znajomosc' ? [{ tekst: 'rozpoznawalność', kierunek: s.delta > 0 ? 'plus' as const : 'minus' as const }] : s.co === 'struktury' ? [{ tekst: 'struktury', kierunek: s.delta > 0 ? 'plus' as const : 'minus' as const }] : s.co === 'lider' ? [{ tekst: 'ocena lidera', kierunek: s.delta > 0 ? 'plus' as const : 'minus' as const }] : s.co === 'wiarygodnosc' ? [{ tekst: 'wiarygodność', kierunek: s.delta > 0 ? 'plus' as const : 'minus' as const }] : []))} />
        <fieldset className="cechy"><legend>Cechy <span className={zostalo < 0 ? 'zle' : 'drobne'}>do rozdania: {zostalo}</span></legend>{sl.cechy.map((c) => <div key={c}><span>{CECHA[c]![0]} <Info nazwa={`Do czego służy: ${CECHA[c]![0]}`}>{CECHA[c]![1]}.</Info></span>
          <button type="button" aria-label={`${CECHA[c]![0]}: mniej`} disabled={d.lider.cechy[c] <= sl.zakresCech[0]} onClick={() => lider({ cechy: { ...d.lider.cechy, [c]: d.lider.cechy[c] - 5 } })}>−</button><Pasek ile={d.lider.cechy[c]} kolor={d.kolor} opis={`${CECHA[c]![0]}: ${d.lider.cechy[c]} na 100`} /><b>{d.lider.cechy[c]}</b>
          <button type="button" aria-label={`${CECHA[c]![0]}: więcej`} disabled={d.lider.cechy[c] >= sl.zakresCech[1] || zostalo < 5} onClick={() => lider({ cechy: { ...d.lider.cechy, [c]: d.lider.cechy[c] + 5 } })}>+</button></div>)}</fieldset>
      </section>
      <section className="karta"><header><h2>Początek</h2></header>
        <label>Województwo, w którym zaczynasz<select value={d.region} onChange={(e) => zmien({ region: e.target.value })}>{sl.wojewodztwa.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
        <p className="drobne">Na start: {zl(sl.parametry.startNowejKasa)}, 300 członków i niemal zerowa rozpoznawalność. Do rejestracji trzeba {liczba(sl.podpisyRejestracja)} podpisów i kilku tygodni w sądzie.</p>
        <Scenariusze sl={sl} dla="nowa" x={scenariusz} zmien={ustawScenariusz} kolor={d.kolor} />
        {pole}
        {proba && bledy.length > 0 && <ul className="zle" role="alert">{bledy.map((b) => <li key={b}>{b}</li>)}</ul>}
        <p className="przyciski"><button type="submit" className="glowny" disabled={czeka}>Załóż partię</button></p>
      </section>
    </div>
  </form>;
}
