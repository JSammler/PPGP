/** Rozmowy na żywo: ludzie, którzy sami podchodzą, goście z zagranicy i rundy szczytu. Te same sprawy czekają na biurku, więc nic nie wymaga spaceru. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Widok } from '../../../engine/src/index.ts';
import { Karta, Kropka, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { Zmiany } from './Biuro.tsx';

type Sprawa = Widok['sprawy'][number];
type Zaczepka = NonNullable<Widok['zaczepka']>;
/** Gdzie toczy się dana rozmowa. */
export const MIEJSCE_ZACZEPKI: Record<Zaczepka['rodzaj'], readonly [string, string]> = { dziennikarz: ['gmach', 'Idź do Sejmu'], koalicjant: ['gmach', 'Idź do Sejmu'], plotka: ['gmach', 'Idź do Sejmu'], rada: ['kancelaria', 'Jedź na posiedzenie rządu'], protest: ['plac', 'Wyjdź do protestujących'] };
export const toGosc = (x: Sprawa): boolean => x.typ === 'gosc' || x.typ === 'rozmowy-gosc';
export const toSzczyt = (x: Sprawa): boolean => x.klucz.startsWith('unia/szczyt/');
/** Gościa przyjmuje się tam, gdzie się urzęduje: w kancelarii, w Pałacu albo w siedzibie partii. */
export const gdzieGosc = (v: Widok): readonly [string, string] => (v.panstwo.szef?.partia === v.gracz ? ['kancelaria', 'Przyjmij gościa w kancelarii'] : v.panstwo.glowa.partia === v.gracz ? ['prezydent', 'Przyjmij gościa w Pałacu'] : ['centrala', 'Przyjmij gościa w centrali']);
export const goscV = (v: Widok): { sprawa: Sprawa; panstwo: string } | null => { const x = v.sprawy.find(toGosc); return x ? { sprawa: x, panstwo: x.klucz.split('/')[1]! } : null; };

const Opcje = ({ lista, zajete, wybierz }: { lista: readonly { id: string; tekst: string; opis: string }[]; zajete: boolean; wybierz: (id: string) => void }) => <div className="opcje">{lista.map((o) => <button type="button" key={o.id} disabled={zajete} onClick={() => wybierz(o.id)}><b>{o.tekst}</b><span>{o.opis}</span></button>)}</div>;

/** Ktoś zatrzymał lidera. Po odpowiedzi rozmowa znika, a skutek pokazuje komunikat. */
export function RozmowaZaczepka({ z }: { z: Zaczepka }) {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const p = z.kto && partia(z.kto.partia);
  return <>{z.kto && <p className="drobne">{p && <Kropka kolor={p.kolor} />}<b>{z.kto.nazwa}</b>{p && `, ${p.skrot}`}</p>}<p>{z.tekst}</p><Opcje lista={z.opcje} zajete={zajete} wybierz={(opcja) => void rob('zaczepka', { klucz: z.klucz, opcja })} /></>;
}
/** Sprawa z biurka załatwiana na miejscu. Po decyzji widać skutki, a potem następną część tej samej rozmowy. */
export function RozmowaSprawa({ pasuje, koniec }: { pasuje: (x: Sprawa) => boolean; koniec: ReactNode }) {
  const { v, rob, zajete, wynik, zamknijWynik } = uzyjGry();
  const x = v.sprawy.find(pasuje);
  // Skutków obejrzanych tutaj biurko nie pokazuje drugi raz
  const widac = useRef<(() => void) | null>(null);
  widac.current = wynik ? zamknijWynik : null;
  useEffect(() => () => widac.current?.(), []);
  if (wynik) return <div aria-live="polite"><p className="moj-wybor">Twoja decyzja: <b>{wynik.wybor}</b></p><p className="skutek-opis">{wynik.opis}</p><h3>Co się zmieniło</h3><Zmiany lista={wynik.zmiany} puste="Na razie nic. Skutki przyjdą później albo zależą od innych." /><p className="przyciski"><button type="button" className="glowny" onClick={zamknijWynik}>{x ? 'Rozmawiamy dalej' : 'Koniec rozmowy'}</button></p></div>;
  if (!x) return <>{koniec}</>;
  return <><h3>{x.tytul}</h3><p>{x.tekst}</p><Opcje lista={x.opcje} zajete={zajete} wybierz={(opcja) => void rob('sprawa', { klucz: x.klucz, opcja })} /></>;
}
const DZIEN_DOBRY: Record<string, string> = { DE: 'Guten Tag', AT: 'Grüß Gott', CH: 'Grüezi', FR: 'Bonjour', BE: 'Bonjour', LU: 'Moien', IT: 'Buongiorno', VA: 'Buongiorno', ES: 'Buenos días', PT: 'Bom dia', BR: 'Bom dia', CZ: 'Dobrý den', SK: 'Dobrý deň', LT: 'Laba diena', LV: 'Labdien', EE: 'Tere päevast', HU: 'Jó napot', RO: 'Bună ziua', MD: 'Bună ziua', BG: 'Dobyr den', NL: 'Goedendag', DK: 'Goddag', SE: 'God dag', NO: 'God dag', FI: 'Hyvää päivää', GR: 'Kaliméra', CY: 'Kaliméra', HR: 'Dobar dan', SI: 'Dober dan', UA: 'Dobryj deń', TR: 'Merhaba', KR: 'Annyeonghaseyo', JP: 'Konnichiwa', CN: 'Nǐ hǎo', IN: 'Namaste', IL: 'Szalom', EG: 'As-salamu alajkum', SA: 'As-salamu alajkum', GE: 'Gamardżoba', KZ: 'Sälem' };
export function PowitanieGoscia({ panstwo, kraj }: { panstwo: string; kraj: string }) {
  return <><p>„{DZIEN_DOBRY[panstwo] ?? 'Good afternoon'}!” Uścisk dłoni, chwila dla fotoreporterów, dwie flagi w kadrze. {kraj} i Polska siadają do stołu.</p>
    <RozmowaSprawa pasuje={toGosc} koniec={<p>Rozmowa skończona. Samochód z chorągiewką odjeżdża, a protokół zwija dywan.</p>} /></>;
}
/** Karta na biurku: ktoś chce porozmawiać. */
export function KtosCzeka() {
  const { v, doSejmu } = uzyjGry();
  const z = v.zaczepka;
  if (!z || v.faza === 'po') return null;
  const [dokad, napis] = MIEJSCE_ZACZEPKI[z.rodzaj];
  return <Karta tytul={z.tytul} klasa="wydarzenie"><p>{z.rodzaj === 'protest' ? 'Tłum przed parlamentem czeka na kogoś z polityków.' : z.rodzaj === 'rada' ? 'Na posiedzeniu rządu pytają Was o zdanie.' : 'Ktoś chce zamienić z Tobą kilka słów w holu.'} Możesz to też pominąć: nikt nie będzie czekał wiecznie.</p>
    <p className="przyciski lewo"><button type="button" className="glowny" onClick={() => doSejmu(dokad)}>{napis}</button></p>
    <details><summary>Odpowiedz bez wychodzenia</summary><RozmowaZaczepka z={z} /></details></Karta>;
}
