/** Silnik w przeglądarce: wersja do wypróbowania i do testów interfejsu. */
import tresc from 'virtual:tresc';
import { Swiat, Tresc } from '../../engine/src/index.ts';
import { obsluga, Sesja, type Magazyn, type OpisZapisu } from '../wspolne/sesja.ts';

const KLUCZ = 'ppgp/';
const magazyn: Magazyn = {
  async lista() {
    return Object.keys(localStorage).filter((k) => k.startsWith(`${KLUCZ}opis/`)).map((k) => JSON.parse(localStorage.getItem(k)!) as OpisZapisu).sort((a, b) => (a.zapisano < b.zapisano ? 1 : -1));
  },
  async zapisz(o, stan) {
    try {
      localStorage.setItem(`${KLUCZ}stan/${o.id}`, stan);
      localStorage.setItem(`${KLUCZ}opis/${o.id}`, JSON.stringify(o));
    } catch { throw new Error('Przeglądarka nie ma już miejsca na zapisy. Usuń któryś ze starszych.'); }
  },
  async wczytaj(id) { return localStorage.getItem(`${KLUCZ}stan/${id}`); },
  async usun(id) { localStorage.removeItem(`${KLUCZ}stan/${id}`); localStorage.removeItem(`${KLUCZ}opis/${id}`); },
};
export const wywolaj = obsluga(new Sesja(new Swiat(Tresc.parse(tresc)), magazyn));
