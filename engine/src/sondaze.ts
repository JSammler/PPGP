/** Sondaże: gracz widzi tylko je, nigdy prawdziwego poparcia. */
import { z } from 'zod';
import { udzialy, type Model, type Poparcie } from './elektorat.ts';
import { normalna, strumien, type Los } from './losowosc.ts';

export const Pracownia = z.strictObject({
  id: z.string(), nazwa: z.string(), proba: z.int().positive(), koszt: z.number().nonnegative(),
  /** Stałe odchylenie pracowni w punktach procentowych. */
  odchylenie: z.record(z.string(), z.number()),
});
export type Pracownia = z.infer<typeof Pracownia>;

export interface Sondaz {
  pracownia: string;
  tydzien: number;
  /** null = cały kraj */
  jednostki: readonly string[] | null;
  proba: number;
  /** Udziały 0-1 wśród zdecydowanych. */
  wyniki: Record<string, number>;
  /** Połowa przedziału 95% wynikająca z samej próby; nie zawiera błędu pracowni, tak jak w prawdziwych publikacjach. */
  blad: Record<string, number>;
}

/** Skala błędu: jednakowa dla partii w pierwiastku z poparcia, więc mała partia ma większy błąd względny. */
export const naLogarytm = (sigma: number, udzial: number): number => sigma / Math.sqrt(Math.max(udzial, 0.01));

/**
 * Błąd wspólny wszystkich pracowni w danej kampanii (np. wyborcy jednej partii rzadziej odpowiadają ankieterom).
 * Uśrednianie sondaży go nie usuwa. Nikt w grze go nie widzi, ujawnia się dopiero w wieczór wyborczy.
 */
export function bladBranzy(m: Model, ziarno: string | number, kampania: string): number[] {
  return m.partie.map((id) => normalna(strumien(ziarno, `sondaze/branza/${kampania}/${id}`)) * naLogarytm(m.dane.bledy.kraj, m.dane.start[id] ?? 0.03));
}

function probka(udzial: readonly number[], n: number, los: Los): number[] {
  const progi: number[] = [];
  let s = 0;
  for (const u of udzial) progi.push((s += u));
  const licznik = new Array<number>(udzial.length).fill(0);
  for (let i = 0; i < n; i++) {
    const x = los.ulamek() * s;
    const j = progi.findIndex((p) => x < p);
    licznik[j < 0 ? udzial.length - 1 : j]!++;
  }
  return licznik.map((x) => x / n);
}

export function przeprowadzSondaz(
  m: Model, poparcie: Poparcie, pracownia: Pracownia,
  o: { ziarno: string | number; tydzien: number; branza: readonly number[]; jednostki?: readonly string[]; proba?: number; powod?: string },
): Sondaz {
  const wybrane = o.jednostki?.map((id) => {
    const i = m.dane.jednostki.findIndex((j) => j.id === id);
    if (i < 0) throw new Error(`Nieznana jednostka: ${id}`);
    return i;
  });
  const prawda = udzialy(m, poparcie.glosy, wybrane);
  // Błąd wylosowano dla poparcia na starcie. Partia, która od tego czasu urosła, ma mniejszy błąd względny (skala jak w naLogarytm)
  const bladPartii = (u: number, p: number): number => Math.max(-0.45, Math.min(0.45, o.branza[p]! * Math.min(1, Math.sqrt((m.dane.start[m.partie[p]!] ?? 0.03) / Math.max(u, 0.01)))));
  const x = prawda.map((u, p) => Math.max(1e-4, u * Math.exp(bladPartii(u, p)) + ((pracownia.odchylenie[m.partie[p]!] ?? 0) / 100) * Math.min(1, u / 0.02)));
  const razem = x.reduce((a, b) => a + b, 0);
  const n = o.proba ?? pracownia.proba;
  const los = strumien(o.ziarno, `sondaze/${pracownia.id}/${o.tydzien}/${o.jednostki?.join() ?? 'kraj'}/${o.powod ?? ''}`);
  // Ważenie próby zwiększa błąd, tak jakby zapytano mniej osób
  const skuteczna = Math.max(1, Math.round(n / m.dane.bledy.sondazKrotnosc ** 2));
  const w = probka(x.map((v) => v / razem), skuteczna, los);
  return {
    pracownia: pracownia.id, tydzien: o.tydzien, jednostki: o.jednostki ?? null, proba: n,
    wyniki: Object.fromEntries(m.partie.map((p, i) => [p, w[i]!])),
    blad: Object.fromEntries(m.partie.map((p, i) => [p, 1.96 * Math.sqrt(Math.max(w[i]! * (1 - w[i]!), 0.25 / skuteczna) / skuteczna)])),
  };
}

/** Średnia sondaży krajowych: najnowszy z każdej pracowni, a starsze liczą się mniej. */
export function sredniaSondazy(m: Model, sondaze: readonly Sondaz[], tydzien: number, polowa = 3): Record<string, number> | null {
  const najnowsze = new Map<string, Sondaz>();
  for (const s of sondaze) {
    if (s.jednostki || s.tydzien > tydzien) continue;
    const dotad = najnowsze.get(s.pracownia);
    if (!dotad || dotad.tydzien < s.tydzien) najnowsze.set(s.pracownia, s);
  }
  if (!najnowsze.size) return null;
  const suma = m.partie.map(() => 0);
  let waga = 0;
  for (const s of najnowsze.values()) {
    const w = 0.5 ** ((tydzien - s.tydzien) / polowa);
    waga += w;
    m.partie.forEach((p, i) => (suma[i]! += w * (s.wyniki[p] ?? 0)));
  }
  return Object.fromEntries(m.partie.map((p, i) => [p, suma[i]! / waga]));
}
