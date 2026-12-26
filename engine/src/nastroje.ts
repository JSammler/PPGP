/** Stan nastrojów: co i jak mocno przesuwa poparcie. Każdy skutek ma przyczynę, dlatego każdą zmianę da się rozłożyć na części. */
import { odleglosc, policzPoparcie, pusteSkutki, dodajSkutki, udzialy, type Model, type Przyczyna, type Skutki } from './elektorat.ts';
import { normalna, strumien } from './losowosc.ts';

/** Kogo dotyczy skutek; puste pole znaczy „wszystkich”. */
export interface Zasieg {
  jednostki?: readonly string[];
  komorki?: readonly string[];
  typy?: readonly string[];
}
export interface Wplyw {
  przyczyna: Extract<Przyczyna, 'kampania' | 'kandydat' | 'wydarzenie' | 'mobilizacja'>;
  opis: string;
  partia: string;
  zasieg: Zasieg;
  /** Logarytm szans; ujemny szkodzi. Mobilizacja działa na chęć głosowania, pozostałe na wybór partii. */
  sila: number;
  tydzien: number;
}
export interface OcenyPartii {
  /** 0-100, zmiana od początku gry. */
  lider: number;
  wiarygodnosc: number;
}
export interface Nastroje {
  tydzien: number;
  wplywy: readonly Wplyw[];
  oceny: Readonly<Record<string, OcenyPartii>>;
  pozycje: Readonly<Record<string, readonly number[]>>;
  /** Zmiana ważności każdej osi wobec startu (1 = dwukrotnie ważniejsza niż przeciętny temat). */
  waznosc: readonly number[];
  /** Zmiana oceny rządu i odczuwanej gospodarki od początku gry, w punktach. */
  ocenaRzadu: number;
  gospodarka: number;
  /** Odpowiedzialność partii za rząd: premier 1, koalicjant mniej. */
  rzad: Readonly<Record<string, number>>;
  /** Losowe wychylenie poparcia partii. */
  szum: Readonly<Record<string, number>>;
  /** Stała różnica między prawdziwym poparciem na starcie a sondażami, z których je znamy. */
  ukryte: Readonly<Record<string, number>>;
  /** Zmiana poglądów typów wyborców wobec startu [typ][oś]. */
  opinie?: readonly (readonly number[])[];
  /** Zmiana liczebności typów wyborców [typ], logarytm. */
  typy?: readonly number[];
  /** Ogólna chęć do głosowania wobec wyborów bazowych, wspólna dla wszystkich (logarytm szans). */
  frekwencja?: number;
  /** Skutki liczone przez grę z jej stanu: grupy społeczne, rozpoznawalność, wspólne listy. */
  dodatki?: readonly Dodatek[];
}
export interface Dodatek {
  przyczyna: Przyczyna;
  partia: string;
  /** Skutek jednakowy wszędzie. */
  sila?: number;
  /** [komórka] */
  komorki?: ArrayLike<number>;
  /** [jednostka] */
  teren?: ArrayLike<number>;
}

/** `bladSondazy` to wspólny błąd pracowni: skoro start znamy tylko z sondaży, prawdziwe poparcie jest o ten błąd inne. */
export function nastrojeStartowe(m: Model, rzad: Readonly<Record<string, number>>, bladSondazy: readonly number[] = [], rodzaj = Object.keys(m.dane.frekwencja).find((k) => k !== 'komorka')!): Nastroje {
  const poczatek: Nastroje = {
    tydzien: 0, wplywy: [], ocenaRzadu: 0, gospodarka: 0, rzad, waznosc: m.dane.osie.map(() => 0),
    oceny: Object.fromEntries(m.partie.map((p) => [p, { lider: 0, wiarygodnosc: 0 }])),
    pozycje: { ...m.dane.pozycje, ...Object.fromEntries(m.nowe.map((n) => [n.id, n.pozycje])) },
    szum: Object.fromEntries(m.partie.map((p) => [p, 0])),
    ukryte: {},
  };
  if (!bladSondazy.some((b) => b !== 0)) return poczatek;
  // Szukamy takiego przesunięcia, żeby prawda powiększona o błąd pracowni dała dokładnie to, co pokazały sondaże
  const licz = (n: Nastroje): number[] => udzialy(m, policzPoparcie(m, skutkiLacznie(m, n), rodzaj).glosy);
  const cel = licz(poczatek).map((u, p) => u * Math.exp(-(bladSondazy[p] ?? 0)));
  const razem = cel.reduce((a, b) => a + b, 0);
  const a = m.partie.map(() => 0);
  let n = poczatek;
  for (let i = 0; i < 60; i++) {
    const roznica = licz(n).map((u, p) => Math.log(cel[p]! / razem / u));
    if (Math.max(...roznica.map(Math.abs)) < 1e-6) break;
    roznica.forEach((r, p) => (a[p]! += r));
    n = { ...poczatek, ukryte: Object.fromEntries(m.partie.map((p, j) => [p, a[j]!])) };
  }
  return n;
}

const zanik = (m: Model, w: Wplyw, tydzien: number): number => {
  const polowa = m.par.polowaZaniku[w.przyczyna];
  return polowa === undefined ? 1 : 0.5 ** (Math.max(0, tydzien - w.tydzien) / polowa);
};

const klucze = new WeakMap<Zasieg, string>();
const kluczZasiegu = (z: Zasieg): string => {
  let k = klucze.get(z);
  if (k === undefined) klucze.set(z, (k = z.jednostki || z.komorki || z.typy ? JSON.stringify([z.jednostki && [...z.jednostki].sort(), z.komorki && [...z.komorki].sort(), z.typy && [...z.typy].sort()]) : ''));
  return k;
};
/**
 * Skutki tej samej przyczyny, partii i zasięgu słabną w tym samym tempie, więc ich sumę można zapisać jako jeden wpis bez zmiany wyniku.
 * Bez tego zapis gry puchł o setki kilobajtów.
 */
export function polaczWplywy(m: Model, wplywy: readonly Wplyw[], tydzien: number): Wplyw[] {
  const x = new Map<string, Wplyw>();
  for (const w of wplywy) {
    const klucz = `${w.przyczyna}|${w.partia}|${kluczZasiegu(w.zasieg)}`;
    const sila = w.sila * zanik(m, w, tydzien);
    const jest = x.get(klucz);
    x.set(klucz, jest ? { ...jest, sila: jest.sila + sila } : { ...w, sila, tydzien });
  }
  return [...x.values()];
}

/** Następny tydzień: skutki słabną, a poparcie losowo się waha. Ten sam stan i ziarno dają zawsze ten sam wynik. */
export function nastepnyTydzien(m: Model, n: Nastroje, ziarno: string | number): Nastroje {
  const tydzien = n.tydzien + 1;
  const { udzialSzumu, polowaSzumu } = m.par;
  const powrot = 0.5 ** (1 / polowaSzumu);
  return {
    ...n, tydzien,
    wplywy: polaczWplywy(m, n.wplywy, tydzien).filter((w) => Math.abs(w.sila) > 1e-4),
    // Osobny strumień na partię i tydzień: nowa partia nie zmienia losów pozostałych
    szum: Object.fromEntries(m.partie.map((p) => [p, (n.szum[p] ?? 0) * powrot + m.dane.bledy.tydzien * udzialSzumu * normalna(strumien(ziarno, `nastroje/${tydzien}/${p}`))])),
  };
}

/** Głosowanie taktyczne: wyborcy znają tylko sondaże, a kara rośnie, gdy zbliżają się wybory. */
export interface Taktyka {
  /** Średnia sondaży, udziały 0-1. */
  sondaze: Readonly<Record<string, number>>;
  /** Próg każdej partii, 0-1; brak wpisu = bez progu. */
  progi: Readonly<Record<string, number>>;
  tygodniDoWyborow: number;
}

/** Przybliżenie dystrybuanty rozkładu normalnego (błąd poniżej 0,0002). */
export function dystrybuanta(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const ogon = Math.exp((-x * x) / 2) * 0.3989423 * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - ogon : ogon;
}

export type PrzyczynaPelna = Przyczyna | 'taktyka' | 'wahania' | 'ukryte';

/** Skutki każdej przyczyny osobno. Ich suma to cała zmiana wobec startu. */
export function skutkiWedlugPrzyczyn(m: Model, n: Nastroje, taktyka?: Taktyka): Map<PrzyczynaPelna, Skutki> {
  const wynik = new Map<PrzyczynaPelna, Skutki>();
  const dla = (p: PrzyczynaPelna): Skutki => {
    let s = wynik.get(p);
    if (!s) wynik.set(p, (s = pusteSkutki(m)));
    return s;
  };
  const wszedzie = (przyczyna: PrzyczynaPelna, p: number, ile: number): void => {
    if (ile) for (let c = 0; c < m.C; c++) dla(przyczyna).komorka[c * m.P + p]! += ile;
  };
  const nasyc = (przyczyna: string, x: number): number => {
    const max = m.par.nasycenie[przyczyna];
    return max === undefined ? x : Math.sign(x) * max * (1 - Math.exp(-Math.abs(x) / max));
  };

  // Poglądy: zmiana odległości od wyborców wobec startu, gdy partia zmieni stanowisko albo temat zyska na znaczeniu.
  // Pojawia się tu tylko różnica, bo stan startowy już zawiera skutek dotychczasowych stanowisk.
  const beta = m.dane.silaPogladow * m.par.udzialPogladow;
  m.partie.forEach((id, p) => {
    const teraz = n.pozycje[id];
    const dawniej = m.dane.pozycje[id] ?? m.nowe.find((x) => x.id === id)?.pozycje;
    if (!teraz || !dawniej || (teraz.every((x, i) => x === dawniej[i]) && n.waznosc.every((w) => w === 0) && !n.opinie)) return;
    for (let k = 0; k < m.K; k++) {
      const t = m.dane.typKlasy[k]!;
      const waga = m.dane.waznosc[t]!.map((w, o) => Math.max(0, w + n.waznosc[o]!));
      const start = odleglosc(m.dane, t, dawniej);
      const nowe = odleglosc(m.dane, t, teraz, waga);
      // Zmiana stanowiska partii przekonuje tylko część wyborców, a zmiana poglądów samych wyborców działa w pełni
      const poZmianiePogladow = n.opinie ? odleglosc(m.dane, t, teraz, waga, n.opinie[t]) : nowe;
      dla('poglady').klasa[k * m.P + p]! += beta * (start - nowe) + m.dane.silaPogladow * (nowe - poZmianiePogladow);
    }
  });
  if (n.typy?.some((x) => x !== 0)) m.dane.typKlasy.forEach((t, k) => (dla('poglady').liczebnosc[k] = n.typy![t]!));
  if (n.frekwencja) { const mob = dla('mobilizacja').mobilizacja; for (let i = 0; i < mob.length; i++) mob[i]! += n.frekwencja; }
  for (const x of n.dodatki ?? []) {
    const p = m.indeks.get(x.partia);
    if (p === undefined) throw new Error(`Nieznana partia: ${x.partia}`);
    if (x.sila) wszedzie(x.przyczyna, p, x.sila);
    if (x.komorki) for (let c = 0; c < m.C; c++) dla(x.przyczyna).komorka[c * m.P + p]! += x.komorki[c]!;
    if (x.teren) for (let d = 0; d < m.D; d++) dla(x.przyczyna).teren[d * m.P + p]! += x.teren[d]!;
  }

  m.partie.forEach((id, p) => {
    const o = n.oceny[id];
    if (o) {
      wszedzie('lider', p, nasyc('lider', (m.par.lider * o.lider) / 10));
      wszedzie('wiarygodnosc', p, nasyc('wiarygodnosc', (m.par.wiarygodnosc * o.wiarygodnosc) / 10));
    }
    const wina = n.rzad[id] ?? 0;
    wszedzie('rzad', p, wina * nasyc('rzad', (m.par.ocenaRzadu * n.ocenaRzadu) / 10));
    wszedzie('gospodarka', p, wina * nasyc('gospodarka', (m.par.gospodarka * n.gospodarka) / 10));
    wszedzie('wahania', p, n.szum[id] ?? 0);
    wszedzie('ukryte', p, n.ukryte[id] ?? 0);
    const prog = taktyka?.progi[id];
    if (taktyka && prog) {
      const pilnosc = Math.max(0, 1 - taktyka.tygodniDoWyborow / m.par.taktykaTygodnie);
      const podProgiem = dystrybuanta(Math.log(prog / Math.max(taktyka.sondaze[id] ?? 0, 1e-4)) / m.par.taktykaNiepewnosc);
      wszedzie('taktyka', p, -m.par.taktykaKara * pilnosc * podProgiem);
    }
  });

  // Działania o tej samej przyczynie, partii i zasięgu nasycają się razem: dziesiąty wiec w powiecie daje mniej niż pierwszy
  const grupy = new Map<string, { w: Wplyw; sila: number }>();
  for (const w of n.wplywy) {
    if (!m.indeks.has(w.partia)) throw new Error(`Nieznana partia: ${w.partia}`);
    const klucz = `${w.przyczyna}|${w.partia}|${kluczZasiegu(w.zasieg)}`;
    const g = grupy.get(klucz);
    const sila = w.sila * zanik(m, w, n.tydzien);
    if (g) g.sila += sila;
    else grupy.set(klucz, { w, sila });
  }
  for (const { w, sila } of grupy.values()) naloz(m, dla(w.przyczyna), w, nasyc(w.przyczyna, sila));
  return wynik;
}

function naloz(m: Model, s: Skutki, w: Wplyw, sila: number): void {
  const p = m.indeks.get(w.partia)!;
  const { jednostki, komorki, typy } = w.zasieg;
  const wybrane = (chciane: readonly string[] | undefined, wszystkie: readonly string[], co: string): number[] => {
    if (!chciane) return [...wszystkie.keys()];
    return chciane.map((x) => {
      const i = wszystkie.indexOf(x);
      if (i < 0) throw new Error(`Nieznany zasięg (${co}): ${x}`);
      return i;
    });
  };
  const ile = [jednostki, komorki, typy].filter(Boolean).length;
  if (ile > 1) throw new Error('Wpływ może mieć tylko jeden rodzaj zasięgu: jednostki, komórki albo typy');
  if (w.przyczyna === 'mobilizacja') {
    if (komorki || typy) throw new Error('Mobilizację można zawęzić tylko do jednostek');
    for (const d of wybrane(jednostki, m.dane.jednostki.map((j) => j.id), 'jednostka')) s.mobilizacja[d * m.P + p]! += sila;
  } else if (jednostki) for (const d of wybrane(jednostki, m.dane.jednostki.map((j) => j.id), 'jednostka')) s.teren[d * m.P + p]! += sila;
  else if (typy) {
    const t = new Set(wybrane(typy, m.dane.typy, 'typ'));
    m.dane.typKlasy.forEach((typ, k) => { if (t.has(typ)) s.klasa[k * m.P + p]! += sila; });
  } else for (const c of wybrane(komorki, m.dane.komorki, 'komórka')) s.komorka[c * m.P + p]! += sila;
}

export function skutkiLacznie(m: Model, n: Nastroje, taktyka?: Taktyka): Skutki {
  const s = pusteSkutki(m);
  for (const x of skutkiWedlugPrzyczyn(m, n, taktyka).values()) dodajSkutki(s, x);
  return s;
}
