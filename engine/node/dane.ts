/** Wczytywanie paczki kraju i historycznych wyników z plików. Tylko dla testów i narzędzi: silnik nie czyta dysku. */
import { readFileSync } from 'node:fs';
import { DniWolne, ZbiorRegul, type Komitet, type Kandydat, type WynikOkregu } from '../src/index.ts';

const KORZEN = new URL('../../', import.meta.url);
const plik = (sciezka: string): string => readFileSync(new URL(sciezka, KORZEN), 'utf8');
const json = (sciezka: string): unknown => JSON.parse(plik(sciezka));

export function paczkaKraju(id: string): { reguly: ZbiorRegul; dniWolne: DniWolne } {
  const kraj = json(`content/${id}/country.json`) as { reguly: string; dniWolne: string };
  return { reguly: ZbiorRegul.parse(json(`content/${id}/${kraj.reguly}`)), dniWolne: DniWolne.parse(json(`content/${id}/${kraj.dniWolne}`)) };
}

type Wiersz = Record<string, string>;
const pamiec = new Map<string, Wiersz[]>();

export function csv(nazwa: string): Wiersz[] {
  const gotowe = pamiec.get(nazwa);
  if (gotowe) return gotowe;
  const [naglowek, ...linie] = plik(`data/processed/${nazwa}.csv`).trimEnd().split('\n').map(pola);
  const wynik = linie.map((l) => Object.fromEntries(naglowek!.map((k, i) => [k, l[i] ?? ''])));
  pamiec.set(nazwa, wynik);
  return wynik;
}

function pola(linia: string): string[] {
  if (!linia.includes('"')) return linia.split(',');
  return [...linia.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2] ?? '');
}

export function grupuj<T>(wiersze: readonly T[], klucz: (w: T) => string): Map<string, T[]> {
  const g = new Map<string, T[]>();
  for (const w of wiersze) {
    const k = klucz(w);
    const lista = g.get(k);
    if (lista) lista.push(w);
    else g.set(k, [w]);
  }
  return g;
}

export type Mandaty = Map<string, Map<string, number>>;
export interface WyboryDoCiala {
  /** Kod jednostki samorządu albo kraju. */
  jednostka: string;
  komitety: Komitet[];
  okregi: WynikOkregu[];
  /** Mandaty ogłoszone przez PKW: okręg -> komitet -> liczba. */
  oficjalne: Mandaty;
}

const suma = (w: readonly Wiersz[], pole: string): number => w.reduce((s, x) => s + Number(x[pole]), 0);

function komitety(wybory: string, idki: Iterable<string>, bezProgu: readonly string[] = []): Komitet[] {
  const opis = new Map(csv('wybory/komitety').filter((k) => k['wybory'] === wybory).map((k) => [k['komitet']!, k]));
  return [...idki].map((id) => {
    const k = opis.get(id);
    if (!k) throw new Error(`Komitet bez opisu: ${wybory} ${id}`);
    return { id, rodzaj: bezProgu.includes(k['partia']!) ? 'mniejszosc' : k['typ'] === 'koalicja' ? 'koalicja' : 'komitet' };
  });
}

/** Wybory list w okręgach krajowych; głosy zsumowane z powiatów. */
export function krajoweListy(wybory: string): WyboryDoCiala {
  // Protokoły z 2019 r. nie podają okręgu; zagranica i statki należą do okręgu warszawskiego.
  const [kolumna, warszawski] = wybory.startsWith('pe') ? ['okreg_pe', '4'] : ['okreg_sejm', '19'];
  const okregPowiatu = new Map(csv('jednostki/powiaty').map((p) => [p['teryt']!, p[kolumna!]!]));
  const okregWiersza = (w: Wiersz): string => (w['okreg'] === '0' ? okregPowiatu.get(w['jednostka']!) ?? warszawski! : w['okreg']!);
  const glosy = csv('wybory/glosy_powiaty').filter((w) => w['wybory'] === wybory);
  const mandaty = new Map(csv('wybory/okregi').filter((o) => o['wybory'] === wybory).map((o) => [o['okreg']!, Number(o['mandaty'])]));
  const okregi = [...grupuj(glosy, okregWiersza)].map(([id, w]): WynikOkregu => ({
    id, mandaty: mandaty.get(id)!,
    listy: [...grupuj(w, (x) => x['komitet']!)].map(([k, x]) => ({ id: k, glosy: suma(x, 'glosy') })),
  }));
  const kandydaci = csv('wybory/kandydaci').filter((k) => k['wybory'] === wybory && k['mandat'] === '1');
  return {
    jednostka: 'PL', okregi,
    komitety: komitety(wybory, new Set(glosy.map((g) => g['komitet']!)), ['mn']),
    oficjalne: new Map([...grupuj(kandydaci, (k) => k['okreg']!)].map(([o, w]) => [o, new Map([...grupuj(w, (x) => x['komitet']!)].map(([k, x]) => [k, x.length]))])),
  };
}

export function rady(organ: 'sejmik' | 'rada_powiatu' | 'rada_miasta', rok: string): WyboryDoCiala[] {
  const wiersze = csv('wybory/rady').filter((w) => w['organ'] === organ && w['rok'] === rok);
  const wybory = `${organ}${rok}`;
  const opis = new Map(komitety(wybory, new Set(wiersze.map((w) => w['komitet']!))).map((k) => [k.id, k]));
  return [...grupuj(wiersze, (w) => w['jednostka']!)].map(([jednostka, r]) => {
    const okregi = grupuj(r, (w) => w['okreg']!);
    return {
      jednostka,
      komitety: [...new Set(r.map((w) => w['komitet']!))].map((k) => opis.get(k)!),
      okregi: [...okregi].map(([id, w]) => ({ id, mandaty: suma(w, 'mandaty'), listy: w.map((x) => ({ id: x['komitet']!, glosy: Number(x['glosy']) })) })),
      oficjalne: new Map([...okregi].map(([id, w]) => [id, new Map(w.map((x) => [x['komitet']!, Number(x['mandaty'])]))])),
    };
  });
}

export interface WyboryOsoby {
  jednostka: string;
  kandydaci: Kandydat[];
  wybrany: string | null;
}

export function senat(rok: string): WyboryOsoby[] {
  return [...grupuj(csv('wybory/senat').filter((w) => w['rok'] === rok), (w) => w['okreg']!)].map(([jednostka, w]) => {
    const osoby = grupuj(w, (x) => x['kandydat']!);
    return {
      jednostka,
      kandydaci: [...osoby].map(([id, x]) => ({ id, glosy: suma(x, 'glosy') })),
      wybrany: [...osoby].find(([, x]) => x[0]!['wybrany'] === 'True')?.[0] ?? null,
    };
  });
}

/** Tura wyborów prezydenta państwa; klucz to nazwisko kandydata z protokołu. */
export function prezydentTura(rok: string, tura: 1 | 2): Kandydat[] {
  return [...grupuj(csv('wybory/glosy_powiaty').filter((w) => w['wybory'] === `prezydent${rok}t${tura}`), (w) => w['komitet']!)]
    .map(([id, w]) => ({ id, glosy: suma(w, 'glosy') }));
}

export function prezydenciMiast(rok: string, tura: 1 | 2): WyboryOsoby[] {
  const wiersze = csv('wybory/prezydenci_miast').filter((w) => w['rok'] === rok && w['tura'] === String(tura));
  return [...grupuj(wiersze, (w) => w['jednostka']!)].map(([jednostka, w]) => ({
    jednostka,
    kandydaci: w.map((x) => ({ id: x['komitet']!, glosy: Number(x['glosy']) })),
    wybrany: w.find((x) => x['wybrany'] === 'True')?.['komitet'] ?? null,
  }));
}
