/** Po czym wolno chodzić: przeszkody widziane z góry, wysokość podłogi i zasłanianie widoku. Bez grafiki, więc da się to sprawdzić w testach. */
export interface Prostokat { x0: number; z0: number; x1: number; z1: number; /** Sięga nad głowę, więc zasłania ludzi za sobą. */ sciana: boolean }
export interface Punkt { x: number; z: number; kat: number }
export interface Teren {
  przeszkody: readonly Prostokat[];
  /** Czy człowiek zmieści się w tym punkcie. */ wolno: (x: number, z: number) => boolean;
  /** Wysokość podłogi. */ y: (x: number, z: number) => number;
  zaslania: (ax: number, az: number, bx: number, bz: number) => boolean;
}
/** Promień człowieka w metrach. */
export const CIALO = 0.27;
export const prostokat = (x: number, z: number, w: number, d: number, sciana = false): Prostokat => ({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, sciana });

export function teren(przeszkody: readonly Prostokat[], gdzie: (x: number, z: number) => boolean, y: (x: number, z: number) => number = () => 0): Teren {
  const sciany = przeszkody.filter((p) => p.sciana);
  return {
    przeszkody, y,
    wolno: (x, z) => gdzie(x, z) && !przeszkody.some((p) => x > p.x0 - CIALO && x < p.x1 + CIALO && z > p.z0 - CIALO && z < p.z1 + CIALO),
    zaslania: (ax, az, bx, bz) => sciany.some((p) => {
      // Odcinek przecina prostokąt, gdy przedziały wejścia i wyjścia w obu osiach mają część wspólną
      let [od, doo] = [0, 1];
      for (const [a, d, k0, k1] of [[ax, bx - ax, p.x0, p.x1], [az, bz - az, p.z0, p.z1]] as const) {
        if (Math.abs(d) < 1e-9) { if (a < k0 || a > k1) return false; continue; }
        const [t0, t1] = [(k0 - a) / d, (k1 - a) / d];
        od = Math.max(od, Math.min(t0, t1)); doo = Math.min(doo, Math.max(t0, t1));
      }
      return od < doo;
    }),
  };
}
/** Przesuwa człowieka o wektor. Na ścianie ślizga się wzdłuż niej, a długi krok dzieli na małe, żeby jej nie przeskoczyć. */
export function przesun(t: Teren, x: number, z: number, dx: number, dz: number): [number, number] {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
  for (let i = 0; i < n; i++) {
    const [a, b] = [x + dx / n, z + dz / n];
    // Kto już utknął w przeszkodzie, może z niej wyjść
    if (t.wolno(a, b) || !t.wolno(x, z)) [x, z] = [a, b];
    else if (t.wolno(a, z)) x = a;
    else if (t.wolno(x, b)) z = b;
    else break;
  }
  return [x, z];
}
