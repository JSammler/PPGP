import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Slowniki, Widok } from '../../engine/src/index.ts';
import { wolaj } from './klient.ts';
import { Oslona, Gra, Info, Okno, Znak, type Ekran, type Kontekst, type Odp } from './czesci.tsx';
import { dataDluga, dzienTygodnia, ile, DNI, TYGODNIE, zl } from './format.ts';
import { Start } from './ekrany/Start.tsx';
import { KontekstUstawien, MenuGry, uzyjUstawien } from './ekrany/MenuGry.tsx';
import { Zmiany } from './ekrany/Biuro.tsx';
import { Pulpit } from './ekrany/Pulpit.tsx';
import { Dzialania } from './ekrany/Dzialania.tsx';
import { MojaPartia } from './ekrany/MojaPartia.tsx';
import { EkranMapy } from './ekrany/EkranMapy.tsx';
import { Sondaze } from './ekrany/Sondaze.tsx';
import { Spoleczenstwo } from './ekrany/Spoleczenstwo.tsx';
import { Partie } from './ekrany/Partie.tsx';
import { Wybory } from './ekrany/Wybory.tsx';
import { WieczorOgolny } from './ekrany/WieczorOgolny.tsx';
import { Ludzie, OknoOsoby } from './ekrany/Ludzie.tsx';
import { Parlament } from './ekrany/Parlament.tsx';
import { Ustroj } from './ekrany/Ustroj.tsx';
import { Organizacje } from './ekrany/Organizacje.tsx';
import { Sady } from './ekrany/Sady.tsx';
import { Rzad } from './ekrany/Rzad.tsx';
import { Samorzad } from './ekrany/Samorzad.tsx';
import { Unia } from './ekrany/Unia.tsx';
import { Media } from './ekrany/Media.tsx';
import { Kronika } from './ekrany/Kronika.tsx';
import { Pomoc } from './ekrany/Pomoc.tsx';
import { Wieczor } from './ekrany/Wieczor.tsx';
import { Posiedzenie } from './ekrany/Posiedzenie.tsx';

/** Menu w sześciu działach. Klawisz działa z każdego miejsca; słowa pomagają znaleźć ekran przez Ctrl+K. */
const MENU: readonly { nazwa: string; kolor: string; ekrany: readonly [Ekran, string, string, string, string][] }[] = [
  { nazwa: 'Partia', kolor: '#2f6fb3', ekrany: [['pulpit', 'Biuro', '1', '🏠', 'pulpit start telewizor decyzje dashboard'], ['dzialania', 'Działania', '2', '📋', 'plan sztab grafik lider czas forma cel spot objazd kampania zbiórka'], ['partia', 'Moja partia', '3', '🚩', 'pieniądze kasa kredyt frakcje zarząd listy lider członkowie'], ['media', 'Media', '9', '📺', 'prasa redakcje debaty rzecznik briefing sprostowanie telewizja']] },
  { nazwa: 'Kraj', kolor: '#2e8b57', ekrany: [['sondaze', 'Sondaże', '5', '📈', 'poparcie wykres mandaty'], ['mapa', 'Mapa', '4', '🗺️', 'województwa powiaty'], ['spoleczenstwo', 'Społeczeństwo', '6', '👥', 'problemy grupy nastroje poglądy'], ['organizacje', 'Organizacje', 'O', '🤝', 'związki kościół protest pracodawcy']] },
  { nazwa: 'Państwo', kolor: '#a8432f', ekrany: [['parlament', 'Sejm i Senat', 'S', '🏛️', 'ustawy głosowania kluby poprawki komisje'], ['rzad', 'Rząd', '8', '💼', 'ministrowie koalicja spółki kryzys ambasadorowie budżet'], ['samorzad', 'Samorząd', 'W', '🏘️', 'miasta powiaty sejmiki budowy inwestycje'], ['unia', 'Unia', 'E', '⭐', 'europa bruksela dyrektywy fundusze delegacja europosłowie dotacje'], ['sady', 'Trybunał i sądy', 'J', '⚖️', 'sędziowie skarga proces'], ['ustroj', 'Ustrój', 'U', '📜', 'konstytucja ordynacja reguły']] },
  { nazwa: 'Rywalizacja', kolor: '#8a5fb0', ekrany: [['wybory', 'Wybory', 'V', '🗳️', 'listy koalicja referendum prezydent'], ['partie', 'Partie i rozmowy', '7', '💬', 'rywale umowy transfer'], ['ludzie', 'Politycy', 'L', '👤', 'posłowie osoby życiorys']] },
  { nazwa: 'Archiwum', kolor: '#8a7440', ekrany: [['kronika', 'Kronika', '0', '📰', 'historia bilans kadencji dawne partie'], ['pomoc', 'Pomoc', 'H', '❔', 'jak grać klawisze']] },
];
/** Szybkie przejście: wpisz kilka liter i naciśnij Enter. */
function Szukaj({ zamknij, idz }: { zamknij: () => void; idz: (e: Ekran) => void }) {
  const [t, ustaw] = useState('');
  const [n, ustawN] = useState(0);
  const prosto = (x: string): string => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
  const l = EKRANY.filter(([, nazwa, , , slowa]) => prosto(t).split(/\s+/).every((s) => prosto(`${nazwa} ${slowa}`).includes(s)));
  const wejdz = (e?: Ekran): void => { if (e) { idz(e); zamknij(); } };
  return <Okno tytul="Dokąd?" zamknij={zamknij}><input autoFocus type="search" aria-label="Szukaj ekranu" placeholder="np. kasa, debata, sędziowie" value={t} onChange={(e) => { ustaw(e.target.value); ustawN(0); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); wejdz(l[n]?.[0]); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ustawN((x) => Math.max(0, Math.min(l.length - 1, x + (e.key === 'ArrowDown' ? 1 : -1)))); } }} />
    <ul className="wyniki-szukania">{l.map(([id, nazwa, k, ikona], i) => <li key={id}><button type="button" className={i === n ? 'wybrany' : ''} onClick={() => wejdz(id)}><span aria-hidden>{ikona}</span>{nazwa}<kbd>{k}</kbd></button></li>)}{!l.length && <li className="drobne">Nie ma takiego ekranu.</li>}</ul></Okno>;
}
const EKRANY = MENU.flatMap((d) => d.ekrany);
const TRESC = { pulpit: Pulpit, dzialania: Dzialania, partia: MojaPartia, mapa: EkranMapy, sondaze: Sondaze, spoleczenstwo: Spoleczenstwo, partie: Partie, wybory: Wybory, parlament: Parlament, rzad: Rzad, sady: Sady, samorzad: Samorzad, unia: Unia, organizacje: Organizacje, ustroj: Ustroj, ludzie: Ludzie, media: Media, kronika: Kronika, pomoc: Pomoc };

export function App() {
  const [sl, ustawSl] = useState<Slowniki | null>(null);
  const [v, ustawV] = useState<Widok | null>(null);
  const [blad, ustawBlad] = useState<string | null>(null);
  const ustawienia = uzyjUstawien();
  useEffect(() => { wolaj('slowniki').then(ustawSl, (e: Error) => ustawBlad(e.message)); }, []);
  if (blad) return <main className="srodek-ekranu"><h1>Gra się nie uruchomiła</h1><p>{blad}</p></main>;
  if (!sl) return <main className="srodek-ekranu" aria-busy><p>Wczytuję kraj…</p></main>;
  if (!v) return <Start sl={sl} zacznij={ustawV} ustawienia={ustawienia} />;
  return <KontekstUstawien value={ustawienia}><Oslona><Rozgrywka key={v.ziarno} sl={sl} v={v} ustawV={ustawV} ustawienia={ustawienia} /></Oslona></KontekstUstawien>;
}

function Rozgrywka({ sl, v, ustawV, ustawienia }: { sl: Slowniki; v: Widok; ustawV: (v: Widok | null) => void; ustawienia: ReturnType<typeof uzyjUstawien> }) {
  const [ekran, ustawEkran] = useState<Ekran>('pulpit');
  const [zajete, ustawZajete] = useState(false);
  const [poprzedni, ustawPoprzedni] = useState<Widok | null>(null);
  const [menu, ustawMenu] = useState(false);
  const [szukam, ustawSzukam] = useState(false);
  const [dymek, ustawDymek] = useState<Odp | null>(null);
  const [decyzje, ustawDecyzje] = useState<Kontekst['decyzje']>([]);
  const [pominiete, ustawPominiete] = useState(false);
  const [wieczor, ustawWieczor] = useState(v.faza === 'po');
  const [czlowiek, ustawCzlowieka] = useState<string | null>(null);
  const [sala, ustawSale] = useState<{ relacje: number[]; koniec: 'tura' | 'przewin' | null } | null>(null);
  const [archiwalny, ustawArchiwalny] = useState<string | null>(null);
  const { transmisje } = ustawienia[0];
  const blokada = useRef(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => { if (!dymek) return; const t = setTimeout(() => ustawDymek(null), dymek.powody || dymek.zmiany?.length ? 12_000 : 7000); return () => clearTimeout(t); }, [dymek]);
  const idz = useCallback((e: Ekran) => { ustawEkran(e); main.current?.scrollTo(0, 0); }, []);
  const zablokuj = useCallback(async <T,>(f: () => Promise<T>): Promise<T | undefined> => {
    if (blokada.current) return undefined;
    blokada.current = true;
    ustawZajete(true);
    try { return await f(); } catch (e) { ustawDymek({ ok: false, tekst: (e as Error).message }); return undefined; } finally { blokada.current = false; ustawZajete(false); }
  }, []);
  const rob = useCallback<Kontekst['rob']>(async (m, ...d) => {
    const x = await zablokuj(async () => {
      if (m === 'glosujTeraz' || m === 'glosujUE') ustawDymek(null);
      const r = await wolaj(m, ...d);
      const { odpowiedz: o } = r;
      const odp: Odp = { ok: o.ok, tekst: o.ok ? o.opis : o.powod, ...(o.powody ? { powody: o.powody } : {}), nowe: r.nowe, zmiany: r.zmiany };
      const wSali = m === 'glosujTeraz' || m === 'glosujUE' || m === 'expose';
      // Wota, wybory marszałka i inne głosowania wywołane decyzją gracza od razu widać na sali
      if (!wSali && r.nowe.length && transmisje !== 'nigdy') ustawSale((x) => x ?? { relacje: r.nowe.map((y) => y.id), koniec: null });
      if (m === 'decyzja') {
        const { klucz, opcja } = d[0] as { klucz: string; opcja: number };
        const w = v.wydarzenia.find((y) => y.klucz === klucz)!;
        ustawDecyzje((l) => [...l, { tytul: w.tytul, wybor: w.opcje[opcja]!.tekst, opis: odp.tekst, zmiany: r.zmiany }]);
      } else if (m === 'sprawa') {
        const { klucz, opcja } = d[0] as { klucz: string; opcja: string };
        const w = v.sprawy.find((y) => y.klucz === klucz)!;
        if (r.widok.sprawy.some((y) => y.klucz === klucz)) ustawDymek(odp);
        else ustawDecyzje((l) => [...l, { tytul: w.tytul, wybor: w.opcje.find((y) => y.id === opcja)?.tekst ?? '', opis: odp.tekst, zmiany: r.zmiany }]);
      } else if (!wSali || !odp.ok) ustawDymek(odp);
      ustawV(r.widok);
      return odp;
    });
    return x ?? { ok: false, tekst: '' };
  }, [v, zablokuj, ustawV, transmisje]);

  // Sprawy, o których łatwo zapomnieć przed końcem tury
  const uwagi = useMemo(() => [
    ...v.wydarzenia.filter((w) => w.termin <= (v.tura.dni ? 1 : v.tura.ile)).map((w) => `Mija termin decyzji: ${w.tytul}.`),
    ...v.sprawy.filter((w) => w.tygodni <= (v.tura.dni ? 1 : v.tura.ile)).map((w) => `Mija termin decyzji: ${w.tytul}.`),
    ...(v.moja.dni >= 3 && !v.dzienna && !v.plan.lider ? [`Lider ma jeszcze ${ile(v.moja.dni, DNI)} wolnego czasu.`] : []),
  ], [v]);
  const koniecTury = useCallback((m: 'tura' | 'przewin') => {
    void zablokuj(async () => {
      const r = await wolaj(m);
      ustawDecyzje([]);
      ustawPominiete(false);
      ustawPoprzedni(v);
      ustawV(r.widok);
      if (r.powod) ustawDymek({ ok: true, tekst: m === 'przewin' ? `${ile(r.tur, r.widok.dzienna ? DNI : TYGODNIE)} dalej. ${r.powod}` : r.powod });
      const pokaz = transmisje === 'nigdy' ? [] : r.nowe.filter((x) => x.ludzie || transmisje === 'wszystkie').map((x) => x.id);
      ustawSale(pokaz.length && r.widok.faza !== 'po' ? { relacje: pokaz, koniec: null } : null);
      if (r.widok.faza === 'po') { ustawDymek(null); ustawWieczor(true); } else idz('pulpit');
    });
  }, [v, zablokuj, ustawV, idz, transmisje]);
  const naSale = useCallback((relacje: number[] = []) => ustawSale({ relacje, koniec: relacje.length ? null : 'tura' }), []);
  // Przed końcem tygodnia ważne głosowanie odbywa się na oczach gracza
  const doSali = !v.dzienna && transmisje !== 'nigdy' && v.posiedzenie.some((p) => p.wazny || transmisje === 'wszystkie');
  const dalej = useCallback(() => { ustawWieczor(false); koniecTury('tura'); }, [koniecTury]);
  const zakoncz = useCallback((m: 'tura' | 'przewin') => { if (uwagi.length && !pominiete) ustawPominiete(true); else if (doSali) { ustawPominiete(false); ustawSale({ relacje: [], koniec: m }); } else koniecTury(m); }, [uwagi, pominiete, koniecTury, doSali]);

  useEffect(() => {
    if (sala || archiwalny || v.wieczory.length) return;
    const f = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) ustawSzukam(true); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input:not([type=checkbox], [type=radio], [type=range]), select, textarea')) return;
      const x = EKRANY.find(([, , k]) => k === e.key.toUpperCase());
      if (x) idz(x[0]);
      else if (e.key === 'Escape') ustawMenu(true);
      else if (v.faza !== 'po' && e.key.toUpperCase() === 'T') zakoncz('tura');
      else if (v.faza !== 'po' && e.key.toUpperCase() === 'P') zakoncz('przewin');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [idz, zakoncz, v.faza, v.wieczory, archiwalny, sala]);

  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const doDecyzji = v.wydarzenia.length + v.oferty.length + v.sprawy.length;
  const znaczek: Partial<Record<Ekran, number>> = { pulpit: doDecyzji, parlament: v.posiedzenie.length };
  const nazwaTury = v.tura.dni ? (v.tura.ile === 1 ? 'Następny dzień' : `Dalej o ${ile(v.tura.ile, DNI)}`) : v.faza === 'kampania' ? 'Zakończ tydzień' : 'Do następnego posiedzenia';
  const kontekst = useMemo<Kontekst>(() => ({ v, poprzedni, sl, idz, rob, zajete, decyzje, osoba: ustawCzlowieka, naSale, obejrzyjWieczor: ustawArchiwalny }), [v, poprzedni, sl, idz, rob, zajete, decyzje, naSale]);
  const Tresc = TRESC[ekran];
  const menuOkno = menu && <MenuGry v={v} zamknij={() => ustawMenu(false)} wczytaj={(x) => { ustawV(x); ustawMenu(false); }} wyjdz={() => ustawV(null)} ustawienia={ustawienia} />;
  if (v.faza === 'po' && wieczor) return <Gra.Provider value={kontekst}><Wieczor zamknij={() => ustawWieczor(false)} dalej={dalej} menu={() => ustawMenu(true)} />{menuOkno}</Gra.Provider>;
  const dymki = <div className="dymki" aria-live="polite">{dymek && <div className={`komunikat ${dymek.ok ? '' : 'zly'}`}><div><p>{dymek.tekst}</p>{dymek.ok && <Zmiany lista={dymek.zmiany ?? []} />}{dymek.powody && <ul>{dymek.powody.map((p) => <li key={p.tekst}>{p.za ? '＋' : '−'} {p.tekst}</li>)}</ul>}</div><button type="button" className="cichy" aria-label="Zamknij komunikat" onClick={() => ustawDymek(null)}>✕</button></div>}</div>;
  // Najpierw głosowania z tego tygodnia, potem noc wyborcza
  const noc = archiwalny ?? v.wieczory[0];
  if (noc && !sala) return <Gra.Provider value={kontekst}><WieczorOgolny key={noc} id={noc} zamknij={() => { if (archiwalny) ustawArchiwalny(null); else void rob('wieczorObejrzany', { id: noc }).then(() => { ustawDymek(null); idz('wybory'); }); }} /></Gra.Provider>;
  if (sala) return <Gra.Provider value={kontekst}><Posiedzenie key={sala.relacje.join()} relacje={sala.relacje} zamknij={() => ustawSale(null)} koniec={sala.koniec ? () => koniecTury(sala.koniec!) : null} />{dymki}{czlowiek && <Oslona key={czlowiek}><OknoOsoby id={czlowiek} zamknij={() => ustawCzlowieka(null)} /></Oslona>}</Gra.Provider>;
  return <Gra.Provider value={kontekst}>
    <a className="pomin" href="#tresc">Przejdź do treści</a>
    <div className="uklad" style={{ ['--moj' as string]: ja.kolor }}>
      <nav aria-label="Ekrany">
        <button type="button" className="tozsamosc" onClick={() => idz('partia')}><Znak p={ja} duzy /><span><b>{ja.nazwa}</b><small>{ja.lider}</small></span></button>
        <button type="button" className="szukaj" onClick={() => ustawSzukam(true)}>Szukaj <kbd>Ctrl K</kbd></button>
        <div className="dzialy">{MENU.map((d) => <section key={d.nazwa} style={{ ['--dzial' as string]: d.kolor }}><h2>{d.nazwa}</h2><ul>{d.ekrany.map(([id, nazwa, k, ikona]) => <li key={id}><button type="button" aria-current={ekran === id ? 'page' : undefined} onClick={() => idz(id)}><i aria-hidden>{ikona}</i><span>{nazwa}</span>{znaczek[id] ? <em aria-label={`${znaczek[id]} spraw`}>{znaczek[id]}</em> : <kbd>{k}</kbd>}</button></li>)}</ul></section>)}</div>
        <button type="button" className="cichy menu" onClick={() => ustawMenu(true)}>Menu i zapisy <kbd>Esc</kbd></button>
      </nav>
      <header className="gora">
        <div className="data"><b>{dataDluga(v.data)}</b><small>{v.dzienna ? dzienTygodnia(v.data) : `tydzień ${v.tydzien + 1}`}{v.najblizsze[0] && v.najblizsze[0].rodzaj !== 'parlament' ? ` · ${v.najblizsze[0].nazwa.toLowerCase()} za ${ile(v.najblizsze[0].dni, DNI)}` : v.wybory.dni !== null && v.faza !== 'po' ? ` · do wyborów ${ile(v.wybory.dni, DNI)}` : v.faza === 'po' ? ' · po wyborach' : ` · ${v.kadencja}. kadencja`}</small></div>
        <dl className="zasoby">
          <div className={v.moja.kasa < 0 ? 'zle' : ''}><dt>Kasa</dt><dd>{zl(v.moja.kasa)}</dd></div>
          <div className={v.grafik.ryzyko ? 'zle' : ''}><dt>Forma lidera <Info>Od 0 do 100. Zależy od tygodnia lidera w zakładce Działania: bez odpoczynku spada, a zmęczony lider popełnia gafy. Na polecenia ręczne w tej turze: {ile(Math.max(0, v.moja.dni), DNI)}.</Info></dt><dd>{v.grafik.forma}</dd></div>
          <div><dt>Sztab <Info>Ile zadań sztab wykona jeszcze w tej turze. Rośnie razem ze strukturami i liczbą członków.</Info></dt><dd>{Math.max(0, v.moja.sztab)} wolne</dd></div>
          <div><dt>Sondaże</dt><dd>{ja.sondaz.toLocaleString('pl-PL')}%</dd></div>
        </dl>
        {v.faza === 'po' ? <div className="tura"><button type="button" onClick={() => ustawWieczor(true)}>Wieczór wyborczy</button><button type="button" className="glowny" disabled={zajete} onClick={dalej}>Nowa kadencja</button></div> : <div className="tura">
          <button type="button" onClick={() => zakoncz('przewin')} disabled={zajete} title="Klawisz P. Czas płynie, aż coś się wydarzy.">Przewiń</button>
          <button type="button" className="glowny" onClick={() => zakoncz('tura')} disabled={zajete} title="Klawisz T. Tura skończy się wcześniej, jeśli coś będzie wymagało Twojej decyzji.">{nazwaTury}</button>
        </div>}
      </header>
      <main id="tresc" ref={main} tabIndex={-1}><Oslona key={ekran}><Tresc /></Oslona></main>
    </div>
    {dymki}
    {pominiete && <Okno tytul="Na pewno kończysz turę?" zamknij={() => ustawPominiete(false)}><ul>{uwagi.map((u) => <li key={u}>{u}</li>)}</ul><p className="przyciski"><button type="button" onClick={() => ustawPominiete(false)}>Wróć do gry</button><button type="button" className="glowny" onClick={() => zakoncz('tura')}>Zakończ turę</button></p></Okno>}
    {czlowiek && <Oslona key={czlowiek}><OknoOsoby id={czlowiek} zamknij={() => ustawCzlowieka(null)} /></Oslona>}
    {menuOkno}
    {szukam && <Szukaj zamknij={() => ustawSzukam(false)} idz={idz} />}
  </Gra.Provider>;
}
