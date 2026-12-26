/** Media wybierają temat tygodnia i bohaterów. Każda redakcja ma własną widownię i linię, a reguła jest wspólna dla wszystkich partii. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { dodajWplyw, zmienOcene } from './skutki.ts';
import { wplywZarzadu } from './zarzad.ts';
import { pchnij } from './rozped.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, type Naglowek, type StanGry, type Swiat, type Wpis } from './stan.ts';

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

export type RuchMedialny = 'briefing' | 'wylacznosc' | 'rozmowa' | 'sprostowanie';
export const RUCHY_MEDIALNE: readonly { id: RuchMedialny; nazwa: string; opis: string; dni: number; sztab: number; odstep: number; medium: boolean }[] = [
  { id: 'briefing', nazwa: 'Briefing dla wszystkich', opis: 'Kawa, kanapki i odpowiedzi na pytania. Stosunki z każdą redakcją trochę się poprawiają.', dni: 0, sztab: 1, odstep: 2, medium: false },
  { id: 'wylacznosc', nazwa: 'Materiał na wyłączność', opis: 'Jedna redakcja dostaje dobry temat jako pierwsza. Pozostałe to zauważą.', dni: 0, sztab: 1, odstep: 3, medium: true },
  { id: 'rozmowa', nazwa: 'Rozmowa z naczelnym', opis: 'Lider jedzie do redakcji bez kamer. Najpewniejszy sposób na lepsze stosunki.', dni: 1, sztab: 0, odstep: 2, medium: true },
  { id: 'sprostowanie', nazwa: 'Żądanie sprostowania', opis: 'Tylko po krytycznym tekście o nas. Racja po naszej stronie pomaga, awantura szkodzi.', dni: 0, sztab: 1, odstep: 2, medium: true },
];
export function przeszkodaRuchu(s: StanGry, id: RuchMedialny, medium?: string): string | null {
  const r = RUCHY_MEDIALNE.find((x) => x.id === id);
  const ja = partia(s, s.gracz);
  if (!r) return 'Nie ma takiej możliwości.';
  if (ja.dni < r.dni) return 'Lider nie ma w tym tygodniu czasu.';
  if (ja.sztab < r.sztab) return 'Sztab nie ma już wolnych rąk w tym tygodniu.';
  const zostalo = r.odstep - (s.tydzien - (ja.ostatnio[`media/${id}`] ?? -99));
  if (zostalo > 0) return `Można powtórzyć za ${zostalo} tyg.`;
  if (id === 'sprostowanie' && medium && !s.media.naglowki.some((n) => n.medium === medium && n.partia === ja.id && n.ton < 0) && !s.wiadomosci.some((x) => x.partia === ja.id && x.ujecia.some((u) => u.medium === medium && u.ton < 0))) return 'Ta redakcja nie skrytykowała nas w tym tygodniu.';
  return null;
}
export function ruchMedialny(w: Swiat, s: StanGry, id: RuchMedialny, medium?: string): Odpowiedz {
  const r = RUCHY_MEDIALNE.find((x) => x.id === id);
  const m = w.t.media.find((x) => x.id === medium);
  if (r?.medium && !m) return { ok: false, powod: 'Wybierz redakcję.' };
  const nie = przeszkodaRuchu(s, id, medium);
  if (nie) return { ok: false, powod: nie };
  const ja = partia(s, s.gracz);
  ja.dni -= r!.dni; ja.sztab -= r!.sztab; ja.ostatnio[`media/${id}`] = s.tydzien;
  const los = strumien(s.ziarno, `ruch/${s.tydzien}/${s.dzien}/${id}/${medium ?? ''}`).ulamek();
  const kto = (0.5 * ja.lider.cechy.medialnosc + 0.5 * ja.lider.cechy.charyzma) / 60 * wplywZarzadu(s, ja, 'rzecznik');
  const poznaj = (x: number): void => { ja.znajomosc = ogranicz(ja.znajomosc + x * (1 - ja.znajomosc / 100), 0, 100); };
  switch (id) {
    case 'briefing': for (const x of w.t.media) zmienRedakcje(s, x.id, ja.id, 5 * kto); pchnij(s, ja.id, 2 * kto, 'Briefing prasowy'); return { ok: true, opis: 'Dziennikarze dostali odpowiedzi i drożdżówki. Jedno i drugie zapamiętają.' };
    case 'wylacznosc':
      for (const x of w.t.media) zmienRedakcje(s, x.id, ja.id, x === m ? 18 * kto : -2.5);
      pchnij(s, ja.id, (4 + 14 * m!.zasieg) * kto * (stosunekRedakcji(s, m!.id, ja.id) > -25 ? 1 : 0.3), `Na wyłączność: ${m!.nazwa}`); poznaj(6 * m!.zasieg);
      return { ok: true, opis: `${m!.nazwa} otwiera nim wydanie. Konkurencja dzwoni z pretensjami.` };
    case 'rozmowa': zmienRedakcje(s, m!.id, ja.id, 22 * kto); return { ok: true, opis: `${m!.nazwa}: godzina rozmowy bez kamer. Teraz znają nas nie tylko z cytatów.` };
    case 'sprostowanie': {
      const racja = los < 0.4 + ja.lider.cechy.kompetencje / 250;
      zmienRedakcje(s, m!.id, ja.id, racja ? -4 : -12); pchnij(s, ja.id, racja ? 5 : -3, racja ? 'Wygrane sprostowanie' : 'Awantura o sprostowanie'); zmienOcene(s, ja.id, 'wiarygodnosc', racja ? 1.2 : -0.8);
      return { ok: true, opis: racja ? `${m!.nazwa} przyznaje się do błędu na antenie.` : `${m!.nazwa} podtrzymuje każde słowo i czyta je jeszcze raz.` };
    }
  }
}
export const widokMediow = (w: Swiat, s: StanGry) => ({
  relacje: Object.fromEntries(w.t.media.map((m) => [m.id, Math.round(stosunekRedakcji(s, m.id, s.gracz))])),
  ruchy: RUCHY_MEDIALNE.map((r) => ({ ...r, przeszkoda: przeszkodaRuchu(s, r.id) })),
  sprostowania: w.t.media.filter((m) => przeszkodaRuchu(s, 'sprostowanie', m.id) === null).map((m) => m.id),
});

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
