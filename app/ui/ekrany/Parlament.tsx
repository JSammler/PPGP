import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Glos, WidokParlamentu } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { dataDluga, dataKrotka, dziesiate, ETAP, GLOS, ile, koszt, MANDATY, TYGODNIE } from '../format.ts';
import { SalaObrad } from '../sala.tsx';
import { KtoRzadzi, NaPosiedzeniu } from '../panstwo.tsx';
import { Mownica } from './Mownica.tsx';
import { Poprawki } from './Poprawki.tsx';
import { Sledcza } from './Sledcza.tsx';

type Druk = WidokParlamentu['druki'][number];
type Glosowanie = Druk['glosowania'][number];

export function Glosy({ g, nazwa, miniony }: { g: { za: number; przeciw: number; wstrzymuje: number; potrzeba: number }; nazwa: string; miniony?: boolean }) {
  const razem = Math.max(1, g.za + g.przeciw + g.wstrzymuje);
  return <div className="glosy" role="img" aria-label={`${nazwa}: ${g.za} za, ${g.przeciw} przeciw, ${g.wstrzymuje} wstrzymuje się, potrzeba ${g.potrzeba}`}>
    <span className="tor"><i className="za" style={{ width: `${(100 * g.za) / razem}%` }} /><i className="wstrzymuje" style={{ width: `${(100 * g.wstrzymuje) / razem}%` }} /><i className="przeciw" style={{ width: `${(100 * g.przeciw) / razem}%` }} /><b style={{ left: `${Math.min(100, (100 * g.potrzeba) / razem)}%` }} /></span>
    <small><b className={g.za >= g.potrzeba ? 'dobrze' : 'zle'}>{g.za} za</b>, {g.wstrzymuje} {miniony ? 'wstrzymało się' : 'wstrzyma się'}, {g.przeciw} przeciw. Potrzeba {g.potrzeba}.</small></div>;
}
export function WynikGlosowania({ g, otwarte }: { g: Glosowanie; otwarte?: boolean }) {
  const partia = uzyjPartii();
  if (g.kandydaci) return <details className="glosowanie" open={otwarte}><summary>{g.sprawa}{g.runda ? `, tura ${g.runda}` : ''}: <b className={g.przyjete ? 'dobrze' : 'zle'}>{g.przyjete ? 'wybór dokonany' : 'bez większości'}</b> <span className="drobne">{g.za} głosów, potrzeba {g.potrzeba}</span></summary>
    <ul className="kandydaci">{[...g.kandydaci].sort((a, b) => b.glosy - a.glosy).map((k) => <li key={k.id}><Czlowiek id={k.id} nazwa={k.nazwa} partia={k.partia} /><span className="tor"><i style={{ width: `${Math.min(100, (100 * k.glosy) / Math.max(1, g.potrzeba * 1.6))}%`, background: partia(k.partia)?.kolor ?? '#888' }} /><b style={{ left: '62.5%' }} /></span><b>{k.glosy}</b></li>)}</ul>
    <p className="drobne">{g.wymog}. Wstrzymało się {g.wstrzymalo}, nieobecnych {g.nieobecni}. Pionowa kreska: potrzebna liczba głosów.{g.przyjete ? '' : ' Bez większości odpada kandydat z najsłabszym wynikiem.'}</p></details>;
  return <details className="glosowanie" open={otwarte}><summary>{g.sprawa}: <b className={g.przyjete ? 'dobrze' : 'zle'}>{g.przyjete ? 'przyjęte' : 'odrzucone'}</b> <span className="drobne">{g.za} za, {g.przeciw} przeciw, {g.wstrzymalo} wstrzymało się ({g.wymog}: potrzeba {g.potrzeba})</span></summary>
    <Glosy nazwa={g.sprawa} g={{ za: g.za, przeciw: g.przeciw, wstrzymuje: g.wstrzymalo, potrzeba: g.potrzeba }} miniony />
    <div className="przewijana"><table><thead><tr><th scope="col">Klub</th><th scope="col">Stanowisko</th><th className="l" scope="col">Za</th><th className="l" scope="col">Przeciw</th><th className="l" scope="col">Wstrz.</th><th className="l" scope="col">Nieob.</th></tr></thead>
      <tbody>{Object.entries(g.kluby).sort((a, b) => b[1].za + b[1].przeciw + b[1].wstrzymalo - a[1].za - a[1].przeciw - a[1].wstrzymalo).map(([id, k]) => <tr key={id}><th scope="row"><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.skrot ?? id}</th><td>{GLOS[k.stanowisko]}</td><td className="l">{k.za}</td><td className="l">{k.przeciw}</td><td className="l">{k.wstrzymalo}</td><td className="l">{k.nieobecni}</td></tr>)}</tbody></table></div>
    {g.wylamani.length > 0 && <p className="drobne">Wbrew klubowi: {g.wylamani.join(', ')}{g.wylamani.length >= 12 ? ' i inni' : ''}.</p>}</details>;
}
const KROKI = [['podpisy', 'Złożenie'], ['komisja', 'Komisja'], ['czytanie', 'Sejm'], ['druga', 'Senat'], ['glowa', 'Prezydent'], ['obowiazuje', 'W mocy']] as const;
const KROK: Record<string, number> = { podpisy: 0, komisja: 1, czytanie: 2, druga: 3, ponownie: 2, glowa: 4, trybunal: 4, weto: 2, wniosek: 0, referendum: 4, obowiazuje: 5 };
const NAZWA_KROKU: Record<string, string> = { zlozony: 'Złożenie', komisja0: 'Komisja sejmowa', komisja1: 'Komisja senacka', izba0: 'Sejm', izba1: 'Senat', odeslany: 'Podkomisja', przeglad: 'Przegląd w komisji', poprawka: 'Zgłoszona poprawka', 'poprawka-glosowanie': 'Głosowanie nad poprawką', poprawki: 'Poprawki', podpis: 'Podpis', weto: 'Weto', trybunal: 'Trybunał', wyrok: 'Wyrok', referendum: 'Referendum', obowiazuje: 'W mocy' };
const DECYZJA = { podpis: 'Podpis pod ustawą', weto: 'Weto', trybunal: 'Skarga do Trybunału' };
/** Gdzie jest projekt i co się z nim działo: każdy krok z datą, a na końcu podpis albo weto. */
export function Droga({ d }: { d: Druk }) {
  const krok = KROK[d.etap] ?? -1;
  const { osoba } = uzyjGry();
  return <div className="tor-ustawy">
    {krok >= 0 && <ol className="etapy" aria-label="Etapy prac">{KROKI.map(([id, n], i) => <li key={id} className={i < krok || d.etap === 'obowiazuje' ? 'minione' : i === krok ? 'teraz' : ''} aria-current={i === krok ? 'step' : undefined}>{n}</li>)}</ol>}
    {d.decyzja && <figure className={`podpis ${d.decyzja.co}`}><figcaption>{DECYZJA[d.decyzja.co]}, {dataDluga(d.decyzja.data)}</figcaption><button type="button" className="lacze" onClick={() => osoba(d.decyzja!.kto)}>{d.decyzja.nazwa}</button></figure>}
    {d.przebieg.length > 0 && <details open={d.przebieg.length <= 3}><summary>Przebieg prac ({d.przebieg.length})</summary><ul className="przebieg">{d.przebieg.map((x, i) => <li key={i}><time>{dataKrotka(x.data)}</time><b>{NAZWA_KROKU[x.krok] ?? x.krok}</b><span className={x.dobrze === undefined ? '' : x.dobrze ? 'dobrze' : 'zle'}>{x.dobrze === undefined ? '' : x.dobrze ? '✓ ' : '✕ '}{x.tekst}</span></li>)}</ul></details>}
  </div>;
}
/** Zawartość zwiniętej sekcji liczy się dopiero po jej otwarciu. */
function Leniwe({ children }: { children: () => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [otwarte, ustaw] = useState(false);
  useEffect(() => { const d = ref.current?.closest('details'); if (!d) return; const f = (): void => { if (d.open) ustaw(true); }; f(); d.addEventListener('toggle', f); return () => d.removeEventListener('toggle', f); }, []);
  return <div ref={ref}>{otwarte && children()}</div>;
}
const SPOSOBY = [['rozmowa', 'Przekonaj'], ['przysluga', 'Przysługa za przysługę'], ['lagodniej', 'Złagodź projekt']] as const;

/** Rozmowy z klubem o jednym głosowaniu: można prosić o poparcie albo o głos przeciw. */
export function Kuluary({ druk, klub, glos, nasz, zlagodz }: { druk: number; klub: string; glos: string; nasz: boolean; zlagodz: boolean }) {
  const { v, rob, zajete } = uzyjGry();
  const cele = (['za', 'przeciw'] as const).filter((c) => glos !== c && !(nasz && c === 'przeciw'));
  return <>{cele.map((cel) => <span key={cel} className="wiersz kuluary"><small>Namów, by głosowali <b>{cel}</b>:</small>{SPOSOBY.filter(([s]) => s !== 'lagodniej' || (zlagodz && cel === 'za')).map(([s, n]) => <button key={s} type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('przekonaj', { druk, klub, sposob: s, cel })}>{n}</button>)}</span>)}</>;
}
function Projekt({ d }: { d: Druk }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const program = d.rodzaj === 'program' || d.rodzaj === 'uchylenie' ? sl.programy.find((p) => p.id === d.tresc[0]) : undefined;
  const moj = d.stanowiska.find((x) => x.partia === v.gracz);
  const glosujemy = ['podpisy', 'komisja', 'czytanie', 'druga', 'ponownie', 'weto'].includes(d.etap);
  return <Karta poziom={3} tytul={<><span className="nr">Druk {d.id}</span> {d.nazwa}</>} klasa={d.moj ? 'wydarzenie' : ''} dodatek={<span className="termin">{ETAP[d.etap]}{d.tygodni > 0 ? `, jeszcze ${ile(d.tygodni, TYGODNIE)}` : ''}</span>}>
    <p className="drobne"><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.tryb} · {d.komisja.nazwa}{d.komisja.partia ? ` (przewodniczy ${partia(d.komisja.partia)?.skrot})` : ''}{d.skala < 1 ? ' · wersja złagodzona' : ''}</p>
    {program && <p>{program.opis} <span className="drobne">{d.rodzaj === 'program' ? koszt(program.kosztMld) : 'Ustawa przestanie działać.'}</span></p>}
    {d.budzet && <p>Więcej pieniędzy: {d.budzet.wiecej.map((x) => sl.problemy.find((y) => y.id === x)?.nazwa).join(', ') || 'bez zmian'}. Mniej: {d.budzet.mniej.map((x) => sl.problemy.find((y) => y.id === x)?.nazwa).join(', ') || 'nikomu'}.</p>}
    {!d.budzet && d.rodzaj !== 'program' && d.rodzaj !== 'uchylenie' && <ul className="punkty">{d.tresc.map((t) => { const z = sl.ustroj.find((x) => x.id === t)!; return <li key={t}><b>{z.nazwa}.</b> {z.opis}</li>; })}</ul>}
    {d.prognoza && glosujemy && <Glosy nazwa={`Prognoza, ${d.nazwa}`} g={d.prognoza} />}
    <details><summary>Jak głosują kluby i dlaczego</summary>
      <ul className="kluby">{d.stanowiska.map((x) => <li key={x.partia}><b><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot} <small>{x.ile}</small></b><span className={`glos ${x.glos}`}>{GLOS[x.glos]}{x.umowa ? ' (umowa)' : x.niepewny ? ' (waha się)' : ''}</span>
        <span className="drobne">{x.powody.map((p) => `${p.za ? '+' : '−'} ${p.tekst}`).join(' · ') || 'Brak wyraźnego zdania'}</span>
        {x.partia !== v.gracz && !d.rozmowy.includes(x.partia) && glosujemy && <Kuluary druk={d.id} klub={x.partia} glos={x.glos} nasz={d.moj} zlagodz={d.moj && d.rodzaj === 'program' && d.skala === 1} />}</li>)}</ul>
      <p className="drobne">Każda rozmowa zajmuje dzień lidera. Z jednym klubem można rozmawiać o projekcie tylko raz.</p></details>
    {d.rodzaj === 'program' && (d.etap === 'komisja' || d.wnioski.length > 0) && <details><summary>Poprawki{d.wnioski.length ? ` (${d.wnioski.length})` : ''}</summary><Leniwe>{() => <Poprawki druk={d.id} />}</Leniwe></details>}
    <Droga d={d} />
    {d.glosowania.length > 0 && <div>{d.glosowania.map((g) => <WynikGlosowania key={g.id} g={g} />)}</div>}
    <div className="wiersz odstep">
      {moj && glosujemy && !d.moj && <label>Nasz klub <select value={d.moje ?? ''} disabled={zajete} onChange={(e) => void rob('stanowisko', { druk: d.id, glos: (e.target.value || null) as Glos | 'wolne' | null })}><option value="">jak radzi szef klubu{d.moje ? '' : ` (${GLOS[moj.glos]})`}</option>{(['za', 'przeciw', 'wstrzymuje', 'wolne'] as const).map((g) => <option key={g} value={g}>{GLOS[g]}</option>)}</select></label>}
      {d.tempo && <><button type="button" disabled={zajete} onClick={() => void rob('tempo', { druk: d.id, szybciej: true })}>Przyspiesz prace</button><button type="button" disabled={zajete} onClick={() => void rob('tempo', { druk: d.id, szybciej: false })}>Do zamrażarki</button></>}
      {d.moj && ['podpisy', 'komisja'].includes(d.etap) && <button type="button" className="zly" disabled={zajete} onClick={() => void rob('wycofaj', { druk: d.id })}>Wycofaj projekt</button>}
    </div>
  </Karta>;
}

function NowyProjekt() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [rodzaj, ustawRodzaj] = useState<'program' | 'uchylenie'>('program');
  const [problem, ustawProblem] = useState('');
  const [szukaj, ustawSzukaj] = useState('');
  const [porzadek, ustawPorzadek] = useState<'ocena' | 'szansa'>('ocena');
  const [widac, ustawWidac] = useState(40);
  const k = uzyjDanych('katalog', { rodzaj });
  const lista = useMemo(() => (k ?? []).map((x) => ({ ...x, d: sl.programy.find((p) => p.id === x.id)! })).filter((x) => (!problem || x.d.problem === problem) && (!szukaj || `${x.d.nazwa} ${x.d.opis}`.toLocaleLowerCase('pl').includes(szukaj.toLocaleLowerCase('pl')))).sort((a, b) => (porzadek === 'ocena' ? b.ocena - a.ocena : b.za - b.potrzeba - a.za + a.potrzeba)), [k, problem, szukaj, porzadek, sl]);
  return <><div className="filtry"><label>Co chcesz zrobić<select value={rodzaj} onChange={(e) => ustawRodzaj(e.target.value as typeof rodzaj)}><option value="program">Nowa ustawa</option><option value="uchylenie">Uchylenie ustawy</option></select></label>
    <label>Problem<select value={problem} onChange={(e) => ustawProblem(e.target.value)}><option value="">wszystkie</option>{sl.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>
    <label>Szukaj<input type="search" value={szukaj} onChange={(e) => ustawSzukaj(e.target.value)} /></label>
    <label>Najpierw<select value={porzadek} onChange={(e) => ustawPorzadek(e.target.value as typeof porzadek)}><option value="ocena">najbliższe naszej linii</option><option value="szansa">z największą szansą</option></select></label></div>
    {!k && <p aria-busy>Sztab liczy głosy…</p>}
    {k && !lista.length && <p className="drobne">Nic nie pasuje do filtra.</p>}
    <ul className="programy siatka">{lista.slice(0, widac).map((x) => { const pp = x.przeszkody; return <li key={x.id}><b>{x.d.nazwa}</b><p>{x.d.opis}</p><small>{sl.problemy.find((p) => p.id === x.d.problem)?.nazwa} · {koszt(x.d.kosztMld)}</small>
      <small>Wobec naszej linii: <b className={x.ocena > 0.12 ? 'dobrze' : x.ocena < -0.12 ? 'zle' : ''}>{x.ocena > 0.9 ? 'w pełni zgodna' : x.ocena > 0.12 ? 'zgodna' : x.ocena > -0.12 ? 'obojętna' : 'sprzeczna'}</b>. Sztab liczy głosy: {x.za} za, {x.przeciw} przeciw, więc <b className={x.za >= x.potrzeba ? 'dobrze' : 'zle'}>{x.za >= x.potrzeba ? 'raczej przejdzie' : 'raczej przepadnie'}</b>.{x.chetni.length > 0 && ` Poprą: ${x.chetni.map((p) => partia(p)?.skrot).join(', ')}.`}</small>
      <span className="wiersz">{(['poselski', 'obywatelski', 'drugiej-izby'] as const).filter((t) => t !== 'drugiej-izby' || pp[t] === null).map((t) => <button key={t} type="button" className="maly" disabled={zajete || pp[t] !== null} title={pp[t] ?? undefined} onClick={() => void rob('projekt', { rodzaj, tresc: [x.id], tryb: t })}>{{ poselski: 'Złóż w klubie', obywatelski: 'Zbierz podpisy', 'drugiej-izby': 'Przez Senat' }[t]}</button>)}</span>
      {pp.poselski && <span className="powod">{pp.poselski}</span>}</li>; })}</ul>
    {lista.length > widac && <button type="button" onClick={() => ustawWidac(widac + 60)}>Pokaż więcej ({lista.length - widac} kolejnych)</button>}
    {lista.length > 60 && <p className="drobne">Pokazujemy 60 z {lista.length}. Zawęź wybór filtrem.</p>}
    {v.rzad.udzial[v.gracz] ? <p className="drobne">Jesteście w rządzie, więc projekty rządowe zgłosisz szybciej na ekranie „Rząd”.</p> : null}</>;
}

function Izby({ p }: { p: WidokParlamentu }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [kandydat, ustawKandydata] = useState('');
  const [cel, ustawCel] = useState('');
  const [problem, ustawProblem] = useState('');
  const kluby = p.izby[0]!.kluby.filter((k) => k.partia !== sl.zbiorcza);
  return <><div className="dwie">{p.izby.map((i) => <Karta key={i.m} tytul={i.m} dodatek={<span className="drobne">{i.kluby.reduce((a, k) => a + k.ile, 0)} z {i.razem} miejsc obsadzonych</span>}>
    <table><tbody><tr><th scope="row">{i.marszalek}</th><td>{i.szef ? <Czlowiek {...i.szef} /> : 'stanowisko puste'}</td></tr><tr><th scope="row">wicemarszałkowie</th><td>{i.zastepcy.map((z, n) => <span key={z.id}>{n > 0 && ', '}<Czlowiek {...z} /></span>)}</td></tr></tbody></table>
    <details><summary>Komisje ({i.komisje.length})</summary><p className="drobne">Przewodniczący komisji wpływa na tempo prac nad projektami.</p><ul className="komisje">{i.komisje.map((k) => <li key={k.id}>{k.nazwa}<b><Kropka kolor={partia(k.partia ?? '')?.kolor ?? '#888'} />{partia(k.partia ?? '')?.skrot ?? 'brak'}</b></li>)}</ul></details></Karta>)}</div>
    <div className="dwie">
      <Karta tytul="Dyscyplina w klubie" dodatek={<Info>Posłowie mają własne poglądy i lojalność. Ostra dyscyplina zmniejsza liczbę buntów, ale zniechęca ludzi. Zniechęceni odchodzą do innych klubów.</Info>}><div className="wiersz" role="group" aria-label="Dyscyplina">{(['Swoboda', 'Zwykła', 'Ostra'] as const).map((n, i) => <button key={n} type="button" aria-pressed={p.dyscyplina === i} disabled={zajete} onClick={() => void rob('dyscyplina', { poziom: i as 0 | 1 | 2 })}>{n}</button>)}</div></Karta>
      <Karta tytul="Zmiana marszałka"><form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('marszalek', { kandydat }); }}><label>Kandydat z klubu <select value={kandydat} onChange={(e) => ustawKandydata(e.target.value)}><option value="" disabled>Wybierz…</option>{kluby.map((k) => <option key={k.partia} value={k.partia}>{partia(k.partia)?.nazwa}</option>)}</select></label><button type="submit" disabled={zajete || !kandydat}>Złóż wniosek</button></form></Karta>
      <Karta tytul="Komisja śledcza">{p.sledcza ? <><p>Pracuje komisja: {p.sledcza.problem.toLowerCase()}. Bada decyzje partii {partia(p.sledcza.cel)?.nazwa}.{p.sledcza.przewodniczy ? ' Przewodniczy ' : ''}{p.sledcza.przewodniczy && <Czlowiek {...p.sledcza.przewodniczy} />}</p><p className="drobne">Raport za {ile(Math.max(0, p.sledcza.tygodni), TYGODNIE)}. Przesłuchania są w zakładce „Komisja śledcza”.</p></>
        : <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('sledcza', { cel, problem }); }}><label>Czyje decyzje <select value={cel} onChange={(e) => ustawCel(e.target.value)}><option value="" disabled>Wybierz…</option>{v.partie.filter((x) => x.id !== v.gracz && !x.zbiorcza && x.wycofana === null).map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label><label>Temat <select value={problem} onChange={(e) => ustawProblem(e.target.value)}><option value="" disabled>Wybierz…</option>{sl.problemy.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label><button type="submit" disabled={zajete || !cel || !problem}>Złóż wniosek</button></form>}</Karta>
      <Karta tytul="Wcześniejsze wybory"><p>Sejm może skrócić swoją kadencję. Partie głosują za, gdy sondaże dają im więcej, niż mają teraz.</p><button type="button" disabled={zajete} onClick={() => void rob('rzadowe', { co: 'skrocenie' })}>Złóż wniosek o skrócenie kadencji</button></Karta>
    </div></>;
}

/** Kluby i koła według progów z regulaminów izb. Szefa własnego klubu wskazuje gracz. */
function Kluby({ p }: { p: WidokParlamentu }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  return <div className="dwie">{p.izby.map((iz, i) => { const nasz = iz.kluby.find((k) => k.partia === v.gracz); return <Karta key={iz.m} tytul={iz.m} dodatek={<Info>Klub od {iz.progi.klub} osób, koło od {iz.progi.kolo}. Mniejsze grupy zasiadają bez klubu: nie mają wicemarszałka ani stałego czasu na wystąpienia. Dobry szef klubu zmniejsza liczbę buntów.</Info>}>
    <div className="przewijana"><table><thead><tr><th scope="col">Partia</th><th scope="col">Forma</th><th scope="col" className="l">Osób</th><th scope="col">Na czele</th></tr></thead><tbody>{iz.kluby.map((k) => <tr key={k.partia} className={k.partia === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{k.partia === sl.zbiorcza ? 'Niezrzeszeni' : partia(k.partia)?.nazwa}</th><td>{k.grupa ?? (k.partia === sl.zbiorcza ? '' : 'poza klubami')}</td><td className="l">{k.ile}</td><td>{k.szef ? <Czlowiek {...k.szef} /> : ''}</td></tr>)}</tbody></table></div>
    {nasz?.grupa && <label className="wiersz odstep">Na czele naszego {nasz.grupa === 'klub' ? 'klubu' : 'koła'} <select value={nasz.szef?.id ?? ''} disabled={zajete} onChange={(e) => void rob('szefKlubu', { izba: i as 0 | 1, kto: e.target.value })}>{!nasz.szef && <option value="">Wybierz…</option>}{p.wKlubie[i]!.map((o) => <option key={o.id} value={o.id}>{o.nazwa} ({o.opis})</option>)}</select></label>}
  </Karta>; })}</div>;
}

export function Parlament() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const [z, ustawZ] = useState('sala');
  const [kto, ustawKto] = useState('');
  const p = uzyjDanych('parlament');
  if (!p) return <Stan tytul="Sejm i Senat" />;
  const toczace = p.druki.filter((d) => d.trwa && (!kto || (kto === 'moje' ? d.moj : d.kto === kto)));
  const koniec = p.druki.filter((d) => !d.trwa);
  return <><h1>Sejm i Senat</h1>
    <p className="wstep">{p.kadencja}. kadencja, do {dataDluga(p.koniec)}. {v.mandatyKlubow[v.gracz] ? `Wasz klub ma ${ile(v.mandatyKlubow[v.gracz]!, MANDATY)}.` : 'Nie macie nikogo w Sejmie. Możecie zbierać podpisy pod projektami obywatelskimi.'}</p>
    <Zakladki lista={[['sala', 'Sala i głosowania'], ['mownica', 'Mównica'], ['obrady', `Projekty w toku (${p.druki.filter((d) => d.trwa).length})`], ['nowy', 'Złóż projekt'], ['glosowania', 'Zakończone'], ['kluby', 'Kluby i koła'], ...(p.sledcza ? [['sledcza', 'Komisja śledcza'] as const] : []), ['izby', 'Izby, marszałkowie, komisje']]} wybrana={z} wybierz={ustawZ} />
    {z === 'obrady' && <><div className="filtry"><label>Czyje projekty<select value={kto} onChange={(e) => ustawKto(e.target.value)}><option value="">wszystkie</option><option value="moje">nasze</option>{[...new Set(p.druki.filter((d) => d.trwa && !d.moj).map((d) => d.kto))].map((x) => <option key={x} value={x}>{partia(x)?.nazwa}</option>)}</select></label></div>
      {toczace.length ? <div className="dwie">{toczace.map((d) => <Projekt key={d.id} d={d} />)}</div> : <p className="drobne">Żaden taki projekt nie jest teraz w toku.</p>}</>}
    {z === 'sala' && <><NaPosiedzeniu /><SalaObrad p={p} /></>}
    {z === 'mownica' && <Mownica />}
    {z === 'sledcza' && <Sledcza />}
    {z === 'kluby' && <Kluby p={p} />}
    {z === 'nowy' && <NowyProjekt />}
    {z === 'glosowania' && <div className="dwie"><Karta tytul="Zakończone projekty">{koniec.length ? <ul className="programy">{koniec.map((d) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b><small>Druk {d.id} · {ETAP[d.etap]}{d.referendum ? ` · referendum: ${dziesiate(d.referendum.tak)}% za, frekwencja ${dziesiate(d.referendum.frekwencja)}%` : ''}</small>{d.glosowania.map((g) => <WynikGlosowania key={g.id} g={g} />)}</li>)}</ul> : <p className="drobne">Żaden projekt nie zakończył jeszcze drogi.</p>}</Karta>
      <Karta tytul="Głosowania nad rządem i ludźmi">{p.glosowania.some((g) => g.druk === null) ? p.glosowania.filter((g) => g.druk === null).map((g) => <WynikGlosowania key={g.id} g={g} />) : <p className="drobne">Nie było głosowań nad rządem ani nad ludźmi.</p>}</Karta></div>}
    {z === 'izby' && <><KtoRzadzi /><Izby p={p} /></>}
    {p.archiwum.length > 0 && z === 'izby' && <Karta tytul="Poprzednie wybory"><div className="przewijana"><table><thead><tr><th scope="col">Data</th><th scope="col">Frekwencja</th><th scope="col">Wyniki</th></tr></thead><tbody>{[...p.archiwum].reverse().map((a) => <tr key={a.data}><th scope="row">{dataDluga(a.data)}</th><td>{dziesiate(a.frekwencja)}%</td><td>{Object.entries(a.partie).filter(([, x]) => x.procent > 1).sort((x, y) => y[1].procent - x[1].procent).map(([id, x]) => `${partia(id)?.skrot ?? id} ${dziesiate(x.procent)}% (${x.mandaty})`).join(', ')}</td></tr>)}</tbody></table></div></Karta>}
  </>;
}
