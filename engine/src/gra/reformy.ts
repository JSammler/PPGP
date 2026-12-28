/** Co wyszło z reformy: dwa lata po wejściu ustawy w życie porównuje się obietnice z tym, co naprawdę stało się z problemem. */
import { pchnij } from './rozped.ts';
import { zmienOcene } from './skutki.ts';
import { partia, zapisz, znajdz, type StanGry, type Swiat } from './stan.ts';
import type { OcenaReformy } from './stanOpowiesci.ts';

const PO_LATACH = 104;
export function tydzienReform(w: Swiat, s: StanGry): void {
  if (s.tydzien % 3) return;
  const l = (s.reformy ??= []);
  for (const x of s.rzad.programy) {
    if (l.some((y) => y.program === x.id && y.od >= (s.historia.find((h) => h.tydzien === x.od)?.data ?? '9'))) continue;
    const p = w.program(x.id);
    if (x.od < 1 || s.tydzien - x.od < Math.max(PO_LATACH, p.opoznienie + p.czas)) continue;
    const przed = s.historia.find((h) => h.tydzien >= x.od);
    if (!przed) continue;
    const teraz = s.spoleczenstwo.problemy;
    const zmiana = (id: string): number => teraz[id]!.poziom - (przed.problemy[id] ?? teraz[id]!.poziom);
    const inne = Object.keys(teraz).filter((id) => id !== p.problem);
    const tlo = inne.reduce((a, id) => a + zmiana(id), 0) / inne.length;
    const zapowiedz = p.efekt * (x.skala ?? 1);
    // Problem mógł zmaleć sam z siebie, tak jak inne. Liczy się to, co ponad tło
    const zasluga = zmiana(p.problem) - tlo;
    // Przy drobnych obietnicach dwa punkty w tę czy w tamtą to jeszcze szum, a nie werdykt
    const stopien = zapowiedz ? zasluga / (Math.sign(zapowiedz) * Math.max(3, Math.abs(zapowiedz))) : 0;
    const o: OcenaReformy = { program: x.id, nazwa: p.nazwa, kto: x.kto, od: przed.data, data: s.data, problem: p.problem, przed: Math.round(10 * przed.problemy[p.problem]!) / 10, po: Math.round(10 * teraz[p.problem]!.poziom) / 10, zapowiedz: Math.round(10 * zapowiedz) / 10, tlo: Math.round(10 * tlo) / 10, werdykt: stopien > 0.55 && zmiana(p.problem) * zapowiedz > 0 ? 'sukces' : stopien > 0.1 ? 'czesciowo' : 'porazka' };
    s.reformy = [...l, o].slice(-60);
    if (s.partie.some((q) => q.id === x.kto) && partia(s, x.kto).wycofana === undefined) {
      const ile = o.werdykt === 'sukces' ? 1.6 : o.werdykt === 'porazka' ? -1.8 : 0.2;
      zmienOcene(s, x.kto, 'wiarygodnosc', ile); pchnij(s, x.kto, 2 * ile, `Dwa lata reformy: ${p.nazwa}`);
      zapisz(s, 'rzad', `Dwa lata po reformie „${p.nazwa}” (${partia(s, x.kto).skrot}): ${{ sukces: 'raport ekspertów mówi o sukcesie', czesciowo: 'efekt jest, ale mniejszy od zapowiedzi', porazka: 'obiecanej poprawy nie widać' }[o.werdykt]}. ${znajdz(w.t.problemy, p.problem, 'problem').nazwa}: ${o.przed} przed, ${o.po} dziś.`, x.kto, x.kto === s.gracz);
    }
    return;
  }
}
export const widokReform = (w: Swiat, s: StanGry) => ({
  ocenione: [...(s.reformy ?? [])].reverse().map((o) => ({ ...o, problemNazwa: znajdz(w.t.problemy, o.problem, 'problem').nazwa })),
  czekaja: s.rzad.programy.filter((x) => x.od > 0 && !(s.reformy ?? []).some((o) => o.program === x.id)).map((x) => { const p = w.program(x.id); return { program: x.id, nazwa: p.nazwa, kto: x.kto, zostalo: Math.max(0, Math.max(PO_LATACH, p.opoznienie + p.czas) - (s.tydzien - x.od)) }; }).sort((a, b) => a.zostalo - b.zostalo),
});
