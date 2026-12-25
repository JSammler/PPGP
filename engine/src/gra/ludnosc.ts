/** Ludność: starzenie się, zgony, urodzenia, migracje i nowi wyborcy w każdej jednostce. */
import type { Ludnosc, Swiat } from './stan.ts';

const GRUPA = 5;
const PELNOLETNI = 18;
/** Wyborcy w pięcioletnich grupach: grupa, w której wypada pełnoletność, liczy się częściowo. */
const wiekWyborczy = (grupa: number): number => Math.min(1, Math.max(0, ((grupa + 1) * GRUPA - PELNOLETNI) / GRUPA));

/** Liczba wyborców w grupach wieku modelu (np. „18-29”). */
function wedlugWieku(w: Swiat, osoby: readonly number[]): number[] {
  const dolne = w.wieki.map((x) => parseInt(x, 10));
  const wynik = dolne.map(() => 0);
  osoby.forEach((n, g) => {
    const waga = wiekWyborczy(g);
    if (waga) wynik[Math.max(0, dolne.findLastIndex((d) => d <= Math.max(g * GRUPA, PELNOLETNI)))]! += n * waga;
  });
  return wynik;
}

export const ludnoscStartowa = (w: Swiat): Ludnosc => ({ wiek: w.t.swiat.wiek.map((x) => [...x]), uprawnieni: w.t.model.uprawnieni, sklad: w.t.model.sklad, zgony: 0, dorosli: 0 });

/** Przesuwa ludność o część roku. Skład wyborców zmienia się proporcjonalnie wobec stanu startowego z danych. */
export function przesunLudnosc(w: Swiat, l: Ludnosc, rok: number): Ludnosc {
  const { swiat, model } = w.t;
  let { zgony, dorosli } = l;
  const wiek = l.wiek.map((osoby, d) => {
    const razem = osoby.reduce((a, b) => a + b, 0);
    const nowe = osoby.map((n, g) => {
      const umiera = n * swiat.umieralnosc[g]! * rok;
      zgony += umiera;
      return (n - umiera) * (1 + swiat.migracja[d]! * rok);
    });
    const starsi = nowe.map((n, g) => (g === nowe.length - 1 ? 0 : (n * rok) / GRUPA));
    const granica = Math.floor(PELNOLETNI / GRUPA);
    dorosli += (nowe[granica]! * rok) / GRUPA;
    return nowe.map((n, g) => n - starsi[g]! + (g ? starsi[g - 1]! : razem * swiat.urodzenia[d]! * rok));
  });
  const uprawnieni = [...model.uprawnieni];
  const sklad = model.sklad.map((x) => [...x]);
  wiek.forEach((osoby, d) => {
    const [teraz, start] = [wedlugWieku(w, osoby), wedlugWieku(w, swiat.wiek[d]!)];
    const suma = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0);
    uprawnieni[d] = model.uprawnieni[d]! * (suma(teraz) / suma(start));
    const s = model.sklad[d]!.map((x, c) => { const g = Math.floor(c / w.uczniowie); return start[g] ? (x * teraz[g]!) / start[g]! : x; });
    const razem = suma(s);
    sklad[d] = s.map((x) => x / razem);
  });
  // Zaokrąglenie nie zmienia wyniku, a zapis gry jest trzy razy mniejszy
  const zaokr = (n: number) => (x: number): number => Math.round(x * n) / n;
  return { wiek: wiek.map((x) => x.map(zaokr(100))), uprawnieni: uprawnieni.map(zaokr(100)), sklad: sklad.map((x) => x.map(zaokr(1e6))), zgony, dorosli };
}
