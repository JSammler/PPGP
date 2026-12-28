/**
 * Trwałe przepływy wyborców: jak upadają duże partie i jak nowa wchodzi na szczyt. Te same zasady dla wszystkich.
 * 1. Lata u władzy, afery, wpadki i niespełnione obietnice zużywają zaufanie. Zużyte ponad próg uruchamia długi kryzys: odpływ do niezdecydowanych trwa, aż partia zaufanie odbuduje.
 * 2. Niezdecydowani wybierają na nowo: głównie w swoim obozie, a tam partię, która jest lepiej prowadzona i którą widać.
 * 3. Rywalizacja: lepiej prowadzona partia odbiera wyborców podobnym także wtedy, gdy nikt się nie sypie.
 * Rozpęd (rozped.ts) mija w miesiące, a to, co zmieni się tutaj, zostaje na lata.
 */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { skutekRozpedu } from './rozped.ts';
import { zmianaLidera } from './partieGry.ts';
import { celowanie } from './celowanie.ts';
import { faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, ogranicz, partia, wielkoscStruktur, zapisz, type Partia, type Przeplywy, type Sprawa, type StanGry, type Swiat } from './stan.ts';

/** Od tego zużycia (0-100) wyborcy zaczynają odchodzić. */
export const PROG_ODPLYWU = 50;
const TYDZIEN_POLROKU = 26;
const klamra = 4.5;
/** Tyle złych ocen w tygodniu to codzienność, którą wyborcy wybaczają. */
const PROG_WPADEK = 1.2;
export const pustePrzeplywy = (): Przeplywy => ({ zuzycie: {}, wpadki: {}, stale: {}, wahajacy: {}, tlo: 0.11, strumienie: {}, liderzy: {}, odplywy: {}, szczyty: {} });

/** Jak dobrze partia jest prowadzona na tle innych (ok. -2 do 2): lider, wiarygodność, passa, struktury, zużycie i odpowiedzialność za rząd. Partia, która jeszcze nie rządziła, ma atut świeżości, zwłaszcza gdy ludzie mają dość układu. */
export function jakoscPartii(w: Swiat, s: StanGry): Map<string, number> {
  const sr = srednia(w, s);
  const surowe = grajace(w, s).map((p) => {
    const o = s.nastroje.oceny[p.id]!;
    const wina = s.rzad.udzial[p.id] ?? 0;
    return [p.id, o.lider / 22 + o.wiarygodnosc / 22 + (s.rozped[p.id]?.impet ?? 0) / 90 + wielkoscStruktur(p) / 300 + (p.nowa && !wina ? 0.25 + (s.spoleczenstwo.antysystem - 45) / 80 : 0) - (s.przeplywy.zuzycie[p.id] ?? 0) / 55 + (wina * Math.min(5, s.nastroje.ocenaRzadu)) / 28, 0.02 + (sr[p.id] ?? 0)] as const;
  });
  const wagi = surowe.reduce((a, [, , u]) => a + u, 0);
  const srednio = surowe.reduce((a, [, q, u]) => a + q * u, 0) / Math.max(1e-9, wagi);
  return new Map(surowe.map(([id, q]) => [id, ogranicz(q - srednio, -2, 2)]));
}
/** 1 = te same poglądy, blisko 0 = przeciwne obozy. */
export function podobienstwo(w: Swiat, s: StanGry, a: string, b: string): number {
  const [x, y, osie] = [s.nastroje.pozycje[a], s.nastroje.pozycje[b], w.t.model.odchylenieOsi];
  if (!x || !y) return 0.3;
  return Math.exp((-0.55 * x.reduce((q, v, o) => q + ((v - y[o]!) / osie[o]!) ** 2, 0)) / x.length);
}
/** Nie da się wybrać kogoś, o kim się nie słyszało; partię z poparciem w okolicach zera mało kto bierze poważnie. */
const widocznosc = (p: Partia, u: number): number => (p.znajomosc / 100) * (0.3 + 0.7 * Math.min(1, u / 0.06));

const przelej = (x: Przeplywy, skad: string, dokad: string, ile: number): void => { const k = `${skad}>${dokad}`; x.strumienie[k] = (x.strumienie[k] ?? 0) + ile; };
const NIEZDECYDOWANI = '?';

/** Udział osób bez wybranej partii wśród wszystkich pytanych. */
export const niezdecydowani = (s: StanGry): number => ogranicz(s.przeplywy.tlo + 0.9 * Object.values(s.przeplywy.wahajacy).reduce((a, b) => a + b, 0), 0.03, 0.45);

export function dodajZuzycie(s: StanGry, id: string, ile: number): void { s.przeplywy.zuzycie[id] = ogranicz((s.przeplywy.zuzycie[id] ?? 0) + ile, 0, 100); }

/**
 * Żelazny elektorat: część średniego poparcia z ostatnich lat, w której dawne wyniki powoli tracą wagę.
 * Udział i pamięć zmierzono na upadkach partii w wyborach 31 krajów (docs/REALIZM.md). Kto długo był duży, ma do czego wracać; kto urósł wczoraj, może zniknąć zupełnie.
 */
export const zelaznyElektorat = (s: StanGry, id: string): number => s.przeplywy.rdzen?.[id] ?? 0;
function dopiszWiernych(w: Swiat, s: StanGry, u: ReadonlyMap<string, number>): void {
  const { zelaznyUdzial: udzial, zelaznyPamiec: pamiec } = w.t.parametry;
  const r = (s.przeplywy.rdzen ??= {});
  for (const [id, v] of u) r[id] = r[id] === undefined ? (udzial * (w.t.partie.find((p) => p.id === id)?.korzenie ?? 0)) / 100 : pamiec * r[id]! + (1 - pamiec) * udzial * v;
}

/** Poniżej tego poziomu kryzys zaufania może się skończyć, ale nie wcześniej niż po `KRYZYS_NAJKROCEJ` tygodniach. */
const KONIEC_KRYZYSU = 32;
export const KRYZYS_NAJKROCEJ = 40;
/** Co tyle tygodni partia w kryzysie musi znowu coś z nim zrobić. */
const NOWA_PROBA = 39;
type PowodZuzycia = 'wladza' | 'rzad' | 'wpadki' | 'obietnice' | 'spory' | 'zapasc';
const nasycone = (x: number, polowa: number): number => x / (1 + x / polowa);
/** Obietnice, na które rządzący mieli już półtora roku i nic z nich nie wyszło. */
const zalegleObietnice = (s: StanGry, p: Partia): number => (s.rzad.udzial[p.id] ? p.obietnice.filter((o) => s.tydzien - o.tydzien > 78 && !s.rzad.programy.some((x) => x.id === o.program)).length : 0);
/** Ile tygodni partia rządzi bez dłuższej przerwy. Zapisy sprzed 1.5 zakładają, że kto rządził na starcie i rządzi dziś, nie miał przerwy. */
function staz(w: Swiat, s: StanGry, id: string): number {
  const x = (s.przeplywy.wladza ??= {});
  if (x[id] === undefined) x[id] = s.rzad.udzial[id] ? (w.t.kraj.rzad[id] ? s.tydzien + Math.round((Date.parse(w.t.kraj.start) - Date.parse(w.t.kraj.ustroj.poczatek)) / 604_800_000) : s.tydzien - s.rzad.od) : 0;
  return x[id]!;
}
/** Tygodniowe zużycie z samego rządzenia: rośnie z każdym rokiem u władzy. Dobra ocena rządu je spowalnia, ale nigdy nie zatrzymuje. */
const cenaWladzy = (w: Swiat, s: StanGry, id: string): number => (s.rzad.udzial[id] ?? 0) * w.t.parametry.zuzycieWladzy * (0.6 + staz(w, s, id) / 260) * ogranicz(1 - s.nastroje.ocenaRzadu / 45, 0.6, 1.8);

/**
 * Zużyte zaufanie ma dwie warstwy. Świeża rysa goi się w kilka miesięcy, ale jej część zostaje jako trwały uraz, który mija latami, a u władzy prawie wcale.
 * Lata rządzenia i niespełnione obietnice dokładają od razu do trwałej warstwy, więc długie rządy dochodzą do progu, choć żaden pojedynczy tydzień tego nie zapowiada.
 */
function zuzyjZaufanie(w: Swiat, s: StanGry, partie: readonly Partia[]): void {
  const [x, par] = [s.przeplywy, w.t.parametry];
  const [uraz, powody] = [(x.uraz ??= {}), (x.powody ??= {})];
  for (const p of partie) {
    const udzial = s.rzad.udzial[p.id] ?? 0;
    const dlugo = staz(w, s, p.id);
    if (uraz[p.id] === undefined) {
      uraz[p.id] = Math.min(38, 0.7 * dlugo * udzial * par.zuzycieWladzy * (0.6 + dlugo / 520));
      x.zuzycie[p.id] = Math.max(x.zuzycie[p.id] ?? 0, uraz[p.id]!);
      if (uraz[p.id]) powody[p.id] = { wladza: uraz[p.id]! };
    }
    x.wladza![p.id] = udzial ? dlugo + 1 : Math.max(0, dlugo - 2);
    const bylo = Math.max(x.zuzycie[p.id] ?? 0, uraz[p.id]!);
    // Pojedyncza wpadka to drobiazg; seria waży więcej niż suma jej części
    const skad: Record<PowodZuzycia, number> = {
      wladza: cenaWladzy(w, s, p.id),
      obietnice: 0.02 * zalegleObietnice(s, p),
      wpadki: par.zuzycieWpadki * Math.max(0, (x.wpadki[p.id] ?? 0) - PROG_WPADEK) * (1 + bylo / 60),
      // Druga fatalna decyzja gniewa mniej niż pierwsza: bez tego każdy słaby rząd kończył na stu
      rzad: udzial * par.zuzycieRzadu * nasycone(Math.max(0, -s.nastroje.ocenaRzadu - 6), 12),
      zapasc: s.boomy.some((b) => b.partia === p.id && b.znak < 0 && s.tydzien < b.szczyt) ? 0.8 : 0,
      spory: p.frakcje.some((f) => f.zadowolenie < 25 && f.sila > 0.15) ? 0.35 : 0,
    };
    const swieze = bylo - uraz[p.id]!;
    const zagojone = swieze * (1 - par.zaufaniePamiec);
    uraz[p.id] = ogranicz(uraz[p.id]! * (udzial ? 0.9985 : par.urazPamiec) + par.urazUdzial * zagojone + skad.wladza + skad.obietnice, 0, 100);
    x.zuzycie[p.id] = ogranicz(uraz[p.id]! + swieze - zagojone + skad.wpadki + skad.rzad + skad.zapasc + skad.spory, 0, 100);
    const pow = (powody[p.id] ??= {});
    for (const k of Object.keys(skad) as PowodZuzycia[]) { const v = (pow[k] ?? 0) * 0.992 + skad[k]; if (v > 0.05) pow[k] = v; else delete pow[k]; }
    const lider = `${p.lider.imie} ${p.lider.nazwisko}`;
    if (x.liderzy[p.id] !== undefined && x.liderzy[p.id] !== lider) odbuduj(s, p.id, 0.78); // nowa twarz to nowy kredyt
    x.liderzy[p.id] = lider;
  }
  x.wpadki = {};
}
/** Partia odzyskuje część zaufania, także tej utraconej dawno. */
export function odbuduj(s: StanGry, id: string, zostaje: number): void {
  const x = s.przeplywy;
  x.zuzycie[id] = (x.zuzycie[id] ?? 0) * zostaje;
  if (x.uraz?.[id]) x.uraz[id] = Math.min(x.zuzycie[id]!, x.uraz[id]! * zostaje);
}

/**
 * Potencjał nowej partii: poparcie, do którego ciągnie ją to, jak jest prowadzona. Kto jest znany, ma ludzi w terenie i dobre oceny, ten wychodzi z dna.
 * Bez tego strach przed zmarnowanym głosem zamykał każdą małą partię poniżej 1%, niezależnie od starań.
 */
export function potencjal(w: Swiat, s: StanGry, id: string, q = jakoscPartii(w, s).get(id) ?? 0) {
  const p = partia(s, id);
  const czynniki = { znajomosc: p.znajomosc / 100, struktury: Math.min(1.25, 0.55 + wielkoscStruktur(p) / 70), jakosc: Math.exp(1.1 * q) };
  return { ile: ogranicz(w.t.parametry.potencjalNowej * czynniki.znajomosc * czynniki.struktury * czynniki.jakosc, 0.002, 0.25), czynniki };
}

export function tydzienPrzeplywow(w: Swiat, s: StanGry, sprawa: (x: Sprawa) => void): void {
  const { parametry: par } = w.t;
  const x = s.przeplywy;
  const partie = grajace(w, s);
  zuzyjZaufanie(w, s, partie);
  const sr = srednia(w, s);
  const u = new Map(partie.map((p) => [p.id, Math.max(0.002, sr[p.id] ?? 0.002)]));
  dopiszWiernych(w, s, u);
  /** Ilu wyborców w ogóle da się stracić. */
  const chwiejni = (id: string): number => Math.max(0, u.get(id)! - zelaznyElektorat(s, id));
  const q = jakoscPartii(w, s);
  const zmiana = new Map<string, number>();
  const dodaj = (id: string, ile: number): void => { zmiana.set(id, (zmiana.get(id) ?? 0) + ile); };
  const przedWyborami = faza(s) === 'kampania';
  for (const k of Object.keys(x.strumienie)) { x.strumienie[k]! *= 1 - 1 / TYDZIEN_POLROKU; if (x.strumienie[k]! < 2e-5) delete x.strumienie[k]; }

  // Odpływ po utracie zaufania
  for (const p of partie) {
    const z = x.zuzycie[p.id]!;
    // Raz rozpoczęty kryzys trwa: wyborcy odchodzą, dopóki partia naprawdę nie odbuduje zaufania
    if (z > PROG_ODPLYWU || x.odplywy[p.id]) {
      const ile = chwiejni(p.id) * par.odplywSila * Math.min(1.2, 0.2 + Math.max(0, z - KONIEC_KRYZYSU) / 45);
      dodaj(p.id, -ile);
      x.wahajacy[p.id] = (x.wahajacy[p.id] ?? 0) + ile;
      przelej(x, p.id, NIEZDECYDOWANI, ile);
    }
    ogloszOdplyw(w, s, p, z, 100 * u.get(p.id)!, sprawa);
  }
  // Rywalizacja w obozie: przewaga jakości przyciąga cudzych wyborców bez pośrednictwa
  for (const a of partie) {
    const cele = partie.filter((b) => b !== a).map((b) => [b.id, celowanie(s, a.id, b.id) * podobienstwo(w, s, a.id, b.id) ** 1.5 * widocznosc(b, u.get(b.id)!) * Math.max(0, q.get(b.id)! - q.get(a.id)! - 0.15) ** 1.6] as const);
    const razem = cele.reduce((t, [, v]) => t + v, 0);
    if (razem <= 0) continue;
    // Wyborca, który ufa swojej partii, rzadko słucha konkurencji; po serii wpadek słucha chętnie
    const otwartosc = 0.45 + Math.min(1.1, x.zuzycie[a.id]! / PROG_ODPLYWU);
    const ile = chwiejni(a.id) * Math.min(0.006, par.rywalizacja * razem) * otwartosc;
    for (const [b, v] of cele) { const c = (ile * v) / razem; dodaj(a.id, -c); dodaj(b, c); przelej(x, a.id, b, c); if (b === s.gracz && s.strategia?.celownik?.partia === a.id) s.strategia.celownik.zabrane += c; }
  }
  // Głos zmarnowany: wyborcy małych partii z czasem wybierają większą, w której coś znaczą. Bez tego scena rozpadałaby się na coraz drobniejsze kawałki
  for (const a of partie) {
    const maly = u.get(a.id)!;
    // Nikt nie boi się zmarnować głosu na partię, która jest dobrze prowadzona i rośnie
    const strach = ogranicz(Math.exp(-1.6 * q.get(a.id)!) * (1 - (s.rozped[a.id]?.impet ?? 0) / 60), 0, 2) * (a.nowa ? Math.min(1, maly / potencjal(w, s, a.id, q.get(a.id)).ile) ** 2 : 1);
    const cele = partie.filter((b) => u.get(b.id)! > 1.3 * maly).map((b) => [b.id, podobienstwo(w, s, a.id, b.id) * u.get(b.id)! * Math.exp(0.6 * q.get(b.id)!)] as const);
    const razem = cele.reduce((t, [, v]) => t + v, 0);
    if (razem <= 0) continue;
    const ile = chwiejni(a.id) * par.glosZmarnowany * (przedWyborami ? 2.5 : 1) * Math.exp(-maly / 0.1) * strach;
    for (const [b, v] of cele) { const c = (ile * v) / razem; dodaj(a.id, -c); dodaj(b, c); przelej(x, a.id, b, c); }
  }
  // Niezdecydowani wybierają; im bliżej wyborów, tym szybciej
  const tempo = par.decyzjeNiezdecydowanych * (przedWyborami ? 2.5 : 1);
  for (const [skad, ile] of Object.entries(x.wahajacy)) {
    const wybiera = ile * tempo;
    rozdziel(w, s, partie, u, q, skad, wybiera, dodaj);
    x.wahajacy[skad] = ile * (1 - tempo) * 0.996; // część na dobre rezygnuje z polityki
    if (x.wahajacy[skad]! < 1e-5) delete x.wahajacy[skad];
  }
  // Zwykły ruch: zawsze ktoś przestaje być pewny, a ktoś inny się decyduje
  const obrot = 0.02 * x.tlo;
  const wagi = partie.map((p) => [p.id, u.get(p.id)! ** 0.92 * widocznosc(p, u.get(p.id)!) * Math.exp(0.6 * q.get(p.id)!)] as const);
  const suma = wagi.reduce((a, [, v]) => a + v, 0);
  const calosc = [...u.values()].reduce((a, b) => a + b, 0);
  for (const [id, v] of wagi) {
    const [doPartii, odPartii] = [(obrot * v) / suma, (obrot * u.get(id)!) / calosc];
    dodaj(id, doPartii - odPartii);
    if (doPartii > odPartii) przelej(x, NIEZDECYDOWANI, id, doPartii - odPartii); else przelej(x, id, NIEZDECYDOWANI, odPartii - doPartii);
  }
  const cel = przedWyborami ? 0.075 : 0.125 + 0.0012 * (s.spoleczenstwo.antysystem - 45);
  x.tlo = ogranicz(x.tlo + 0.1 * (cel - x.tlo) + 0.006 * normalna(strumien(s.ziarno, `niezdecydowani/${s.tydzien}`)), 0.03, 0.22);
  for (const p of partie) {
    const d = (zmiana.get(p.id) ?? 0) / u.get(p.id)!;
    // Poniżej żelaznego elektoratu partia długo nie zostaje: najwierniejsi wracają
    const powrot = 0.03 * Math.max(0, Math.log(zelaznyElektorat(s, p.id) / u.get(p.id)!));
    const pusto = p.nowa ? Math.min(0.2, par.potencjalTempo * Math.max(0, Math.log(potencjal(w, s, p.id, q.get(p.id)).ile / u.get(p.id)!))) : 0;
    // Kto głosował na partię przez kilka dobrych miesięcy, ten częściowo przy niej zostaje; zła passa utrwala się w pełni dopiero wtedy, gdy partia sama zapracowała na nieufność
    const passa = skutekRozpedu(w, s, p.id, u.get(p.id)!);
    // Im szerszy namiot, tym trudniej go utrzymać: ponad jedną trzecią wyborców trzyma razem coraz mniej
    const namiot = -par.szerokiNamiot * Math.max(0, u.get(p.id)! - 0.33);
    const utrwalone = par.rozpedUtrwalanie * passa * (passa > 0 ? s.rozped[p.id]?.trwalosc ?? 1 : 0.25 + 0.75 * Math.min(1, x.zuzycie[p.id]! / PROG_ODPLYWU));
    x.stale[p.id] = ogranicz(((x.stale[p.id] ?? 0) * par.przeplywyPamiec) + ogranicz(d, -0.025, 0.09) + powrot + pusto + utrwalone + namiot, -klamra, klamra);
  }
  // Co jeden zyskał, inny stracił: bez tego wspólny poziom rósłby latami i każda nowa partia startowałaby z coraz większą stratą
  const poziom = partie.reduce((a, p) => a + u.get(p.id)! * x.stale[p.id]!, 0) / calosc;
  for (const p of partie) x.stale[p.id]! -= poziom;
  kamienieMilowe(s, partie, u);
}
function rozdziel(w: Swiat, s: StanGry, partie: readonly Partia[], u: ReadonlyMap<string, number>, q: ReadonlyMap<string, number>, skad: string, ile: number, dodaj: (id: string, ile: number) => void, faworyt?: string): void {
  const wagi = partie.map((p) => [p.id, (p.id === skad ? 0.8 : podobienstwo(w, s, skad, p.id)) * Math.exp(1.5 * q.get(p.id)!) * widocznosc(p, u.get(p.id)!) * (u.get(p.id)! + 0.02) ** 0.75 * (p.id === faworyt ? 4 : 1)] as const);
  const razem = wagi.reduce((a, [, v]) => a + v, 0);
  if (razem <= 0) return;
  for (const [id, v] of wagi) { dodaj(id, (ile * v) / razem); przelej(s.przeplywy, NIEZDECYDOWANI, id, (ile * v) / razem); }
}
/** Działanie skierowane do niezdecydowanych: część z nich wybiera od razu, i to najchętniej tę partię, która z nimi rozmawia. */
export function pozyskajNiezdecydowanych(w: Swiat, s: StanGry, id: string, czesc: number): void {
  const x = s.przeplywy;
  const p = partia(s, id);
  const u = Math.max(0.002, srednia(w, s)[id] ?? 0.002);
  const q = jakoscPartii(w, s).get(id) ?? 0;
  let ile = 0;
  for (const [skad, n] of Object.entries(x.wahajacy)) { const y = Math.min(0.3, czesc * podobienstwo(w, s, skad, id)) * n; x.wahajacy[skad] = n - y; ile += y; }
  const zTla = 0.35 * czesc * x.tlo * widocznosc(p, u) * Math.exp(0.6 * q) * Math.sqrt(u + 0.01);
  x.tlo = Math.max(0.03, x.tlo - 0.1 * zTla); // na miejsce przekonanych szybko przychodzą nowi niepewni
  ile += zTla;
  x.stale[id] = ogranicz((x.stale[id] ?? 0) + Math.min(0.15, ile / u), -klamra, klamra);
  przelej(x, NIEZDECYDOWANI, id, ile);
}

function ogloszOdplyw(w: Swiat, s: StanGry, p: Partia, z: number, procent: number, sprawa: (x: Sprawa) => void): void {
  const o = s.przeplywy.odplywy;
  const trwa = o[p.id];
  if (!trwa && z > PROG_ODPLYWU + 2) {
    o[p.id] = { od: s.tydzien, zPoparcia: procent };
    if (procent >= 4) zapisz(s, 'partie', `${p.nazwa} traci zaufanie własnych wyborców. Coraz więcej z nich mówi ankieterom: „nie wiem”.`, p.id, true);
    if (p.id === s.gracz) sprawa(kartaOdplywu(s, p));
    else zareaguj(s, p.id, (['rozliczenie', 'otwarcie', 'zaprzeczaj'] as const)[strumien(s.ziarno, `odplyw/${s.tydzien}/${p.id}`).calkowita(3)]!);
  } else if (trwa && z < KONIEC_KRYZYSU && s.tydzien - trwa.od >= KRYZYS_NAJKROCEJ) {
    delete o[p.id];
    if (trwa.zPoparcia >= 4) zapisz(s, 'partie', `${p.nazwa} zatrzymuje odpływ wyborców. Przed kryzysem ${proc(trwa.zPoparcia)}, dziś ${proc(procent)}.`, p.id, p.id === s.gracz);
  } else if (trwa && !trwa.polowa && procent < 0.5 * trwa.zPoparcia && trwa.zPoparcia >= 10) {
    trwa.polowa = true;
    zapisz(s, 'partie', `Upadek giganta: ${p.nazwa} straciła ponad połowę wyborców. Było ${proc(trwa.zPoparcia)}, jest ${proc(procent)}.`, p.id, true);
  }
  if (!o[p.id]) return;
  // Kryzys widać też w środku: ludzie odchodzą, koła pustoszeją, skrzydła obwiniają się nawzajem
  for (const v of Object.keys(p.struktury)) p.struktury[v]! *= 0.9985;
  p.czlonkowie = Math.max(100, Math.round(p.czlonkowie * 0.9975));
  for (const f of p.frakcje) f.zadowolenie = ogranicz(f.zadowolenie - 0.15, 0, 100);
  const trwaJuz = s.tydzien - o[p.id]!.od;
  if (!trwaJuz || trwaJuz % NOWA_PROBA) return;
  if (p.id === s.gracz) { sprawa(kartaOdplywu(s, p)); return; }
  const los = strumien(s.ziarno, `kryzys-zaufania/${s.tydzien}/${p.id}`);
  if (los.ulamek() < 0.45 && procent < 0.85 * o[p.id]!.zPoparcia) zmianaLidera(w, s, p, 'Po miesiącach spadków partia zmienia przywództwo.');
  else zareaguj(s, p.id, (['rozliczenie', 'otwarcie', 'zaprzeczaj'] as const)[los.calkowita(3)]!);
}
const proc = (x: number): string => `${x.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%`;
const kartaOdplywu = (s: StanGry, p: Partia): Sprawa => ({
  klucz: `odplyw/${s.tydzien}`, typ: 'odplyw', tytul: 'Wyborcy przestają nam wierzyć', termin: s.tydzien + 3, domyslna: 'zaprzeczaj', dane: {},
  tekst: `Afery, wpadki i niespełnione zapowiedzi złożyły się w jedno. Dawni wyborcy partii ${p.nazwa} przechodzą do niezdecydowanych, a konkurencja już do nich dzwoni.`,
  opcje: [
    { id: 'rozliczenie', tekst: 'Rozliczamy winnych', opis: 'Odchodzą znani ludzie. Struktury i ocena lidera ucierpią, ale zaufanie wróci najszybciej.' },
    { id: 'otwarcie', tekst: 'Nowe otwarcie', opis: 'Kongres, nowe twarze i kampania. Kosztuje do 1,5 mln zł. Bez pieniędzy wypadnie blado.' },
    { id: 'zaprzeczaj', tekst: 'To nagonka', opis: 'Najwierniejsi się zmobilizują. Reszta zapamięta, że nie było przeprosin.' },
  ],
});
function zareaguj(s: StanGry, id: string, co: string): string {
  const p = partia(s, id);
  switch (co) {
    case 'rozliczenie':
      for (const v of Object.keys(p.struktury)) p.struktury[v]! *= 0.92;
      odbuduj(s, id, 0.72); zmienOcene(s, id, 'lider', -3); zmienOcene(s, id, 'wiarygodnosc', 3);
      return 'Kilka znanych nazwisk znika z list. Boli, ale wyborcy to zauważyli.';
    case 'otwarcie': {
      const zl = Math.min(1_500_000, Math.max(0, Math.round(p.kasa * 0.5)));
      p.kasa -= zl; odbuduj(s, id, 1 - 0.24 * Math.sqrt(zl / 1_500_000));
      return zl > 600_000 ? 'Światła, nowe hasło i kilka świeżych twarzy. Partia dostaje drugą szansę.' : 'Nowe logo na starym banerze. Mało kto uwierzył.';
    }
    default: zmienOcene(s, id, 'lider', 1); dodajZuzycie(s, id, 5); return 'Twardy elektorat bije brawo. Pozostali słyszą, że nic się nie stało.';
  }
}
export function rozstrzygnijOdplyw(s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const opis = zareaguj(s, s.gracz, opcja);
  zapisz(s, 'decyzja', `${x.tytul}: ${opis}`, s.gracz, true);
  return { ok: true, opis };
}
/** Chwile, które przechodzą do historii: nowa partia wśród dużych i zmiana na pierwszym miejscu. */
function kamienieMilowe(s: StanGry, partie: readonly Partia[], u: ReadonlyMap<string, number>): void {
  const x = s.przeplywy.szczyty;
  for (const p of partie) {
    const ile = 100 * u.get(p.id)!;
    for (const prog of [10, 20, 30]) if (p.nowa && ile >= prog && (x[p.id] ?? 0) < prog) { x[p.id] = prog; zapisz(s, 'partie', `${p.nazwa}, partia założona od zera, ma już ${proc(ile)} w sondażach.`, p.id, true); }
  }
  const [a, b] = [...u].sort((p, q) => q[1] - p[1]);
  const lider = s.przeplywy.pierwsza;
  if (a && b && lider !== a[0] && a[1] > b[1] + 0.012) { if (lider) zapisz(s, 'partie', `Zmiana na szczycie: ${partia(s, a[0]).nazwa} prowadzi w sondażach.`, a[0], true); s.przeplywy.pierwsza = a[0]; }
}

/** Wieloletnia zmiana poglądów: nowe pokolenia i to, co z dzisiejszych sporów zostaje na stałe. */
export function zmianaPokolen(w: Swiat, s: StanGry): void {
  const sp = s.spoleczenstwo;
  const trwale = (sp.trwale ??= sp.opinie.map((t) => t.map(() => 0)));
  sp.trwale = trwale.map((t, i) => t.map((x, o) => {
    // Kierunek epoki: przez kilka lat młodzi ciągną w jedną stronę, potem w inną
    const epoka = normalna(strumien(s.ziarno, `epoka/${Math.floor((s.tydzien + 43 * o) / 312)}/${o}`));
    return ogranicz(x + w.t.parametry.pokoleniaTempo * epoka + 0.0025 * (sp.opinie[i]![o]! - x), -1, 1);
  }));
}

/** Co hamuje partię gracza, od najważniejszego. Tylko dla partii założonych w grze: stare mają swoją historię. */
function widokPotencjalu(w: Swiat, s: StanGry) {
  const p = partia(s, s.gracz);
  if (!p.nowa) return null;
  const { ile, czynniki: c } = potencjal(w, s, p.id);
  const o = s.nastroje.oceny[p.id]!;
  // Ile zyskałaby partia, gdyby poprawiła tylko tę jedną rzecz do dobrego poziomu
  const zysk = { znajomosc: 0.95 / Math.max(0.05, c.znajomosc), struktury: 1.1 / c.struktury, lider: Math.exp((1.1 * Math.max(0, 30 - o.lider)) / 22), wiarygodnosc: Math.exp((1.1 * Math.max(0, 40 - o.wiarygodnosc)) / 22), zaufanie: Math.exp((1.1 * (s.przeplywy.zuzycie[p.id] ?? 0)) / 55) };
  // Sam potencjał zmienia się z tygodnia na tydzień i bywa dużo wyższy od tego, co partia utrzyma, więc gracz widzi tylko kierunek
  const r = ile / Math.max(0.001, srednia(w, s)[p.id] ?? 0);
  return { kierunek: r > 3 ? 'szybko' as const : r > 1.25 ? 'powoli' as const : r > 0.7 ? 'stoi' as const : 'ponad' as const, hamulce: Object.entries(zysk).map(([co, x]) => ({ co: co as keyof typeof zysk, zysk: Math.round(100 * (x - 1)) })).filter((x) => x.zysk >= 8).sort((a, b) => b.zysk - a.zysk) };
}

export function widokPrzeplywow(w: Swiat, s: StanGry) {
  const x = s.przeplywy;
  const pkt = (v: number): number => Math.round(1000 * v) / 10;
  const jest = new Set(grajace(w, s).map((p) => p.id));
  return {
    niezdecydowani: pkt(niezdecydowani(s)), potencjal: widokPotencjalu(w, s),
    skad: Object.entries(x.wahajacy).map(([id, v]) => ({ partia: id, ile: pkt(0.9 * v) })).filter((y) => y.ile >= 0.1).sort((a, b) => b.ile - a.ile),
    /** Suma z ostatnich mniej więcej dwóch kwartałów, w punktach. */
    strumienie: Object.entries(x.strumienie).map(([k, v]) => { const [skad, dokad] = k.split('>') as [string, string]; return { skad, dokad, ile: pkt(v) }; })
      .filter((y) => y.ile >= 0.2 && [y.skad, y.dokad].every((id) => id === NIEZDECYDOWANI || jest.has(id))).sort((a, b) => b.ile - a.ile).slice(0, 14),
    zuzycie: Object.fromEntries([...jest].map((id) => [id, Math.round(x.zuzycie[id] ?? 0)])), prog: PROG_ODPLYWU, koniecKryzysu: KONIEC_KRYZYSU,
    uraz: Object.fromEntries([...jest].map((id) => [id, Math.round(x.uraz?.[id] ?? 0)])),
    /** Skąd wzięło się zużycie, jako część całości w procentach. */
    powody: Object.fromEntries([...jest].map((id) => { const l = Object.entries(x.powody?.[id] ?? {}) as [PowodZuzycia, number][]; const r = l.reduce((a, [, v]) => a + v, 0); return [id, l.map(([co, v]) => ({ co: co === 'wpadki' ? 'afery' as const : co, ile: Math.round((100 * v) / r) })).filter((y) => y.ile >= 5).sort((a, b) => b.ile - a.ile)]; })),
    odplyw: Object.fromEntries(Object.entries(x.odplywy).filter(([id]) => jest.has(id)).map(([id, o]) => [id, { od: o.od, zPoparcia: Math.round(10 * o.zPoparcia) / 10 }])),
    pokolenia: w.t.model.osie.map((os, o) => ({ os, zmiana: Math.round((100 * (s.spoleczenstwo.trwale ?? []).reduce((a, t) => a + t[o]!, 0)) / w.t.model.typy.length) / 100 })),
  };
}
/** Wędrówka głosów między dwoma ostatnimi wyborami tego samego rodzaju, osobno dla każdego regionu: kto urósł, kto stracił i kto komu najpewniej oddał wyborców. */
export function przeplywyRegionow(w: Swiat, s: StanGry, id?: string) {
  type W = { id: string; rodzaj: string; tytul: string; data: string; listy: readonly { id: string; skrot: string; nazwa: string; czlonkowie?: readonly string[] }[]; regiony: Readonly<Record<string, readonly number[]>> };
  // Archiwum zaczyna się od prawdziwych wyborów sprzed gry, więc jest z czym porównać już pierwszy wynik
  const wszystkie: W[] = [...w.t.historia, ...s.wyniki];
  const x = id ? wszystkie.find((y) => y.id === id) : wszystkie.findLast((y) => y.rodzaj === 'parlament');
  const przed = x && wszystkie.slice(0, wszystkie.indexOf(x)).findLast((y) => y.rodzaj === x.rodzaj);
  if (!x || !przed) return null;
  // Listy bywają różne, więc porównujemy partie prowadzące: głosy bloku idą na konto jego gospodarza
  const kto = (l: W['listy'][number]): string => l.czlonkowie?.[0] ?? l.id;
  const suma = (y: W, woj: string): Map<string, number> => {
    const g = y.regiony[woj] ?? [];
    const razem = g.reduce((q, v) => q + v, 0) || 1;
    const m = new Map<string, number>();
    g.forEach((v, i) => { const l = y.listy[i]; if (l) m.set(kto(l), (m.get(kto(l)) ?? 0) + (100 * v) / razem); });
    return m;
  };
  const listy: Record<string, { skrot: string; nazwa: string; kolor: string }> = {};
  for (const y of [przed, x]) for (const l of y.listy) { const q = s.partie.find((r) => r.id === kto(l)); listy[kto(l)] = { skrot: q?.skrot ?? l.skrot, nazwa: q?.nazwa ?? l.nazwa, kolor: q?.kolor ?? '#8a8f98' }; }
  return {
    tytul: x.tytul, data: x.data, dataPrzed: przed.data, listy,
    regiony: w.t.swiat.wojewodztwa.map((v) => {
      const [a, b] = [suma(przed, v.id), suma(x, v.id)];
      const zmiany = [...new Set([...a.keys(), ...b.keys()])].map((p) => ({ partia: p, zmiana: Math.round(10 * ((b.get(p) ?? 0) - (a.get(p) ?? 0))) / 10, teraz: Math.round(10 * (b.get(p) ?? 0)) / 10 })).sort((p, q) => q.zmiana - p.zmiana);
      const [zysk, strata] = [zmiany.filter((z) => z.zmiana > 0), zmiany.filter((z) => z.zmiana < 0)];
      const razem = zysk.reduce((q, z) => q + z.zmiana, 0) || 1;
      return { id: v.id, nazwa: v.nazwa, zmiany, strzalki: strata.flatMap((p) => zysk.map((q) => ({ skad: p.partia, dokad: q.partia, ile: Math.round((10 * -p.zmiana * q.zmiana) / razem) / 10 }))).filter((q) => q.ile >= 0.4).sort((p, q) => q.ile - p.ile).slice(0, 6) };
    }),
  };
}
