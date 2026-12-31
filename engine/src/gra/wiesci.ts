/** Krótkie wieści z kraju. Nie wymagają decyzji, ale trochę zmieniają nastroje i trafiają do przeglądu prasy. */
import { strumien } from '../losowosc.ts';
import { faza, spelniony, zastosuj } from './skutki.ts';
import type { StanGry, Swiat } from './stan.ts';

/** Ta sama wieść wraca najwcześniej po trzech latach. */
const ODSTEP = 156;
export function tydzienWiesci(w: Swiat, s: StanGry): void {
  if (faza(s) === 'po') return;
  const los = strumien(s.ziarno, `wiesci/${s.tydzien}`);
  const wolne = w.t.wiesci.filter((x) => s.tydzien - (s.ostatnieWydarzenia[`wiesc/${x.id}`] ?? -999) >= ODSTEP && x.warunki.every((c) => spelniony(w, s, c, s.gracz)));
  for (let ile = los.ulamek() < 0.35 ? 2 : 1; ile > 0 && wolne.length; ile--) {
    const [x] = wolne.splice(Math.floor(los.ulamek() * wolne.length), 1);
    if (!x) return;
    s.ostatnieWydarzenia[`wiesc/${x.id}`] = s.tydzien;
    zastosuj(w, s, x.skutki, s.gracz, x.tytul);
    s.prasa = [...(s.prasa ?? []), { tydzien: s.tydzien, data: s.data, dzial: x.dzial, tytul: x.tytul, tekst: x.tekst }].slice(-80);
  }
}
