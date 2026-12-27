/** Media wybierają temat tygodnia i bohaterów. Każda redakcja ma własną widownię i linię, a reguła jest wspólna dla wszystkich partii. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { dodajWplyw, zmienOcene } from './skutki.ts';
import { wplywZarzadu } from './zarzad.ts';
import { pchnij } from './rozped.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, znajdz, type LiniaRzecznika, type Naglowek, type Partia, type StanGry, type Swiat, type Wpis, type WpisRzecznika } from './stan.ts';

export const stosunekRedakcji = (s: StanGry, medium: string, id: string): number => s.relacjeMediow[medium]?.[id] ?? 0;
function zmienRedakcje(s: StanGry, medium: string, id: string, ile: number): void { const r = (s.relacjeMediow[medium] ??= {}); r[id] = ogranicz((r[id] ?? 0) + ile, -100, 100); }
const bliskoscRedakcji = (s: StanGry, m: Swiat['t']['media'][number], id: string): number => (m.pozycje ? 0.9 - s.nastroje.pozycje[id]!.reduce((a, v, o) => a + Math.abs(v - m.pozycje![o]!), 0) / m.pozycje.length / 1.6 : 0);

/** Stosunki z redakcjami same wracają do poziomu, który wynika z poglądów i pracy rzecznika. */
function tydzienRedakcji(w: Swiat, s: StanGry): void {
  for (const m of w.t.media) for (const p of grajace(w, s)) {
    const cel = 30 * bliskoscRedakcji(s, m, p.id) + 60 * (wplywZarzadu(s, p, 'rzecznik') - 1) + 4 * p.zaplecze.prasa;
    zmienRedakcje(s, m.id, p.id, 0.06 * (cel - stosunekRedakcji(s, m.id, p.id)));
  }
}
/** Serwisy informacyjne: to, co naprawdę zdarzyło się w tym tygodniu, w ujęciu każdej redakcji. */
function serwisy(w: Swiat, s: StanGry): void {
  const byly = new Set(s.wiadomosci.map((x) => x.tekst));
  const waga = (k: Wpis): number => (k.wazne ? 2 : 0) + (k.partia === s.gracz ? 1.2 : 0) + ({ wybory: 1.5, rzad: 1, parlament: 0.6, wydarzenie: 1, partie: 0.8 } as Partial<Record<Wpis['rodzaj'], number>>)[k.rodzaj]!;
  const swieze = s.kronika.slice(-160).filter((k) => k.tydzien >= s.tydzien - 1 && k.rodzaj in { wybory: 1, rzad: 1, parlament: 1, wydarzenie: 1, partie: 1 } && !byly.has(k.tekst)).sort((a, b) => waga(b) - waga(a)).slice(0, 7);
  const n = w.t.naglowki;
  s.wiadomosci = swieze.map((k) => ({ tekst: k.tekst, rodzaj: k.rodzaj, ...(k.partia ? { partia: k.partia } : {}), ujecia: [] }));
  if (!s.wiadomosci.length) return;
  for (const m of w.t.media) {
    const los = strumien(s.ziarno, `serwis/${s.tydzien}/${m.id}`);
    const [a, b] = [los.calkowita(Math.min(3, s.wiadomosci.length)), los.calkowita(s.wiadomosci.length)];
    for (const i of new Set([a, b])) {
      const x = s.wiadomosci[i]!;
      const p = x.partia ? s.partie.find((q) => q.id === x.partia && q.wycofana === undefined) : undefined;
      const t = p && s.nastroje.pozycje[p.id] ? stosunekRedakcji(s, m.id, p.id) / 45 + bliskoscRedakcji(s, m, p.id) + 0.9 * (los.ulamek() - 0.5) : 0;
      const ton = t > 0.4 ? 1 : t < -0.4 ? -1 : 0;
      const z = n[ton > 0 ? 'ujeciePrzychylne' : ton < 0 ? 'ujecieKrytyczne' : 'ujecieNeutralne'];
      x.ujecia.push({ medium: m.id, ton, pasek: n.pasek[los.calkowita(n.pasek.length)]!, komentarz: z[los.calkowita(z.length)]! });
      if (p && ton) pchnij(s, p.id, 2.5 * m.zasieg * ton, `Media: ${m.nazwa}`);
    }
  }
  s.wiadomosci = s.wiadomosci.filter((x) => x.ujecia.length);
}

/** Co robi z redakcjami rzecznik, a co tylko lider. Briefingi, wyłączności i sprostowania są w rękach biura prasowego: gracz wybiera osobę i linię, a resztę czyta w raporcie. */
export const LINIE_RZECZNIKA: readonly { id: LiniaRzecznika; nazwa: string; opis: string }[] = [
  { id: 'otwarta', nazwa: 'Otwarte drzwi', opis: 'Częste briefingi i odpowiedzi na każde pytanie. Stosunki z redakcjami powoli się poprawiają.' },
  { id: 'bojowa', nazwa: 'Ostro i pierwsi', opis: 'Tematy na wyłączność i żądania sprostowań po każdym ataku. Więcej rozgłosu, więcej wrogów.' },
  { id: 'ostrozna', nazwa: 'Mało i na temat', opis: 'Rzadsze wystąpienia, prawie żadnych wpadek. Dobre, gdy partia ma kłopoty.' },
];
const RYTM: Record<LiniaRzecznika, { briefing: number; wylacznosc: number; sprostowanie: number; ryzyko: number }> = {
  otwarta: { briefing: 3, wylacznosc: 9, sprostowanie: 0.25, ryzyko: 1 }, bojowa: { briefing: 6, wylacznosc: 5, sprostowanie: 0.7, ryzyko: 1.5 }, ostrozna: { briefing: 7, wylacznosc: 12, sprostowanie: 0.12, ryzyko: 0.35 },
};
const ODSTEP_ROZMOWY = 2;
export function przeszkodaRozmowy(s: StanGry): string | null {
  const ja = partia(s, s.gracz);
  if (ja.dni < 1) return 'Lider nie ma w tej turze czasu.';
  const zostalo = ODSTEP_ROZMOWY - (s.tydzien - (ja.ostatnio['media/rozmowa'] ?? -99));
  return zostalo > 0 ? `Można powtórzyć za ${zostalo} tyg.` : null;
}
/** Rozmowa lidera z naczelnym: jedyny ruch, którego rzecznik nie załatwi sam. */
export function rozmowaZNaczelnym(w: Swiat, s: StanGry, medium: string): Odpowiedz {
  const m = w.t.media.find((x) => x.id === medium);
  if (!m) return { ok: false, powod: 'Wybierz redakcję.' };
  const nie = przeszkodaRozmowy(s);
  if (nie) return { ok: false, powod: nie };
  const ja = partia(s, s.gracz);
  ja.dni -= 1; ja.ostatnio['media/rozmowa'] = s.tydzien;
  zmienRedakcje(s, m.id, ja.id, (22 * (0.5 * ja.lider.cechy.medialnosc + 0.5 * ja.lider.cechy.charyzma)) / 60);
  return { ok: true, opis: `${m.nazwa}: godzina rozmowy bez kamer. Teraz znają nas nie tylko z cytatów.` };
}
export function liniaRzecznika(s: StanGry, linia: LiniaRzecznika): Odpowiedz {
  const x = LINIE_RZECZNIKA.find((l) => l.id === linia);
  if (!x) return { ok: false, powod: 'Nie ma takiej linii.' };
  biuroPrasowe(s).linia = linia;
  return { ok: true, opis: `Biuro prasowe pracuje od dziś według zasady: ${x.nazwa.toLowerCase()}.` };
}
const biuroPrasowe = (s: StanGry): NonNullable<StanGry['rzecznicy']> => (s.rzecznicy ??= { linia: 'otwarta', raport: [] });
const liniaPartii = (s: StanGry, p: Partia): LiniaRzecznika => (p.id === s.gracz ? biuroPrasowe(s).linia : p.styl === 'ofensywny' || p.styl === 'radykalny' || p.styl === 'internetowy' ? 'bojowa' : (s.przeplywy.zuzycie[p.id] ?? 0) > 50 ? 'ostrozna' : 'otwarta');
/** Ile miejsca redakcje dają partii: mała musi się bardziej postarać o ten sam rozgłos. */
export const zainteresowanie = (poparcie: number): number => ogranicz(0.3 + 3.5 * poparcie, 0.3, 1);
/** Tydzień biur prasowych wszystkich partii. Udany ruch zależy od osoby na stanowisku. */
export function tydzienRzecznikow(w: Swiat, s: StanGry): void {
  const sr = srednia(w, s);
  for (const p of grajace(w, s)) {
    const linia = liniaPartii(s, p);
    const r = RYTM[linia];
    const praca = wplywZarzadu(s, p, 'rzecznik');
    const rozglos = zainteresowanie(sr[p.id] ?? 0);
    const los = strumien(s.ziarno, `rzecznik/${s.tydzien}/${p.id}`);
    const dawno = (co: string, odstep: number): boolean => s.tydzien - (p.ostatnio[`media/${co}`] ?? -Math.round(odstep * los.ulamek())) >= odstep;
    const zapiszRuch = (co: WpisRzecznika['co'], udane: boolean, opis: string, medium?: string): void => {
      p.ostatnio[`media/${co}`] = s.tydzien;
      if (p.id === s.gracz) { const b = biuroPrasowe(s); b.raport = [...b.raport, { tydzien: s.tydzien, data: s.data, co, udane, opis, ...(medium ? { medium } : {}) }].slice(-24); }
    };
    const atak = s.media.naglowki.find((n) => n.partia === p.id && n.ton < 0);
    if (atak && dawno('sprostowanie', 3) && los.ulamek() < r.sprostowanie) {
      const m = znajdz(w.t.media, atak.medium, 'redakcja');
      const racja = los.ulamek() < 0.5 * praca + 0.05;
      zmienRedakcje(s, m.id, p.id, racja ? -3 : -9); pchnij(s, p.id, racja ? 4 : -2.5, racja ? 'Wygrane sprostowanie' : 'Awantura o sprostowanie'); zmienOcene(s, p.id, 'wiarygodnosc', racja ? 0.9 : -0.6);
      zapiszRuch('sprostowanie', racja, racja ? `${m.nazwa} przyznaje się do błędu na antenie.` : `${m.nazwa} podtrzymuje każde słowo i czyta je jeszcze raz.`, m.id);
    } else if (dawno('wylacznosc', r.wylacznosc)) {
      // Temat dostaje redakcja, w której przyniesie najwięcej: duża i niewroga
      const m = [...w.t.media].map((x) => [x.zasieg * (1.2 + stosunekRedakcji(s, x.id, p.id) / 100) * (0.5 + los.ulamek()), x] as const).sort((a, b) => b[0] - a[0])[0]![1];
      const udane = los.ulamek() > 0.16 * r.ryzyko / praca;
      for (const x of w.t.media) zmienRedakcje(s, x.id, p.id, x === m ? 12 * praca : -1.5);
      pchnij(s, p.id, udane ? (2 + 8 * m.zasieg) * praca * rozglos : -2, udane ? `Na wyłączność: ${m.nazwa}` : 'Temat obrócił się przeciw nam');
      if (udane) p.znajomosc = ogranicz(p.znajomosc + 3 * m.zasieg * (1 - p.znajomosc / 100), 0, 100);
      zapiszRuch('wylacznosc', udane, udane ? `${m.nazwa} otwiera nim wydanie. Konkurencja dzwoni z pretensjami.` : `${m.nazwa} sprawdza temat i znajduje w nim co innego, niż chcieliśmy.`, m.id);
    } else if (dawno('briefing', r.briefing)) {
      const udane = los.ulamek() > 0.12 * r.ryzyko / praca;
      for (const x of w.t.media) zmienRedakcje(s, x.id, p.id, udane ? 4 * praca : 1);
      pchnij(s, p.id, udane ? 1.4 * praca * rozglos : -2, udane ? 'Briefing prasowy' : 'Wpadka rzecznika');
      const byly = s.rzecznicy?.raport.slice(-5).map((x) => x.opis) ?? [];
      const l = (udane ? BRIEFING : WPADKA).filter((x) => !byly.includes(x));
      zapiszRuch('briefing', udane, l[los.calkowita(l.length)]!);
    }
  }
}
const BRIEFING = ['Dziennikarze dostali odpowiedzi i drożdżówki. Jedno i drugie zapamiętają.', 'Czterdzieści minut pytań i ani jednej wpadki.', 'Najtrudniejsze pytanie dotyczyło pogody. Dobry dzień.', 'Wszystkie stacje cytują to samo zdanie. O to chodziło.', 'Sala pełna, prąd był, mikrofony działały.', 'Pytanie z pułapką wróciło do pytającego.', 'Trzy zdania, trzy fakty, koniec. Redakcje w szoku.', 'Sprostowano plotkę, zanim ktoś zdążył ją wydrukować.', 'Był wykres. Wszyscy go zrozumieli.'];
const WPADKA = ['Pomylone liczby poszły na żywo. Sprostowanie przeczytało sto osób.', 'Na pytanie o program padła odpowiedź o pogodzie.', 'Mikrofon działał też po briefingu.', 'Rzecznik i lider powiedzieli dwie różne rzeczy w dwóch różnych stacjach.', 'Konferencja zaczęła się bez rzecznika. I tak się skończyła.', 'Zamiast oświadczenia odczytano listę zakupów.'];
export const widokMediow = (w: Swiat, s: StanGry) => {
  const ja = partia(s, s.gracz);
  return {
    relacje: Object.fromEntries(w.t.media.map((m) => [m.id, Math.round(stosunekRedakcji(s, m.id, s.gracz))])), rozmowa: przeszkodaRozmowy(s),
    rzecznik: { linia: s.rzecznicy?.linia ?? 'otwarta', linie: LINIE_RZECZNIKA, osoba: ((o) => (o ? { id: o.id, nazwa: nazwaOsoby(o) } : null))(s.osoby.find((o) => o.id === ja.zarzad['rzecznik'])), praca: Math.round(100 * wplywZarzadu(s, ja, 'rzecznik')), raport: [...(s.rzecznicy?.raport ?? [])].reverse() },
  };
};

export function tydzienMediow(w: Swiat, s: StanGry, poziomyPrzed: Readonly<Record<string, number>>): void {
  const sp = s.spoleczenstwo;
  const sr = srednia(w, s);
  const partie = grajace(w, s);
  tydzienRedakcji(w, s);
  serwisy(w, s);
  const naglowki: Naglowek[] = [];
  const licznik = new Map<string, number>();
  for (const m of w.t.media) {
    const los = strumien(s.ziarno, `media/${s.tydzien}/${m.id}`);
    // Temat: to, czym żyją ludzie, z przypadkiem i zainteresowaniami redakcji
    let [naj, temat] = [-1, w.t.problemy[0]!];
    for (const p of w.t.problemy) {
      const v = sp.problemy[p.id]!.uwaga * (0.6 + 0.8 * los.ulamek());
      if (v > naj) [naj, temat] = [v, p];
    }
    licznik.set(temat.id, (licznik.get(temat.id) ?? 0) + m.zasieg);
    const x = sp.problemy[temat.id]!;
    x.uwaga = ogranicz(x.uwaga + 3 * m.zasieg * (1 - x.uwaga / 100), 0, 100);
    const zmiana = x.poziom - (poziomyPrzed[temat.id] ?? x.poziom);
    const szablony = w.t.naglowki[zmiana > 0.6 ? 'problemGorzej' : zmiana < -0.6 ? 'problemLepiej' : 'problemStoi'];
    naglowki.push({ medium: m.id, tekst: szablony[los.calkowita(szablony.length)]!.replaceAll('{problem}', temat.nazwa), ton: zmiana > 0.6 ? -1 : zmiana < -0.6 ? 1 : 0, problem: temat.id });

    // Bohater: im większa partia i im głośniejszy tydzień, tym częściej się o niej pisze
    const wagi = partie.map((p) => Math.sqrt((sr[p.id] ?? 0) + 0.002) + 0.35 * Math.abs(s.rozglos[p.id] ?? 0));
    let r = los.ulamek() * wagi.reduce((a, b) => a + b, 0);
    const p = partie[Math.max(0, wagi.findIndex((v) => (r -= v) < 0))]!;
    const poz = s.nastroje.pozycje[p.id]!;
    const bliskosc = m.pozycje ? 0.9 - poz.reduce((a, v, o) => a + Math.abs(v - m.pozycje![o]!), 0) / poz.length / 1.6 : 0;
    const wieczor = 1.4 * (los.ulamek() - 0.5);
    const ton = ogranicz(0.6 * stosunekRedakcji(s, m.id, p.id) / 100 + 0.55 * bliskosc + 0.55 * (s.rozglos[p.id] ?? 0) + wieczor, -1.5, 1.5);
    const znak = ton > 0.45 ? 1 : ton < -0.45 ? -1 : 0;
    const zdania = w.t.naglowki[znak > 0 ? 'partiaDobrze' : znak < 0 ? 'partiaZle' : 'partiaNeutralnie'];
    naglowki.push({ medium: m.id, ton: znak, partia: p.id, tekst: zdania[los.calkowita(zdania.length)]!.replaceAll('{partia}', p.nazwa).replaceAll('{lider}', nazwaOsoby(p.lider)) });
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Media: ${m.nazwa}`, partia: p.id, sila: w.t.parametry.mediaSila * m.zasieg * ton }, m.wiek);
    pchnij(s, p.id, 7 * m.zasieg * ton, `Media: ${m.nazwa}`);
    p.znajomosc = ogranicz(p.znajomosc + 3 * m.zasieg * (1 - p.znajomosc / 100), 0, 100);
  }
  const temat = [...licznik].sort((a, b) => b[1] - a[1])[0]![0];
  s.media = { temat, naglowki };
  s.rozglos = {};
}
