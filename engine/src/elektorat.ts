/** Model wyborcy: poparcie i frekwencja w jednostkach. Wzory i pochodzenie liczb: docs/MODEL.md */
import { z } from 'zod';

const liczby = z.array(z.number());
const tablica = z.array(liczby);
export const PRZYCZYNY = ['poglady', 'kampania', 'lider', 'wiarygodnosc', 'rzad', 'gospodarka', 'kandydat', 'wydarzenie', 'mobilizacja', 'spoleczenstwo', 'rozpoznawalnosc', 'koalicja', 'samorzad', 'rozped', 'przeplywy'] as const;
export type Przyczyna = (typeof PRZYCZYNY)[number];

/** Liczby policzone przez potok danych; opis pól w docs/MODEL.md. */
export const DaneModelu = z.strictObject({
  partie: z.array(z.string()), komorki: z.array(z.string()), klasy: z.array(z.string()), typKlasy: liczby, typy: z.array(z.string()),
  jednostki: z.array(z.strictObject({ id: z.string(), woj: z.string(), okreg: z.string(), x: z.number().nullable(), y: z.number().nullable() })),
  uprawnieni: liczby, sklad: tablica, powinowactwo: tablica, lokalny: tablica, klasyPartii: tablica,
  frekwencja: z.strictObject({ komorka: liczby }).catchall(liczby),
  odchylkiRodzaju: z.record(z.string(), tablica),
  osie: z.array(z.string()), poglady: tablica, odchylenieOsi: liczby, sredniaOsi: liczby, waznosc: tablica,
  pozycje: z.record(z.string(), liczby), silaPogladow: z.number(),
  bledy: z.strictObject({ kraj: z.number(), region: z.number(), zasiegKm: z.number(), lokalny: z.number(), tydzien: z.number(), sondazFirma: z.number(), sondazKrotnosc: z.number() }),
  start: z.record(z.string(), z.number()),
});
export type DaneModelu = z.infer<typeof DaneModelu>;

const parametr = z.strictObject({ wartosc: z.number(), status: z.enum(['ZMIERZONE', 'OSZACOWANE', 'ZAŁOŻENIE']), opis: z.string().min(10) }).transform((p) => p.wartosc);
export const Parametry = z.strictObject({
  lider: parametr, wiarygodnosc: parametr, ocenaRzadu: parametr, gospodarka: parametr, udzialPogladow: parametr,
  taktykaKara: parametr, taktykaTygodnie: parametr, taktykaNiepewnosc: parametr,
  udzialSzumu: parametr, polowaSzumu: parametr, pamiecRodzaju: parametr, typowaAkcja: parametr,
  nasycenie: z.record(z.string(), parametr), polowaZaniku: z.record(z.string(), parametr),
});
export type Parametry = z.infer<typeof Parametry>;

/** Partia założona w trakcie gry: nie ma historii, więc jej elektorat wynika tylko z poglądów i rozpoznawalności. */
export interface NowaPartia {
  id: string;
  pozycje: readonly number[];
  /** Logarytm szans wobec reszty sceny u wyborcy, który całkowicie się z nią zgadza. */
  rozpoznawalnosc: number;
}

export interface Model {
  dane: DaneModelu;
  par: Parametry;
  partie: readonly string[];
  /** Indeks partii w tablicach. */
  indeks: ReadonlyMap<string, number>;
  D: number; C: number; K: number; P: number;
  /** Udział partii w komórce na starcie [d*C + c][p], tylko dla partii z danych. */
  p0: Float64Array;
  /** Udział klasy w komórce [d*C + c][k]. */
  klasy: Float64Array;
  nowe: readonly NowaPartia[];
}

export function zbudujModel(dane: DaneModelu, par: Parametry, nowe: readonly NowaPartia[] = []): Model {
  const [D, C, K, B] = [dane.jednostki.length, dane.komorki.length, dane.klasy.length, dane.partie.length];
  const p0 = new Float64Array(D * C * B);
  const klasy = new Float64Array(D * C * K);
  for (let d = 0; d < D; d++) {
    for (let c = 0; c < C; c++) {
      let suma = 0;
      const i = (d * C + c) * B;
      for (let p = 0; p < B; p++) suma += p0[i + p] = Math.exp(dane.powinowactwo[c]![p]! + dane.lokalny[d]![p]!);
      for (let p = 0; p < B; p++) {
        p0[i + p]! /= suma;
        for (let k = 0; k < K; k++) klasy[(d * C + c) * K + k]! += p0[i + p]! * dane.klasyPartii[k]![p]!;
      }
    }
  }
  const partie = [...dane.partie, ...nowe.map((n) => n.id)];
  if (new Set(partie).size !== partie.length) throw new Error('Powtórzony identyfikator partii');
  for (const n of nowe) if (n.pozycje.length !== dane.osie.length) throw new Error(`Partia ${n.id}: zła liczba osi`);
  return { dane, par, partie, indeks: new Map(partie.map((p, i) => [p, i])), D, C, K, P: partie.length, p0, klasy, nowe };
}

/** Średnia ważona kwadratów odległości partii od typu wyborców, w odchyleniach standardowych. */
export function odleglosc(dane: DaneModelu, typ: number, pozycje: readonly number[], waga: readonly number[] = dane.waznosc[typ]!, zmianaPogladow?: readonly number[]): number {
  return dane.osie.reduce((s, _, o) => s + waga[o]! * ((dane.poglady[typ]![o]! + (zmianaPogladow?.[o] ?? 0) - pozycje[o]!) / dane.odchylenieOsi[o]!) ** 2, 0) / dane.osie.length;
}

/** Suma skutków w skali logarytmu szans. Zera oznaczają stan startowy. */
export interface Skutki {
  /** [jednostka][partia] */
  teren: Float64Array;
  /** [komórka][partia] */
  komorka: Float64Array;
  /** [klasa][partia] */
  klasa: Float64Array;
  /** Chęć pójścia na wybory zwolenników partii [jednostka][partia]. */
  mobilizacja: Float64Array;
  /** Zmiana liczebności klas wyborców [klasa], logarytm. */
  liczebnosc: Float64Array;
}
export const pusteSkutki = (m: Model): Skutki => ({
  teren: new Float64Array(m.D * m.P), komorka: new Float64Array(m.C * m.P), klasa: new Float64Array(m.K * m.P), mobilizacja: new Float64Array(m.D * m.P),
  liczebnosc: new Float64Array(m.K),
});
export function dodajSkutki(do_: Skutki, co: Skutki, mnoznik = 1): void {
  for (const k of ['teren', 'komorka', 'klasa', 'mobilizacja', 'liczebnosc'] as const) {
    const [a, b] = [do_[k], co[k]];
    for (let i = 0; i < a.length; i++) a[i]! += mnoznik * b[i]!;
  }
}

export interface Poparcie {
  /** Oczekiwane głosy [jednostka][partia]. */
  glosy: Float64Array;
  /** Zwolennicy wśród wszystkich uprawnionych, także tych, którzy nie pójdą głosować. */
  zwolennicy: Float64Array;
}

/** Dane modelu przepisane na płaskie tablice: ta sama treść, a liczenie poparcia kilka razy szybsze. */
interface Plaskie { dane: DaneModelu; sklad: Float64Array; /** [jednostka][partia], logarytm. */ lokalny: Float64Array; powinowactwo: Float64Array; klasyPartii: Float64Array; /** Suma, przez którą dzielono udziały startowe [d*C + c]. */ sumy: Float64Array }
const plaskie = new WeakMap<readonly (readonly number[])[], Plaskie>();
function splaszcz(m: Model): Plaskie {
  const { dane } = m;
  let x = plaskie.get(dane.sklad);
  if (x && x.dane.lokalny === dane.lokalny && x.dane.powinowactwo === dane.powinowactwo && x.dane.klasyPartii === dane.klasyPartii) return x;
  const { D, C } = m;
  const lokalny = Float64Array.from(dane.lokalny.flat());
  const powinowactwo = Float64Array.from(dane.powinowactwo.flat());
  const B = dane.partie.length;
  const [eL, eP] = [lokalny.map(Math.exp), powinowactwo.map(Math.exp)];
  const sumy = new Float64Array(D * C);
  for (let d = 0; d < D; d++) for (let c = 0; c < C; c++) { let s = 0; for (let p = 0; p < B; p++) s += eL[d * B + p]! * eP[c * B + p]!; sumy[d * C + c] = s; }
  x = { dane, sklad: Float64Array.from(dane.sklad.flat()), lokalny, powinowactwo, klasyPartii: Float64Array.from(dane.klasyPartii.flat()), sumy };
  plaskie.set(dane.sklad, x);
  return x;
}

/**
 * Poparcie i frekwencja przy danych skutkach. `rodzaj` wybiera frekwencję danego typu wyborów.
 * Wykładniki rozkładają się na część jednostki, komórki i klasy, dlatego w środku pętli zostaje samo mnożenie.
 */
export function policzPoparcie(m: Model, s: Skutki, rodzaj: string): Poparcie {
  const { D, C, K, P, klasy, dane } = m;
  const B = dane.partie.length;
  const teren = dane.frekwencja[rodzaj];
  if (!teren || teren.length !== D) throw new Error(`Brak frekwencji dla rodzaju wyborów: ${rodzaj}`);
  const odchylka = dane.odchylkiRodzaju[rodzaj];
  const f = splaszcz(m);
  const [eTeren, oporT] = [new Float64Array(D * P), new Float64Array(D * P)];
  for (let d = 0; d < D; d++) {
    const w = odchylka?.[d];
    for (let p = 0; p < P; p++) {
      const i = d * P + p;
      eTeren[i] = Math.exp(s.teren[i]! + (p < B ? f.lokalny[d * B + p]! + m.par.pamiecRodzaju * (w?.[p] ?? 0) : 0));
      // Odwrotność chęci głosowania: 1 / (1 + opór)
      oporT[i] = Math.exp(-teren[d]! - s.mobilizacja[i]!);
    }
  }
  const oporC = Float64Array.from(dane.frekwencja.komorka, (x) => Math.exp(-x));
  // [komórka][klasa][partia]: udział klasy w elektoracie razy skutki; nowa partia bierze udział wprost z liczebności klasy
  const eCK = new Float64Array(C * K * P);
  for (let k = 0; k < K; k++) {
    for (let p = 0; p < P; p++) {
      let g: number;
      if (p < B) g = f.klasyPartii[k * B + p]! * Math.exp(s.klasa[k * P + p]!);
      else { const n = m.nowe[p - B]!; g = Math.exp(n.rozpoznawalnosc - dane.silaPogladow * odleglosc(dane, dane.typKlasy[k]!, n.pozycje) + s.klasa[k * P + p]!); }
      for (let c = 0; c < C; c++) eCK[(c * K + k) * P + p] = g * Math.exp(s.komorka[c * P + p]! + (p < B ? f.powinowactwo[c * B + p]! : 0));
    }
  }
  const eLiczebnosc = s.liczebnosc.map(Math.exp);
  const [glosy, zwolennicy] = [new Float64Array(D * P), new Float64Array(D * P)];
  const [q, czesc] = [new Float64Array(P), new Float64Array(P)];
  for (let d = 0; d < D; d++) {
    const dP = d * P;
    for (let c = 0; c < C; c++) {
      const i = d * C + c;
      const osoby = dane.uprawnieni[d]! * f.sklad[i]!;
      const sumaStartowa = f.sumy[i]!;
      q.fill(0);
      let calosc = 0;
      for (let k = 0; k < K; k++) calosc += klasy[i * K + k]! * eLiczebnosc[k]!;
      for (let k = 0; k < K; k++) {
        const w0 = klasy[i * K + k]!;
        const j = (c * K + k) * P;
        let suma = 0;
        for (let p = 0; p < B; p++) suma += czesc[p] = eTeren[dP + p]! * eCK[j + p]!;
        const nowa = w0 * sumaStartowa;
        for (let p = B; p < P; p++) suma += czesc[p] = eTeren[dP + p]! * eCK[j + p]! * nowa;
        if (!(suma > 0)) continue;
        const mnoznik = (w0 * eLiczebnosc[k]!) / calosc / suma;
        for (let p = 0; p < P; p++) q[p]! += mnoznik * czesc[p]!;
      }
      const oc = oporC[c]!;
      for (let p = 0; p < P; p++) {
        const n = osoby * q[p]!;
        zwolennicy[dP + p]! += n;
        glosy[dP + p]! += n / (1 + oc * oporT[dP + p]!);
      }
    }
  }
  return { glosy, zwolennicy };
}

/** Udziały partii w sumie głosów z wybranych jednostek (domyślnie wszystkich). */
export function udzialy(m: Pick<Model, 'P' | 'D'>, glosy: ArrayLike<number>, jednostki?: Iterable<number>): number[] {
  const s = new Array<number>(m.P).fill(0);
  for (const d of jednostki ?? Array(m.D).keys()) for (let p = 0; p < m.P; p++) s[p]! += glosy[d * m.P + p]!;
  const razem = s.reduce((a, b) => a + b, 0);
  return s.map((x) => (razem ? x / razem : 0));
}

export const suma = (x: ArrayLike<number>): number => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i]!;
  return s;
};
