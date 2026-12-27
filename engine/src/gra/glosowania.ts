/** Głosowania imienne: klub ma stanowisko, a poseł lojalność i własne poglądy. Większości pochodzą z reguł ustroju. */
import { normalna, strumien } from '../losowosc.ts';
import { wIzbie, type Czlowiek } from './osoby.ts';
import { nazwaOsoby, ogranicz, partia, type Glos, type Glosowanie, type Izba, type KodGlosu, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';

export interface Powod { tekst: string; sila: number }
export interface Stanowisko { glos: Glos | 'wolne'; wynik: number; powody: Powod[] }
export const glosZWyniku = (x: number): Glos => (x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje');
export const NAZWA_GLOSU = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymuje się', wolne: 'swoboda głosowania' } as const;

/** Od ilu głosów „za” wniosek przechodzi przy tylu samych głosujących: każdy przekonany ubywa drugiej stronie, więc zwykła większość to ponad połowa oddanych bez wstrzymujących się. */
export function potrzeba(x: Wiekszosc, za: number, przeciw: number, wstrzymalo: number, sklad: number): number {
  const glosujacy = za + przeciw + wstrzymalo;
  const [a, b] = x.czesc ?? [1, 2];
  switch (x.typ) {
    case 'zwykla': return Math.floor((za + przeciw) / 2) + 1;
    case 'bezwzgledna': return Math.floor(glosujacy / 2) + 1;
    case 'kwalifikowana': return Math.ceil((glosujacy * a) / b);
    // „Większość ustawowej liczby” to więcej niż połowa, a „co najmniej 2/3” może być równo 2/3
    case 'ustawowa': return a * 2 === b ? Math.floor(sklad / 2) + 1 : Math.ceil((sklad * a) / b);
  }
}
export const opisWiekszosci = (x: Wiekszosc): string => ({
  zwykla: 'zwykła większość', bezwzgledna: 'bezwzględna większość', kwalifikowana: `${x.czesc?.join('/')} głosów`, ustawowa: x.czesc && x.czesc[0] * 2 !== x.czesc[1] ? `${x.czesc.join('/')} pełnego składu` : 'większość pełnego składu',
})[x.typ];

const KOD: Record<Glos, KodGlosu> = { za: 'z', przeciw: 'p', wstrzymuje: 'w' };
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
  /** Głosowanie w komisji: skład i kworum liczone od niego. */
  komisja?: { id: string; sklad: Czlowiek[]; kworum: number };
}
export function glosuj(w: Swiat, s: StanGry, g: DoGlosowania): Glosowanie {
  const ludzie = g.komisja?.sklad ?? wIzbie(s, g.izba);
  const pelny = g.komisja ? ludzie.length : s.parlament.pelnySklad[g.izba];
  const numer = ++s.parlament.numer;
  const wynik: Glosowanie = { id: numer, izba: g.izba, data: s.data, sprawa: g.sprawa, wiekszosc: g.wiekszosc, potrzeba: 0, za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0, przyjete: false, kluby: {}, wylamani: [], odstepstwa: {}, ...(g.komisja ? { komisja: g.komisja.id, sklad: ludzie.map((x) => x.o.id) } : {}) };
  const pamiec = new Map<string, Stanowisko>();
  const los = strumien(s.ziarno, `glosowanie/${numer}`);
  // Dobry szef klubu trzyma ludzi razem, a bez niego łatwiej o bunt
  const szefowie = Object.fromEntries(Object.entries(s.parlament.przewodniczacy).filter(([k]) => k.startsWith(`${g.izba}/`)).map(([k, id]) => [k.slice(2), 1.35 - (ludzie.find((x) => x.o.id === id)?.o.cechy.negocjacje ?? 50) / 160]));
  for (const x of ludzie) {
    let st = pamiec.get(x.partia);
    if (!st) pamiec.set(x.partia, (st = x.partia === w.t.kraj.zbiorcza ? { glos: 'wolne', wynik: 0, powody: [] } : g.klub(x.partia)));
    const k = (wynik.kluby[x.partia] ??= { stanowisko: st.glos, za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0 });
    const [obecnosc, bunt, szum] = [los.ulamek(), los.ulamek(), normalna(los)];
    if (obecnosc < (g.wazne ? 0.008 : 0.045)) { k.nieobecni++; wynik.nieobecni++; wynik.odstepstwa[x.o.id] = 'n'; continue; }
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
      if (!x.lider && bunt < (0.003 + 0.1 * wbrew * (1 - x.o.lojalnosc / 100)) * kara * (szefowie[x.partia] ?? 1.2)) {
        glos = glos === 'wstrzymuje' ? glosZWyniku(osobiste) : wbrew > 0.7 ? (glos === 'za' ? 'przeciw' : 'za') : 'wstrzymuje';
        if (wynik.wylamani.length < 12) wynik.wylamani.push(nazwaOsoby(x.o) + ` (${partia(s, x.partia).skrot})`);
        if (x.partia === s.gracz) x.o.lojalnosc = Math.max(0, x.o.lojalnosc - [0, 1, 4][s.parlament.dyscyplina]!);
      }
    }
    const pole = glos === 'za' ? 'za' : glos === 'przeciw' ? 'przeciw' : 'wstrzymalo';
    k[pole]++; wynik[pole]++;
    if (glos !== st.glos) wynik.odstepstwa[x.o.id] = KOD[glos];
  }
  wynik.potrzeba = potrzeba(g.wiekszosc, wynik.za, wynik.przeciw, wynik.wstrzymalo, pelny);
  // Kworum: co najmniej połowa pełnego składu, a w komisji część określona w regulaminie
  wynik.przyjete = wynik.za + wynik.przeciw + wynik.wstrzymalo >= pelny * (g.komisja?.kworum ?? 0.5) && wynik.za >= wynik.potrzeba;
  return wynik;
}

/** Przewidywany wynik, gdyby wszyscy trzymali się klubów. */
export function prognozaGlosowania(w: Swiat, s: StanGry, g: Omit<DoGlosowania, 'sprawa'>, komisja?: readonly Czlowiek[]): { za: number; przeciw: number; wstrzymuje: number; potrzeba: number } {
  const r = { za: 0, przeciw: 0, wstrzymuje: 0 };
  const pamiec = new Map<string, Glos>();
  for (const x of komisja ?? wIzbie(s, g.izba)) {
    const klucz = x.zaRzadem ? '/rzad' : x.partia;
    let glos = pamiec.get(klucz);
    if (!glos) { const st = x.zaRzadem ? g.rzad : x.partia === w.t.kraj.zbiorcza ? { glos: 'wstrzymuje' as const, wynik: 0 } : g.klub(x.partia); pamiec.set(klucz, (glos = st.glos === 'wolne' ? glosZWyniku(st.wynik) : st.glos)); }
    r[glos]++;
  }
  return { ...r, potrzeba: potrzeba(g.wiekszosc, r.za, r.przeciw, r.wstrzymuje, komisja?.length ?? s.parlament.pelnySklad[g.izba]) };
}
export const wynikTekst = (g: Glosowanie): string => `${g.za} za, ${g.przeciw} przeciw, ${g.wstrzymalo} wstrzymało się`;

/** Kod głosu konkretnej osoby. `null`, gdy głosowała, zanim dostała mandat, albo nie należy do składu. */
export function glosOsoby(g: Glosowanie, x: Czlowiek, mandatOd: string): KodGlosu | null {
  if (g.sklad ? !g.sklad.includes(x.o.id) : x.o.izba !== g.izba || mandatOd > g.data) return null;
  const inny = g.odstepstwa[x.o.id];
  if (inny !== undefined) return inny;
  if (g.wybor) { const n = g.wybor[x.partia]; return n === undefined ? 'w' : n < 0 ? 'w' : String(n); }
  const st = g.kluby[x.partia]?.stanowisko;
  return st === undefined || st === 'wolne' ? null : KOD[st];
}
export function zapiszGlosowanie(s: StanGry, g: Glosowanie): Glosowanie { s.parlament.glosowania = [...s.parlament.glosowania, g].slice(-40); return g; }

export interface KandydatIzby { id: string; nazwa: string; partia: string }
/** Wybór osoby spośród kilku kandydatów: bez wymaganej większości odpada najsłabszy i głosuje się od nowa. Zwraca wszystkie tury. */
export function wybierzOsobe(w: Swiat, s: StanGry, o: { izba: Izba; sprawa: string; wiekszosc: Wiekszosc; kandydaci: readonly KandydatIzby[]; /** Ocena kandydata przez klub; poniżej zera klub woli się wstrzymać. */ ocena: (klub: string, k: KandydatIzby) => number; rzad: (k: KandydatIzby) => number }): Glosowanie[] {
  const tury: Glosowanie[] = [];
  let zostali = [...o.kandydaci];
  const ludzie = wIzbie(s, o.izba);
  for (let runda = 1; zostali.length && runda <= 6; runda++) {
    const numer = ++s.parlament.numer;
    const los = strumien(s.ziarno, `wybor/${numer}`);
    const g: Glosowanie = { id: numer, izba: o.izba, data: s.data, sprawa: o.sprawa, wiekszosc: o.wiekszosc, potrzeba: 0, za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0, przyjete: false, kluby: {}, wylamani: [], odstepstwa: {}, kandydaci: zostali.map((k) => ({ ...k, glosy: 0 })), wybor: {}, runda };
    // Ostatni kandydat potrzebuje poparcia także od tych, dla których jest tylko mniejszym złem
    const prog = -0.35 * (runda - 1);
    const najlepszy = (f: (k: KandydatIzby) => number): number => { const x = zostali.map((k, i) => [f(k), i] as const).sort((a, b) => b[0] - a[0])[0]!; return x[0] > prog ? x[1] : -1; };
    for (const x of ludzie) {
      const wolny = x.partia === w.t.kraj.zbiorcza;
      const n = wolny ? najlepszy((k) => (x.zaRzadem ? o.rzad(k) : 0) + 0.5 * normalna(los)) : (g.wybor![x.partia] ??= najlepszy((k) => o.ocena(x.partia, k)));
      const klub = (g.kluby[x.partia] ??= { stanowisko: wolny ? 'wolne' : n < 0 ? 'wstrzymuje' : 'za', za: 0, przeciw: 0, wstrzymalo: 0, nieobecni: 0 });
      if (los.ulamek() < 0.01) { klub.nieobecni++; g.nieobecni++; g.odstepstwa[x.o.id] = 'n'; continue; }
      if (wolny) g.odstepstwa[x.o.id] = n < 0 ? 'w' : String(n);
      if (n < 0) { klub.wstrzymalo++; g.wstrzymalo++; } else { klub.za++; g.kandydaci![n]!.glosy++; }
    }
    const kolejnosc = [...g.kandydaci!].sort((a, b) => b.glosy - a.glosy);
    g.za = kolejnosc[0]!.glosy;
    g.przeciw = kolejnosc.slice(1).reduce((a, k) => a + k.glosy, 0);
    // Przy wielu kandydatach bezwzględna większość to więcej niż połowa oddanych głosów
    g.potrzeba = o.wiekszosc.typ === 'bezwzgledna' ? Math.floor((g.za + g.przeciw + g.wstrzymalo) / 2) + 1 : potrzeba(o.wiekszosc, g.za, g.przeciw, g.wstrzymalo, s.parlament.pelnySklad[o.izba]);
    g.przyjete = (g.za + g.przeciw + g.wstrzymalo) * 2 >= s.parlament.pelnySklad[o.izba] && g.za >= g.potrzeba;
    tury.push(zapiszGlosowanie(s, g));
    if (g.przyjete) break;
    if (zostali.length > 1) zostali = zostali.filter((k) => k.id !== kolejnosc.at(-1)!.id);
  }
  return tury;
}
