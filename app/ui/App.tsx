import { obrazDla } from './Sceny.tsx';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Slowniki, Widok, WynikGlosowaniaKrotko } from '../../engine/src/index.ts';
import { wolaj } from './klient.ts';
import { Oslona, Gra, Info, Okno, Znak, type Ekran, type Kontekst, type Odp } from './czesci.tsx';
import { dataDluga, dzienTygodnia, ile, DNI, TYGODNIE, zl } from './format.ts';
import { Start } from './ekrany/Start.tsx';
import { KontekstUstawien, MenuGry, uzyjUstawien } from './ekrany/MenuGry.tsx';
import { Zmiany } from './ekrany/Biuro.tsx';
import { PytanieOGlosowania, WynikiGlosowan } from './panstwo.tsx';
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
import { Narada } from './ekrany/Narada.tsx';
import { Strategia } from './ekrany/Strategia.tsx';
import { Historie } from './ekrany/Historie.tsx';
import { Raporty } from './ekrany/Raporty.tsx';
import { Samouczek } from './ekrany/Samouczek.tsx';
import { RozmowaWStudiu } from './ekrany/RozmowaWStudiu.tsx';
import { Dzialy, EKRANY, Naglowek, Szukaj } from './Nawigacja.tsx';
import { zagraj } from './dzwiek.ts';
/** Grafika 3D wczytuje się dopiero wtedy, gdy jest potrzebna. */
const Uroczystosc = lazy(() => import('./ekrany/Uroczystosc.tsx').then((m) => ({ default: m.Uroczystosc })));

const Swiat = lazy(() => import('./ekrany/Swiat.tsx').then((m) => ({ default: m.Swiat })));

const TRESC = { pulpit: Pulpit, dzialania: Dzialania, partia: MojaPartia, mapa: EkranMapy, sondaze: Sondaze, spoleczenstwo: Spoleczenstwo, partie: Partie, wybory: Wybory, parlament: Parlament, rzad: Rzad, sady: Sady, samorzad: Samorzad, unia: Unia, organizacje: Organizacje, ustroj: Ustroj, ludzie: Ludzie, media: Media, kronika: Kronika, pomoc: Pomoc, narada: Narada, strategia: Strategia, historie: Historie, raporty: Raporty };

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
  const [wynik, ustawWynik] = useState<Kontekst['wynik']>(null);
  const [pominiete, ustawPominiete] = useState(false);
  const [wieczor, ustawWieczor] = useState(v.faza === 'po');
  const [czlowiek, ustawCzlowieka] = useState<string | null>(null);
  const [sala, ustawSale] = useState<{ relacje: number[]; koniec: boolean; izba?: 0 | 1 | undefined } | null>(null);
  /** Lista głosowań przed końcem tury i lista tych, które już się odbyły. */
  const [pytanie, ustawPytanie] = useState(false);
  const [wyniki, ustawWyniki] = useState<WynikGlosowaniaKrotko[]>([]);
  const [spacer, ustawSpacer] = useState<{ dokad?: string | undefined } | null>(null);
  const [rozmowaPominieta, ustawRozmowe] = useState(false);
  const [archiwalny, ustawArchiwalny] = useState<string | null>(null);
  const [dawnaUroczystosc, ustawUroczystosc] = useState<number | null>(null);
  const { transmisje } = ustawienia[0];
  // Bez mandatów salę otwiera tylko gracz: przyciskiem w Sejmie albo na pulpicie
  const sama = transmisje !== 'nigdy' && v.naObrady;
  const uroczystosc = dawnaUroczystosc ?? (transmisje === 'nigdy' ? null : v.uroczystosci.czeka);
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
      // Wota, wybory marszałka i inne głosowania wywołane decyzją gracza trafiają na listę, a na salę idzie się tylko z wyboru
      if (!wSali && r.nowe.length && transmisje !== 'nigdy' && r.widok.naObrady) ustawWyniki((x) => [...x, ...r.nowe]);
      if (m === 'decyzja') {
        const { klucz, opcja } = d[0] as { klucz: string; opcja: number };
        const w = v.wydarzenia.find((y) => y.klucz === klucz)!;
        ustawWynik({ tytul: w.tytul, wybor: w.opcje[opcja]!.tekst, opis: odp.tekst, zmiany: r.zmiany, obraz: obrazDla(null, w.kategoria) });
      } else if (m === 'sprawa') {
        const { klucz, opcja } = d[0] as { klucz: string; opcja: string };
        const w = v.sprawy.find((y) => y.klucz === klucz)!;
        if (r.widok.sprawy.some((y) => y.klucz === klucz)) ustawDymek(odp);
        else ustawWynik({ tytul: w.tytul, wybor: w.opcje.find((y) => y.id === opcja)?.tekst ?? '', opis: odp.tekst, zmiany: r.zmiany, obraz: obrazDla(w.obraz, w.typ) });
      } else if (!wSali || !odp.ok) ustawDymek(odp);
      if (!odp.ok) zagraj('alarm'); else if (m === 'decyzja' || m === 'sprawa') zagraj('papier');
      ustawV(r.widok);
      return odp;
    });
    return x ?? { ok: false, tekst: '' };
  }, [v, zablokuj, ustawV, transmisje]);

  // Sprawy, o których łatwo zapomnieć przed końcem tury
  const uwagi = useMemo(() => [
    ...v.wydarzenia.filter((w) => w.termin <= (v.tura.dni ? 1 : v.tura.ile)).map((w) => `Mija termin decyzji: ${w.tytul}.`),
    ...v.sprawy.filter((w) => w.tygodni <= (v.tura.dni ? 1 : v.tura.ile)).map((w) => `Mija termin decyzji: ${w.tytul}.`),
  ], [v]);
  const koniecTury = useCallback(() => {
    void zablokuj(async () => {
      const r = await wolaj('tura');
      ustawWynik(null);
      ustawPominiete(false);
      ustawSpacer(null);
      ustawPoprzedni(v);
      ustawRozmowe(false);
      if (r.widok.noweOsiagniecia.some((o) => !v.noweOsiagniecia.some((y) => y.id === o.id))) zagraj('sukces');
      ustawV(r.widok);
      ustawDymek({ ok: true, tekst: `${ile(r.tur, v.dzienna ? DNI : TYGODNIE)} dalej. ${r.powod ?? 'Spokojny czas: nic nie wymagało Twojej decyzji.'}` });
      ustawSale(null); ustawPytanie(false);
      ustawWyniki(transmisje !== 'nigdy' && r.widok.naObrady && r.widok.faza !== 'po' && r.nowe.some((x) => x.waga || transmisje === 'wszystkie') ? r.nowe : []);
      if (r.widok.faza === 'po') { ustawDymek(null); ustawWieczor(true); } else idz('pulpit');
    });
  }, [v, zablokuj, ustawV, idz, transmisje]);
  const naSale = useCallback((relacje: number[] = [], izba?: 0 | 1) => ustawSale({ relacje, koniec: !relacje.length, izba }), []);
  const doSejmu = useCallback((dokad?: string) => { ustawDymek(null); ustawSpacer({ dokad }); }, []);
  const zSejmu = useCallback(() => { ustawSpacer(null); idz('pulpit'); }, [idz]);
  // Przed końcem tury gracz widzi listę głosowań i sam decyduje, czy na nie iść
  const doPytania = !v.dzienna && sama && v.posiedzenie.some((p) => p.wazny || transmisje === 'wszystkie');
  const dalej = useCallback(() => { ustawWieczor(false); koniecTury(); }, [koniecTury]);
  const zakoncz = useCallback(() => { if (uwagi.length && !pominiete) ustawPominiete(true); else if (doPytania) { ustawPominiete(false); ustawPytanie(true); } else koniecTury(); }, [uwagi, pominiete, koniecTury, doPytania]);

  useEffect(() => {
    if (sala || spacer || archiwalny || uroczystosc !== null || v.wieczory.length || (v.studio && !rozmowaPominieta)) return;
    const f = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) ustawSzukam(true); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input:not([type=checkbox], [type=radio], [type=range]), select, textarea')) return;
      const x = EKRANY.find((y) => y.klawisz === e.key.toUpperCase());
      if (x) idz(x.id);
      else if (e.key === 'Escape') ustawMenu(true);
      else if (v.faza !== 'po' && e.key.toUpperCase() === 'T') zakoncz();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [idz, zakoncz, v.faza, v.wieczory, v.studio, rozmowaPominieta, archiwalny, uroczystosc, sala, spacer]);

  const poUroczystosci = useCallback(() => { if (dawnaUroczystosc !== null) ustawUroczystosc(null); else if (v.uroczystosci.czeka !== null) void rob('uroczystoscObejrzana', { numer: v.uroczystosci.czeka }).then(() => ustawDymek(null)); }, [dawnaUroczystosc, v.uroczystosci.czeka, rob]);
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const doDecyzji = v.wydarzenia.length + v.oferty.length + v.sprawy.length;
  const znaczek: Partial<Record<Ekran, number>> = { pulpit: doDecyzji, parlament: v.posiedzenie.length };
  const nazwaTury = v.tura.dni ? (v.tura.ile === 1 ? 'Następny dzień' : `Dalej o ${ile(v.tura.ile, DNI)}`) : v.faza === 'kampania' ? `Dalej o ${ile(v.tura.ile, TYGODNIE)}` : 'Dalej';
  const zamknijWynik = useCallback(() => ustawWynik(null), []);
  const kontekst = useMemo<Kontekst>(() => ({ v, poprzedni, sl, idz, rob, zajete, wynik, zamknijWynik, osoba: ustawCzlowieka, naSale, doSejmu, obejrzyjWieczor: ustawArchiwalny, obejrzyjUroczystosc: ustawUroczystosc }), [v, poprzedni, sl, idz, rob, zajete, wynik, zamknijWynik, naSale, doSejmu]);
  const Tresc = TRESC[ekran];
  const menuOkno = menu && <MenuGry v={v} zamknij={() => ustawMenu(false)} wczytaj={(x) => { ustawV(x); ustawMenu(false); }} wyjdz={() => ustawV(null)} ustawienia={ustawienia} />;
  if (v.faza === 'po' && wieczor) return <Gra.Provider value={kontekst}><Wieczor zamknij={() => ustawWieczor(false)} dalej={dalej} menu={() => ustawMenu(true)} />{menuOkno}</Gra.Provider>;
  const dymki = <div className="dymki" aria-live="polite">{dymek && <div className={`komunikat ${dymek.ok ? '' : 'zly'}`}><div><p>{dymek.tekst}</p>{dymek.ok && <Zmiany lista={dymek.zmiany ?? []} />}{dymek.powody && <ul>{dymek.powody.map((p) => <li key={p.tekst}>{p.za ? '＋' : '−'} {p.tekst}</li>)}</ul>}</div><button type="button" className="cichy" aria-label="Zamknij komunikat" onClick={() => ustawDymek(null)}>✕</button></div>}</div>;
  const listaWynikow = wyniki.length > 0 && <WynikiGlosowan lista={wyniki} zamknij={() => ustawWyniki([])} obejrzyj={(id) => { if (id.length > 1) ustawWyniki([]); naSale(id); }} />;
  // Najpierw głosowania z tego tygodnia, potem noc wyborcza
  const noc = archiwalny ?? v.wieczory[0];
  if (noc && !sala) return <Gra.Provider value={kontekst}><WieczorOgolny key={noc} id={noc} zamknij={() => { if (archiwalny) ustawArchiwalny(null); else void rob('wieczorObejrzany', { id: noc }).then(() => { ustawDymek(null); idz('wybory'); }); }} /></Gra.Provider>;
  if (uroczystosc !== null && !sala) return <Gra.Provider value={kontekst}><Oslona><Suspense fallback={<p aria-busy>Goście zajmują miejsca…</p>}><Uroczystosc key={uroczystosc} numer={uroczystosc} zamknij={poUroczystosci} /></Suspense></Oslona></Gra.Provider>;
  if (v.studio && !rozmowaPominieta && !sala) return <Gra.Provider value={kontekst}><RozmowaWStudiu pomin={() => ustawRozmowe(true)} />{dymki}</Gra.Provider>;
  if (sala) return <Gra.Provider value={kontekst}><Posiedzenie key={sala.relacje.join()} relacje={sala.relacje} izba={sala.izba} zamknij={() => ustawSale(null)} koniec={sala.koniec ? koniecTury : null} />{dymki}{czlowiek && <Oslona key={czlowiek}><OknoOsoby id={czlowiek} zamknij={() => ustawCzlowieka(null)} /></Oslona>}</Gra.Provider>;
  if (spacer && v.faza !== 'po') return <Gra.Provider value={kontekst}><Oslona><Suspense fallback={<main className="swiat-czeka" aria-busy>{spacer.dokad ? 'Samochód już czeka…' : 'Idziemy na Wiejską…'}</main>}><Swiat start={spacer} zamknij={zSejmu} ekrany={TRESC} /></Suspense></Oslona>{listaWynikow}{dymki}{czlowiek && <Oslona key={czlowiek}><OknoOsoby id={czlowiek} zamknij={() => ustawCzlowieka(null)} /></Oslona>}</Gra.Provider>;
  return <Gra.Provider value={kontekst}>
    <a className="pomin" href="#tresc">Przejdź do treści</a>
    <div className="uklad" style={{ ['--moj' as string]: ja.kolor }}>
      <nav aria-label="Ekrany">
        <button type="button" className="tozsamosc" onClick={() => idz('partia')}><Znak p={ja} duzy /><span><b>{ja.nazwa}</b><small>{ja.lider}</small></span></button>
        <button type="button" className="szukaj" onClick={() => ustawSzukam(true)}>Szukaj <kbd>Ctrl K</kbd></button>
        <Dzialy ekran={ekran} idz={idz} znaczek={znaczek} />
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
          <button type="button" className="glowny dalej" onClick={zakoncz} disabled={zajete} title="Klawisz T. Gdy jest spokój, mija do kilku posiedzeń. Gdy dużo się dzieje, czas zatrzyma się wcześniej.">{zajete ? 'Czas płynie…' : nazwaTury}{!v.tura.dni && v.faza !== 'kampania' && !zajete && <small>{v.tura.ile > v.tura.pewne ? `od ${v.tura.pewne} do ${ile(v.tura.ile, TYGODNIE)}` : ile(v.tura.ile, TYGODNIE)}</small>}</button>
        </div>}
      </header>
      <main id="tresc" ref={main} tabIndex={-1}><Naglowek ekran={ekran} idz={idz} znaczek={znaczek} /><Oslona key={ekran}><Tresc /></Oslona></main>
    </div>
    <Samouczek />
    {dymki}
    {listaWynikow}
    {pytanie && <PytanieOGlosowania zamknij={() => ustawPytanie(false)} idz={() => { ustawPytanie(false); doSejmu(); }} naSale={() => { ustawPytanie(false); ustawSale({ relacje: [], koniec: true }); }} zostan={koniecTury} />}
    {pominiete && <Okno tytul="Na pewno kończysz turę?" zamknij={() => ustawPominiete(false)}><ul>{uwagi.map((u) => <li key={u}>{u}</li>)}</ul><p className="przyciski"><button type="button" onClick={() => ustawPominiete(false)}>Wróć do gry</button><button type="button" className="glowny" onClick={zakoncz}>Zakończ turę</button></p></Okno>}
    {czlowiek && <Oslona key={czlowiek}><OknoOsoby id={czlowiek} zamknij={() => ustawCzlowieka(null)} /></Oslona>}
    {menuOkno}
    {szukam && <Szukaj zamknij={() => ustawSzukam(false)} idz={idz} />}
  </Gra.Provider>;
}
