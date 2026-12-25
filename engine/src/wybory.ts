import type { Los } from './losowosc.ts';
import { dhondt, hareNiemeyer, KLUCZE_LISTY, type GlosyListy } from './podzial.ts';
import { rozstrzygnij, type Klucz, type Remis, type Rozstrzyganie } from './remisy.ts';
import type { OrdynacjaTypu } from './reguly.ts';

export interface Komitet {
  id: string;
  /** `mniejszosc` tylko wtedy, gdy komitet złożył oświadczenie o zwolnieniu z progu. */
  rodzaj: 'komitet' | 'koalicja' | 'mniejszosc';
}
export interface WynikOkregu {
  id: string;
  mandaty: number;
  listy: readonly GlosyListy[];
}
export interface WynikKomitetu {
  id: string;
  glosy: number;
  /** Udział w głosach ważnych, 0-100. */
  procent: number;
  prog: number;
  dopuszczony: boolean;
  mandaty: number;
}
export interface WynikList {
  glosyWazne: number;
  komitety: WynikKomitetu[];
  /** okręg -> komitet -> mandaty */
  okregi: Map<string, Map<string, number>>;
  uzytoProguZapasowego: boolean;
  remisy: Remis[];
}

type ZListami = Pick<OrdynacjaTypu<'listy-w-okregach'>, 'prog' | 'progZapasowy' | 'zwolnienieMniejszosci'> & Partial<Pick<OrdynacjaTypu<'listy-w-okregach'>, 'metoda'>>;

function progi(o: ZListami, komitety: readonly Komitet[], okregi: readonly WynikOkregu[]) {
  const suma = new Map(komitety.map((k) => [k.id, 0]));
  let glosyWazne = 0;
  for (const okreg of okregi) {
    for (const l of okreg.listy) {
      const dotad = suma.get(l.id);
      if (dotad === undefined) throw new Error(`Lista nieznanego komitetu: ${l.id}`);
      if (!Number.isSafeInteger(l.glosy) || l.glosy < 0) throw new Error(`Zła liczba głosów: ${l.id} w okręgu ${okreg.id}`);
      suma.set(l.id, dotad + l.glosy);
      glosyWazne += l.glosy;
    }
  }
  const licz = (p: ZListami['prog']): WynikKomitetu[] =>
    komitety.map(({ id, rodzaj }) => {
      const glosy = suma.get(id)!;
      const zwolniony = rodzaj === 'mniejszosc' && o.zwolnienieMniejszosci;
      const prog = zwolniony ? 0 : rodzaj === 'koalicja' ? p.koalicja : p.komitet;
      return { id, glosy, procent: glosyWazne ? (100 * glosy) / glosyWazne : 0, prog, dopuszczony: glosy > 0 && glosy * 100 >= prog * glosyWazne, mandaty: 0 };
    });
  let wynik = licz(o.prog);
  // Zwolnieni z progu nie „spełniają warunku”, więc nie wstrzymują progów zapasowych.
  const uzytoProguZapasowego = o.progZapasowy !== undefined && wynik.filter((k) => k.dopuszczony && k.prog > 0).length <= 1;
  if (uzytoProguZapasowego) wynik = licz(o.progZapasowy!);
  return { glosyWazne, wynik, uzytoProguZapasowego };
}

function wOkregu(metoda: NonNullable<ZListami['metoda']>, listy: readonly GlosyListy[], mandaty: number, r: Rozstrzyganie, czego: string): Map<string, number> {
  if (metoda === 'hare-niemeyer') return hareNiemeyer(listy, mandaty, r, czego);
  if (metoda === 'wiekszosc') { const z = wiekszosciowo(listy, r, 0, czego); return new Map(listy.map((l) => [l.id, 'wybrany' in z && z.wybrany === l.id ? mandaty : 0])); }
  return dhondt(listy, mandaty, r, czego, undefined, metoda === 'sainte-lague' ? 2 : 1);
}

/** Mandaty dzielone osobno w każdym okręgu; próg liczony od wszystkich głosów. */
export function podzielWOkregach(o: ZListami, komitety: readonly Komitet[], okregi: readonly WynikOkregu[], los: Los): WynikList {
  if (o.metoda === 'krajowa') return podzielKrajowo(o, okregi.reduce((a, x) => a + x.mandaty, 0), komitety, okregi, los);
  const { glosyWazne, wynik, uzytoProguZapasowego } = progi(o, komitety, okregi);
  const r: Rozstrzyganie = { los, protokol: [] };
  const poId = new Map(wynik.map((k) => [k.id, k]));
  const podzial = new Map<string, Map<string, number>>();
  for (const okreg of okregi) {
    const listy = okreg.listy.filter((l) => poId.get(l.id)!.dopuszczony);
    const m = wOkregu(o.metoda ?? 'dhondt', listy, okreg.mandaty, r, `okręg ${okreg.id}`);
    for (const [id, n] of m) poId.get(id)!.mandaty += n;
    podzial.set(okreg.id, m);
  }
  return { glosyWazne, komitety: wynik, okregi: podzial, uzytoProguZapasowego, remisy: r.protokol };
}

/** Najpierw podział krajowy między komitety, potem mandaty każdego komitetu między jego listy w okręgach. */
export function podzielKrajowo(o: ZListami, mandaty: number, komitety: readonly Komitet[], okregi: readonly Omit<WynikOkregu, 'mandaty'>[], los: Los): WynikList {
  const { glosyWazne, wynik, uzytoProguZapasowego } = progi(o, komitety, okregi.map((x) => ({ ...x, mandaty: 0 })));
  const r: Rozstrzyganie = { los, protokol: [] };
  const dopuszczone = wynik.filter((k) => k.dopuszczony);
  const wygraneOkregi = (k: WynikKomitetu): number => {
    const rowne = new Set(dopuszczone.filter((x) => x.glosy === k.glosy).map((x) => x.id));
    return okregi.filter(({ listy }) => {
      const moje = listy.find((l) => l.id === k.id)?.glosy ?? 0;
      return moje > 0 && listy.every((l) => l.id === k.id || !rowne.has(l.id) || l.glosy < moje);
    }).length;
  };
  const klucze: Klucz<WynikKomitetu>[] = [['glosy', (k) => k.glosy], ['okregi', wygraneOkregi]];
  for (const [id, n] of dhondt(dopuszczone, mandaty, r, 'podział krajowy', klucze)) wynik.find((k) => k.id === id)!.mandaty = n;

  const podzial = new Map(okregi.map((x) => [x.id, new Map<string, number>()]));
  for (const k of dopuszczone) {
    const listy = okregi.flatMap((x) => x.listy.filter((l) => l.id === k.id).map((l) => ({ ...l, id: x.id })));
    for (const [okreg, n] of hareNiemeyer(listy, k.mandaty, r, `okręgi komitetu ${k.id}`)) podzial.get(okreg)!.set(k.id, n);
  }
  return { glosyWazne, komitety: wynik, okregi: podzial, uzytoProguZapasowego, remisy: r.protokol };
}

export type Kandydat = GlosyListy;

/** Mandaty listy biorą kandydaci z największą liczbą głosów, a nie z najwyższym miejscem na liście. */
export function obsadzMandaty(kandydaci: readonly Kandydat[], mandaty: number, r: Rozstrzyganie, czego = 'mandat z listy'): { wybrani: string[]; nieobsadzone: number } {
  const malejaco = [...kandydaci].sort((a, b) => b.glosy - a.glosy);
  if (mandaty <= 0) return { wybrani: [], nieobsadzone: 0 };
  if (malejaco.length <= mandaty) return { wybrani: malejaco.map((k) => k.id), nieobsadzone: mandaty - malejaco.length };
  const granica = malejaco[mandaty - 1]!.glosy;
  const pewni = malejaco.filter((k) => k.glosy > granica);
  const naGranicy = malejaco.filter((k) => k.glosy === granica);
  const wolne = mandaty - pewni.length;
  const reszta = naGranicy.length > wolne ? rozstrzygnij(czego, naGranicy, wolne, KLUCZE_LISTY, r).slice(0, wolne) : naGranicy;
  return { wybrani: [...pewni, ...reszta].map((k) => k.id), nieobsadzone: 0 };
}

export interface ListaPoWyborach {
  id: string;
  kandydaci: readonly Kandydat[];
}

/**
 * Kto wchodzi na zwolnione miejsce. `niedostepni` to osoby z mandatem, bez prawa wybieralności albo rezygnujące.
 * Zwraca null, gdy nie ma już nikogo.
 */
export function nastepca(
  tryb: OrdynacjaTypu<'listy-w-okregach'>['wakat'], lista: ListaPoWyborach, inneListyKomitetu: readonly ListaPoWyborach[],
  niedostepni: ReadonlySet<string>, r: Rozstrzyganie,
): { lista: string; kandydat: string } | null {
  const pierwszy = (kandydaci: readonly Kandydat[]): string | undefined =>
    obsadzMandaty(kandydaci.filter((k) => !niedostepni.has(k.id)), 1, r, 'zwolniony mandat').wybrani[0];
  const zListy = pierwszy(lista.kandydaci);
  if (zListy !== undefined) return { lista: lista.id, kandydat: zListy };
  if (tryb === 'ta-sama-lista') return null;
  const inny = pierwszy(inneListyKomitetu.flatMap((l) => l.kandydaci));
  if (inny === undefined) return null;
  return { lista: inneListyKomitetu.find((l) => l.kandydaci.some((k) => k.id === inny))!.id, kandydat: inny };
}

/** Czy rada traci byt po ubytku, którego nie dało się obsadzić z list. */
export function radaRozwiazana(o: Pick<OrdynacjaTypu<'listy-w-okregach'>, 'rozwiazaniePoUbytku'>, sklad: number, obsadzone: number): boolean {
  const u = o.rozwiazaniePoUbytku;
  return u !== undefined && (sklad - obsadzone) * u[1] > sklad * u[0];
}

export type WynikJednomandatowy = { wybrany: string } | { wybrany: null; powod: 'brak-kandydatow' | 'jedyny-kandydat-bez-wiekszosci' };

/** Zwykła większość. Jedyny kandydat musi dostać ponad połowę głosów ważnych, więc podaj też głosy na „nie”. */
export function wiekszosciowo(kandydaci: readonly Kandydat[], r: Rozstrzyganie, glosyNaNie = 0, czego = 'okręg jednomandatowy'): WynikJednomandatowy {
  if (!kandydaci.length) return { wybrany: null, powod: 'brak-kandydatow' };
  if (kandydaci.length === 1) {
    const k = kandydaci[0]!;
    return k.glosy > glosyNaNie ? { wybrany: k.id } : { wybrany: null, powod: 'jedyny-kandydat-bez-wiekszosci' };
  }
  return { wybrany: obsadzMandaty(kandydaci, 1, r, czego).wybrani[0]! };
}

export type WynikTury =
  | { typ: 'wybrany'; kto: string }
  | { typ: 'druga-tura'; finalisci: [string, string]; zaDni: number }
  | { typ: 'nowe-wybory' }
  | { typ: 'wybiera-rada' };

type DwieTury = OrdynacjaTypu<'dwie-tury'>;

export function pierwszaTura(o: DwieTury, kandydaci: readonly Kandydat[], r: Rozstrzyganie, glosyNaNie = 0): WynikTury {
  if (kandydaci.length < 2) {
    if (o.jedynyKandydat === 'nowe-wybory') return { typ: 'nowe-wybory' };
    const k = kandydaci[0];
    return k && k.glosy > glosyNaNie ? { typ: 'wybrany', kto: k.id } : { typ: 'wybiera-rada' };
  }
  const suma = kandydaci.reduce((s, k) => s + k.glosy, 0);
  const zwyciezca = kandydaci.find((k) => k.glosy * 2 > suma);
  if (zwyciezca) return { typ: 'wybrany', kto: zwyciezca.id };
  const [a, b] = obsadzMandaty(kandydaci, 2, r, 'wejście do drugiej tury').wybrani;
  return { typ: 'druga-tura', finalisci: [a!, b!], zaDni: o.dniDoDrugiejTury };
}

/** Finalista odpada między turami. Zwraca skład drugiej tury i liczbę dni od pierwszej. */
export function wycofanieFinalisty(
  o: DwieTury, kandydaci: readonly Kandydat[], finalisci: readonly [string, string], odpada: string, r: Rozstrzyganie,
): { finalisci: string[]; zaDni: number } {
  const zostaje = finalisci.filter((f) => f !== odpada);
  if (zostaje.length !== 1) throw new Error(`${odpada} nie jest w drugiej turze`);
  if (o.wycofanie.typ === 'jeden-kandydat') return { finalisci: zostaje, zaDni: o.dniDoDrugiejTury };
  const reszta = kandydaci.filter((k) => !finalisci.includes(k.id));
  return { finalisci: [...zostaje, ...obsadzMandaty(reszta, 1, r, 'miejsce w drugiej turze').wybrani], zaDni: o.dniDoDrugiejTury + o.wycofanie.odroczenieDni };
}

export function drugaTura(kandydaci: readonly Kandydat[], r: Rozstrzyganie, glosyNaNie = 0): WynikTury {
  const w = wiekszosciowo(kandydaci, r, glosyNaNie, 'druga tura');
  return w.wybrany === null ? { typ: 'wybiera-rada' } : { typ: 'wybrany', kto: w.wybrany };
}
