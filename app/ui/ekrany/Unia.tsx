/** Unia Europejska: akty i głosowania na żywo, Rada, Parlament, pieniądze, szczyty i wybory. */
import { useEffect, useState } from 'react';
import type { Glos, WidokAktu, WidokUnii } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Liczba, Okno, Pasek, Stan, Tabela, uzyjDanych, uzyjGry, Zakladki } from '../czesci.tsx';
import { dataDluga, dziesiate, ile, liczba, procent, TYGODNIE, zeZnakiem, zl } from '../format.ts';
import { wolaj } from '../klient.ts';
import { tempo } from '../sala.tsx';

const RODZAJ: Record<string, string> = { dyrektywa: 'dyrektywa', rozporzadzenie: 'rozporządzenie', decyzja: 'decyzja' };
const NAZWA: Record<Glos, string> = { za: 'Za', przeciw: 'Przeciw', wstrzymuje: 'Wstrzymanie' };
const ZNAK: Record<Glos, string> = { za: '✓', przeciw: '✕', wstrzymuje: '–' };
const POSLOWIE = ['poseł', 'posłów', 'posłów'] as const;
const PANSTWA = ['państwo', 'państwa', 'państw'] as const;
const STOSUNKI = (x: number): string => (x > 25 ? 'bardzo dobre' : x > 8 ? 'dobre' : x > -8 ? 'zwykłe' : x > -30 ? 'chłodne' : 'złe');
const bezRuchu = (): boolean => document.documentElement.dataset['ruch'] === 'false' || matchMedia('(prefers-reduced-motion: reduce)').matches;
type Akt = WidokUnii['akty'][number];
type Rob = ReturnType<typeof uzyjGry>['rob'];

// ---------- Głosowanie na żywo ----------

/** Stół Rady: 27 państw wokół owalu. Głosy pojawiają się po kolei. */
function StolRady({ panstwa, czesc, kraj }: { panstwa: WidokAktu['panstwa']; czesc: number; kraj: string }) {
  const n = panstwa.length;
  // Równe odstępy po obwodzie: dwa proste boki i dwa półkola
  const [bok, promien] = [330, 140];
  const obwod = 2 * bok + 2 * Math.PI * promien;
  const miejsce = (i: number): readonly [number, number] => {
    let d = (obwod * i) / n;
    if (d < bok) return [d - bok / 2, -promien];
    d -= bok;
    if (d < Math.PI * promien) { const a = d / promien - Math.PI / 2; return [bok / 2 + promien * Math.cos(a), promien * Math.sin(a)]; }
    d -= Math.PI * promien;
    if (d < bok) return [bok / 2 - d, promien];
    const a = (d - bok) / promien + Math.PI / 2;
    return [-bok / 2 + promien * Math.cos(a), promien * Math.sin(a)];
  };
  return <svg viewBox="-335 -172 670 344" className="stol-rady" role="img" aria-label="Stół Rady. Głosy każdego państwa są w tabeli poniżej.">
    <rect x={-260} y={-95} width={520} height={190} rx={95} className="blat" />
    {[...panstwa].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')).map((p, i) => {
      const jest = tempo(p.id) <= czesc;
      const [x, y] = miejsce(i);
      return <g key={p.id} transform={`translate(${x} ${y})`} className={`panstwo ${jest ? `g-${p.glos}` : ''} ${p.id === kraj ? 'nasz' : ''}`}><title>{`${p.nazwa}: ${jest ? NAZWA[p.glos].toLowerCase() : 'jeszcze nie głosowało'}`}</title>
        <circle r={21} /><text y={1}>{p.id}</text><text y={14} className="znak">{jest ? ZNAK[p.glos] : ''}</text></g>;
    })}
  </svg>;
}
/** Sala Parlamentu: posłowie siedzą grupami. Do chwili głosu widać kolor grupy, potem głos. */
function SalaPE({ grupy, glosy, czesc, nasi }: { grupy: WidokUnii['pe']['grupy']; glosy: Record<string, Record<Glos, number>> | null; czesc: number; nasi?: string | null }) {
  const kolejne = [...grupy].filter((g) => g.mandaty || glosy?.[g.id]).sort((a, b) => a.miejsce - b.miejsce);
  const miejsca = kolejne.flatMap((g) => {
    const x = glosy?.[g.id];
    if (!x) return Array.from({ length: g.mandaty }, () => ({ g, glos: null as Glos | null }));
    const l = (['za', 'przeciw', 'wstrzymuje'] as const).flatMap((k) => Array.from({ length: x[k] }, () => k as Glos));
    return l.map((_, i) => ({ g, glos: l[(i * 7 + 3) % l.length === 0 ? 0 : i]! as Glos | null }));
  });
  const razem = miejsca.length;
  const rzedy = 12;
  const pr = Array.from({ length: rzedy }, (_, i) => 100 + i * 14.5);
  const suma = pr.reduce((a, b) => a + b, 0);
  const pola = pr.flatMap((r) => { const n = Math.round((razem * r) / suma); return Array.from({ length: n }, (_, k) => ({ r, a: Math.PI * (k / (n - 1)) })); });
  while (pola.length < razem) pola.push({ r: pr.at(-1)! + 13, a: (pola.length * 0.31) % Math.PI });
  pola.length = razem;
  pola.sort((x, y) => x.a - y.a || x.r - y.r);
  return <svg viewBox="-278 -276 556 286" className="sala sala-pe" role="img" aria-label="Sala Parlamentu Europejskiego. Te same liczby są w tabeli grup.">
    {pola.map((m, i) => { const x = miejsca[i]!; const jest = x.glos !== null && tempo(`${i}-${x.g.id}`) <= czesc; return <circle key={i} cx={-m.r * Math.cos(m.a)} cy={-m.r * Math.sin(m.a)} r={4.9} className={`${jest ? `g-${x.glos}` : ''} ${nasi === x.g.id ? 'nasza' : ''}`} {...(jest ? {} : { fill: x.g.kolor, opacity: glosy ? 0.45 : 1 })}><title>{x.g.nazwa}</title></circle>; })}
    <text x={0} y={-14} textAnchor="middle" className="srodek">{razem}</text>
  </svg>;
}
function NaZywo({ akt, gdzie, w, zamknij }: { akt: WidokAktu; gdzie: 'rada' | 'parlament'; w: WidokUnii; zamknij: () => void }) {
  const [czesc, ustaw] = useState(bezRuchu() ? 1 : 0);
  useEffect(() => {
    if (bezRuchu()) return;
    const start = performance.now();
    let k = 0;
    const f = (): void => { const x = Math.min(1, (performance.now() - start) / 3800); ustaw((y) => Math.max(x, y)); if (x < 1) k = requestAnimationFrame(f); };
    k = requestAnimationFrame(f);
    return () => cancelAnimationFrame(k);
  }, []);
  const koniec = czesc >= 1;
  const rada = gdzie === 'rada';
  const jawne = akt.panstwa.filter((p) => tempo(p.id) <= czesc);
  const za = jawne.filter((p) => p.glos === 'za');
  const wszyscy = akt.panstwa.reduce((a, p) => a + p.ludnosc, 0);
  const ludnosc = (100 * za.reduce((a, p) => a + p.ludnosc, 0)) / wszyscy;
  const przyjete = rada ? akt.rada!.przyjete : akt.pe!.przyjete;
  const czescG = (n: number): number => (koniec ? n : Math.round(n * czesc));
  const trzeba = Math.ceil((w.progi.panstwa / 100) * akt.panstwa.length);
  return <Okno tytul={`${rada ? 'Rada Unii' : 'Parlament Europejski'}: ${akt.nazwa}`} zamknij={zamknij} szerokie>
    <dl className="tablica" aria-label="Tablica wyników">{(rada
      ? [['Za', za.length, 'dobrze'], ['Przeciw', jawne.filter((p) => p.glos === 'przeciw').length, 'zle'], ['Wstrzymało się', jawne.filter((p) => p.glos === 'wstrzymuje').length, ''], ['Ludność „za”', `${Math.round(ludnosc)}%`, '']] as const
      : [['Za', czescG(akt.pe!.za), 'dobrze'], ['Przeciw', czescG(akt.pe!.przeciw), 'zle'], ['Wstrzymało się', czescG(akt.pe!.wstrzymalo), '']] as const).map(([n, x, k]) => <div key={n} className={k}><dt>{n}</dt><dd>{x}</dd></div>)}
      <div><dt>Potrzeba</dt><dd className="maly">{rada ? (akt.jednomyslnie ? 'nikt przeciw' : `${trzeba} i ${w.progi.ludnosc}%`) : 'więcej za niż przeciw'}</dd></div></dl>
    <p className={`werdykt ${koniec ? (przyjete ? 'dobrze' : 'zle') : ''}`} role="status">{!koniec ? 'Trwa głosowanie…' : przyjete ? '✓ Przyjęte' : '✕ Odrzucone'}{koniec && rada ? `. ${akt.rada!.powod}.` : ''}</p>
    <p className="przyciski">{koniec ? <button type="button" className="glowny" autoFocus onClick={zamknij}>Dalej</button> : <button type="button" onClick={() => ustaw(1)}>Pokaż wynik od razu</button>}</p>
    {rada ? <StolRady panstwa={akt.panstwa} czesc={czesc} kraj={w.kraj} /> : <SalaPE grupy={w.pe.grupy} glosy={akt.pe!.grupy} czesc={czesc} nasi={w.pe.grupa} />}
    {koniec && (rada
      ? <details><summary>Głosy wszystkich państw</summary><Tabela tekstowa opis="Głosy w Radzie" glowka={['Państwo', 'Głos', 'Ludność', 'Dlaczego']} wiersze={akt.panstwa.map((p) => [p.nazwa, `${ZNAK[p.glos]} ${NAZWA[p.glos]}`, `${dziesiate(p.ludnosc / 1e6)} mln`, p.powod])} /></details>
      : <details open><summary>Głosy grup</summary><Tabela opis="Głosy w Parlamencie" glowka={['Grupa', 'Za', 'Przeciw', 'Wstrzymało się']} wiersze={w.pe.grupy.filter((g) => akt.pe!.grupy[g.id]).map((g) => { const x = akt.pe!.grupy[g.id]!; return [<><Kropka kolor={g.kolor} />{g.nazwa}</>, x.za, x.przeciw, x.wstrzymuje]; })} /></details>)}
  </Okno>;
}

// ---------- Akty ----------

function WyborGlosu({ nazwa, wartosc, brak, ustaw, zablokowane }: { nazwa: string; wartosc: Glos | null; brak: string; ustaw: (g: Glos | null) => void; zablokowane: boolean }) {
  return <label className="pole">{nazwa}<select value={wartosc ?? ''} disabled={zablokowane} onChange={(e) => ustaw((e.target.value || null) as Glos | null)}><option value="">{brak}</option>{(Object.keys(NAZWA) as Glos[]).map((g) => <option key={g} value={g}>{NAZWA[g]}</option>)}</select></label>;
}
function Rozmowy({ nr, w }: { nr: number; w: WidokUnii }) {
  const { rob, zajete } = uzyjGry();
  const [filtr, ustawFiltr] = useState<'inni' | 'wszyscy'>('inni');
  const a = uzyjDanych('uniaAkt', { nr });
  if (!a) return <p aria-busy>Liczę głosy…</p>;
  const cel = a.kraj.glos;
  const lista = a.panstwa.filter((p) => p.id !== w.kraj && (filtr === 'wszyscy' || p.glos !== cel));
  return <div className="rozmowy">
    <div className="wiersz"><b>Rozmowy ze stolicami</b><span className="drobne">Zostało w tym tygodniu: {w.rozmowy.zostalo} z {w.rozmowy.razem}</span>
      <label>Pokaż<select value={filtr} onChange={(e) => ustawFiltr(e.target.value as typeof filtr)}><option value="inni">myślących inaczej niż my</option><option value="wszyscy">wszystkie państwa</option></select></label></div>
    {a.bezNas === true && <p className="drobne">Według dyplomatów projekt przejdzie także bez naszego głosu.</p>}
    <Tabela tekstowa opis="Stanowiska państw" glowka={['Państwo', 'Dziś', 'Dlaczego', 'Stosunki', '']} wiersze={lista.map((p) => [
      <>{p.nazwa} <small>{dziesiate(p.ludnosc / 1e6)} mln</small></>, <span className={p.glos === 'za' ? 'dobrze' : p.glos === 'przeciw' ? 'zle' : ''}>{ZNAK[p.glos]} {NAZWA[p.glos]}{p.umowa ? ' (umowa)' : p.pewny ? '' : ' ?'}</span>, <span className="drobne">{p.powod}</span>, <span className="drobne">{STOSUNKI(p.relacje)}</span>,
      w.kieruje && p.glos !== cel && cel !== 'wstrzymuje' ? <span className="wiersz">
        {p.wymiana && <button type="button" disabled={zajete || !w.rozmowy.zostalo} title={`W zamian zagłosujemy „${NAZWA[p.wymiana.glos].toLowerCase()}” w sprawie: ${p.wymiana.akt}`} onClick={() => void rob('negocjujUE', { nr, kraj: p.id, sposob: 'glos' })}>Głos za głos ({p.wymiana.szansa}%)</button>}
        <button type="button" disabled={zajete || !w.rozmowy.zostalo} title="Nie udaje się za darmo: odmowa psuje stosunki" onClick={() => void rob('negocjujUE', { nr, kraj: p.id, sposob: 'presja' })}>Naciskaj ({p.presja}%)</button></span> : '',
    ])} />
    <p className="drobne">Znak „?” oznacza państwo, które może zmienić zdanie na sali. „Głos za głos” zobowiązuje nas przy innym projekcie. Złamana obietnica długo psuje stosunki.</p>
  </div>;
}
function KartaAktu({ a, w, obejrzyj }: { a: Akt; w: WidokUnii; obejrzyj: (nr: number, gdzie: 'rada' | 'parlament', teraz: boolean) => void }) {
  const { v, rob, zajete } = uzyjGry();
  const [otwarte, ustaw] = useState(false);
  const pe = a.etap === 'parlament';
  const blokada = zajete || v.faza === 'po';
  return <Karta tytul={a.nazwa} klasa="akt-ue" dodatek={<span className="termin">{RODZAJ[a.rodzaj]} · {pe ? 'Parlament' : 'Rada'} {a.za! <= 1 ? 'w tym tygodniu' : `za ${ile(a.za!, TYGODNIE)}`}</span>}>
    <p>{a.opis}</p>
    <ol className="etapy" aria-label="Droga projektu"><li className="bylo">Komisja</li><li className={pe ? 'teraz' : 'bylo'}>Parlament</li><li className={pe ? '' : 'teraz'}>Rada</li><li>{a.rodzaj === 'dyrektywa' ? 'Ustawa w kraju' : 'Działa od razu'}</li></ol>
    <p className="drobne">{a.tryb === 'jednomyslnosc' ? 'W Radzie potrzebna jest zgoda wszystkich: każde państwo ma weto.' : 'W Radzie wystarczy większość państw i ludności.'}{a.wdrozenie ? ` Na ustawę będzie ${a.wdrozenie} tygodni.` : ''}{a.fundusze ? ` Zmienia unijne pieniądze dla kraju (${a.fundusze > 0 ? 'więcej' : 'mniej'}).` : ''}{a.skala < 1 ? ` Po ustępstwach zostało ${Math.round(100 * a.skala)}% projektu.` : ''}</p>
    {a.peprognoza && <p>Sztab w Parlamencie liczy: {a.peprognoza.za} za, {a.peprognoza.przeciw} przeciw. <span className="drobne">{a.sprawozdawca ? `Projekt prowadzi: ${a.sprawozdawca}.` : 'Sprawozdanie jest jeszcze wolne.'}</span></p>}
    {a.prognoza && <p>Dyplomaci w Radzie liczą: {ile(a.prognoza.za, PANSTWA)} za, {Math.round(a.prognoza.ludnosc)}% ludności. <b className={a.prognoza.przyjete ? 'dobrze' : 'zle'}>{a.prognoza.przyjete ? '✓ przejdzie' : '✕ nie przejdzie'}</b>. <span className="drobne">{a.prognoza.powod}.</span></p>}
    <p className="drobne">Nasz kraj: <b>{NAZWA[a.kraj.glos].toLowerCase()}</b>. {a.kraj.powody.slice(0, 2).join('. ')}. Dla Waszej partii: {a.partia > 0.35 ? 'zgodne z programem' : a.partia < -0.35 ? 'sprzeczne z programem' : 'bez wyraźnego zdania'}.</p>
    <div className="wiersz">
      {pe && w.pe.moi > 0 && <WyborGlosu nazwa="Nasi posłowie" wartosc={a.poslowie.nasze} brak={`bez instrukcji (${NAZWA[a.poslowie.glos!].toLowerCase()})`} zablokowane={blokada} ustaw={(glos) => void rob('stanowiskoUE', { nr: a.nr, gdzie: 'poslowie', glos })} />}
      {w.kieruje && <WyborGlosu nazwa="Nasz kraj w Radzie" wartosc={a.kraj.nasze} brak={`rząd zdecyduje (${NAZWA[a.kraj.glos].toLowerCase()})`} zablokowane={blokada} ustaw={(glos) => void rob('stanowiskoUE', { nr: a.nr, gdzie: 'kraj', glos })} />}
      {a.doGlosowania && <button type="button" className="glowny" disabled={blokada} onClick={() => obejrzyj(a.nr, pe ? 'parlament' : 'rada', true)}>Głosowanie na żywo</button>}
      {!pe && <button type="button" onClick={() => obejrzyj(a.nr, 'parlament', false)}>Jak głosował Parlament</button>}
    </div>
    {pe && w.pe.moi > 0 && !a.sprawozdawca && <div className="wiersz"><span>Weź sprawozdanie ({w.pe.koszty.sprawozdanie} pkt wpływu, macie {w.pe.wplyw}):</span>{([[0, 'bez zmian w treści'], [-1, 'przesuń'], [1, 'przesuń']] as const).map(([k, n]) => <button key={k} type="button" disabled={blokada || w.pe.wplyw < w.pe.koszty.sprawozdanie} onClick={() => void rob('sprawozdanieUE', { nr: a.nr, kierunek: k })}>{k ? `${n} ${KIERUNKI(a.os)[k < 0 ? 0 : 1]}` : n}</button>)}</div>}
    <div className="wiersz"><button type="button" aria-expanded={otwarte} onClick={() => ustaw(!otwarte)}>{otwarte ? 'Zwiń państwa' : 'Stanowiska państw i rozmowy'}</button>
      {w.kieruje && !pe && <button type="button" disabled={blokada || !w.rozmowy.zostalo} title="Projekt słabnie, ale łatwiej zebrać głosy" onClick={() => void rob('ustepstwoUE', { nr: a.nr })}>Złagodź projekt</button>}</div>
    {otwarte && <Rozmowy nr={a.nr} w={w} />}
  </Karta>;
}
/** Końce osi poglądów nazywa słownik gry, więc przyciski mówią to samo, co wykresy partii. */
let konce: Record<string, readonly [string, string]> = {};
const KIERUNKI = (os: string): readonly [string, string] => konce[os] ?? ['w lewo', 'w prawo'];

function Wdrazanie({ w }: { w: WidokUnii }) {
  const { rob, zajete, v } = uzyjGry();
  return <Karta tytul="Ustawy, które musimy uchwalić" dodatek={<Info>Dyrektywa działa w kraju dopiero po uchwaleniu ustawy. Gdy termin minie, Komisja najpierw wzywa, potem skarży kraj do Trybunału, a na końcu płacimy co tydzień. Każda sprawa w Trybunale zmniejsza też wypłaty dla samorządów. W grze te kroki idą szybciej niż w rzeczywistości.</Info>}>
    {!w.wdrozenia.length && <p>Wszystko wdrożone.</p>}
    <ul className="wdrozenia">{w.wdrozenia.map((x) => <li key={x.nr}>
      <b>{x.nazwa}</b><p>{x.opis}</p>
      <p className={x.krok ? 'zle' : 'drobne'}>{x.zostalo > 0 ? `Zostało ${ile(x.zostalo, TYGODNIE)}` : `Po terminie: ${ile(-x.zostalo, TYGODNIE)}. Etap: ${x.etap}`}{x.kary ? `. Zapłacone kary: ${liczba(x.kary)} mln zł` : ''}.</p>
      {x.druk !== null ? <p className="drobne">Ustawa jest już w parlamencie (druk nr {x.druk}).</p> : <div className="wiersz">{(w.kieruje || v.rzad.udzial[v.gracz] ? [['rzadowy', 'Złóż jako projekt rządowy']] as const : [['poselski', 'Złóż jako projekt poselski']] as const).map(([tryb, n]) => <button key={tryb} type="button" disabled={zajete || v.faza === 'po'} onClick={() => void rob('projekt', { rodzaj: 'program', tresc: [x.program], tryb })}>{n}</button>)}</div>}
    </li>)}</ul>
  </Karta>;
}
function Akty({ w, obejrzyj }: { w: WidokUnii; obejrzyj: Parameters<typeof KartaAktu>[0]['obejrzyj'] }) {
  return <div className="z-boku"><div>
    {w.akty.map((a) => <KartaAktu key={a.nr} a={a} w={w} obejrzyj={obejrzyj} />)}
    {!w.akty.length && <Karta><p>W tej chwili żaden projekt nie czeka na głosowanie. Komisja co kilka tygodni zgłasza nowe.</p></Karta>}
  </div><div>
    <Wdrazanie w={w} />
    {w.obietnice.length > 0 && <Karta tytul="Co obiecaliśmy"><ul className="bez-numerow">{w.obietnice.map((o, i) => <li key={i}><b>{o.kraj}</b>: zagłosujemy „{NAZWA[o.glos].toLowerCase()}”. <span className="drobne">{o.akt}</span></li>)}</ul></Karta>}
    <Karta tytul="Rozstrzygnięte"><ul className="glosowania-krotko">{w.dawne.map((a) => <li key={a.nr}><span className={a.etap === 'przyjety' ? 'dobrze' : 'zle'} aria-label={a.etap === 'przyjety' ? 'przyjęte' : 'odrzucone'}>{a.etap === 'przyjety' ? '✓' : '✕'}</span><span>{a.nazwa}<small>{a.rada ? `Rada: ${a.rada.za} państw, ${Math.round(a.rada.ludnosc)}% ludności. My: ${NAZWA[a.kraj.glos].toLowerCase()}` : 'odrzucone w Parlamencie'}</small></span><button type="button" className="lacze" onClick={() => obejrzyj(a.nr, a.rada ? 'rada' : 'parlament', false)}>Przebieg</button></li>)}</ul>
      {!w.dawne.length && <p className="drobne">Jeszcze nic nie rozstrzygnięto.</p>}</Karta>
  </div></div>;
}

// ---------- Przegląd, pieniądze ----------

function Przeglad({ w }: { w: WidokUnii }) {
  const { rob, zajete, v } = uzyjGry();
  const f = w.fundusze;
  return <>
    <Karta tytul="Jak głos z kraju trafia do Unii i z powrotem"><ol className="lancuch">
      <li><b>Wybory do Sejmu</b><span>wyłaniają rząd{w.szef ? `. Dziś kieruje nim ${w.szef}` : ''}</span></li><li><b>Rząd</b><span>oddaje głos Polski w Radzie i negocjuje na szczytach</span></li><li><b>Prawo unijne</b><span>wymaga ustaw. Zaległych: {w.wdrozenia.filter((x) => x.krok > 0).length}</span></li><li><b>Fundusze</b><span>dają dziś {procent(f.poziom)} tego, co na początku gry</span></li><li><b>Samorządy</b><span>mają {procent(f.indeks)} dawnych dochodów. To zmienia oceny ich gospodarzy</span></li>
    </ol></Karta>
    <div className="dwie">
      <Karta tytul="Unijne pieniądze" dodatek={<Info>Kwota roczna i udział funduszy w dochodach samorządów to założenia gry, a nie dane z budżetu. Liczą się zmiany: mniej funduszy to mniej inwestycji i gorsze oceny w miastach i powiatach.</Info>}>
        <dl className="liczby"><Liczba nazwa="Rocznie dla kraju" wartosc={`${dziesiate(f.rocznie)} mld zł`} zmiana={`na początku ${dziesiate(f.start)}`} zla={f.poziom < 95} /><Liczba nazwa="Wpływ na dochody samorządów" wartosc={zeZnakiem(f.wDochodach, procent)} zla={f.wDochodach < 0} />{f.zamrozone > 0 && <Liczba nazwa="Zamrożone" wartosc={`${f.zamrozone}%`} zla />}{f.potracone > 0 && <Liczba nazwa="Potrącone za zaległości" wartosc={procent(f.potracone)} zla />}{f.kary > 0 && <Liczba nazwa="Zapłacone kary" wartosc={`${liczba(f.kary)} mln zł`} zla />}</dl>
        <p className="drobne">{f.uzgodnione ? `Następny wieloletni budżet jest uzgodniony: ${f.nowy}% obecnego poziomu, od ${dataDluga(f.od)}. Zmiana dochodzi do samorządów stopniowo.` : `Następny wieloletni budżet nie jest jeszcze uzgodniony. Bez zgody od ${dataDluga(f.od)} wypłaty maleją.`}</p>
        <label className="pole">Komu najpierw<select value={f.podzial} disabled={zajete || !w.kieruje || v.faza === 'po'} onChange={(e) => void rob('podzialUE', { podzial: e.target.value })}>{f.podzialy.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
        <p className="drobne">{f.podzialy.find((x) => x.id === f.podzial)!.opis}{w.kieruje ? '' : ' Decyduje rząd.'}</p>
      </Karta>
      <Karta tytul="Nadzór Komisji" dodatek={<Info>Ocena praworządności to umowny wskaźnik gry. Zmieniają ją konkretne ustawy o sądach i ustroju, tak samo dla każdej partii. Jej poziom na starcie to założenie.</Info>}>
        <p>Praworządność: <b>{w.prawo.wynik}</b> na 100</p><Pasek ile={w.prawo.wynik} opis={`Ocena ${w.prawo.wynik}, próg ${w.prawo.prog}`} znacznik={w.prawo.prog} />
        <p className="drobne">Poniżej {w.prawo.prog} Komisja może zaproponować zamrożenie pieniędzy. Decyduje Rada. Odblokowanie przy {w.prawo.odblokowanie}.</p>
        {w.prawo.glosowanieZa !== null && <p className="zle">Za {ile(Math.max(1, w.prawo.glosowanieZa), TYGODNIE)} Rada zagłosuje nad zamrożeniem funduszy.</p>}
        <p>Deficyt: <b>{procent(w.deficyt.jest)}</b> PKB, limit {w.deficyt.prog}%. {w.deficyt.trwa ? <span className="zle">Trwa procedura nadmiernego deficytu.</span> : <span className="dobrze">✓ Bez procedury.</span>}</p>
        <p className="drobne">W procedurze liczy się kierunek: gdy deficyt nie maleje, Komisja krytykuje rząd co pół roku.</p>
      </Karta>
    </div>
    <div className="dwie"><Wdrazanie w={w} />
      <Karta tytul="Nasi ludzie w Brukseli">
        <p><b>Komisarz</b>: {w.komisarz.osoba ? <Czlowiek id={w.komisarz.osoba} nazwa={w.komisarz.nazwa} partia={w.komisarz.partia} /> : `${w.komisarz.nazwa} (${w.komisarz.skrot})`}, teka: {w.komisarz.teka}. Kadencja do {dataDluga(w.komisarz.do)}.</p>
        <ul className="bez-numerow">{w.osoby.filter((o) => o.funkcja === 'posel').map((o) => <li key={o.id} className="wiersz"><Czlowiek id={o.id} nazwa={o.nazwa} partia={o.partia} />{o.moja && <button type="button" disabled={zajete} onClick={() => void rob('sciagnijUE', { id: o.id })}>Ściągnij do kraju</button>}</li>)}</ul>
        <p className="drobne">{w.osoby.length ? 'Kto pracuje w Brukseli, nie może być w kraju ministrem ani posłem.' : 'Po wyborach do Parlamentu Europejskiego pojawią się tu znane twarze z czołowych miejsc list.'}</p>
      </Karta></div>
  </>;
}

// ---------- Parlament ----------

function ParlamentUE({ w }: { w: WidokUnii }) {
  const { v, rob, zajete } = uzyjGry();
  const { pe } = w;
  const [nazwa, ustawNazwe] = useState('');
  const blokada = zajete || v.faza === 'po';
  const moja = pe.grupy.find((g) => g.id === pe.grupa);
  return <div className="z-boku"><div>
    <Karta tytul="Grupy w Parlamencie" dodatek={<span className="drobne">{pe.razem} posłów, kadencja do {dataDluga(pe.koniec)}</span>}>
      <SalaPE grupy={pe.grupy} glosy={null} czesc={0} nasi={pe.grupa} />
      <Tabela tekstowa opis="Grupy polityczne" glowka={['Grupa', 'Mandaty', 'Nasze partie', 'Od Was', '']} wiersze={pe.grupy.map((g) => [
        <span title={g.opis}><Kropka kolor={g.kolor} />{g.nazwa}{g.izolowana && <small> · bez stanowisk</small>}</span>, g.mandaty, g.nasi.map((x) => `${x.skrot} ${x.n}`).join(', ') || '–', g.odleglosc < 0.9 ? 'blisko' : g.odleglosc < 1.75 ? 'średnio' : 'daleko',
        pe.moi ? (g.przeszkoda ? <span className="drobne">{g.przeszkoda}</span> : <button type="button" disabled={blokada} onClick={() => void rob('grupaPE', { grupa: g.id })}>Przejdź</button>) : '',
      ])} />
      <p className="drobne">Większość nie oddaje stanowisk grupom, które stoją najdalej od reszty w sprawie samej Unii. Ta zasada jest jednakowa dla wszystkich i zależy od poglądów, a nie od nazwy.</p>
    </Karta>
  </div><div>
    <Karta tytul="Wasza delegacja">{pe.moi ? <>
      <p>{ile(pe.moi, POSLOWIE)}, grupa: <b>{moja?.nazwa}</b>.</p><p>Wpływy: <b>{pe.wplyw}</b> na 100</p><Pasek ile={pe.wplyw} opis={`Wpływy ${pe.wplyw} na 100`} />
      <p className="drobne">Rosną co tydzień z pracą posłów i ze stanowiskami. Wydajecie je na sprawozdania, stanowiska i zaproszenia do własnej grupy.</p></> : <p>Nie macie posłów w tym Parlamencie. Następna szansa: wybory {dataDluga(w.wybory.nastepne)}.</p>}</Karta>
    <Karta tytul="Stanowiska" dodatek={<Info>Dzielą się między grupy według wielkości, a w grupie między państwa. Podział jest na początku kadencji i w jej połowie. Między podziałami można zabiegać o wolne miejsce.</Info>}>
      <Tabela tekstowa opis="Stanowiska w Parlamencie" glowka={['Stanowisko', 'Z naszego kraju', '']} wiersze={pe.stanowiska.map((x) => [x.nazwa, [...new Set(x.nasze.map((y) => y.skrot))].map((k) => { const n = x.nasze.filter((y) => y.skrot === k).length; return n > 1 ? `${k} ×${n}` : k; }).join(', ') || '–', pe.moi && x.nasze.length < x.ile ? <button type="button" disabled={blokada || pe.wplyw < pe.koszty.stanowisko} onClick={() => void rob('stanowiskoPE', { id: x.id })}>Zabiegaj ({pe.koszty.stanowisko})</button> : ''])} />
      {pe.podzial && <p className="drobne">Następny podział: {dataDluga(pe.podzial)}.</p>}</Karta>
    {pe.moi > 0 && <Karta tytul={pe.wlasna ? pe.wlasna.nazwa : 'Własna grupa'}>
      <p>Potrzeba {pe.warunki.trzebaPoslow} posłów z {pe.warunki.trzebaPanstw} państw. {pe.wlasna ? 'Grupa ma' : 'Macie'}: <b>{pe.warunki.poslowie}</b> z <b>{pe.warunki.panstwa}</b>.</p>
      {!pe.wlasna && <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('zalozPE', { nazwa }); }}><input value={nazwa} maxLength={40} placeholder="Nazwa grupy" aria-label="Nazwa grupy" onChange={(e) => ustawNazwe(e.target.value)} /><button type="submit" disabled={blokada || pe.warunki.poslowie < pe.warunki.trzebaPoslow || pe.warunki.panstwa < pe.warunki.trzebaPanstw}>Załóż grupę</button></form>}
      <Tabela tekstowa opis="Delegacje, które mogą wejść do grupy" glowka={['Delegacja', 'Posłowie', '']} wiersze={pe.delegacje.map((x) => [<>{x.nazwa} <small>z grupy {x.grupa}</small></>, x.poslowie, x.zaproszona ? <span className="dobrze">✓ zgoda</span> : <button type="button" disabled={blokada || pe.wplyw < pe.koszty.zaproszenie} onClick={() => void rob('zaprosPE', { kraj: x.kraj, grupa: x.id })}>Zaproś ({x.szansa}%)</button>])} />
      {!pe.delegacje.length && <p className="drobne">Nikt nie jest teraz zainteresowany.</p>}</Karta>}
  </div></div>;
}

// ---------- Państwa i szczyty ----------

function Panstwa({ w }: { w: WidokUnii }) {
  const grupa = (id: string) => w.pe.grupy.find((g) => g.id === id);
  const razem = w.panstwa.reduce((a, p) => a + p.ludnosc, 0);
  return <div className="z-boku"><div><Karta tytul="Państwa Unii" dodatek={<Info>Rządy i ich poglądy są uproszczone. Kto rządzi na początku gry, pochodzi z publicznych list szefów rządów, a poglądy z badania ekspertów (CHES). Wybory w grze zmieniają je losowo.</Info>}>
    <Tabela tekstowa opis="Państwa Unii" glowka={['Państwo', 'Ludność', 'Rząd', 'Wobec Unii', 'Stosunki z nami', 'Wybory']} wiersze={w.panstwa.map((p) => [p.id === w.kraj ? <b>{p.nazwa}</b> : p.nazwa, <>{dziesiate(p.ludnosc / 1e6)} mln <small>{procent((100 * p.ludnosc) / razem)}</small></>, <><Kropka kolor={grupa(p.grupa)?.kolor ?? '#888'} />{grupa(p.grupa)?.skrot}</>, p.europa < 2.6 ? 'więcej integracji' : p.europa < 4 ? 'raczej za' : p.europa < 5.2 ? 'ostrożnie' : 'mniej integracji', p.id === w.kraj ? '–' : `${STOSUNKI(p.relacje)} (${zeZnakiem(p.relacje, String)})`, dataDluga(p.wybory)])} />
  </Karta></div><div>
    <Karta tytul="Szczyty" dodatek={<Info>Szefowie rządów spotykają się co najmniej dwa razy w każdym półroczu. Jeśli rządem kieruje Wasza partia, przed szczytem dostaniesz pytanie na pulpicie: najpierw cel, potem trzy rundy rozmów i słowa do kamer.</Info>}>
      {w.szczyt && <p className="wyroznione">Trwa: {w.szczyt.temat}, runda {w.szczyt.runda}. Decyzja czeka na pulpicie.</p>}
      <ul className="bez-numerow">{w.szczyty.map((x) => <li key={x.data}><b>{x.temat}</b> <span className="drobne">{dataDluga(x.data)}, {x.kto}</span><br />{x.cel}: {x.weto ? 'zerwane rozmowy' : `${x.wynik} na 100`}{!x.weto && <Pasek ile={x.wynik} opis={`Wynik ${x.wynik} na 100`} />}</li>)}</ul>
      {!w.szczyty.length && !w.szczyt && <p className="drobne">W tej grze nie było jeszcze szczytu.</p>}</Karta>
  </div></div>;
}

// ---------- Wybory ----------

function WyboryUE({ w, rob }: { w: WidokUnii; rob: Rob }) {
  const { v, zajete } = uzyjGry();
  const x = w.wybory;
  const [kto, ustawKto] = useState('');
  return <div className="dwie">
    {x.data ? <Karta tytul={`Wybory ${dataDluga(x.data)}`} dodatek={<Info>53 mandaty dzielą się w całym kraju metodą D’Hondta, a dopiero potem między 13 okręgów. Próg to 5%, także dla koalicji.</Info>}>
      <label className="pole">Pieniądze na kampanię<select value={x.kampania} disabled={zajete} onChange={(e) => void rob('kampaniaUE', { poziom: Number(e.target.value) })}>{x.kampanie.map((k, i) => <option key={i} value={i} disabled={i < x.kampania}>{k.nazwa}{k.zl ? ` (${zl(k.zl)})` : ''}</option>)}</select></label>
      <label className="pole">Wspólna lista<select value={x.wspolna ?? ''} disabled={zajete} onChange={(e) => void rob('listaUE', { partia: e.target.value || null })}><option value="">idziemy sami</option>{x.chetni.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>
      {!x.chetni.length && <p className="drobne">Nikt nie chce teraz wspólnej listy. Potrzebne są podobne poglądy, znośne stosunki i to, żeby któreś z Was bało się progu.</p>}
      <h3>Znane twarze na czele list ({x.listy.length} z {x.maks})</h3>
      <ul className="bez-numerow">{x.listy.map((o) => <li key={o.id} className="wiersz">{o.nazwa}<button type="button" disabled={zajete} onClick={() => void rob('lokomotywa', { id: o.id, tak: false })}>Zostaje w kraju</button></li>)}</ul>
      {x.listy.length < x.maks && <div className="wiersz"><select value={kto} aria-label="Osoba na czoło listy" onChange={(e) => ustawKto(e.target.value)}><option value="">Wybierz osobę</option>{x.ludzie.map((o) => <option key={o.id} value={o.id}>{o.nazwa} ({o.znana}){o.funkcja ? `, ${o.funkcja}` : ''}</option>)}</select><button type="button" disabled={zajete || !kto} onClick={() => { void rob('lokomotywa', { id: kto, tak: true }); ustawKto(''); }}>Na listę</button></div>}
      <p className="drobne">Znana osoba przyciąga głosy. Po wygranej wyjedzie: odda mandat i funkcje w kraju, a partia straci jej twarz i pracę w terenie. Liczba w nawiasie to rozpoznawalność i charyzma.</p>
    </Karta> : <Karta tytul="Następne wybory"><p>Odbędą się {dataDluga(x.nastepne)}. Listy i kampania otworzą się trzy miesiące wcześniej.</p><p className="drobne">Wynik zmienia nie tylko skład Parlamentu. Rosną albo maleją lojalność w partii, żądania koalicjantów i siła przed wyborami do Sejmu.</p></Karta>}
    {x.wynik ? <Karta tytul={`Wynik z ${dataDluga(x.wynik.data)}`} dodatek={<span className="drobne">frekwencja {procent(x.wynik.frekwencja)}</span>}>
      <Tabela opis="Wyniki wyborów do Parlamentu Europejskiego" glowka={['Partia', 'Wynik', 'Ostatni sondaż', 'Mandaty', 'Zmiana']} wiersze={x.wynik.partie.map((p) => [<><Kropka kolor={p.kolor} />{p.id === v.gracz ? <b>{p.skrot}</b> : p.skrot}{p.lista && <small> lista {p.lista}</small>}</>, procent(p.procent), procent(p.sondaz), p.mandaty, zeZnakiem(p.mandaty - p.przed, String)])} />
      <p className="drobne">Przy wspólnej liście wynik partii to głosy, które wniosła. Mandaty dzielą się w tej samej proporcji.</p></Karta> : <Karta tytul="Sondaże krajowe"><Tabela opis="Średnia sondaży" glowka={['Partia', 'Średnia']} wiersze={x.sondaze.map((p) => [p.skrot, procent(p.sondaz)])} /><p className="drobne">W wyborach europejskich głosuje mniej osób niż w krajowych, dlatego wynik może się wyraźnie różnić.</p></Karta>}
  </div>;
}

export function Unia() {
  const { v, sl, rob } = uzyjGry();
  const w = uzyjDanych('unia');
  const [zakladka, ustaw] = useState(v.unia.glosowania.length || v.unia.ostatnie.length ? 'akty' : 'przeglad');
  const [pokaz, ustawPokaz] = useState<{ akt: WidokAktu; gdzie: 'rada' | 'parlament' } | null>(null);
  konce = Object.fromEntries(sl.osie.map((o) => [o.nazwa, [`w stronę: ${o.lewy}`, `w stronę: ${o.prawy}`] as const]));
  if (!w) return <Stan tytul="Unia Europejska" />;
  const obejrzyj = (nr: number, gdzie: 'rada' | 'parlament', teraz: boolean): void => {
    void (async () => { if (teraz && !(await rob('glosujUE', { nr })).ok) return; const akt = await wolaj('uniaAkt', { nr }); if (akt?.[gdzie === 'rada' ? 'rada' : 'pe']) ustawPokaz({ akt, gdzie }); })();
  };
  return <><h1>Unia Europejska</h1>
    <Zakladki wybrana={zakladka} wybierz={ustaw} lista={[['przeglad', 'Przegląd i pieniądze'], ['akty', `Projekty i głosowania (${w.akty.length})`], ['parlament', 'Parlament'], ['panstwa', 'Państwa i szczyty'], ['wybory', w.wybory.data ? 'Wybory (trwają)' : 'Wybory']]} />
    {zakladka === 'przeglad' ? <Przeglad w={w} /> : zakladka === 'akty' ? <Akty w={w} obejrzyj={obejrzyj} /> : zakladka === 'parlament' ? <ParlamentUE w={w} /> : zakladka === 'panstwa' ? <Panstwa w={w} /> : <WyboryUE w={w} rob={rob} />}
    {pokaz && <NaZywo key={`${pokaz.akt.nr}${pokaz.gdzie}`} akt={pokaz.akt} gdzie={pokaz.gdzie} w={w} zamknij={() => ustawPokaz(null)} />}
  </>;
}
