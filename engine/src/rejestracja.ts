import type { OrdynacjaTypu } from './reguly.ts';

export interface Zgloszenie {
  okreg: string;
  /** Ważne podpisy wyborców z tego okręgu. */
  podpisy: number;
  kobiety: number;
  mezczyzni: number;
}
export type Odmowa = 'za-malo-podpisow' | 'za-malo-kandydatow' | 'za-duzo-kandydatow' | 'za-malo-kobiet' | 'za-malo-mezczyzn';

type ZListami = Pick<OrdynacjaTypu<'listy-w-okregach'>, 'lista' | 'podpisy'>;

function braki(o: ZListami, z: Zgloszenie, mandaty: number): Odmowa[] {
  const n = z.kobiety + z.mezczyzni;
  const { minimum, maksimum, minUdzialPlci, krotkaLista } = o.lista;
  const zaMalo = (x: number): boolean => (krotkaLista?.nazwisk === n ? x < krotkaLista.minPlci : x * 100 < minUdzialPlci * n);
  return [
    ...(n < (minimum === 'mandaty' ? mandaty : minimum) ? ['za-malo-kandydatow' as const] : []),
    ...(n > maksimum.razyMandaty * mandaty + maksimum.plus ? ['za-duzo-kandydatow' as const] : []),
    ...(zaMalo(z.kobiety) ? ['za-malo-kobiet' as const] : []),
    ...(zaMalo(z.mezczyzni) ? ['za-malo-mezczyzn' as const] : []),
  ];
}

/** Rejestracja list jednego komitetu we wszystkich okręgach. Pusta tablica oznacza listę przyjętą. */
export function rejestrujListy(o: ZListami, mandatyOkregow: ReadonlyMap<string, number>, zgloszenia: readonly Zgloszenie[]): Map<string, Odmowa[]> {
  if (new Set(zgloszenia.map((z) => z.okreg)).size !== zgloszenia.length) throw new Error('Komitet zgłosił dwie listy w jednym okręgu');
  const wynik = new Map(zgloszenia.map((z) => {
    const m = mandatyOkregow.get(z.okreg);
    if (m === undefined) throw new Error(`Nieznany okręg: ${z.okreg}`);
    return [z.okreg, braki(o, z, m)];
  }));
  const zPodpisami = zgloszenia.filter((z) => z.podpisy >= o.podpisy.liczba);
  const przyjeteZPodpisami = zPodpisami.filter((z) => !wynik.get(z.okreg)!.length).length;
  const u = o.podpisy.zwolnieniePoCzesciOkregow;
  const zwolniony = u !== undefined && przyjeteZPodpisami * u[1] >= mandatyOkregow.size * u[0];
  if (!zwolniony) for (const z of zgloszenia) if (z.podpisy < o.podpisy.liczba) wynik.get(z.okreg)!.unshift('za-malo-podpisow');
  return wynik;
}

/** Zgłoszenie jednej osoby: w okręgu jednomandatowym albo na urząd wybierany w dwóch turach. */
export function kandydatZarejestrowany(
  o: OrdynacjaTypu<'okregi-jednomandatowe'> | OrdynacjaTypu<'dwie-tury'>,
  z: { podpisy: number; okregiZListami?: readonly [zListami: number, wszystkie: number]; przedterminoweWMiescie?: number },
): boolean {
  if (o.system === 'dwie-tury') {
    if (z.przedterminoweWMiescie !== undefined && o.podpisyPrzedterminowe) {
      const { progi, ponad } = o.podpisyPrzedterminowe;
      return z.podpisy >= (progi.find(([mieszkancy]) => z.przedterminoweWMiescie! <= mieszkancy)?.[1] ?? ponad);
    }
    if (o.listyDoRady) return z.okregiZListami !== undefined && z.okregiZListami[0] * o.listyDoRady[1] >= z.okregiZListami[1] * o.listyDoRady[0];
  }
  return z.podpisy >= (o.podpisy?.liczba ?? 0);
}
