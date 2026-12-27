/** Delegacja europosłów: partia daje jej jedno zadanie, a posłowie wykonują je sami i co kilka tygodni zdają raport. Tak samo pracują delegacje wszystkich partii. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { przyznajDotacje } from './projekty.ts';
import { pchnij } from './rozped.ts';
import { nazwaJednostki } from './samorzad.ts';
import { dodajWplyw, zmienOcene } from './skutki.ts';
import { ogranicz, partia, zapisz, znajdz, type DelegacjaGry, type StanGry, type Swiat, type ZadanieUE } from './stan.ts';
import { poslowiePartii } from './unia.ts';

const CO_ILE_RAPORT = 9;
/** Rządzący wolą pieniądze, opozycja patrzy rządowi na ręce, mali chcą być widoczni. */
const domyslne = (s: StanGry, p: string): ZadanieUE => (s.rzad.udzial[p] ? 'pieniadze' : poslowiePartii(s, p) >= 6 ? 'kontrola' : 'wizerunek');
export function delegacja(s: StanGry, p: string): DelegacjaGry {
  const x = (s.delegacje ??= {});
  return (x[p] ??= { zadanie: domyslne(s, p), dotacja: 0, raport: [], dotacje: 0 });
}
export function zadanieDelegacji(w: Swiat, s: StanGry, id: string): Odpowiedz {
  if (!poslowiePartii(s, s.gracz)) return { ok: false, powod: 'Nie mamy posłów w Parlamencie Europejskim.' };
  const z = znajdz(w.t.delegacja, id, 'zadanie');
  delegacja(s, s.gracz).zadanie = z.id;
  return { ok: true, opis: `Delegacja ma nowe zadanie: ${z.nazwa.toLowerCase()}.` };
}
/** Siła delegacji: pierwszych kilkoro posłów znaczy najwięcej, reszta pomaga. */
export const silaDelegacji = (s: StanGry, p: string): number => Math.sqrt(poslowiePartii(s, p)) * (0.7 + (s.unia.wplyw[p] ?? 0) / 100);

export function tydzienDelegacji(w: Swiat, s: StanGry): void {
  for (const id of Object.keys(s.unia.nasi)) {
    const p = s.partie.find((x) => x.id === id);
    if (!p || p.wycofana !== undefined || !poslowiePartii(s, id)) continue;
    const d = delegacja(s, id);
    // Partie komputera zmieniają zadanie, gdy wchodzą do rządu albo z niego wychodzą
    if (id !== s.gracz && s.tydzien % 26 === 0) d.zadanie = domyslne(s, id);
    const sila = silaDelegacji(s, id);
    switch (d.zadanie) {
      case 'pieniadze': d.dotacja += 0.85 * sila * (s.rzad.udzial[id] ? 1.2 : 1) * (s.unia.fundusze.zamrozone > 0 ? 0.4 : 1); if (d.dotacja >= 100) { d.dotacja -= 100; przywiez(w, s, id, d); } break;
      case 'wizerunek': p.znajomosc = ogranicz(p.znajomosc + 0.14 * sila * (1 - p.znajomosc / 100), 0, 100); pchnij(s, id, 0.12 * sila, 'Europosłowie'); break;
      case 'kontrola': s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + (s.rzad.udzial[id] ? 0.007 : -0.006) * sila, -50, 50) }; pchnij(s, id, 0.05 * sila, 'Europosłowie'); break;
      case 'sojusze': s.unia.wplyw[id] = ogranicz((s.unia.wplyw[id] ?? 0) + 0.24 * sila, 0, 100); break;
    }
    if (s.tydzien % CO_ILE_RAPORT === 4 && id === s.gracz) {
      const l = znajdz(w.t.delegacja, d.zadanie, 'zadanie').raport.filter((t) => !d.raport.slice(-2).some((r) => r.tekst === t));
      raportuj(s, d, l[strumien(s.ziarno, `delegacja/${s.tydzien}`).calkowita(l.length)]!);
    }
  }
}
const raportuj = (s: StanGry, d: DelegacjaGry, tekst: string): void => { d.raport = [...d.raport, { data: s.data, tekst }].slice(-12); };
/** Dotacja trafia na budowę, którą prowadzą ludzie partii, a gdy żadnej nie ma, do gmin w regionie, w którym partia ma najwięcej ludzi. */
function przywiez(w: Swiat, s: StanGry, id: string, d: DelegacjaGry): void {
  d.dotacje++;
  const budowa = (s.projekty?.lista ?? []).filter((p) => p.stan === 'trwa' && !p.unia && s.samorzad.jednostki[p.miejsce]?.szef?.partia === id).sort((a, b) => a.postep - b.postep)[0];
  const q = partia(s, id);
  zmienOcene(s, id, 'wiarygodnosc', 0.8);
  let tekst: string;
  if (budowa) { przyznajDotacje(w, s, budowa); tekst = `Pieniądze z Unii idą na budowę: ${nazwaJednostki(w, budowa.miejsce)}, ${znajdz(w.t.projekty, budowa.wzor, 'projekt').nazwa.toLowerCase()}.`; }
  else {
    const woj = [...w.t.swiat.wojewodztwa].sort((a, b) => q.struktury[b.id]! - q.struktury[a.id]!)[0]!;
    q.struktury[woj.id] = ogranicz(q.struktury[woj.id]! + 2.5, 0, 100);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Dotacja z Unii', partia: id, sila: 0.07, jednostki: w.jednostkiWoj.get(woj.id)!.map((i) => w.t.model.jednostki[i]!.id) });
    tekst = `Dotacja dla kilkunastu gmin. Region: ${woj.nazwa}. Wójtowie dziękują, każdy na własnym profilu.`;
  }
  if (id === s.gracz) { raportuj(s, d, tekst); zapisz(s, 'unia', `Nasza delegacja w Brukseli: ${tekst}`, id, true); }
}
export function widokDelegacji(w: Swiat, s: StanGry) {
  const n = poslowiePartii(s, s.gracz);
  const d = n ? delegacja(s, s.gracz) : null;
  return { poslow: n, zadanie: d?.zadanie ?? null, dotacja: Math.round(d?.dotacja ?? 0), dotacje: d?.dotacje ?? 0, sila: Math.round(10 * silaDelegacji(s, s.gracz)) / 10, raport: [...(d?.raport ?? [])].reverse(), zadania: w.t.delegacja.map(({ id, nazwa, opis }) => ({ id, nazwa, opis })), inne: Object.keys(s.unia.nasi).filter((p) => p !== s.gracz && poslowiePartii(s, p) && s.partie.some((q) => q.id === p && q.wycofana === undefined)).map((p) => ({ partia: p, zadanie: znajdz(w.t.delegacja, s.delegacje?.[p]?.zadanie ?? domyslne(s, p), 'zadanie').nazwa })) };
}
