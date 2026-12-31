/** Posiedzenie na żywo: porządek obrad, debata, a potem głosowanie, w którym głosy zapalają się jeden po drugim. */
import { zagraj } from '../dzwiek.ts';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Glos, Transmisja, WidokPosiedzenia } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, GLOS, chwilaGlosu } from '../format.ts';
import { ogloszenie, przebieg, wezwania } from '../formula.ts';
import { wolaj } from '../klient.ts';
import { Sala, tablicaWyniku, type Rola } from '../sala.tsx';
import { Kuluary } from './Parlament.tsx';
import { Odprawa } from './Odprawa.tsx';
import { Glosy, WynikGlosowania } from './Parlament.tsx';

type Punkt = WidokPosiedzenia[number];
const zatrzymaj = (): boolean => document.documentElement.dataset['ruch'] === 'false' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function Relacja({ id, dalej, ostatnia }: { id: number; dalej: () => void; ostatnia: boolean }) {
  const [t, ustawT] = useState<Transmisja | null>(null);
  const [czesc, ustawCzesc] = useState(0);
  const [runda, ustawRunde] = useState(0);
  useEffect(() => { let trwa = true; ustawT(null); ustawCzesc(0); ustawRunde(0); void wolaj('transmisja', { id }).then((x) => { if (!trwa) return; if (x) ustawT(x); else dalej(); }); return () => { trwa = false; }; }, [id]);
  useEffect(() => {
    if (!t) return;
    if (zatrzymaj()) { ustawCzesc(1); return; }
    const start = performance.now();
    let klatka = 0;
    const f = (): void => { const x = przebieg(performance.now() - start, !!t.g.kandydaci); ustawRunde(x.runda); ustawCzesc((y) => Math.max(y, x.czesc)); if (x.czesc < 1) klatka = requestAnimationFrame(f); };
    klatka = requestAnimationFrame(f);
    return () => cancelAnimationFrame(klatka);
  }, [t]);
  if (!t) return <p aria-busy>Marszałek zarządza głosowanie…</p>;
  const { g } = t;
  const koniec = czesc >= 1;
  // Tablica liczy głosy, które już zapaliły się na sali; ostateczne liczby bierze z protokołu
  const oddane = Object.entries(t.glosy).filter(([o, k]) => chwilaGlosu(o, k) <= czesc).map(([, k]) => k);
  const teraz = (x: number, kod: string): number => (koniec ? x : oddane.filter((k) => k === kod).length);
  const tablica = g.kandydaci ? g.kandydaci.map((k, i) => [k.nazwa, teraz(k.glosy, String(i)), ''] as const) : ([['Za', teraz(g.za, 'z'), 'dobrze'], ['Przeciw', teraz(g.przeciw, 'p'), 'zle'], ['Wstrzymało się', teraz(g.wstrzymalo, 'w'), '']] as const);
  const liczby = { za: teraz(g.za, 'z'), przeciw: teraz(g.przeciw, 'p'), wstrzymalo: teraz(g.wstrzymalo, 'w'), ...(g.kandydaci ? { kandydaci: g.kandydaci.map((k, i) => teraz(k.glosy, String(i))) } : {}) };
  const werdykt = !koniec ? 'Trwa głosowanie…' : g.kandydaci ? (g.przyjete ? '✓ Wybór dokonany' : '✕ Nikt nie ma większości') : g.przyjete ? '✓ Przyjęte' : '✕ Odrzucone';
  // Marszałek najpierw pyta, a na koniec ogłasza wynik
  const slowa = koniec ? [ogloszenie(g)] : wezwania(g).slice(0, runda + 1);
  const marszalek = <p className="formula" aria-live="polite"><b>{g.komisja ? 'Przewodniczący' : 'Marszałek'}:</b> „{slowa.map((x, i) => <span key={x} className={i < slowa.length - 1 ? 'bylo' : ''}>{i ? ' ' : ''}{x}</span>)}”</p>;
  const przycisk = koniec ? <button type="button" className="glowny" autoFocus onClick={dalej}>{ostatnia ? 'Dalej' : 'Następne głosowanie'}</button> : <button type="button" onClick={() => ustawCzesc(1)}>Pokaż wynik od razu</button>;
  return <>
    <Karta tytul={g.sprawa} dodatek={<span className="termin">{t.komisja ? `${t.komisja}, ${t.izba}` : t.izba}{g.runda ? `, tura ${g.runda}` : ''}</span>}>
      <dl className="tablica" aria-label="Tablica wyników">{tablica.map(([n, x, k]) => <div key={n} className={k}><dt>{n}</dt><dd>{x}</dd></div>)}<div><dt>Potrzeba</dt><dd>{g.potrzeba}</dd></div></dl>
      <p className={`werdykt ${koniec ? (g.przyjete ? 'dobrze' : 'zle') : ''}`} role="status">{werdykt}</p>
      {marszalek}
      <p className="przyciski">{przycisk}</p>
      <Sala ludzie={t.sala} izba={g.komisja ? null : g.izba} glosy={t.glosy} kandydaci={g.kandydaci} nazwa={t.komisja ?? t.izba} ujawnione={koniec ? 1 : czesc} tablica={tablicaWyniku(g, liczby)}
        akcje={() => <><p><b>{g.sprawa}</b></p>{marszalek}<p className="liczby-sali">{tablica.map(([n, x]) => <span key={n}>{n} <b>{x}</b></span>)}<span>Potrzeba <b>{g.potrzeba}</b></span></p><p className={koniec ? (g.przyjete ? 'dobrze' : 'zle') : ''}><b>{werdykt}</b></p><div className="wiersz">{przycisk}</div></>} />
      {koniec && <WynikGlosowania g={g} otwarte />}
    </Karta></>;
}

function Expose({ zrob }: { zrob: (d: { priorytety: string[]; ton: string }) => void }) {
  const { v, sl, zajete } = uzyjGry();
  const naj = useMemo(() => [...v.spoleczenstwo.problemy].sort((a, b) => b.poziom * b.uwaga - a.poziom * a.uwaga).slice(0, 3).map((p) => p.id), [v]);
  const [pr, ustawPr] = useState<string[]>(naj);
  const [ton, ustawTon] = useState('liczby');
  return <fieldset className="expose"><legend>Twoje exposé</legend>
    <p>Wybierz trzy sprawy, z których Sejm i wyborcy rozliczą Cię za rok. Jeśli się poprawią, zyskasz wiarygodność. Jeśli się pogorszą, stracisz ją.</p>
    <div className="wiersz">{[0, 1, 2].map((i) => <label key={i} className="pole">Priorytet {i + 1}<select value={pr[i] ?? ''} onChange={(e) => ustawPr(pr.map((x, k) => (k === i ? e.target.value : x)))}>{v.spoleczenstwo.problemy.map((p) => <option key={p.id} value={p.id} disabled={pr.includes(p.id) && pr[i] !== p.id}>{p.nazwa} ({p.poziom})</option>)}</select></label>)}
      <label className="pole">Ton<select value={ton} onChange={(e) => ustawTon(e.target.value)}>{sl.wystapienia.tony.map((t) => <option key={t.id} value={t.id}>{t.nazwa}</option>)}</select></label></div>
    <p className="drobne">{sl.wystapienia.tony.find((t) => t.id === ton)?.opis} Liczba w nawiasie to skala problemu, od 0 do 100.</p>
    <button type="button" className="glowny" disabled={zajete} onClick={() => zrob({ priorytety: pr, ton })}>Wygłoś exposé</button></fieldset>;
}

function Debata({ p, glosuj }: { p: Punkt; glosuj: () => void }) {
  const { v, sl, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [ton, ustawTon] = useState('liczby');
  const parl = uzyjDanych('parlament');
  const izba = parl?.izby[p.izba];
  const komisja = p.komisja ? parl?.izby[p.izba]!.komisje.find((k) => k.id === p.komisja) : undefined;
  const moj = p.stanowiska.find((x) => x.partia === v.gracz);
  const nazwa = (id: string): string => sl.problemy.find((x) => x.id === id)?.nazwa ?? id;
  const [glos, ustawGlos] = useState(0);
  // Własne wystąpienie wchodzi na mównicę od razu, a potem mówią kluby po kolei
  const [moja, ustawMoja] = useState(p.mowy.length);
  const swieza = p.mowy.length > moja ? p.mowy.at(-1)! : null;
  useEffect(() => { if (!swieza) return; const x = setTimeout(() => ustawMoja(p.mowy.length), 9000); return () => clearTimeout(x); }, [swieza, p.mowy.length]);
  const mowi = swieza ? { osoba: swieza.osoba, nazwa: swieza.nazwa, partia: swieza.partia, tekst: swieza.opis } : p.debata[glos % Math.max(1, p.debata.length)];
  useEffect(() => { if (zatrzymaj() || p.debata.length < 2) return; const t = setInterval(() => ustawGlos((x) => x + 1), 4200); return () => clearInterval(t); }, [p.klucz, p.debata.length]);
  const decyzja = moj && <div className="wiersz" role="group" aria-label="Jak głosuje nasz klub">{([['za', 'Za'], ['przeciw', 'Przeciw'], ['wstrzymuje', 'Wstrzymać się'], ['wolne', 'Każdy po swojemu'], [null, p.moje === null ? `Jak radzi szef klubu (${GLOS[moj.glos]})` : 'Jak radzi szef klubu']] as const).map(([g, n]) => <button key={n} type="button" aria-pressed={p.moje === g} disabled={zajete || (p.nasz && g !== null && g !== 'za')} onClick={() => void rob('stanowiskoSali', { klucz: p.stanowiskoKlucz, glos: g as Glos | 'wolne' | null })}>{n}</button>)}</div>;
  const zMownicy: ReactNode = moj && (p.mowa === null ? <div className="wiersz odstep"><label>Głos z mównicy <select value={ton} onChange={(e) => ustawTon(e.target.value)}>{sl.wystapienia.tony.map((t) => <option key={t.id} value={t.id}>{t.nazwa}</option>)}</select></label><button type="button" disabled={zajete} onClick={() => void rob('wystap', { okazja: 'debata', ton, druk: p.druk! })}>Zabierz głos</button><Info>{sl.wystapienia.tony.map((t) => `${t.nazwa}: ${t.opis}`).join(' ')} Dobre wystąpienie może zmienić zdanie klubu, który się waha.</Info></div> : p.druk !== null && !p.mowy.length && <p className="drobne">{p.mowa}</p>);
  const start = <button type="button" className="glowny duzy" disabled={zajete || (p.tworze && !p.expose)} onClick={glosuj}>Rozpocznij głosowanie</button>;
  const akcje = (rola: Rola): ReactNode => <>
    <p><b>{p.tytul}</b></p>
    {rola !== 'marszalek' && mowi && <p>{mowi.nazwa} ({partia(mowi.partia)?.skrot}): „{mowi.tekst}”</p>}
    {rola === 'lawa' && decyzja}
    {rola === 'mownica' && (zMownicy || <p>W tej debacie Twój klub nie zabiera głosu.</p>)}
    {rola === 'marszalek' && <p>Prognoza: {p.prognoza.za} za, {p.prognoza.przeciw} przeciw, potrzeba {p.prognoza.potrzeba}.</p>}
    <div className="wiersz">{start}</div></>;
  return <div className="posiedzenie-siatka"><div>
    <Karta tytul={p.tytul} dodatek={<span className="termin">{p.komisjaNazwa ?? izba?.m ?? ''} · {p.faza}</span>}>
      {p.budzet && <p>Więcej pieniędzy: <b>{p.budzet.wiecej.map(nazwa).join(', ') || 'bez zmian'}</b>. Mniej: <b>{p.budzet.mniej.map(nazwa).join(', ') || 'nikomu'}</b>. Deficyt: <b>{['niższy', 'bez zmian', 'wyższy'][p.budzet.deficyt + 1]}</b>.</p>}
      {p.komisjaNazwa && <p>Najpierw głosuje komisja{komisja?.partia ? `, której przewodniczy ${partia(komisja.partia)?.nazwa}` : ''}. Jej opinia nie wiąże Sejmu, ale odrzucenie opóźnia prace.</p>}
      {p.expose && <p className="wyroznione">{p.expose.opis}</p>}
      {p.tworze && !p.expose && <Expose zrob={(d) => void rob('expose', d)} />}
      <Glosy nazwa={`Prognoza, ${p.tytul}`} g={p.prognoza} />
      <p className="drobne">To rachunek sztabu przed głosowaniem. Ktoś może się wyłamać albo nie przyjść. Wymagana jest {p.wymog.toLowerCase()}.</p>
      {izba && (!p.komisja || komisja) && <Sala ludzie={komisja?.sala ?? izba.sala} izba={komisja ? null : p.izba} glosy={null} nazwa={komisja?.nazwa ?? izba.m} mowca={komisja ? null : mowi ?? null} akcje={akcje} tablica={{ tytul: p.tytul, wiersze: mowi ? [['Mówi', mowi.nazwa], ['Klub', partia(mowi.partia)?.skrot ?? '']] : [] }} />}
      {mowi && <blockquote className="mowca" aria-live="off"><p>„{mowi.tekst}”</p><footer><Czlowiek id={mowi.osoba} nazwa={mowi.nazwa} partia={mowi.partia} /></footer></blockquote>}
    </Karta></div>
    <div>
      <Karta tytul="Decyzja klubu">
        {moj ? <>{decyzja}
          {p.mowy.map((m, i) => <p key={i} className="wyroznione odstep">{m.opis}</p>)}
          {zMownicy}</> : <p className="drobne">Nie macie w tej izbie nikogo, więc możecie tylko patrzeć.</p>}
        <p className="przyciski">{start}</p>
      </Karta>
      <Karta tytul="Kluby"><ul className="kluby debata">{p.stanowiska.map((x) => <li key={x.partia}><b><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot} <small>{x.ile}</small></b><span className={`glos ${x.glos}`}>{GLOS[x.glos]}{x.umowa ? ' (umowa)' : x.niepewny ? ' (waha się)' : ''}</span>
        <span className="drobne">{p.debata.find((d) => d.partia === x.partia)?.tekst} <button type="button" className="lacze" onClick={() => osoba(p.debata.find((d) => d.partia === x.partia)!.osoba)}>{p.debata.find((d) => d.partia === x.partia)?.nazwa}</button></span>
        {x.rozmowa && <Kuluary druk={p.druk!} klub={x.partia} glos={x.glos} nasz={p.nasz} zlagodz={false} />}</li>)}</ul></Karta>
    </div></div>;
}

/** Tydzień, w którym odprawa już się odbyła. */
let odprawiony = '';
export function Posiedzenie({ relacje, zamknij, koniec, izba }: { relacje: number[]; /** Gracz usiadł w tej izbie, więc jej punkty idą pierwsze. */ izba?: 0 | 1 | undefined; zamknij: () => void; /** Gdy sala otworzyła się przy końcu tygodnia. */ koniec: (() => void) | null }) {
  useEffect(() => zagraj('laska'), []);
  const { v, rob, zajete } = uzyjGry();
  const [kolejka, ustawKolejke] = useState(relacje);
  const [wybrany, ustawWybrany] = useState<string | null>(null);
  const [obejrzane, ustawObejrzane] = useState(0);
  const punkty = uzyjDanych('posiedzenie');
  const tylkoRelacja = relacje.length > 0;
  const p = punkty?.find((x) => x.klucz === wybrany) ?? punkty?.find((x) => x.izba === izba) ?? punkty?.[0];
  const [odprawa, ustawOdprawe] = useState(odprawiony !== `${v.ziarno}/${v.tydzien}`);
  const poOdprawie = (): void => { odprawiony = `${v.ziarno}/${v.tydzien}`; ustawOdprawe(false); };
  const naOdprawie = odprawa && !tylkoRelacja && !kolejka.length && !!punkty?.some((x) => x.stanowiska.some((y) => y.partia === v.gracz));
  const dalej = (): void => { const reszta = kolejka.slice(1); ustawKolejke(reszta); ustawObejrzane((x) => x + 1); if (!reszta.length && tylkoRelacja) zamknij(); };
  const glosuj = async (): Promise<void> => {
    if (!p) return;
    const x = await rob('glosujTeraz', { klucz: p.klucz });
    ustawWybrany(null);
    if (x.nowe?.length) ustawKolejke(x.nowe.map((y) => y.id));
  };
  useEffect(() => { const f = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .sala3d.pelna')) { e.stopImmediatePropagation(); zamknij(); } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [zamknij]);
  return <main className="wieczor posiedzenie">
    <header><div><p className="drobne">{dataDluga(v.data)} · {v.kadencja}. kadencja</p><h1>{kolejka.length ? 'Głosowanie na żywo' : naOdprawie ? 'Przed posiedzeniem' : 'Posiedzenie'}</h1></div>
      <div className="wiersz">{!tylkoRelacja && koniec && <button type="button" className={punkty?.length ? '' : 'glowny'} disabled={zajete || kolejka.length > 0} onClick={koniec}>{punkty?.length ? 'Zostaw resztę klubowi i zakończ turę' : 'Zakończ posiedzenie i turę'}</button>}<button type="button" className="cichy" onClick={zamknij}>{tylkoRelacja ? 'Pomiń relacje' : 'Wyjdź z sali'}</button></div></header>
    {kolejka.length ? <Relacja key={kolejka[0]} id={kolejka[0]!} dalej={dalej} ostatnia={kolejka.length === 1} />
      : !punkty ? <p aria-busy>Posłowie zajmują miejsca…</p>
      : naOdprawie ? <Odprawa dalej={poOdprawie} />
      : !p ? <Karta tytul="Porządek obrad wyczerpany"><p>{obejrzane ? 'Wszystkie głosowania tego posiedzenia już się odbyły.' : 'Na tym posiedzeniu nie ma głosowań. Projekty dojrzewają w komisjach.'}</p></Karta>
      : <><nav className="porzadek" aria-label="Porządek obrad"><b>Porządek obrad</b><button type="button" className="cichy" onClick={() => ustawOdprawe(true)}>Wróć do odprawy</button>{punkty.map((x) => <button key={x.klucz} type="button" aria-pressed={x.klucz === p.klucz} onClick={() => ustawWybrany(x.klucz)}>{x.wazny && <em aria-label="ważne">!</em>}{x.tytul}<small>{x.komisjaNazwa ? 'komisja' : x.izba ? 'Senat' : 'Sejm'}</small></button>)}</nav><Debata key={`${p.klucz}/${p.faza}`} p={p} glosuj={() => void glosuj()} /></>}
  </main>;
}
