/** Debaty przedwyborcze: kto zaprasza, kto staje przy mównicy, jak się przygotuje i jak wypadnie w kolejnych rundach. */
import { dodajDni } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { osoba } from './osoby.ts';
import { dniDoWyborow, dodajWplyw, faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Debata, type Polityk, type Sprawa, type StanGry, type Swiat, type TaktykaDebaty } from './stan.ts';

export const TAKTYKI: readonly { id: TaktykaDebaty; nazwa: string; opis: string }[] = [
  { id: 'rzeczowa', nazwa: 'Fakty i liczby', opis: 'Wygrywa się kompetencjami. Bez nich brzmi jak wykład.' },
  { id: 'ofensywna', nazwa: 'Atakować rywali', opis: 'Duże zwycięstwo albo duża wpadka. Liczą się charyzma i odporność.' },
  { id: 'spokojna', nazwa: 'Spokój i uśmiech', opis: 'Małe ryzyko, mały zysk. Dobre dla faworyta.' },
];
const RUNDY = 4;
const MAKS_PRZYGOTOWANIE = 3;
export const najblizszaDebata = (s: StanGry): Debata | undefined => s.debaty.filter((d) => !d.rundy && d.uczestnicy[s.gracz] && !d.uczestnicy[s.gracz]!.nieobecny).sort((a, b) => (a.data < b.data ? -1 : 1))[0];
/** TaktykaDebaty, do której pasują cechy mówcy. */
export function naturalnaTaktyka(o: Polityk): TaktykaDebaty {
  const { kompetencje: k, charyzma: c, odpornosc: q, medialnosc: m } = o.cechy;
  return k >= Math.max(c, m) ? 'rzeczowa' : (c + q) / 2 > m + 2 ? 'ofensywna' : 'spokojna';
}
export function mowcaZastepczy(s: StanGry, id: string): Polityk | undefined {
  return s.osoby.filter((o) => o.partia === id).sort((a, b) => b.cechy.charyzma + b.cechy.medialnosc + b.cechy.kompetencje - a.cechy.charyzma - a.cechy.medialnosc - a.cechy.kompetencje)[0];
}

function kalendarz(w: Swiat, s: StanGry): void {
  if (s.debaty.some((d) => d.id.endsWith(s.wybory.data!))) return;
  const los = strumien(s.ziarno, `debaty/${s.wybory.data}`);
  s.debaty = [...s.debaty.slice(-4), ...w.t.debaty.lista.map((d) => ({ id: `${d.id}/${s.wybory.data!}`, data: dodajDni(s.wybory.data!, -(d.dniPrzed[0] + los.calkowita(d.dniPrzed[1] - d.dniPrzed[0] + 1))), nazwa: d.nazwa, opis: d.opis, rodzaj: d.uczestnicy, ile: d.ile, uczestnicy: {} }))];
}
/** Kogo zaprasza organizator. Nadawca publiczny ma obowiązek wobec komitetów z listami w całym kraju, stacje prywatne wybierają czołówkę sondaży. */
function zaproszeni(w: Swiat, s: StanGry, d: Debata): string[] {
  const sr = srednia(w, s);
  const wgSondazy = grajace(w, s).filter((p) => p.zarejestrowana && !s.wybory.niezarejestrowane.includes(p.id)).map((p) => p.id).sort((a, b) => (sr[b] ?? 0) - (sr[a] ?? 0));
  if (d.rodzaj !== 'listy') return wgSondazy.slice(0, d.ile);
  // Ze wspólnej listy występuje jedna osoba: z najsilniejszej partii
  return s.wybory.komitety.flatMap((k) => { const x = wgSondazy.find((p) => k.czlonkowie.includes(p)); return x ? [x] : []; });
}
/** Sprawdza kalendarz debat. Wołane także w dni kampanii codziennej. */
export function dzienDebat(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  if (faza(s) !== 'kampania') return;
  kalendarz(w, s);
  for (const d of s.debaty) {
    if (d.rundy) continue;
    const zaDni = Math.round((Date.parse(d.data) - Date.parse(s.data)) / 86_400_000);
    if (zaDni < 0 && !Object.keys(d.uczestnicy).length) { d.rundy = []; continue; }
    if (zaDni <= 12 && !Object.keys(d.uczestnicy).length && (d.rodzaj !== 'listy' || s.wybory.komitety.length)) zapros(w, s, d, dodaj);
    if (zaDni <= 0 && Object.keys(d.uczestnicy).length) debata(w, s, d);
  }
}
function zapros(w: Swiat, s: StanGry, d: Debata, dodaj: (x: Sprawa) => void): void {
  for (const id of zaproszeni(w, s, d)) {
    const p = partia(s, id);
    const los = strumien(s.ziarno, `sztab-debaty/${d.id}/${id}`);
    d.uczestnicy[id] = { osoba: p.lider.id, taktyka: naturalnaTaktyka(p.lider), przygotowanie: id === s.gracz ? 0 : 1 + los.calkowita(MAKS_PRZYGOTOWANIE) };
  }
  if (!d.uczestnicy[s.gracz]) { if (d.rodzaj === 'czolowka') zapisz(s, 'wybory', `${d.nazwa}: zaproszono tylko czołówkę sondaży. Waszej partii nie ma na liście.`, s.gracz, true); return; }
  const ja = partia(s, s.gracz);
  const z = mowcaZastepczy(s, ja.id);
  const c = ja.lider.cechy;
  dodaj({
    klucz: `debata/${d.id}`, typ: 'debata', tytul: `${d.nazwa}, ${d.data}`, termin: s.tydzien + 1, domyslna: naturalnaTaktyka(ja.lider), dane: { debata: d.id, zastepca: z?.id ?? '' },
    tekst: `${d.opis} Rywale: ${Object.keys(d.uczestnicy).filter((x) => x !== ja.id).map((x) => partia(s, x).skrot).join(', ')}. ${nazwaOsoby(ja.lider)}: charyzma ${Math.round(c.charyzma)}, kompetencje ${Math.round(c.kompetencje)}, medialność ${Math.round(c.medialnosc)}, odporność ${Math.round(c.odpornosc)}.`,
    opcje: [
      ...TAKTYKI.map((t) => ({ id: t.id, tekst: t.nazwa, opis: t.opis })),
      ...(z ? [{ id: 'zastepca', tekst: `Wysłać kogoś innego: ${nazwaOsoby(z)}`, opis: `Charyzma ${Math.round(z.cechy.charyzma)}, kompetencje ${Math.round(z.cechy.kompetencje)}. Rywale powiedzą, że lider się boi.` }] : []),
      { id: 'nie', tekst: 'Nie przychodzić', opis: 'Zostanie puste miejsce i ujęcie na wszystkich portalach.' },
    ],
  });
}
export function rozstrzygnijDebate(s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const d = s.debaty.find((y) => y.id === x.dane['debata']);
  const u = d?.uczestnicy[s.gracz];
  if (!d || !u) return { ok: false, powod: 'Ta debata już się odbyła.' };
  if (opcja === 'nie') { u.nieobecny = true; return { ok: true, opis: 'Sztab odwołuje udział. Organizator zostawia wolną mównicę.' }; }
  if (opcja === 'zastepca') { const z = osoba(s, x.dane['zastepca'] as string); if (!z) return { ok: false, powod: 'Tej osoby nie ma już w partii.' }; u.osoba = z.o.id; u.taktyka = naturalnaTaktyka(z.o); return { ok: true, opis: `Partię reprezentuje ${nazwaOsoby(z.o)}.` }; }
  u.taktyka = opcja as TaktykaDebaty;
  return { ok: true, opis: 'Sztab układa pytania i odpowiedzi. Dzień próby pomoże jeszcze bardziej.' };
}
/** Dzień lidera przeznaczony na próbną debatę. */
export function przygotujDebate(s: StanGry, id: string): Odpowiedz {
  const d = s.debaty.filter((x) => !x.rundy && x.uczestnicy[id] && !x.uczestnicy[id]!.nieobecny).sort((a, b) => (a.data < b.data ? -1 : 1))[0];
  const p = partia(s, id);
  if (!d) return { ok: false, powod: 'Nie macie zaplanowanej debaty.' };
  const u = d.uczestnicy[id]!;
  if (u.przygotowanie >= MAKS_PRZYGOTOWANIE) return { ok: false, powod: 'Kolejna próba już nic nie da.' };
  if (p.dni < 1) return { ok: false, powod: 'Próba wymaga jednego dnia lidera.' };
  p.dni -= 1;
  u.przygotowanie += 1;
  return { ok: true, opis: `Próba przed debatą: ${u.przygotowanie} z ${MAKS_PRZYGOTOWANIE}. ${u.przygotowanie === 1 ? 'Pierwsze odpowiedzi były za długie.' : 'Jest coraz lepiej.'}` };
}

function debata(w: Swiat, s: StanGry, d: Debata): void {
  const obecni = Object.entries(d.uczestnicy).filter(([id, u]) => partia(s, id).wycofana === undefined && !u.nieobecny);
  const los = strumien(s.ziarno, `przebieg/${d.id}`);
  const ludzie = Object.fromEntries(obecni.map(([id, u]) => [id, osoba(s, u.osoba)?.o ?? partia(s, id).lider]));
  const forma = Object.fromEntries(obecni.map(([id, u]) => {
    const { charyzma: c, kompetencje: k, medialnosc: m, odpornosc: q } = ludzie[id]!.cechy;
    const baza = u.taktyka === 'rzeczowa' ? 0.15 * c + 0.5 * k + 0.2 * m + 0.15 * q : u.taktyka === 'ofensywna' ? 0.42 * c + 0.1 * k + 0.2 * m + 0.28 * q : 0.25 * c + 0.2 * k + 0.4 * m + 0.15 * q;
    return [id, baza + 3.2 * u.przygotowanie + 5 * normalna(los)];
  }));
  const tematy = [...w.t.problemy].sort((a, b) => s.spoleczenstwo.problemy[b.id]!.uwaga - s.spoleczenstwo.problemy[a.id]!.uwaga).slice(0, RUNDY - 1);
  const rundy: NonNullable<Debata['rundy']> = [];
  const suma: Record<string, number> = Object.fromEntries(obecni.map(([id]) => [id, 0]));
  for (let i = 0; i < RUNDY; i++) {
    const problem = tematy[i];
    const stan = problem ? s.spoleczenstwo.problemy[problem.id]!.poziom : 0;
    const x = Object.fromEntries(obecni.map(([id, u]) => {
      const rozrzut = u.taktyka === 'ofensywna' ? 11 : u.taktyka === 'rzeczowa' ? 7 : 4.5;
      // Rządzący tłumaczą się z problemu, a ostatnia runda premiuje atak
      const obrona = problem && s.rzad.udzial[id] ? -0.12 * (stan - 40) * problem.winaRzadu * s.rzad.udzial[id]! : 0;
      const atak = !problem ? (u.taktyka === 'ofensywna' ? 4 : u.taktyka === 'spokojna' ? -2 : 0) : 0;
      return [id, ogranicz((forma[id]! + obrona + atak + rozrzut * normalna(los) - 25) / 7, 1, 10)];
    }));
    for (const [id, v] of Object.entries(x)) suma[id]! += v;
    const kolej = Object.entries(x).sort((a, b) => b[1] - a[1]);
    const [naj, ost] = [kolej[0], kolej.at(-1)];
    const wzory = w.t.debaty.komentarze[!problem ? 'pytania' : kolej.length > 1 && naj![1] - ost![1] > 3 ? 'przewaga' : 'remis'];
    const wstaw = (t: string): string => t.replaceAll('{najlepszy}', naj ? nazwaOsoby(ludzie[naj[0]]!) : '').replaceAll('{najslabszy}', ost ? nazwaOsoby(ludzie[ost[0]]!) : '');
    rundy.push({ temat: problem?.nazwa ?? 'Pytania od rywali', problem: problem?.id ?? null, oceny: Object.fromEntries(Object.entries(x).map(([id, v]) => [id, Math.round(10 * v) / 10])), komentarz: wstaw(wzory[los.calkowita(wzory.length)]!) });
  }
  d.rundy = rundy;
  d.noty = Object.fromEntries(Object.entries(suma).map(([id, v]) => [id, Math.round((10 * v) / RUNDY) / 10]));
  const noty = Object.values(d.noty);
  const sr = noty.reduce((a, b) => a + b, 0) / Math.max(1, noty.length);
  const zasieg = d.rodzaj === 'listy' ? 1 : 0.8;
  for (const [id, x] of Object.entries(d.noty)) {
    const zastepca = d.uczestnicy[id]!.osoba !== partia(s, id).lider.id;
    const roznica = ogranicz((x - sr) * 0.045, -0.12, 0.12) * zasieg * (zastepca ? 0.6 : 1);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: d.nazwa, partia: id, sila: roznica });
    if (!zastepca) zmienOcene(s, id, 'lider', ogranicz((x - sr) * 0.7, -2.5, 2.5));
    const p = partia(s, id);
    p.znajomosc = ogranicz(p.znajomosc + 12 * zasieg * (1 - p.znajomosc / 100), 0, 100);
    s.rozglos[id] = (s.rozglos[id] ?? 0) + ogranicz((x - sr) / 1.5, -1.5, 1.5);
  }
  for (const [id, u] of Object.entries(d.uczestnicy)) if (u.nieobecny) { dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `${d.nazwa}: puste miejsce`, partia: id, sila: -0.05 }); zmienOcene(s, id, 'lider', -1.5); s.rozglos[id] = (s.rozglos[id] ?? 0) - 1; }
  const kolej = Object.entries(d.noty).sort((a, b) => b[1] - a[1]);
  if (kolej.length < 2) return;
  const moje = kolej.findIndex(([id]) => id === s.gracz);
  zapisz(s, 'wybory', `${d.nazwa}. Najwyższe noty: ${nazwaOsoby(ludzie[kolej[0]![0]]!)} (${partia(s, kolej[0]![0]).skrot}), najniższe: ${nazwaOsoby(ludzie[kolej.at(-1)![0]]!)} (${partia(s, kolej.at(-1)![0]).skrot}).${moje >= 0 ? ` Wasze miejsce: ${moje + 1} z ${kolej.length}.` : ''}`, undefined, true);
}
/** Sztab sam robi próby, gdy lider ma wolny czas. */
export function probyDebaty(s: StanGry): void { if (s.plan.lider && najblizszaDebata(s)?.uczestnicy[s.gracz]!.przygotowanie !== undefined && najblizszaDebata(s)!.uczestnicy[s.gracz]!.przygotowanie < 2 && dniDoWyborow(s) < 60) przygotujDebate(s, s.gracz); }
export const debataPoId = (s: StanGry, id: string): Debata => znajdz(s.debaty, id, 'debata');
