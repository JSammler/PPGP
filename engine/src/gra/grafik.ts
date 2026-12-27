/**
 * Grafik lidera, jego forma i cel kwartału.
 * Tydzień lidera to sześć bloków. Raz ułożony grafik działa w każdym tygodniu, więc gracz nie musi co turę rozdzielać dni: te zostają na sprawy wyjątkowe.
 * Liderzy partii komputera mają grafik według stylu i tak samo się męczą.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { zainteresowanie } from './media.ts';
import { pchnij } from './rozped.ts';
import { faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, wielkoscStruktur, zapisz, type BlokCzasu, type CelKwartalu, type Grafik, type Partia, type Sprawa, type StanGry, type Swiat } from './stan.ts';

export const BLOKOW = 6;
export const BLOKI: readonly { id: BlokCzasu; nazwa: string; opis: string }[] = [
  { id: 'teren', nazwa: 'Trasa po kraju', opis: 'Objazdy i spotkania. Rosną struktury i rozpoznawalność.' },
  { id: 'media', nazwa: 'Studia i wywiady', opis: 'Lider częściej na antenie. Rośnie rozpęd, zwłaszcza u kogoś medialnego.' },
  { id: 'izba', nazwa: 'Izba i klub', opis: 'Posłowie widzą szefa częściej niż raz w roku. Rośnie ich lojalność.' },
  { id: 'partia', nazwa: 'Sprawy partii', opis: 'Rozmowy z frakcjami, szkolenia, werbunek. Rośnie zgoda.' },
  { id: 'gminy', nazwa: 'Miasta i gminy', opis: 'Wizyty u naszych prezydentów i marszałków. Rosną oceny miejsc, którymi rządzimy.' },
  { id: 'europa', nazwa: 'Bruksela', opis: 'Kolacje i sojusze. Rośnie wpływ w Unii, za który są dotacje i stanowiska.' },
  { id: 'zbiorki', nazwa: 'Spotkania z darczyńcami', opis: 'Mniej wieców, więcej wpłat.' },
  { id: 'odpoczynek', nazwa: 'Odpoczynek', opis: 'Bez niego spada forma: lider popełnia gafy i podejmuje gorsze decyzje.' },
];
const pusty = (x: Partial<Grafik>): Grafik => ({ teren: 0, media: 0, izba: 0, partia: 0, gminy: 0, europa: 0, zbiorki: 0, odpoczynek: 0, ...x });
export const GOTOWE_GRAFIKI: readonly { id: string; nazwa: string; grafik: Grafik }[] = [
  { id: 'rowno', nazwa: 'Po równo', grafik: pusty({ teren: 2, media: 1, izba: 1, partia: 1, odpoczynek: 1 }) },
  { id: 'trasa', nazwa: 'Na trasie', grafik: pusty({ teren: 3, gminy: 1, zbiorki: 1, odpoczynek: 1 }) },
  { id: 'antena', nazwa: 'Na antenie', grafik: pusty({ teren: 1, media: 3, izba: 1, odpoczynek: 1 }) },
  { id: 'porzadki', nazwa: 'Porządki w partii', grafik: pusty({ izba: 1, partia: 3, zbiorki: 1, odpoczynek: 1 }) },
  { id: 'europa', nazwa: 'Miasta i Europa', grafik: pusty({ media: 1, gminy: 2, europa: 2, odpoczynek: 1 }) },
  { id: 'oddech', nazwa: 'Złapać oddech', grafik: pusty({ teren: 1, media: 1, partia: 1, izba: 1, odpoczynek: 2 }) },
];
const STYLE: Record<string, Grafik> = {
  terenowy: pusty({ teren: 3, partia: 1, gminy: 1, odpoczynek: 1 }), internetowy: pusty({ teren: 1, media: 3, partia: 1, odpoczynek: 1 }), ofensywny: pusty({ teren: 2, media: 2, izba: 1, odpoczynek: 1 }),
  radykalny: pusty({ teren: 2, media: 3, odpoczynek: 1 }), wyrachowany: pusty({ teren: 1, media: 1, izba: 1, partia: 1, zbiorki: 1, odpoczynek: 1 }),
};
export const grafikPartii = (s: StanGry, p: Partia): Grafik => {
  if (p.id === s.gracz) return s.grafik ?? GOTOWE_GRAFIKI[0]!.grafik;
  const g = STYLE[p.styl] ?? GOTOWE_GRAFIKI[0]!.grafik;
  // W kampanii nikt nie odpoczywa, a zmęczony lider bierze dwa wolne bloki
  if (faza(s) === 'kampania') return { ...g, teren: g.teren + 1, odpoczynek: 0 };
  return forma(s, p.id) < 45 ? { ...g, teren: Math.max(0, g.teren - 1), odpoczynek: g.teren ? 2 : 1 } : g;
};
export const forma = (s: StanGry, id: string): number => s.forma?.[id] ?? 62;
export function ustawGrafik(s: StanGry, g: Grafik): Odpowiedz {
  const n = pusty(Object.fromEntries(BLOKI.map((b) => [b.id, Math.round(Number(g[b.id]) || 0)])));
  if (Object.values(n).some((x) => x < 0) || Object.values(n).reduce((a, b) => a + b, 0) !== BLOKOW) return { ok: false, powod: `Tydzień lidera ma dokładnie ${BLOKOW} bloków.` };
  s.grafik = n;
  return { ok: true, opis: n.odpoczynek ? 'Asystentka drukuje nowy kalendarz. Będzie obowiązywał w każdym tygodniu.' : 'Kalendarz bez odpoczynku. Asystentka pyta, czy na pewno.' };
}
/** Które działania planu nasila blok w grafiku. */
const DZIALANIA: Partial<Record<string, BlokCzasu>> = { objazd: 'teren', wywiad: 'media', szkolenie: 'partia', werbunek: 'partia', darowizny: 'zbiorki' };
export function mnoznikGrafiku(g: Grafik, akcja: string): number {
  const b = DZIALANIA[akcja];
  if (!b) return 1;
  return b === 'zbiorki' ? 0.8 + 0.6 * g[b] : b === 'teren' ? 0.3 + 0.4 * g[b] : 0.4 + 0.6 * g[b];
}

export function tydzienGrafiku(w: Swiat, s: StanGry): void {
  const stan = (s.forma ??= {});
  const sr = srednia(w, s);
  for (const p of grajace(w, s)) {
    const g = grafikPartii(s, p);
    const [c, id] = [p.lider.cechy, p.id];
    const los = strumien(s.ziarno, `grafik/${s.tydzien}/${id}`);
    const cel = ogranicz(26 + 36 * g.odpoczynek - 0.5 * Math.max(0, p.lider.wiek - 55) + (c.odpornosc - 55) / 3 - (faza(s) === 'kampania' ? 6 : 0), 5, 98);
    stan[id] = ogranicz(forma(s, id) + w.t.parametry.formaTempo * (cel - forma(s, id)), 0, 100);
    const f = stan[id]!;
    const praca = 0.55 + f / 140; // zmęczony lider robi to samo, ale gorzej
    if (g.teren) { for (const v of Object.keys(p.struktury)) p.struktury[v] = ogranicz(p.struktury[v]! + 0.035 * g.teren * praca * (1 - p.struktury[v]! / 100), 0, 100); p.znajomosc = ogranicz(p.znajomosc + 0.1 * g.teren * (1 - p.znajomosc / 100), 0, 100); }
    if (g.media) { pchnij(s, id, 0.45 * g.media * praca * (c.medialnosc / 60) * zainteresowanie(sr[id] ?? 0), 'Lider na antenie'); p.znajomosc = ogranicz(p.znajomosc + 0.12 * g.media * (1 - p.znajomosc / 100), 0, 100); }
    if (g.izba) for (const o of s.osoby) if (o.partia === id && o.izba !== null) o.lojalnosc = Math.min(100, o.lojalnosc + 0.07 * g.izba * praca);
    if (g.partia) for (const x of p.frakcje) x.zadowolenie = ogranicz(x.zadowolenie + 0.16 * g.partia * praca * (c.negocjacje / 60), 0, 100);
    if (g.gminy) for (const j of Object.values(s.samorzad.jednostki)) if (j.szef?.partia === id) j.ocena = ogranicz(j.ocena + 0.12 * g.gminy * praca, 5, 95);
    if (g.europa && s.unia.nasi[id]) s.unia.wplyw[id] = ogranicz((s.unia.wplyw[id] ?? 0) + 0.3 * g.europa * praca, 0, 100);
    if (g.zbiorki) p.kasa += Math.round(g.zbiorki * praca * (9_000 + 260 * Math.sqrt(p.czlonkowie)));
    if (f > 72) zmienOcene(s, id, 'lider', 0.04);
    if (f < 40 && los.ulamek() < 0.1 * (1 - f / 40)) {
      const opis = GAFY[los.calkowita(GAFY.length)]!;
      zmienOcene(s, id, 'lider', -2.2); pchnij(s, id, -5, 'Gafa zmęczonego lidera');
      zapisz(s, 'partie', `${nazwaOsoby(p.lider)}: ${opis}`, id, id === s.gracz);
    }
  }
}
const GAFY = ['pomyłka w nazwie miasta, w którym trwa wiec. Mieszkańcy poprawili chórem.', 'drzemka w pierwszym rzędzie uroczystości. Kamera wytrzymała cztery minuty.', 'na pytanie o plan na kraj pada odpowiedź o planie na weekend.', 'powitanie nie tej delegacji. Tamta też była zaskoczona.', 'zły tekst na prompterze, przeczytany do końca.', 'ostra odpowiedź dla starszej pani na targu. Pani ma już trzy wywiady.'];

// ---------- Cel kwartału ----------

const KWARTAL = 13;
const CELE: readonly { id: CelKwartalu['id']; nazwa: string; miara: (w: Swiat, s: StanGry, p: Partia) => number; cel: (x: number) => number; ma: (x: number, p: Partia) => boolean }[] = [
  { id: 'sondaze', nazwa: 'Wyższe sondaże', miara: (w, s, p) => 100 * (srednia(w, s)[p.id] ?? 0), cel: (x) => x + Math.max(0.5, 0.05 * x), ma: () => true },
  { id: 'czlonkowie', nazwa: 'Więcej członków', miara: (_w, _s, p) => p.czlonkowie, cel: (x) => Math.round((1.06 * x + 60) / 10) * 10, ma: () => true },
  { id: 'struktury', nazwa: 'Silniejsze struktury', miara: (_w, _s, p) => wielkoscStruktur(p), cel: (x) => x + Math.max(0.8, 2.4 * (1 - x / 80)), ma: (x) => x < 75 },
  { id: 'kasa', nazwa: 'Zapas w kasie', miara: (_w, _s, p) => p.kasa, cel: (x) => Math.round((x + 250_000 + 0.05 * Math.max(0, x)) / 50_000) * 50_000, ma: (x) => x < 25_000_000 },
  { id: 'znajomosc', nazwa: 'Większa rozpoznawalność', miara: (_w, _s, p) => p.znajomosc, cel: (x) => x + 0.1 * (100 - x), ma: (x) => x < 88 },
  { id: 'jednosc', nazwa: 'Zgoda w partii', miara: (_w, _s, p) => (p.frakcje.length ? Math.min(...p.frakcje.map((f) => f.zadowolenie)) : 100), cel: (x) => Math.min(70, x + 6), ma: (x) => x < 62 },
];
const wzorCelu = (id: string) => CELE.find((c) => c.id === id)!;
const jednostkaCelu = (id: CelKwartalu['id'], x: number): string => (id === 'kasa' ? `${(x / 1_000_000).toLocaleString('pl-PL', { maximumFractionDigits: 2 })} mln zł` : id === 'czlonkowie' ? Math.round(x).toLocaleString('pl-PL') : id === 'sondaze' ? `${x.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%` : `${x.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} ze 100`);
const nowyCel = (w: Swiat, s: StanGry, p: Partia, id: CelKwartalu['id']): CelKwartalu => { const c = wzorCelu(id); const x = c.miara(w, s, p); return { id, od: s.tydzien, do: s.tydzien + KWARTAL, start: x, cel: c.cel(x) }; };
export function tydzienCelow(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  const cele = (s.cele ??= {});
  for (const p of grajace(w, s)) {
    const c = cele[p.id];
    if (c && s.tydzien >= c.do) {
      const udany = wzorCelu(c.id).miara(w, s, p) >= c.cel;
      delete cele[p.id];
      pchnij(s, p.id, udany ? 7 : -3, udany ? 'Cel kwartału osiągnięty' : 'Cel kwartału chybiony');
      zmienOcene(s, p.id, 'lider', udany ? 1.2 : -0.7);
      for (const f of p.frakcje) f.zadowolenie = ogranicz(f.zadowolenie + (udany ? 3 : -2), 0, 100);
      if (p.id === s.gracz) { s.celeMinione = [...(s.celeMinione ?? []), { id: c.id, data: s.data, udany }].slice(-12); zapisz(s, 'partie', udany ? `Cel kwartału osiągnięty: ${wzorCelu(c.id).nazwa.toLowerCase()}. Zarząd wreszcie klaszcze szczerze.` : `Cel kwartału chybiony: ${wzorCelu(c.id).nazwa.toLowerCase()}. Zarząd ma pytania.`, p.id, true); }
    }
    if (cele[p.id] || faza(s) === 'po' || (s.tydzien + (p.id === s.gracz ? 0 : strumien(s.ziarno, `cel/${p.id}`).calkowita(KWARTAL))) % KWARTAL !== 2) continue;
    const los = strumien(s.ziarno, `cel/${s.tydzien}/${p.id}`);
    const l = CELE.filter((x) => x.ma(x.miara(w, s, p), p)).map((x) => [los.ulamek(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, x]) => x);
    if (p.id !== s.gracz) { if (l[0]) cele[p.id] = nowyCel(w, s, p, l[0].id); continue; }
    dodaj({
      klucz: `cel/${s.tydzien}`, typ: 'cel', tytul: 'Cel na najbliższy kwartał', termin: s.tydzien + 3, domyslna: l[0]!.id, dane: {},
      tekst: 'Zarząd chce wiedzieć, z czego rozliczyć nas za trzy miesiące. Osiągnięty cel daje rozpęd, lepszą ocenę lidera i spokój w partii. Chybiony trochę kosztuje.',
      opcje: l.map((x) => { const c2 = nowyCel(w, s, p, x.id); return { id: x.id, tekst: x.nazwa, opis: `Teraz ${jednostkaCelu(x.id, c2.start)}, cel ${jednostkaCelu(x.id, c2.cel)}.` }; }),
    });
  }
}
export function rozstrzygnijCel(w: Swiat, s: StanGry, opcja: string): Odpowiedz {
  const c = nowyCel(w, s, partia(s, s.gracz), opcja as CelKwartalu['id']);
  (s.cele ??= {})[s.gracz] = c;
  return { ok: true, opis: `Za trzy miesiące ma być: ${wzorCelu(c.id).nazwa.toLowerCase()}, ${jednostkaCelu(c.id, c.cel)}.` };
}
export function widokGrafiku(w: Swiat, s: StanGry) {
  const p = partia(s, s.gracz);
  const c = s.cele?.[p.id];
  const teraz = c ? wzorCelu(c.id).miara(w, s, p) : 0;
  return {
    bloki: BLOKI, blokow: BLOKOW, gotowe: GOTOWE_GRAFIKI, grafik: grafikPartii(s, p), forma: Math.round(forma(s, p.id)), ryzyko: forma(s, p.id) < 40,
    cel: c ? { id: c.id, nazwa: wzorCelu(c.id).nazwa, start: jednostkaCelu(c.id, c.start), teraz: jednostkaCelu(c.id, teraz), cel: jednostkaCelu(c.id, c.cel), postep: Math.round(100 * ogranicz((teraz - c.start) / Math.max(1e-9, c.cel - c.start), 0, 1)), tygodni: Math.max(0, c.do - s.tydzien) } : null,
    minione: [...(s.celeMinione ?? [])].reverse().map((x) => ({ ...x, nazwa: wzorCelu(x.id).nazwa })),
  };
}
