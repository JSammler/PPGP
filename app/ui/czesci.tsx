/** Małe wspólne elementy. */
import { Component, createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Slowniki, Widok, Wskazowka, ZmianaSladu } from '../../engine/src/index.ts';
import type { Metoda, Argument, Wynik } from '../wspolne/sesja.ts';
import { wolaj } from './klient.ts';
import { ZNAK } from './format.ts';

export type Ekran = 'pulpit' | 'dzialania' | 'partia' | 'mapa' | 'sondaze' | 'spoleczenstwo' | 'partie' | 'wybory' | 'parlament' | 'rzad' | 'sady' | 'samorzad' | 'unia' | 'organizacje' | 'ustroj' | 'ludzie' | 'media' | 'kronika' | 'pomoc' | 'narada' | 'strategia' | 'rywale' | 'historie' | 'raporty';
type Rozkaz = Extract<Metoda, 'ruchKomisji' | 'sprawozdawca' | 'bastion' | 'celownik' | 'szyld' | 'kolo' | 'kanal' | 'nastepca' | 'rywal' | 'studio' | 'podpis' | 'tempoGry' | 'samouczek' | 'przyStole' | 'zaczepka' | 'audiencja' | 'programWizyty' | 'rozmowaZNaczelnym' | 'liniaRzecznika' | 'grafik' | 'inwestycja' | 'dotacja' | 'glosBudowa' | 'zadanieDelegacji' | 'przyjmijRady' | 'automat' | 'zglosPoprawke' | 'targujPoprawke' | 'wniesReferendum' | 'stanowiskoReferendum' | 'kampaniaReferendum' | 'kongres' | 'ruchWyscigu' | 'zadajPytanie' | 'obrona' | 'dokonczPrzesluchanie' | 'obsadzSpolke' | 'politykaSpolek' | 'kontrolaSpolki' | 'spotkanieOrg' | 'ambasador' | 'naborDyplomatow' | 'wizyta' | 'akt' | 'prosbaOPodpis' | 'zglosTK' | 'frakcja' | 'zaplecze' | 'glosujUE' | 'stanowiskoUE' | 'negocjujUE' | 'ustepstwoUE' | 'sprawozdanieUE' | 'stanowiskoPE' | 'grupaPE' | 'zaprosPE' | 'zalozPE' | 'sciagnijUE' | 'lokomotywa' | 'kampaniaUE' | 'warunki' | 'przyjmijWarunki' | 'zakonczRozmowy' | 'temat' | 'regionyKampanii' | 'wyjazd' | 'kandydatGlowy' | 'prawybory' | 'podpisyGlowy' | 'kampaniaGlowy' | 'poparcieGlowy' | 'wieczorObejrzany' | 'uroczystoscObejrzana' | 'podzialUE' | 'glosujTeraz' | 'stanowiskoSali' | 'wystap' | 'expose' | 'zlozBudzet' | 'opieka' | 'kierunekSamorzadu' | 'kandydatSamorzadu' | 'odwolanieSamorzadu' | 'kampaniaSamorzadowa' | 'bezKoalicji' | 'wojewoda' | 'zarzad' | 'szefKlubu' | 'probaDebaty' | 'inicjatywa' | 'akcja' | 'decyzja' | 'kredyt' | 'lista' | 'oferta' | 'zerwij' | 'pakt' | 'program' | 'sprawa' | 'plan' | 'projekt' | 'stanowisko' | 'dyscyplina' | 'przekonaj' | 'tempo' | 'wycofaj' | 'skargaTK' | 'prosbaTK' | 'audyt' | 'zapros' | 'doStolu' | 'przyjmijZadania' | 'negocjujRzad' | 'odpowiedzRzad' | 'nieufnosc' | 'odwolajMinistra' | 'minister' | 'priorytet' | 'rzadowe' | 'marszalek' | 'sledcza' | 'przemow'>;
export interface Powod { tekst: string; za: boolean }
export interface Odp { ok: boolean; tekst: string; powody?: Powod[]; /** Głosowania, które właśnie się odbyły. */ nowe?: { id: number; ludzie: boolean }[]; /** Policzone skutki. */ zmiany?: ZmianaSladu[] }
export interface Kontekst {
  v: Widok; /** Widok sprzed ostatniej tury, żeby pokazać, co się zmieniło. */ poprzedni: Widok | null; sl: Slowniki; idz: (e: Ekran) => void; zajete: boolean;
  /** Wykonuje rozkaz gracza, odświeża widok i pokazuje odpowiedź. */
  rob: <M extends Rozkaz>(m: M, ...d: Argument<M> extends undefined ? [] : [Argument<M>]) => Promise<Odp>;
  /** Otwiera salę obrad: porządek dnia albo relację z podanych głosowań. */
  naSale: (relacje?: number[], /** Od której izby zacząć. */ izba?: 0 | 1) => void; /** Otwiera spacer po Sejmie. */ doSejmu: (/** Od razu w innym miejscu, na przykład w ambasadzie. */ dokad?: string) => void;
  /** Odtwarza wieczór wyborczy z archiwum. */
  obejrzyjWieczor: (id: string) => void; /** Powtórka zaprzysiężenia z kroniki. */ obejrzyjUroczystosc: (numer: number) => void;
  /** Otwiera życiorys. */
  osoba: (id: string) => void;
  /** Skutki ostatniej decyzji: zostają na ekranie, dopóki gracz ich nie zamknie. */
  wynik: { tytul: string; wybor: string; opis: string; zmiany: ZmianaSladu[]; obraz: string } | null; zamknijWynik: () => void;
}
export const Gra = createContext<Kontekst | null>(null);
export const uzyjGry = (): Kontekst => useContext(Gra)!;
export type PartiaWidok = Widok['partie'][number];
export const uzyjPartii = (): ((id: string) => PartiaWidok | undefined) => { const { v } = uzyjGry(); return (id) => v.partie.find((p) => p.id === id); };

/** Gdzie na sali siada lista albo partia: im mniej, tym bardziej na lewo. */
export const uzyjStron = (): ((partie: readonly string[]) => number) => { const p = uzyjPartii(); return (l) => l.reduce((a, id) => a + (p(id)?.strona ?? 24), 0) / Math.max(1, l.length); };

/** Dane liczone na żądanie: odświeżają się po każdej zmianie stanu gry. undefined = jeszcze się wczytują. */
export function uzyjDanych<M extends Metoda>(m: M, ...d: Argument<M> extends undefined ? [] : [Argument<M>]): Wynik<M> | undefined {
  const { v } = uzyjGry();
  const klucz = JSON.stringify(d);
  const [x, ustaw] = useState<{ klucz: string; dane?: Wynik<M>; blad?: Error }>();
  useEffect(() => {
    let aktualne = true;
    wolaj(m, ...d).then((dane) => { if (aktualne) ustaw({ klucz, dane }); }, (e: unknown) => { if (aktualne) ustaw({ klucz, blad: e instanceof Error ? e : new Error(String(e)) }); });
    return () => { aktualne = false; };
    // Argumenty porównujemy po treści
  }, [m, klucz, v]);
  // Błąd pokazuje osłona ekranu, zamiast wiecznego „Wczytuję…”
  if (x?.klucz === klucz && x.blad) throw x.blad;
  return x?.klucz === klucz ? x.dane : undefined;
}
/** Osłona ekranu: awaria jednego ekranu nie zatrzymuje reszty gry i mówi, co się stało. */
export class Oslona extends Component<{ children: ReactNode }, { blad: Error | null }> {
  override state = { blad: null as Error | null };
  static getDerivedStateFromError(blad: Error): { blad: Error } { return { blad }; }
  override render(): ReactNode {
    const { blad } = this.state;
    return blad ? <><h1>Ten ekran się nie otworzył</h1><p>To błąd gry, a nie Twoja wina. Reszta działa i możesz grać dalej. Treść błędu, którą warto przesłać:</p><p className="powod">{blad.message}</p><button type="button" onClick={() => this.setState({ blad: null })}>Spróbuj ponownie</button></> : this.props.children;
  }
}
export function Czlowiek({ id, nazwa, partia }: { id: string; nazwa: string; partia: string }) {
  const { osoba } = uzyjGry();
  const p = uzyjPartii()(partia);
  return <span className="czlowiek"><Kropka kolor={p?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(id)}>{nazwa}</button>{p && !p.zbiorcza && <small> ({p.skrot})</small>}</span>;
}
export const Stan = ({ tytul }: { tytul: string }) => <><h1>{tytul}</h1><p aria-busy>Wczytuję…</p></>;
export function Zakladki({ lista, wybrana, wybierz }: { lista: readonly (readonly [string, string])[]; wybrana: string; wybierz: (id: string) => void }) {
  return <div className="zakladki" role="group" aria-label="Widok">{lista.map(([id, n]) => <button key={id} type="button" aria-pressed={wybrana === id} onClick={() => wybierz(id)}>{n}</button>)}</div>;
}

export function Karta({ tytul, dodatek, children, klasa = '', poziom = 2 }: { tytul?: ReactNode; dodatek?: ReactNode; children: ReactNode; klasa?: string; poziom?: 2 | 3 }) {
  const H = `h${poziom}` as 'h2';
  return <section className={`karta ${klasa}`}>{tytul && <header><H>{tytul}</H>{dodatek}</header>}{children}</section>;
}
/** Wyjaśnienie liczby lub pojęcia: po najechaniu, kliknięciu albo z klawiatury. */
export function Info({ children, nazwa = 'Wyjaśnienie' }: { children: ReactNode; nazwa?: string }) {
  const [widac, ustaw] = useState(false);
  const [str, ustawStr] = useState<CSSProperties>({});
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const pokaz = (): void => {
    const r = ref.current!.getBoundingClientRect();
    ustawStr({ left: Math.max(8, Math.min(window.innerWidth - 288, r.left - 130)), ...(r.top > window.innerHeight * 0.65 ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }) });
    ustaw(true);
  };
  return <span className="info" onMouseLeave={() => ustaw(false)}>
    <button ref={ref} type="button" aria-label={nazwa} aria-describedby={widac ? id : undefined} onMouseEnter={pokaz} onFocus={pokaz} onBlur={() => ustaw(false)} onClick={pokaz} onKeyDown={(e) => { if (e.key === 'Escape') { ustaw(false); e.stopPropagation(); } }}>?</button>
    {widac && <span role="tooltip" id={id} className="dymek" style={str}>{children}</span>}
  </span>;
}
export function Liczba({ nazwa, wartosc, zmiana, info, zla }: { nazwa: string; wartosc: ReactNode; zmiana?: ReactNode; info?: ReactNode; zla?: boolean }) {
  return <div className="liczba"><dt>{nazwa}{info && <Info nazwa={`Co to znaczy: ${nazwa}`}>{info}</Info>}</dt><dd className={zla ? 'zle' : ''}>{wartosc}{zmiana !== undefined && <small>{zmiana}</small>}</dd></div>;
}
export function Pasek({ ile, max = 100, kolor, opis, znacznik }: { ile: number; max?: number; kolor?: string; opis: string; znacznik?: number }) {
  return <span className="pasek" role="img" aria-label={opis} title={opis}><i style={{ width: `${Math.max(0, Math.min(100, (100 * ile) / max))}%`, ...(kolor ? { background: kolor } : {}) }} />{znacznik !== undefined && <b style={{ left: `${(100 * znacznik) / max}%` }} />}</span>;
}
export function Zmiana({ x, dobrze = 1, f, bez = '0' }: { x: number; /** 1: wzrost jest dobry, -1: zły, 0: obojętny */ dobrze?: 1 | -1 | 0; f: (x: number) => string; bez?: string }) {
  const t = f(x);
  if (!/[1-9]/.test(t)) return <span className="zmiana">{bez}</span>;
  return <span className={`zmiana ${dobrze === 0 ? '' : x * dobrze > 0 ? 'dobrze' : 'zle'}`}>{x > 0 ? '▲' : '▼'} {t.replace(/^[−+-]/, '')}</span>;
}
export function Wskazowki({ lista }: { lista: readonly Wskazowka[] }) {
  if (!lista.length) return null;
  const S = { plus: 'na plus', minus: 'na minus', ryzyko: 'może pójść w obie strony', zmiana: 'zmiana, dobra lub zła zależnie od partii' };
  return <ul className="wskazowki">{lista.map((x) => <li key={x.tekst} className={x.kierunek} title={`${x.tekst}: ${S[x.kierunek]}`}><span aria-hidden>{ZNAK[x.kierunek]}</span> {x.tekst}<span className="ukryte"> {S[x.kierunek]}</span></li>)}</ul>;
}

/** Proste znaki graficzne do wyboru dla nowej partii. */
export const ZNAKI: Record<string, readonly [string, string]> = {
  slonce: ['Słońce', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4 5.4 5.4 4l2.8 2.8-1.4 1.4zM15.8 17.2l1.4-1.4L20 18.600 18.600 20zM4 18.600l2.8-2.8 1.4 1.4L5.400 20zM15.800 6.800 18.600 4 20 5.400l-2.800 2.800z'],
  drzewo: ['Drzewo', 'M12 1 4 12h4l-4 6h7v5h2v-5h7l-4-6h4z'], dom: ['Dom', 'M12 2 1 12h3v10h6v-7h4v7h6V12h3z'], most: ['Most', 'M1 8h22v3h-2v9h-4v-4a5 5 0 0 0-10 0v4H3v-9H1z'], strzala: ['Strzała', 'M3 14 12 4l9 10h-5v7H8v-7z'],
  gwiazda: ['Gwiazda', 'm12 1 3.200 7 7.600.8-5.700 5.100 1.600 7.500L12 17.600l-6.700 3.800 1.600-7.500L1.200 8.800 8.800 8z'], klos: ['Kłos', 'M11 23V9h2v14zM12 1c2 2 2 5 0 7-2-2-2-5 0-7ZM4 7c4 0 6 2 6.500 6C6.500 13 4 11 4 7ZM20 7c-4 0-6 2-6.500 6 4 0 6.500-2 6.500-6ZM4 14c4 0 6 2 6.500 6-4 0-6.500-2-6.500-6ZM20 14c-4 0-6 2-6.500 6 4 0 6.500-2 6.500-6Z'],
  fala: ['Fala', 'M1 8c4-5 7-5 11 0s7 5 11 0v4c-4 5-7 5-11 0S5 7 1 12zM1 15c4-5 7-5 11 0s7 5 11 0v4c-4 5-7 5-11 0s-7-5-11 0z'], tarcza: ['Tarcza', 'M12 1 3 4v8c0 5 4 9 9 11 5-2 9-6 9-11V4z'], ksiazka: ['Książka', 'M2 4c4-1 7 0 9 2v15c-2-2-5-3-9-2zM22 4c-4-1-7 0-9 2v15c2-2 5-3 9-2z'], kolo: ['Krąg', 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z'],
};
const jasnosc = (hex: string): number => { const [r, g, b] = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
export const naKolorze = (hex: string): string => (jasnosc(hex) > 0.3 ? '#15130f' : '#ffffff');
export function Znak({ p, duzy }: { p: { skrot: string; kolor: string; logo?: string | null }; duzy?: boolean }) {
  const z = p.logo ? ZNAKI[p.logo] : undefined;
  return <span className={`znak${duzy ? ' duzy' : ''}`} style={{ background: p.kolor, color: naKolorze(p.kolor) }} aria-hidden>
    {z ? <svg viewBox="0 0 24 24"><path d={z[1]} fill="currentColor" fillRule="evenodd" /></svg> : <span style={{ fontSize: p.skrot.length > 4 ? '.52em' : p.skrot.length > 3 ? '.64em' : '.8em' }}>{p.skrot.slice(0, 6)}</span>}
  </span>;
}
export const Kropka = ({ kolor }: { kolor: string }) => <i className="kropka" style={{ background: kolor }} aria-hidden />;

export function Okno({ tytul, zamknij, children, szerokie }: { tytul: string; zamknij: () => void; children: ReactNode; szerokie?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} className={szerokie ? 'szerokie' : ''} aria-label={tytul} onCancel={(e) => { e.preventDefault(); zamknij(); }} onClick={(e) => { if (e.target === ref.current) zamknij(); }}>
    <div className="okno"><header><h2>{tytul}</h2><button type="button" className="cichy" onClick={zamknij} aria-label="Zamknij">✕</button></header>{children}</div>
  </dialog>;
}
export function Tabela({ glowka, wiersze, opis, tekstowa }: { /** Kolumny z tekstem: wszystko do lewej. */ tekstowa?: boolean; glowka: readonly ReactNode[]; wiersze: readonly (readonly ReactNode[])[]; opis: string }) {
  return <div className="przewijana"><table className={tekstowa ? 'tekstowa' : ''} aria-label={opis}><thead><tr>{glowka.map((x, i) => <th key={i} scope="col" className={i ? 'l' : ''}>{x}</th>)}</tr></thead>
    <tbody>{wiersze.map((w, i) => <tr key={i}>{w.map((x, j) => (j ? <td key={j} className="l">{x}</td> : <th key={j} scope="row">{x}</th>))}</tr>)}</tbody></table></div>;
}
