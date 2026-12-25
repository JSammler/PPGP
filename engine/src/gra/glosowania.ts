/** Głosowania imienne: klub ma stanowisko, a poseł lojalność i własne poglądy. Większości pochodzą z reguł ustroju. */
import { normalna, strumien } from '../losowosc.ts';
import { wIzbie } from './osoby.ts';
import { nazwaOsoby, ogranicz, partia, type Glos, type Glosowanie, type Izba, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';

export interface Powod { tekst: string; sila: number }
export interface Stanowisko { glos: Glos | 'wolne'; wynik: number; powody: Powod[] }
export const glosZWyniku = (x: number): Glos => (x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje');
export const NAZWA_GLOSU = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymuje się', wolne: 'swoboda głosowania' } as const;

/** Ile głosów „za” potrzeba, gdy znamy pozostałe. */
export function potrzeba(x: Wiekszosc, za: number, przeciw: number, wstrzymalo: number, sklad: number): number {
  const glosujacy = za + przeciw + wstrzymalo;
  const [a, b] = x.czesc ?? [1, 2];
  switch (x.typ) {
    case 'zwykla': return przeciw + 1;
    case 'bezwzgledna': return przeciw + wstrzymalo + 1;
    case 'kwalifikowana': return Math.ceil((glosujacy * a) / b);
    // „Większość ustawowej liczby” to więcej niż połowa, a „co najmniej 2/3” może być równo 2/3
    case 'ustawowa': return a * 2 === b ? Math.floor(sklad / 2) + 1 : Math.ceil((sklad * a) / b);
  }
}
export const opisWiekszosci = (x: Wiekszosc): string => ({
  zwykla: 'zwykła większość', bezwzgledna: 'bezwzględna większość', kwalifikowana: `${x.czesc?.join('/')} głosów`, ustawowa: x.czesc && x.czesc[0] * 2 !== x.czesc[1] ? `${x.czesc.join('/')} pełnego składu` : 'większość pełnego składu',
})[x.typ];

export interface DoGlosowania {
  izba: Izba; sprawa: string; wiekszosc: Wiekszosc;
  /** Stanowisko klubu. */
  klub: (partia: string) => Stanowisko;
  /** Przekonanie pojedynczej osoby, gdy sprawa dotyczy poglądów; bez niego liczy się wynik klubu. */
  osobiste?: { os: number; kierunek: number }[];
  /** Niezrzeszeni: jak głosuje obóz rządzący. */
  rzad: Stanowisko;
  /** Głosowanie, na które kluby ściągają wszystkich. */
  wazne?: boolean;
}
export function glosuj(w: Swiat, s: StanGry, g: DoGlosowania): Glosowanie {
  const ludzie = wIzbie(s, g.izba);
  const pelny = s.parlament.pelnySklad[g.izba];
  const numer = ++s.parlament.numer;
  const wynik: Glosowanie = { id: numer, izba: g.izba, data: s.data, sprawa: g.sprawa, wiekszosc: g.wiekszosc, potrzeba: 0, za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0, przyjete: false, kluby: {}, wylamani: [] };
  const pamiec = new Map<string, Stanowisko>();
  const los = strumien(s.ziarno, `glosowanie/${numer}`);
  for (const x of ludzie) {
    let st = pamiec.get(x.partia);
    if (!st) pamiec.set(x.partia, (st = x.partia === w.t.kraj.zbiorcza ? { glos: 'wolne', wynik: 0, powody: [] } : g.klub(x.partia)));
    const k = (wynik.kluby[x.partia] ??= { stanowisko: st.glos, za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0 });
    const [obecnosc, bunt, szum] = [los.ulamek(), los.ulamek(), normalna(los)];
    if (obecnosc < (g.wazne ? 0.008 : 0.045)) { k.nieobecni++; wynik.nieobecni++; continue; }
    const poz = s.nastroje.pozycje[x.partia] ?? w.linia(partia(s, x.partia).linia).pozycje;
    const osobiste = g.osobiste?.length
      ? g.osobiste.reduce((a, o) => a + 1.1 - 0.75 * Math.abs(o.kierunek - ogranicz(poz[o.os]! + 0.9 * normalna(strumien(x.o.id, `poglad/${o.os}`)), 1, 7)), 0) / g.osobiste.length
      : st.wynik + 0.5 * szum;
    let glos: Glos;
    if (x.zaRzadem) glos = g.rzad.glos === 'wolne' ? glosZWyniku(osobiste) : g.rzad.glos;
    else if (st.glos === 'wolne') glos = glosZWyniku(osobiste + 0.15 * szum);
    else {
      glos = st.glos;
      const wbrew = glos === 'za' ? Math.max(0, -osobiste) : glos === 'przeciw' ? Math.max(0, osobiste) : 0.2;
      const kara = x.partia === s.gracz ? [2, 1, 0.45][s.parlament.dyscyplina]! : 1;
      if (!x.lider && bunt < (0.003 + 0.1 * wbrew * (1 - x.o.lojalnosc / 100)) * kara) {
        glos = glos === 'wstrzymuje' ? glosZWyniku(osobiste) : wbrew > 0.7 ? (glos === 'za' ? 'przeciw' : 'za') : 'wstrzymuje';
        if (wynik.wylamani.length < 12) wynik.wylamani.push(nazwaOsoby(x.o) + ` (${partia(s, x.partia).skrot})`);
        if (x.partia === s.gracz) x.o.lojalnosc = Math.max(0, x.o.lojalnosc - [0, 1, 4][s.parlament.dyscyplina]!);
      }
    }
    const pole = glos === 'za' ? 'za' : glos === 'przeciw' ? 'przeciw' : 'wstrzymalo';
    k[pole]++; wynik[pole]++;
  }
  wynik.potrzeba = potrzeba(g.wiekszosc, wynik.za, wynik.przeciw, wynik.wstrzymalo, pelny);
  // Kworum: co najmniej połowa pełnego składu
  wynik.przyjete = (wynik.za + wynik.przeciw + wynik.wstrzymalo) * 2 >= pelny && wynik.za >= wynik.potrzeba;
  return wynik;
}

/** Przewidywany wynik, gdyby wszyscy trzymali się klubów. */
export function prognozaGlosowania(w: Swiat, s: StanGry, g: Omit<DoGlosowania, 'sprawa'>): { za: number; przeciw: number; wstrzymuje: number; potrzeba: number } {
  const r = { za: 0, przeciw: 0, wstrzymuje: 0 };
  const pamiec = new Map<string, Glos>();
  for (const x of wIzbie(s, g.izba)) {
    const klucz = x.zaRzadem ? '/rzad' : x.partia;
    let glos = pamiec.get(klucz);
    if (!glos) { const st = x.zaRzadem ? g.rzad : x.partia === w.t.kraj.zbiorcza ? { glos: 'wstrzymuje' as const, wynik: 0 } : g.klub(x.partia); pamiec.set(klucz, (glos = st.glos === 'wolne' ? glosZWyniku(st.wynik) : st.glos)); }
    r[glos]++;
  }
  return { ...r, potrzeba: potrzeba(g.wiekszosc, r.za, r.przeciw, r.wstrzymuje, s.parlament.pelnySklad[g.izba]) };
}
export const wynikTekst = (g: Glosowanie): string => `${g.za} za, ${g.przeciw} przeciw, ${g.wstrzymalo} wstrzymało się`;
