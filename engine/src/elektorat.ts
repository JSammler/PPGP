/** Model wyborcy: poparcie i frekwencja w jednostkach. Wzory i pochodzenie liczb: docs/MODEL.md */
import { z } from 'zod';

const liczby = z.array(z.number());
const tablica = z.array(liczby);
export const PRZYCZYNY = ['poglady', 'kampania', 'lider', 'wiarygodnosc', 'rzad', 'gospodarka', 'kandydat', 'wydarzenie', 'mobilizacja', 'spoleczenstwo', 'rozpoznawalnosc', 'koalicja', 'samorzad'] as const;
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

/** Poparcie i frekwencja przy danych skutkach. `rodzaj` wybiera frekwencję danego typu wyborów. */
export function policzPoparcie(m: Model, s: Skutki, rodzaj: string): Poparcie {
  const { D, C, K, P, p0, klasy, dane } = m;
  const B = dane.partie.length;
  const teren = dane.frekwencja[rodzaj];
  if (!teren || teren.length !== D) throw new Error(`Brak frekwencji dla rodzaju wyborów: ${rodzaj}`);
  const odchylka = dane.odchylkiRodzaju[rodzaj];
  const eTeren = new Float64Array(D * P);
  for (let d = 0; d < D; d++) for (let p = 0; p < P; p++) eTeren[d * P + p] = Math.exp(s.teren[d * P + p]! + (p < B ? m.par.pamiecRodzaju * (odchylka?.[d]![p] ?? 0) : 0));
  const eKomorka = s.komorka.map(Math.exp);
  // [klasa][partia]: udział klasy w elektoracie razy skutek; nowa partia bierze udział wprost z liczebności klasy
  const eKlasa = new Float64Array(K * P);
  for (let k = 0; k < K; k++) {
    for (let p = 0; p < B; p++) eKlasa[k * P + p] = dane.klasyPartii[k]![p]! * Math.exp(s.klasa[k * P + p]!);
    for (let p = B; p < P; p++) {
      const n = m.nowe[p - B]!;
      eKlasa[k * P + p] = Math.exp(n.rozpoznawalnosc - dane.silaPogladow * odleglosc(dane, dane.typKlasy[k]!, n.pozycje) + s.klasa[k * P + p]!);
    }
  }
  const eLiczebnosc = s.liczebnosc.map(Math.exp);
  const glosy = new Float64Array(D * P);
  const zwolennicy = new Float64Array(D * P);
  const wiersz = new Float64Array(P);
  const q = new Float64Array(P);
  const czesc = new Float64Array(P);
  for (let d = 0; d < D; d++) {
    for (let c = 0; c < C; c++) {
      const osoby = dane.uprawnieni[d]! * dane.sklad[d]![c]!;
      const i = d * C + c;
      for (let p = 0; p < P; p++) wiersz[p] = (p < B ? p0[i * B + p]! : 1) * eTeren[d * P + p]! * eKomorka[c * P + p]!;
      q.fill(0);
      let calosc = 0;
      for (let k = 0; k < K; k++) calosc += klasy[i * K + k]! * eLiczebnosc[k]!;
      for (let k = 0; k < K; k++) {
        const w0 = klasy[i * K + k]!;
        const w = (w0 * eLiczebnosc[k]!) / calosc;
        let suma = 0;
        for (let p = 0, j = k * P; p < P; p++, j++) suma += czesc[p] = wiersz[p]! * eKlasa[j]! * (p < B ? 1 : w0);
        if (!(suma > 0)) continue;
        const mnoznik = w / suma;
        for (let p = 0; p < P; p++) q[p]! += mnoznik * czesc[p]!;
      }
      const chec = dane.frekwencja.komorka[c]! + teren[d]!;
      for (let p = 0; p < P; p++) {
        const n = osoby * q[p]!;
        zwolennicy[d * P + p]! += n;
        glosy[d * P + p]! += n / (1 + Math.exp(-chec - s.mobilizacja[d * P + p]!));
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
