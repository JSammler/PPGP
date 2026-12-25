/** Programy rządu: w tym etapie decyduje o nich Rada Ministrów; głosowania w parlamencie dochodzą w etapie 5. */
import type { Odpowiedz } from './akcje.ts';
import { faza } from './skutki.ts';
import { grajace, ogranicz, partia, zapisz, znajdz, type StanGry, type Swiat } from './stan.ts';

const ODSTEP = 4;
export const premier = (s: StanGry): string => Object.entries(s.rzad.udzial).sort((a, b) => b[1] - a[1])[0]![0];
export const kosztProgramow = (w: Swiat, s: StanGry): number => s.rzad.programy.reduce((a, p) => a + znajdz(w.t.programy, p.id, 'program').kosztMld, 0);

/** Czy partia rządząca zgodzi się na program: liczy się, jak daleko leży od jej stanowiska. */
function sprzeciw(w: Swiat, s: StanGry, id: string, program: string): number {
  const d = znajdz(w.t.programy, program, 'program');
  const o = w.t.model.osie.indexOf(d.os);
  const twarde = w.linia(partia(s, id).linia).stanowcze.includes(d.os) ? 1.35 : 1;
  return Math.abs(d.kierunek - s.nastroje.pozycje[id]![o]!) * twarde;
}
export interface MozliwyProgram { id: string; przeszkoda: string | null; przeciw: string[] }

export function programyRzadu(w: Swiat, s: StanGry, wnioskodawca: string): MozliwyProgram[] {
  const ostatni = Math.max(-99, ...s.rzad.programy.map((p) => p.od));
  const koszt = kosztProgramow(w, s);
  const rzadzace = grajace(w, s).filter((p) => s.rzad.udzial[p.id]);
  return w.t.programy.map((d) => {
    const przeciw = rzadzace.filter((p) => p.id !== wnioskodawca && sprzeciw(w, s, p.id, d.id) - (p.relacje[wnioskodawca] ?? 0) / 60 > 2.6).map((p) => p.id);
    const waga = (id: string): number => s.rzad.udzial[id]!;
    const razem = rzadzace.reduce((a, p) => a + waga(p.id), 0);
    const przeszkoda = faza(s) === 'po' ? 'Po wyborach decyduje nowy rząd.'
      : !s.rzad.udzial[wnioskodawca] ? 'Twoja partia nie jest w rządzie.'
        : s.rzad.programy.some((p) => p.id === d.id) ? 'Program już działa.'
          : s.tydzien - ostatni < ODSTEP ? `Rada Ministrów zajmie się kolejnym programem za ${ODSTEP - (s.tydzien - ostatni)} tyg.`
            : koszt + d.kosztMld > w.t.parametry.budzetNaProgramy ? 'Minister finansów: nie ma na to pieniędzy.'
              : przeciw.includes(premier(s)) ? `Szef rządu się nie zgadza (${partia(s, premier(s)).skrot}).`
                : przeciw.reduce((a, id) => a + waga(id), 0) * 2 > razem - waga(wnioskodawca) ? `Koalicjanci się nie zgadzają (${przeciw.map((id) => partia(s, id).skrot).join(', ')}).` : null;
    return { id: d.id, przeszkoda, przeciw };
  });
}

export function uruchomProgram(w: Swiat, s: StanGry, id: string, program: string): Odpowiedz {
  const x = znajdz(programyRzadu(w, s, id), program, 'program');
  if (x.przeszkoda) return { ok: false, powod: x.przeszkoda };
  const d = znajdz(w.t.programy, program, 'program');
  s.rzad.programy.push({ id: program, od: s.tydzien, kto: id });
  // Przegłosowany koalicjant to zapamięta
  for (const p of x.przeciw) { const q = partia(s, p); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) - 10, -100, 100); }
  zapisz(s, 'rzad', `Rząd uruchamia program: ${d.nazwa}. ${d.opis}${x.przeciw.length ? ` Przeciw: ${x.przeciw.map((p) => partia(s, p).skrot).join(', ')}.` : ''}`, id, true);
  return { ok: true, opis: `Program ruszył. Pierwsze skutki za ok. ${d.opoznienie} tyg.` };
}
