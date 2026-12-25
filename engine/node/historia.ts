/** Przelicza prawdziwe wybory silnikiem i porównuje z protokołami PKW. Wspólne dla testów i polecenia `npm run wybory`. */
import {
  drugaTura, obsadzMandaty, ordynacja, pierwszaTura, podzielKrajowo, podzielWOkregach, strumien, wiekszosciowo,
  type Rozstrzyganie, type WynikList, type ZbiorRegul,
} from '../src/index.ts';
import { csv, grupuj, krajoweListy, prezydenciMiast, prezydentTura, rady, senat, type WyboryDoCiala, type WyboryOsoby } from './dane.ts';

/** typ ordynacji i dzień głosowania */
export const WYBORY = {
  sejm2019: ['sejm', '2019-10-13'], sejm2023: ['sejm', '2023-10-15'],
  senat2019: ['senat', '2019-10-13'], senat2023: ['senat', '2023-10-15'],
  pe2019: ['pe', '2019-05-26'], pe2024: ['pe', '2024-06-09'],
  prezydent2020: ['prezydent', '2020-06-28'], prezydent2025: ['prezydent', '2025-05-18'],
  sejmik2018: ['sejmik', '2018-10-21'], sejmik2024: ['sejmik', '2024-04-07'],
  rada_powiatu2018: ['rada-powiatu', '2018-10-21'], rada_powiatu2024: ['rada-powiatu', '2024-04-07'],
  rada_miasta2018: ['rada-miasta', '2018-10-21'], rada_miasta2024: ['rada-miasta', '2024-04-07'],
  prezydent_miasta2018: ['prezydent-miasta', '2018-10-21'], prezydent_miasta2024: ['prezydent-miasta', '2024-04-07'],
} as const;
export type Wybory = keyof typeof WYBORY;

export interface WynikCiala {
  dane: WyboryDoCiala;
  wynik: WynikList;
}
export interface Raport {
  id: Wybory;
  ciala: WynikCiala[];
  osoby: { dane: WyboryOsoby; wybrany: string | null }[];
  mandaty: number;
  /** Różnice względem PKW, opisane słowami. */
  roznice: string[];
  /** Okręgi z równą liczbą głosów, gdzie PKW rozstrzygnęła inaczej: o wyniku decydują obwody albo los, a nie mamy ich w danych. */
  losowe: string[];
  remisy: number;
}

export function przelicz(id: Wybory, reguly: ZbiorRegul, ziarno: string | number = 1): Raport {
  const [typ, data] = WYBORY[id];
  const rok = id.slice(-4);
  const o = ordynacja(reguly, typ, data);
  const los = strumien(ziarno, `wybory/${id}`);
  const raport: Raport = { id, ciala: [], osoby: [], mandaty: 0, roznice: [], losowe: [], remisy: 0 };
  const osoba = (dane: WyboryOsoby, wybrany: string | null): void => {
    raport.osoby.push({ dane, wybrany });
    raport.mandaty++;
    if (wybrany !== dane.wybrany) raport.roznice.push(`${dane.jednostka}: silnik ${wybrany}, PKW ${dane.wybrany}`);
  };
  const r: Rozstrzyganie = { los, protokol: [] };

  if (o.system === 'listy-w-okregach' || o.system === 'listy-krajowe') {
    const ciala = typ === 'sejm' || typ === 'pe' ? [krajoweListy(id)] : rady(id.slice(0, -4) as 'sejmik', rok);
    for (const dane of ciala) {
      const wynik = o.system === 'listy-w-okregach'
        ? podzielWOkregach(o, dane.komitety, dane.okregi, los)
        : podzielKrajowo(o, o.sklad.typ === 'stala' ? o.sklad.liczba : 0, dane.komitety, dane.okregi, los);
      raport.ciala.push({ dane, wynik });
      raport.remisy += wynik.remisy.length;
      for (const okreg of dane.okregi) {
        const los = new Set(wynik.remisy.filter((x) => x.czego === `okręg ${okreg.id}` && x.kryterium === 'losowanie').flatMap((x) => x.miedzy));
        for (const l of okreg.listy) {
          const nasze = wynik.okregi.get(okreg.id)!.get(l.id) ?? 0;
          const pkw = dane.oficjalne.get(okreg.id)?.get(l.id) ?? 0;
          raport.mandaty += nasze;
          if (nasze !== pkw) raport[los.has(l.id) ? 'losowe' : 'roznice'].push(`${dane.jednostka} okręg ${okreg.id}, ${l.id}: silnik ${nasze}, PKW ${pkw}`);
        }
      }
    }
  } else if (o.system === 'okregi-jednomandatowe') {
    for (const dane of senat(rok)) osoba(dane, wiekszosciowo(dane.kandydaci, r).wybrany);
  } else if (o.system === 'dwie-tury') {
    const pierwsze = typ === 'prezydent' ? [{ jednostka: 'PL', kandydaci: prezydentTura(rok, 1), wybrany: null }] : prezydenciMiast(rok, 1);
    const drugie = new Map(typ === 'prezydent'
      // PKW nie podaje w tych tabelach, kto wygrał: zwycięzcą jest kandydat z większą liczbą głosów.
      ? [['PL', { jednostka: 'PL', kandydaci: prezydentTura(rok, 2), wybrany: null as string | null }]]
      : prezydenciMiast(rok, 2).map((x) => [x.jednostka, x]));
    for (const dane of pierwsze) {
      const t1 = pierwszaTura(o, dane.kandydaci, r);
      const t2 = drugie.get(dane.jednostka);
      if (t1.typ === 'wybrany') {
        if (t2) raport.roznice.push(`${dane.jednostka}: silnik kończy w pierwszej turze, a druga się odbyła`);
        osoba(dane, t1.kto);
      } else if (t1.typ === 'druga-tura' && t2) {
        const finalisci = t2.kandydaci.map((k) => k.id).sort();
        if (finalisci.join() !== [...t1.finalisci].sort().join()) raport.roznice.push(`${dane.jednostka}: inni finaliści: ${t1.finalisci} / ${finalisci}`);
        const w = drugaTura(t2.kandydaci, r);
        const wybrany = w.typ === 'wybrany' ? w.kto : null;
        osoba(typ === 'prezydent' ? { ...t2, wybrany } : t2, wybrany);
      } else osoba(dane, null);
    }
  }
  raport.remisy += r.protokol.length;
  return raport;
}

/** Czy przy oficjalnej liczbie mandatów listy wchodzą te same osoby co w protokole. */
export function sprawdzKandydatow(wybory: string): { list: number; mandatow: number; remisy: string[]; roznice: string[] } {
  const wynik = { list: 0, mandatow: 0, remisy: [] as string[], roznice: [] as string[] };
  const listy = grupuj(csv('wybory/kandydaci').filter((k) => k['wybory'] === wybory), (k) => `${k['jednostka']} okręg ${k['okreg']}, ${k['komitet']}`);
  for (const [nazwa, w] of listy) {
    const pkw = w.filter((k) => k['mandat'] === '1');
    const dopuszczeni = w.filter((k) => k['skreslony'] === '0');
    const r: Rozstrzyganie = { los: strumien(1, nazwa), protokol: [] };
    const nasi = new Set(obsadzMandaty(dopuszczeni.map((k) => ({ id: k['pozycja']!, glosy: Number(k['glosy']) })), pkw.length, r).wybrani);
    wynik.list++;
    wynik.mandatow += pkw.length;
    if (r.protokol.length) {
      // Dane PKW nie mówią, kto wygrał więcej obwodów, więc sprawdzamy tylko liczbę głosów wybranych.
      wynik.remisy.push(nazwa);
      const glosy = (k: typeof w): string => k.map((x) => Number(x['glosy'])).sort((a, b) => a - b).join();
      if (glosy(pkw) !== glosy(w.filter((k) => nasi.has(k['pozycja']!)))) wynik.roznice.push(nazwa);
    } else if (pkw.some((k) => !nasi.has(k['pozycja']!))) wynik.roznice.push(nazwa);
  }
  return wynik;
}
