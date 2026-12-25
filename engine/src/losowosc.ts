/** Losowość z ziarna. Każdy podsystem ma własny strumień, więc nowe losowanie w jednym nie przesuwa pozostałych. */
export type StanLosu = readonly [number, number, number, number];

export interface Los {
  /** Liczba z przedziału [0, 1). */
  ulamek(): number;
  /** Liczba całkowita z przedziału [0, n). */
  calkowita(n: number): number;
  /** Stan do zapisania w pliku gry. */
  stan(): StanLosu;
}

/** sfc32: mały, szybki generator działający wyłącznie na liczbach 32-bitowych. */
export function losZeStanu(poczatek: StanLosu): Los {
  let [a, b, c, d] = poczatek;
  const nastepna = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  return {
    ulamek: nastepna,
    calkowita: (n) => Math.floor(nastepna() * n),
    stan: () => [a, b, c, d],
  };
}

function skrot(tekst: string, sol: number): number {
  let h = 0x811c9dc5 ^ sol;
  for (let i = 0; i < tekst.length; i++) h = Math.imul(h ^ tekst.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}

export function strumien(ziarno: string | number, nazwa: string): Los {
  const k = `${ziarno}\u0000${nazwa}`;
  const los = losZeStanu([skrot(k, 1), skrot(k, 2), skrot(k, 3), 1]);
  for (let i = 0; i < 12; i++) los.ulamek();
  return los;
}

/** Liczba z rozkładu normalnego o średniej 0 i odchyleniu 1 (Box-Muller; zawsze dwa losowania). */
export function normalna(los: Los): number {
  const r = Math.sqrt(-2 * Math.log(1 - los.ulamek()));
  return r * Math.cos(2 * Math.PI * los.ulamek());
}
