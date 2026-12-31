/**
 * Sztab odsiewa sprawy: do lidera trafia tylko to, co waży najwięcej, a drobiazgi załatwia sam i zostawia z nich raport.
 * Dzięki temu treści może być dużo, a kliknięć mało.
 */
import { strumien } from '../losowosc.ts';
import { zmianyPoDecyzji } from './slady.ts';
import { rozstrzygnijSprawe } from './sprawy.ts';
import { znajdz, type Sprawa, type StanGry, type Swiat, type WydarzenieAktywne } from './stan.ts';
import { wybierzOpcje, zdecyduj } from './wydarzenia.ts';
import type { Skutek } from './tresc.ts';

/** Ile spraw trafia na biurko: tylko najważniejsze, zwykle kilka, albo wszystko. */
export type Tempo = 'wazne' | 'zwykle' | 'wszystko';
export const TEMPA: readonly Tempo[] = ['wazne', 'zwykle', 'wszystko'];
const NA_BIURKU: Record<Tempo, number> = { wazne: 1, zwykle: 3, wszystko: Infinity };
/** Dawna „szybka kadencja” to dziś „tylko najważniejsze”. */
export const tempoGry = (s: StanGry): Tempo => s.tempo ?? (s.szybko ? 'wazne' : 'zwykle');
export const ileNaBiurku = (s: StanGry): number => NA_BIURKU[tempoGry(s)];

/** Sprawy związane z kalendarzem izb, wyborów albo cudzą decyzją. Na te gracz musi odpowiedzieć przed terminem, więc tura się na nich zatrzymuje. Pozostałe poczekają. */
export const NIE_POCZEKA = /^(druk|rzad|misja|zaufanie|debata|glowa|glowa-druga|druga-miasta|unia\/(szczyt|rada|komisarz)|przywodztwo|kryzys|sedzia|sledcza|sad\/(wyborczy|finanse))\b/;
/** Od tych spraw zależy los partii: sztab nigdy nie rozstrzyga ich za lidera. */
const DLA_LIDERA = /^(fabula|epoka|slowa|budzet|przywodztwo|kryzys|misja|zaufanie|oferta-rzadu|debata|glowa|sledcza|umowa|rzad|kryzys-opozycja|odplyw)$/;
const WAGA_SPRAWY: Record<string, number> = { rm: 70, zadanie: 68, wstrzas: 62, frakcja: 56, posel: 52, kontrasygnata: 50, sad: 48, gwiazda: 46, zarzad: 44, cel: 44, unia: 34, spolka: 38, gosc: 34, miedzy: 34, lokalna: 26, budowa: 24 };
/** Mają termin, ale są codzienną pracą urzędu: gdy na biurku brakuje miejsca, sztab głosuje i podpisuje sam. */
const RUTYNA = /^(unia\/(rada|szczyt)|sedzia|druk)\b/;
export const zawszeDlaLidera = (x: Sprawa): boolean => (NIE_POCZEKA.test(x.klucz) && !RUTYNA.test(x.klucz)) || DLA_LIDERA.test(x.typ);

/** Rozmiar skutku w jednej skali: około 1 to coś, co widać w sondażach albo w kasie. */
function rozmiar(x: Skutek): number {
  switch (x.co) {
    case 'poparcie': return Math.abs(x.sila) * 90;
    case 'mobilizacja': return Math.abs(x.sila) * 45;
    case 'kasa': return Math.abs(x.zl) / 600_000;
    case 'czlonkowie': return Math.abs(x.procent) / 5;
    case 'uwaga': return Math.abs(x.delta) / 12;
    case 'opinia': return Math.abs(x.delta) * 15;
    case 'niezdecydowani': case 'rozped': return Math.abs(x.delta) / 6;
    case 'wydarzenie': return 0.8;
    default: return Math.abs(x.delta) / 3;
  }
}
function waga(w: Swiat, s: StanGry, x: Sprawa | WydarzenieAktywne): number {
  const traf = 12 * strumien(s.ziarno, `biurko/${x.klucz}`).ulamek();
  // Szczyt jest dla lidera, chyba że zaczyna się jutro i trzeba by dla niego przerwać spokojny czas
  if (RUTYNA.test(x.klucz) && x.termin <= s.tydzien + 1) return 10 + traf;
  if (x.klucz.startsWith('unia/szczyt')) return 50 + traf;
  if ('typ' in x) return (WAGA_SPRAWY[x.typ] ?? 40) + traf;
  const d = znajdz(w.t.wydarzenia, x.id, 'wydarzenie');
  if (d.naStart || d.pewne || d.tylkoZLancucha) return 100;
  return 22 + 13 * Math.min(4, Math.max(...d.opcje.map((o) => o.wyniki.reduce((a, q) => a + q.szansa * q.skutki.reduce((b, y) => b + rozmiar(y), 0), 0)))) + traf;
}

/** Zostawia na biurku tyle spraw, ile gracz chce widzieć, a resztę rozstrzyga. `znane`: to, co gracz już widział, zostaje nietknięte. */
export function odsiej(w: Swiat, s: StanGry, znane: ReadonlySet<string>): void {
  const limit = ileNaBiurku(s);
  const nowe = [...s.aktywne, ...s.sprawy].filter((x) => !znane.has(x.klucz));
  const lidera = (x: Sprawa | WydarzenieAktywne): boolean => 'typ' in x && zawszeDlaLidera(x);
  // Zaległe sprawy też zajmują biurko
  const zalegle = [...s.aktywne, ...s.sprawy].filter((x) => znane.has(x.klucz)).length;
  const wolne = Math.max(0, limit - zalegle - nowe.filter(lidera).length);
  const drobne = nowe.filter((x) => !lidera(x)).map((x) => [waga(w, s, x), x] as const).sort((a, b) => b[0] - a[0]);
  // Jedno miejsce jest dla zwykłego wydarzenia, żeby urzędowe sprawy nie wypchnęły życia
  const zycie = wolne > 1 ? drobne.findIndex(([, x]) => !('typ' in x)) : -1;
  if (zycie > 0) drobne.unshift(...drobne.splice(zycie, 1));
  for (const [, x] of drobne.slice(wolne === Infinity ? drobne.length : wolne)) zalatw(w, s, x);
}
function zalatw(w: Swiat, s: StanGry, x: Sprawa | WydarzenieAktywne): void {
  const przed = JSON.parse(JSON.stringify(s)) as StanGry;
  przed.ludnosc = s.ludnosc; przed.sondaze = s.sondaze;
  let [tytul, wybor, opis] = ['', '', ''];
  if ('typ' in x) {
    const o = rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
    if (!o.ok) return;
    [tytul, wybor, opis] = [x.tytul, x.opcje.find((y) => y.id === x.domyslna)?.tekst ?? 'Bez zmian', o.opis];
  } else {
    const d = znajdz(w.t.wydarzenia, x.id, 'wydarzenie');
    const i = wybierzOpcje(w, s, d, x.partia);
    [tytul, wybor, opis] = [d.tytul, d.opcje[i]!.tekst, zdecyduj(w, s, x.klucz, i, true)];
  }
  s.zalatwione = [...(s.zalatwione ?? []), { tydzien: s.tydzien, data: s.data, tytul, wybor, opis, zmiany: zmianyPoDecyzji(w, przed, s).slice(0, 5) }].slice(-60);
}
