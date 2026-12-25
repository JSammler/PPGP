/** Rozkłada zmianę poparcia między dwoma tygodniami na przyczyny. */
import { dodajSkutki, policzPoparcie, pusteSkutki, udzialy, type Model } from './elektorat.ts';
import { skutkiWedlugPrzyczyn, type Nastroje, type PrzyczynaPelna, type Taktyka } from './nastroje.ts';

export interface Wyjasnienie {
  przed: number[];
  po: number[];
  /** Wkład każdej przyczyny w zmianę udziału każdej partii. Suma wkładów to dokładnie `po - przed`. */
  wklady: Map<PrzyczynaPelna, number[]>;
}

const KROKI = 4;

/**
 * Przechodzi od stanu A do B małymi krokami. W każdym kroku dokłada po kolei każdą przyczynę i zapisuje zmianę,
 * na przemian w obu kolejnościach, żeby kolejność przyczyn nie decydowała o wyniku.
 */
export function wyjasnijZmiane(
  m: Model, a: Nastroje, b: Nastroje, rodzaj: string, o: { taktykaA?: Taktyka | undefined; taktykaB?: Taktyka | undefined; jednostki?: readonly number[] } = {},
): Wyjasnienie {
  const [sa, sb] = [skutkiWedlugPrzyczyn(m, a, o.taktykaA), skutkiWedlugPrzyczyn(m, b, o.taktykaB)];
  // Stała różnica między sondażami a prawdą nie zmienia się w czasie, więc nie jest przyczyną zmiany (i nie wolno jej pokazać)
  const przyczyny = [...new Set([...sa.keys(), ...sb.keys()])].filter((p) => p !== 'ukryte').sort();
  const zmiany = przyczyny.map((p) => {
    const d = pusteSkutki(m);
    const [x, y] = [sa.get(p), sb.get(p)];
    if (y) dodajSkutki(d, y);
    if (x) dodajSkutki(d, x, -1);
    return d;
  });
  const stan = pusteSkutki(m);
  for (const x of sa.values()) dodajSkutki(stan, x);
  const licz = (): number[] => udzialy(m, policzPoparcie(m, stan, rodzaj).glosy, o.jednostki);
  const przed = licz();
  const wklady = new Map(przyczyny.map((p) => [p, new Array<number>(m.P).fill(0)]));
  let ostatnie = przed;
  for (let krok = 0; krok < KROKI; krok++) {
    for (let j = 0; j < przyczyny.length; j++) {
      const i = krok % 2 ? przyczyny.length - 1 - j : j;
      dodajSkutki(stan, zmiany[i]!, 1 / KROKI);
      const teraz = licz();
      const w = wklady.get(przyczyny[i]!)!;
      for (let p = 0; p < m.P; p++) w[p]! += teraz[p]! - ostatnie[p]!;
      ostatnie = teraz;
    }
  }
  return { przed, po: ostatnie, wklady };
}
