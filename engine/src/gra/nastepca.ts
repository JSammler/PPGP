/** Następca: lider wybiera kogoś, wychowuje przez miesiące i może oddać mu partię bez kongresowej wojny. */
import type { Odpowiedz } from './akcje.ts';
import type { Cecha } from './cechy.ts';
import { osoba } from './osoby.ts';
import { zmianaLidera } from './partieGry.ts';
import { faza, zmienOcene } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, type StanGry, type Swiat } from './stan.ts';
import { dodajSlawe, ludzieGry, stosunek, zapamietajOsobie, zmienWiez } from './wiezi.ts';

export const ZADANIA_NASTEPCY: readonly { id: string; nazwa: string; opis: string; cecha: Cecha }[] = [
  { id: 'teren', nazwa: 'Objazd kół', opis: 'Poznaje ludzi i uczy się mówić bez kartki.', cecha: 'charyzma' },
  { id: 'media', nazwa: 'Programy na żywo', opis: 'Nazwisko staje się znane, a kamera przestaje straszyć.', cecha: 'medialnosc' },
  { id: 'program', nazwa: 'Praca nad programem', opis: 'Budżet, ustawy, rozmowy z ekspertami.', cecha: 'kompetencje' },
  { id: 'rozmowy', nazwa: 'Rozmowy z innymi klubami', opis: 'Siedzi obok lidera przy każdym stole.', cecha: 'negocjacje' },
];
const SUFIT = 86;
export function wybierzNastepce(s: StanGry, id: string | null): Odpowiedz {
  const l = ludzieGry(s);
  const stary = osoba(s, l.nastepca?.id ?? null);
  if (id === null) { if (!stary) return { ok: false, powod: 'Partia nie ma wskazanego następcy.' }; stary.o.lojalnosc = ogranicz(stary.o.lojalnosc - 14, 0, 100); zmienWiez(s, partia(s, s.gracz).lider.id, stary.o.id, -30, 'odebrane namaszczenie'); l.nastepca = null; return { ok: true, opis: `${nazwaOsoby(stary.o)} dowiaduje się o tym z telefonu od dziennikarza.` }; }
  const x = osoba(s, id);
  if (!x || x.partia !== s.gracz || x.lider) return { ok: false, powod: 'Wybierz osobę ze swojej partii.' };
  if (l.nastepca?.id === id) return { ok: false, powod: 'Ta osoba już jest następcą.' };
  if (stary) { stary.o.lojalnosc = ogranicz(stary.o.lojalnosc - 14, 0, 100); zmienWiez(s, partia(s, s.gracz).lider.id, stary.o.id, -30, 'odebrane namaszczenie'); }
  l.nastepca = { id, od: s.tydzien, zadanie: 'teren', przygotowanie: Math.round((x.o.cechy.charyzma + x.o.cechy.kompetencje) / 8) };
  x.o.lojalnosc = ogranicz(x.o.lojalnosc + 12, 0, 100);
  zmienWiez(s, partia(s, s.gracz).lider.id, id, 20, 'wskazanie na następcę'); zapamietajOsobie(s, id, 'Lider wskazuje tę osobę na swojego następcę.', 1);
  // Inni ambitni ludzie właśnie usłyszeli, że to nie oni
  for (const o of s.osoby) if (o.partia === s.gracz && o.id !== id && o.ambicja > 74) o.lojalnosc = ogranicz(o.lojalnosc - 5, 0, 100);
  return { ok: true, opis: `${nazwaOsoby(x.o)} zaczyna uczyć się przywództwa. Kilka ambitnych osób notuje to sobie w pamięci.` };
}
export function zadanieNastepcy(s: StanGry, zadanie: string): Odpowiedz {
  const n = s.ludzie?.nastepca;
  const z = ZADANIA_NASTEPCY.find((x) => x.id === zadanie);
  if (!n || !z) return { ok: false, powod: 'Najpierw wskaż następcę.' };
  n.zadanie = z.id;
  return { ok: true, opis: `Nowe zadanie następcy: ${z.nazwa.toLowerCase()}.` };
}
export function tydzienNastepcy(s: StanGry): void {
  const n = s.ludzie?.nastepca;
  if (!n) return;
  const x = osoba(s, n.id);
  if (!x || x.partia !== s.gracz || x.lider) { s.ludzie!.nastepca = null; return; }
  const z = ZADANIA_NASTEPCY.find((q) => q.id === n.zadanie) ?? ZADANIA_NASTEPCY[0]!;
  x.o.cechy[z.cecha] = Math.min(Math.max(SUFIT, x.o.cechy[z.cecha]), x.o.cechy[z.cecha] + 0.14 * (1 - x.o.cechy[z.cecha] / 100));
  n.przygotowanie = ogranicz(n.przygotowanie + 0.55 + stosunek(s, x.o.id, partia(s, s.gracz).lider.id) / 400, 0, 100);
  if (z.id === 'media') dodajSlawe(s, x.o.id, 0.8);
  // Kto czeka zbyt długo, zaczyna się niecierpliwić
  if (n.przygotowanie > 70) x.o.ambicja = ogranicz(x.o.ambicja + 0.12, 0, 98);
}
export function oddajWladze(w: Swiat, s: StanGry): Odpowiedz {
  const n = s.ludzie?.nastepca;
  const x = osoba(s, n?.id ?? null);
  if (!n || !x) return { ok: false, powod: 'Partia nie ma wskazanego następcy.' };
  if (faza(s) !== 'przed') return { ok: false, powod: 'W kampanii nie zmienia się lidera.' };
  if (n.przygotowanie < 35) return { ok: false, powod: 'Następca nie jest jeszcze gotowy. Partia nie poszłaby za tą osobą.' };
  if (s.wyscigi[s.gracz]) return { ok: false, powod: 'Trwa kongres. Niech rozstrzygną delegaci.' };
  const p = partia(s, s.gracz);
  const stary = p.lider;
  const [nazwa, dawny] = [nazwaOsoby(x.o), nazwaOsoby(stary)];
  zmianaLidera(w, s, p, `${dawny} oddaje przywództwo.`, true, x.o.id);
  // Dobrze przygotowana zmiana nie zaczyna od zera
  zmienOcene(s, p.id, 'lider', (n.przygotowanie - 40) / 6);
  for (const f of p.frakcje) f.zadowolenie = ogranicz(f.zadowolenie + (n.przygotowanie - 55) / 5, 0, 100);
  zapamietajOsobie(s, stary.id, 'Oddaje partię następcy z własnej woli.', 1); zapamietajOsobie(s, p.lider.id, `Przejmuje partię po: ${dawny}.`, 1);
  s.ludzie!.nastepca = null;
  p.ostatnio['kongres'] = s.tydzien;
  return { ok: true, opis: `${nazwa} staje na czele partii. ${n.przygotowanie > 70 ? 'Przejęcie idzie gładko, jakby trwało od lat.' : 'Pierwsze tygodnie będą nerwowe.'}` };
}
export function widokNastepcy(s: StanGry) {
  const n = s.ludzie?.nastepca;
  const x = osoba(s, n?.id ?? null);
  return {
    nastepca: n && x ? { id: n.id, nazwa: nazwaOsoby(x.o), plec: x.o.plec, wiek: x.o.wiek, przygotowanie: Math.round(n.przygotowanie), zadanie: n.zadanie, ambicja: Math.round(x.o.ambicja), lojalnosc: Math.round(x.o.lojalnosc), stosunek: Math.round(stosunek(s, n.id, partia(s, s.gracz).lider.id)) } : null,
    zadania: ZADANIA_NASTEPCY.map((z) => ({ id: z.id, nazwa: z.nazwa, opis: z.opis })),
  };
}
