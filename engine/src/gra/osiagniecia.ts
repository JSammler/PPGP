/** Osiągnięcia: rzadkie momenty, które warto zapamiętać. Sprawdzane co tydzień na prawdziwym stanie gry. */
import { mandaty } from './osoby.ts';
import { srednia } from './sondazeGry.ts';
import { partia, wielkoscStruktur, zapisz, type StanGry, type Swiat } from './stan.ts';
import { szefRzadu } from './ustawy.ts';

type Miara = (w: Swiat, s: StanGry) => number;
const wybory = (s: StanGry): number[] => s.archiwum.map((a) => a.partie[s.gracz]?.procent ?? 0);
/** Miara każdego osiągnięcia. Próg jest w treści. */
const MIARY: Readonly<Record<string, Miara>> = {
  piatka: (w, s) => 100 * (srednia(w, s)[s.gracz] ?? 0), dziesiatka: (w, s) => 100 * (srednia(w, s)[s.gracz] ?? 0), trzydziestka: (w, s) => 100 * (srednia(w, s)[s.gracz] ?? 0),
  lider: (w, s) => { const x = Object.entries(srednia(w, s)).sort((a, b) => b[1] - a[1])[0]; return x?.[0] === s.gracz ? 1 : 0; },
  mandat: (_, s) => (partia(s, s.gracz).nowa ? mandaty(s, 0)[s.gracz] ?? 0 : 0), klub: (_, s) => (partia(s, s.gracz).nowa ? mandaty(s, 0)[s.gracz] ?? 0 : 0),
  premier: (_, s) => (szefRzadu(s) === s.gracz && !s.rzad.ustepuje ? 1 : 0), glowa: (_, s) => (s.glowa.partia === s.gracz ? 1 : 0),
  ustawy: (_, s) => (s.roczniki ?? []).reduce((a, r) => a + r.izba.uchwalone.filter((u) => u.kto === s.gracz).length, 0), reforma: (_, s) => (s.reformy ?? []).filter((r) => r.kto === s.gracz && r.werdykt === 'sukces').length,
  slowo: (_, s) => s.bilans.kadencje.reduce((a, k) => a + k.obietnice.filter((o) => o.stan === 'spelniona').length, 0) + s.bilans.obietnice.filter((o) => o.stan === 'spelniona').length,
  miasta: (_, s) => Object.values(s.samorzad.jednostki).filter((j) => j.szef?.partia === s.gracz).length, powiaty: (_, s) => wielkoscStruktur(partia(s, s.gracz)),
  kasa: (_, s) => partia(s, s.gracz).kasa / 1e6, tlum: (_, s) => partia(s, s.gracz).czlonkowie, opowiesci: (_, s) => (s.fabuly?.minione ?? []).filter((f) => f.ton === 1).length,
  feniks: (w, s) => { const teraz = 100 * (srednia(w, s)[s.gracz] ?? 0); const dno = Math.min(...s.historia.slice(-260).map((h) => 100 * (h.sondaze[s.gracz] ?? 0))); const przed = Math.max(0, ...s.historia.slice(0, -60).map((h) => 100 * (h.sondaze[s.gracz] ?? 0))); return przed > 8 && dno < przed / 2 && teraz > 0.85 * przed ? 1 : 0; },
  epoka: (_, s) => s.epoki?.minione.length ?? 0, kadencje: (_, s) => s.archiwum.length, wzrost: (_, s) => { const w2 = wybory(s); return w2.length > 1 ? w2.at(-1)! - w2.at(-2)! : 0; },
  kanal: (_, s) => s.kanal?.widzowie ?? 0, nastepca: (_, s) => ((s.ludzie?.nastepca?.przygotowanie ?? 0) >= 80 ? 1 : 0), przyjaciele: (_, s) => (s.ludzie?.wiezi ?? []).filter((v) => (v.a === partia(s, s.gracz).lider.id || v.b === partia(s, s.gracz).lider.id) && v.ile > 50).length,
};
export function tydzienOsiagniec(w: Swiat, s: StanGry): void {
  const l = (s.osiagniecia ??= []);
  for (const o of w.t.osiagniecia) {
    if (l.some((x) => x.id === o.id) || !MIARY[o.id] || MIARY[o.id]!(w, s) < o.prog) continue;
    // Duża partia nie dostaje na starcie nagrody za to, że jest duża
    if (s.tydzien < 2) { l.push({ id: o.id, data: '' }); continue; }
    l.push({ id: o.id, data: s.data });
    zapisz(s, 'partie', `Osiągnięcie: ${o.nazwa}. ${o.opis}`, s.gracz, true);
  }
}
export const widokOsiagniec = (w: Swiat, s: StanGry) => w.t.osiagniecia.map((o) => { const x = s.osiagniecia?.find((y) => y.id === o.id); return { ...o, data: x?.data || null, odStartu: !!x && !x.data, teraz: Math.round(10 * Math.max(0, MIARY[o.id]?.(w, s) ?? 0)) / 10 }; });
/** Plansza z historią partii: najważniejsze daty od założenia. */
export function historiaPartii(w: Swiat, s: StanGry) {
  const h = s.historia.map((x) => ({ data: x.data, v: Math.round(1000 * (x.sondaze[s.gracz] ?? 0)) / 10 }));
  const co = Math.max(1, Math.ceil(h.length / 120));
  const max = h.reduce((a, b) => (b.v > a.v ? b : a), h[0] ?? { data: s.data, v: 0 });
  return {
    sondaze: h.filter((_, i) => i % co === 0 || i === h.length - 1), szczyt: max,
    zdarzenia: s.kronika.filter((k) => k.wazne && k.partia === s.gracz && k.rodzaj !== 'decyzja').slice(-60).map((k) => ({ data: k.data, tekst: k.tekst })),
    wybory: s.archiwum.map((a) => ({ data: a.data, procent: Math.round(10 * (a.partie[s.gracz]?.procent ?? 0)) / 10, mandaty: a.partie[s.gracz]?.mandaty ?? 0 })), osiagniecia: widokOsiagniec(w, s),
  };
}
