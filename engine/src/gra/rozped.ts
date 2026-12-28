/**
 * Rozpęd: dobra i zła passa partii, nagłe wybicia, zapaści i mody na idee. Te same zasady dla wszystkich partii.
 * Impet szybko rośnie i szybko gaśnie. Utrzymany powoli zamienia się w stały elektorat (`baza`), a ile z niego zostanie, zależy od struktur.
 * Siły dobrano do ruchliwości prawdziwych sondaży z lat 1997-2026 (data/processed/polityka/sondaze_miesieczne.csv, npm run realizm).
 */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { faza, zmienOcene, zmienOpinie } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, wielkoscStruktur, zapisz, znajdz, type Boom, type Partia, type RozpedPartii, type Sprawa, type StanGry, type Swiat } from './stan.ts';

const MAKS_WYBIC = 2;
const PRZERWA = 52;

export const rozpedPartii = (s: StanGry, id: string): RozpedPartii => (s.rozped[id] ??= { impet: 0, baza: 0, zrodla: [] });

/** Pchnięcie passy w górę albo w dół. Im dalej od zera, tym trudniej pójść jeszcze dalej. */
export function pchnij(s: StanGry, id: string, ile: number, opis?: string): void {
  if (!ile) return;
  const r = rozpedPartii(s, id);
  const x = ile * (ile * r.impet > 0 ? 1 - Math.abs(r.impet) / 160 : 1);
  r.impet = ogranicz(r.impet + x, -100, 100);
  if (!opis || Math.abs(x) < 0.4) return;
  const jest = r.zrodla.find((z) => z.opis === opis && z.tydzien === s.tydzien);
  if (jest) jest.ile += x; else r.zrodla.push({ opis, ile: x, tydzien: s.tydzien });
  if (r.zrodla.length > 14) r.zrodla.splice(0, r.zrodla.length - 14);
}

/** Mała partia rośnie albo znika w kilka miesięcy, duża ma wiernych wyborców. Kształt z ruchliwości prawdziwych sondaży. */
const wrazliwosc = (w: Swiat, u: number): number => w.t.parametry.wrazliwoscDuzych + w.t.parametry.wrazliwoscMalych * Math.exp(-u / 0.14);
/** Skutek dla poparcia w logarytmie szans. */
export function skutekRozpedu(w: Swiat, s: StanGry, id: string, u: number): number {
  const r = s.rozped[id];
  // Wierni wyborcy dużej partii nie znikają w jednej złej passie: liczy się poparcie z ostatniego roku, inaczej spadek sam by się napędzał
  const rok = s.historia.slice(-52).flatMap((h) => h.sondaze[id] ?? []);
  const zwykle = Math.max(u, rok.reduce((a, b) => a + b, 0) / Math.max(1, rok.length));
  const sila = r ? (w.t.parametry.rozpedSila * r.impet) / 100 + r.baza : 0;
  // Dopóki duża partia nie zużyje zaufania, zła passa zabiera jej tylko najmniej przywiązanych
  const wiernosc = sila < 0 ? 0.6 * (1 - Math.exp(-zwykle / 0.14)) * (1 - Math.min(1, (s.przeplywy.zuzycie[id] ?? 0) / 50)) : 0;
  // Żelazny elektorat zostaje także w najgorszej passie
  const doStracenia = sila < 0 ? Math.max(0, 1 - (s.przeplywy.rdzen?.[id] ?? 0) / Math.max(0.002, zwykle)) : 1;
  return wrazliwosc(w, zwykle) * (1 - wiernosc) * doStracenia * sila;
}

type FazaBoomu = 'zaplon' | 'szczyt' | 'opad';
const fazaBoomu = (b: Boom, tydzien: number): FazaBoomu => (tydzien >= b.szczyt ? 'opad' : tydzien < b.od + 0.4 * (b.szczyt - b.od) ? 'zaplon' : 'szczyt');
const bliskosc = (s: StanGry, os: number, kierunek: number, id: string): number => ogranicz((((s.nastroje.pozycje[id]?.[os] ?? 4) - 4) * kierunek) / 2.2, -1, 1);

const nazwaIdei = (w: Swiat, os: string, kierunek: 1 | -1): string => znajdz(w.t.osie, os, 'oś').fale[kierunek > 0 ? 1 : 0];

function szansaWybicia(w: Swiat, s: StanGry, p: Partia, u: number): number {
  const wielkosc = u < 0.004 ? 0.4 : u < 0.12 ? 1 : u < 0.2 ? 0.45 : 0.12;
  const l = s.nastroje.oceny[p.id]!;
  return w.t.parametry.wybiciaCzestosc * wielkosc * Math.exp(rozpedPartii(s, p.id).impet / 26 + (p.lider.cechy.charyzma - 58) / 45 + l.lider / 45) * (1 + (w.linia(p.linia).antysystem * (s.spoleczenstwo.antysystem - 45)) / 55) * (p.nowa ? 1.25 : 1);
}
const szansaZapasci = (w: Swiat, s: StanGry, p: Partia): number =>
  w.t.parametry.zapasciCzestosc * Math.exp(-rozpedPartii(s, p.id).impet / 30 - (s.nastroje.oceny[p.id]!.lider + s.nastroje.oceny[p.id]!.wiarygodnosc) / 60) * (rozpedPartii(s, p.id).baza > 0.25 ? 1.8 : 1) * (0.1 + (s.przeplywy.zuzycie[p.id] ?? 0) / 14);

export function tydzienRozpedu(w: Swiat, s: StanGry, sprawa: (x: Omit<Sprawa, 'dane'> & { dane?: Sprawa['dane'] }) => void): void {
  const { parametry: par } = w.t;
  const sr = srednia(w, s);
  const partie = grajace(w, s);
  // Uwaga mediów jest ograniczona: liczy się prasa lepsza albo gorsza niż u innych
  const przecietny = partie.reduce((a, p) => a + (s.rozglos[p.id] ?? 0), 0) / Math.max(1, partie.length);
  // Gdy wszyscy robią dużo, nikt się nie wyróżnia: przeciętna passa schodzi do zera
  const przecietna = partie.reduce((a, p) => a + rozpedPartii(s, p.id).impet, 0) / Math.max(1, partie.length);
  for (const p of partie) {
    const r = rozpedPartii(s, p.id);
    r.impet = (r.impet - 0.6 * przecietna) * par.rozpedPamiec;
    const g = (s.rozglos[p.id] ?? 0) - przecietny;
    pchnij(s, p.id, 3.2 * Math.tanh(g / 1.6), g > 0 ? 'Dobra prasa tygodnia' : 'Zła prasa tygodnia');
    pchnij(s, p.id, par.rozpedSzum * normalna(strumien(s.ziarno, `rozped/${s.tydzien}/${p.id}`)));
  }
  for (const b of s.boomy) {
    const rosnie = s.tydzien < b.szczyt;
    if (b.rodzaj === 'partia') {
      if (partie.some((p) => p.id === b.partia)) pchnij(s, b.partia!, b.znak * (rosnie ? b.sila : -0.25 * b.sila), b.znak > 0 ? (rosnie ? 'Wybicie' : 'Moda mija') : rosnie ? 'Zapaść' : 'Najgorsze za nami');
    } else {
      const os = w.t.model.osie.indexOf(b.os!);
      if (rosnie) zmienOpinie(w, s, b.os!, b.znak * 0.006);
      for (const p of partie) { const x = bliskosc(s, os, b.znak, p.id); pchnij(s, p.id, (rosnie ? 1 : -0.3) * b.sila * (x > 0 ? x : 0.6 * x), b.tytul); }
    }
  }
  for (const p of partie) {
    const r = rozpedPartii(s, p.id);
    const cel = (1.5 * r.impet) / 100;
    // Bez struktur poparcie z mody znika tak szybko, jak przyszło
    const trwalosc = 0.5 + wielkoscStruktur(p) / 80;
    if (cel * r.baza < 0) r.baza += 0.03 * cel;
    else if (Math.abs(cel) > Math.abs(r.baza)) r.baza += 0.02 * trwalosc * (r.trwalosc ?? 1) * (cel - r.baza);
    r.baza *= 1 - 0.011 / (0.5 + trwalosc);
    r.zrodla = r.zrodla.filter((z) => s.tydzien - z.tydzien < 6);
  }
  zakonczFale(s, sr);
  if (faza(s) !== 'po') noweFale(w, s, sr, partie, sprawa);
}

function zakonczFale(s: StanGry, sr: Readonly<Record<string, number>>): void {
  for (const b of s.boomy) {
    if (b.partia) b.naj = b.znak > 0 ? Math.max(b.naj ?? 0, 100 * (sr[b.partia] ?? 0)) : Math.min(b.naj ?? 100, 100 * (sr[b.partia] ?? 0));
    if (s.tydzien !== b.koniec) continue;
    if (b.rodzaj === 'idea') zapisz(s, 'spoleczenstwo', `${b.tytul}: temat schodzi z pierwszych stron.`);
    else {
      const p = partia(s, b.partia!);
      const teraz = 100 * (sr[p.id] ?? 0);
      delete rozpedPartii(s, p.id).trwalosc;
      zapisz(s, 'partie', b.znak > 0 ? `${p.nazwa}: szum ucichł. Przed wybiciem ${proc(b.zPoparcia)}, w szczycie ${proc(b.naj ?? 0)}, dziś ${proc(teraz)}.` : `${p.nazwa} wychodzi z zapaści. Dziś ma ${proc(teraz)}.`, p.id, p.id === s.gracz);
    }
  }
  s.boomyMinione = [...s.boomyMinione, ...s.boomy.filter((b) => b.koniec <= s.tydzien)].slice(-24);
  s.boomy = s.boomy.filter((b) => b.koniec > s.tydzien);
}
const proc = (x: number): string => `${x.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%`;

function noweFale(w: Swiat, s: StanGry, sr: Readonly<Record<string, number>>, partie: readonly Partia[], sprawa: Parameters<typeof tydzienRozpedu>[2]): void {
  const zajete = (id: string): boolean => s.boomy.some((b) => b.partia === id) || s.boomyMinione.some((b) => b.partia === id && s.tydzien - b.koniec < PRZERWA);
  for (const p of partie) {
    if (zajete(p.id)) continue;
    const los = strumien(s.ziarno, `wybicie/${s.tydzien}/${p.id}`);
    const x = los.ulamek();
    const u = sr[p.id] ?? 0;
    const wGore = s.boomy.filter((b) => b.rodzaj === 'partia' && b.znak > 0).length < MAKS_WYBIC ? szansaWybicia(w, s, p, u) : 0;
    const wDol = szansaZapasci(w, s, p);
    if (x >= wGore + wDol) continue;
    const znak = x < wGore ? 1 : -1;
    const trwa = znak > 0 ? 9 + los.calkowita(16) : 6 + los.calkowita(9);
    const b: Boom = {
      klucz: `boom/${s.tydzien}/${p.id}`, rodzaj: 'partia', partia: p.id, znak, od: s.tydzien, szczyt: s.tydzien + trwa, koniec: s.tydzien + trwa + 9, sila: (znak > 0 ? 9 : 8) + 11 * los.ulamek() ** 1.6, zPoparcia: 100 * u,
      tytul: znak > 0 ? `Wybicie: ${p.nazwa}` : `Zapaść: ${p.nazwa}`,
    };
    s.boomy.push(b);
    zapisz(s, 'partie', znak > 0 ? `${p.nazwa} jest na ustach wszystkich. ${nazwaOsoby(p.lider)} zapełnia sale, a w sondażach robi się ruch.` : `${p.nazwa} ma fatalną passę. Wyborcy i działacze zaczynają się rozglądać.`, p.id, true);
    if (p.id === s.gracz) sprawa(kartaBoomu(s, b));
    else wykorzystaj(w, s, b, znak > 0 ? (['struktury', 'media', 'zbiorka'] as const)[los.calkowita(3)]! : (['przeprosiny', 'kontratak', 'przeczekaj'] as const)[los.calkowita(3)]!);
  }
  if (s.boomy.some((b) => b.rodzaj === 'idea')) return;
  const los = strumien(s.ziarno, `idea/${s.tydzien}`);
  if (los.ulamek() >= w.t.parametry.ideeCzestosc) return;
  // Moda rodzi się tam, gdzie patrzą ludzie; ta sama oś nie wraca od razu
  const swieze = new Set(s.boomyMinione.filter((b) => b.os && s.tydzien - b.koniec < 78).map((b) => b.os));
  const wagi = w.t.model.osie.map((os) => (swieze.has(os) ? 0 : 4 + w.t.problemy.reduce((a, p) => a + Math.abs(p.osie[os] ?? 0) * s.spoleczenstwo.problemy[p.id]!.uwaga, 0)));
  let q = los.ulamek() * wagi.reduce((a, x) => a + x, 0);
  const o = Math.max(0, wagi.findIndex((x) => (q -= x) < 0));
  const os = w.t.model.osie[o]!;
  const przesuniecie = s.spoleczenstwo.opinie.reduce((a, x) => a + x[o]!, 0) / s.spoleczenstwo.opinie.length;
  const znak = los.ulamek() < ogranicz(0.5 + przesuniecie, 0.2, 0.8) ? 1 : -1;
  const trwa = 10 + los.calkowita(16);
  const b: Boom = { klucz: `idea/${s.tydzien}/${os}`, rodzaj: 'idea', os, znak, od: s.tydzien, szczyt: s.tydzien + trwa, koniec: s.tydzien + trwa + 8, sila: 3.5 + 3.5 * los.ulamek(), zPoparcia: 0, tytul: nazwaIdei(w, os, znak) };
  s.boomy.push(b);
  zapisz(s, 'spoleczenstwo', `${b.tytul}. W programach publicystycznych nie mówi się o niczym innym.`, undefined, true);
  sprawa(kartaIdei(w, s, b, bliskosc(s, o, znak, s.gracz)));
}

const o = (id: string, tekst: string, opis: string): Sprawa['opcje'][number] => ({ id, tekst, opis });
const kartaBoomu = (s: StanGry, b: Boom): Omit<Sprawa, 'dane'> & { dane: Sprawa['dane'] } => (b.znak > 0 ? {
  klucz: b.klucz, typ: 'boom', tytul: 'Mamy swoje pięć minut', termin: s.tydzien + 2, domyslna: 'struktury', dane: { boom: b.klucz },
  tekst: 'Telefony się urywają, a nowi ludzie sami przychodzą. Taka fala trwa kilka miesięcy. Co z nią zrobimy?',
  opcje: [o('struktury', 'Budujemy koła i kadry', 'Wolniejszy wzrost, za to więcej zostanie, gdy moda minie.'), o('media', 'Idziemy na całość w mediach', 'Szybki i wysoki wzrost. Jedna wpadka może go uciąć.'), o('zbiorka', 'Zbieramy pieniądze', 'Internetowa zbiórka zasili kasę. Wzrost będzie nieco słabszy.')],
} : {
  klucz: b.klucz, typ: 'boom', tytul: 'Partia leci w dół', termin: s.tydzien + 2, domyslna: 'przeczekaj', dane: { boom: b.klucz },
  tekst: 'Zły tydzień goni zły tydzień. Dziennikarze pytają już tylko o jedno: kto za to odpowiada?',
  opcje: [o('przeprosiny', 'Przyznajemy się do błędów', 'Ocena lidera spadnie, wiarygodność wzrośnie, a kryzys potrwa krócej.'), o('kontratak', 'Kontratakujemy', 'Może odwrócić sytuację albo ją pogorszyć.'), o('przeczekaj', 'Robimy swoje', 'Samo przejdzie, ale nie od razu.')],
});
function kartaIdei(w: Swiat, s: StanGry, b: Boom, blisko: number): Omit<Sprawa, 'dane'> & { dane: Sprawa['dane'] } {
  const os = w.t.osie.find((x) => x.id === b.os)?.nazwa ?? b.os!;
  return {
    klucz: b.klucz, typ: 'idea', tytul: b.tytul, termin: s.tydzien + 3, domyslna: 'swoje', dane: { boom: b.klucz },
    tekst: `Nastroje się zmieniają (temat: ${os.toLowerCase()}). ${blisko > 0.25 ? 'To nasza fala: mówiliśmy to od dawna.' : blisko < -0.25 ? 'Ta fala idzie przeciwko nam.' : 'Dotąd nie mieliśmy tu wyraźnego zdania.'}`,
    opcje: [o('wsiadz', 'Stajemy na czele', 'Przesuwamy program w stronę fali. Rozpęd rośnie, wiarygodność trochę spada.'), o('swoje', 'Trzymamy się programu', 'Zyskamy albo stracimy tyle, ile wynika z naszych poglądów.'), o('przeciw', 'Mówimy głośno: nie', 'Dziś kosztuje. Zbieramy jednak tych, którym ta moda się nie podoba.')],
  };
}

/** Jak partia używa swojej passy. Komputer wybiera z tych samych możliwości. */
function wykorzystaj(w: Swiat, s: StanGry, b: Boom, co: string): string {
  const p = partia(s, b.partia!);
  const r = rozpedPartii(s, p.id);
  const los = strumien(s.ziarno, `${b.klucz}/${co}`).ulamek();
  switch (co) {
    case 'struktury':
      b.sila *= 0.88; r.trwalosc = 1.9; p.czlonkowie = Math.round(p.czlonkowie * 1.2 + 250);
      for (const v of Object.keys(p.struktury)) p.struktury[v] = ogranicz(p.struktury[v]! + 5 * (1 - p.struktury[v]! / 100), 0, 100);
      return 'W każdym województwie powstają nowe koła. Zainteresowanie zamienia się w ludzi.';
    case 'media':
      if (los < 0.3) { b.sila *= 0.75; zmienOcene(s, p.id, 'lider', -3); return 'Za dużo studiów, za mało snu. Jedna niefortunna wypowiedź żyje w sieci własnym życiem.'; }
      b.sila *= 1.35; b.szczyt = Math.max(s.tydzien + 4, b.szczyt - 3); b.koniec = b.szczyt + 9; p.znajomosc = ogranicz(p.znajomosc + 0.25 * (100 - p.znajomosc), 0, 100); pchnij(s, p.id, 10, 'Ofensywa medialna');
      return 'Lider jest wszędzie. Rywale nie nadążają z odpowiedziami.';
    case 'zbiorka': {
      const zl = Math.round((180_000 + 45_000 * Math.min(12, 100 * (srednia(w, s)[p.id] ?? 0))) * (0.8 + 0.5 * los) / 1000) * 1000;
      p.kasa += zl; b.sila *= 0.93;
      return `Drobne wpłaty z całego kraju: ${zl.toLocaleString('pl-PL')} zł.`;
    }
    case 'przeprosiny': zmienOcene(s, p.id, 'lider', -2); zmienOcene(s, p.id, 'wiarygodnosc', 4); b.szczyt = Math.max(s.tydzien + 2, b.szczyt - 4); b.koniec = b.szczyt + 9; return 'Przeprosiny brzmią szczerze. Część komentatorów składa broń.';
    case 'kontratak':
      if (los < 0.3 + p.lider.cechy.odpornosc / 250) { b.sila *= 0.45; pchnij(s, p.id, 12, 'Udany kontratak'); return 'Atak trafia w cel. Teraz tłumaczą się inni.'; }
      b.sila *= 1.25; return 'Wszyscy słyszą krzyk, a nikt nie słyszy argumentów.';
    default: return 'Partia czeka, aż burza minie.';
  }
}
export function rozstrzygnijBoom(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const b = s.boomy.find((y) => y.klucz === x.dane['boom']);
  if (!b) return { ok: true, opis: 'Sprawa jest już nieaktualna.' };
  b.wybor = opcja;
  if (b.rodzaj === 'partia') { const opis = wykorzystaj(w, s, b, opcja); zapisz(s, 'decyzja', `${x.tytul}: ${opis}`, s.gracz, true); return { ok: true, opis }; }
  const os = w.t.model.osie.indexOf(b.os!);
  const poz = [...s.nastroje.pozycje[s.gracz]!];
  if (opcja === 'wsiadz') {
    const twarda = w.linia(partia(s, s.gracz).linia).stanowcze.includes(b.os!) && (poz[os]! - 4) * b.znak < 0;
    poz[os] = ogranicz(poz[os]! + 0.5 * b.znak, 1, 7);
    s.nastroje = { ...s.nastroje, pozycje: { ...s.nastroje.pozycje, [s.gracz]: poz } };
    zmienOcene(s, s.gracz, 'wiarygodnosc', twarda ? -5 : -1.5);
    pchnij(s, s.gracz, twarda ? 2 : 11, b.tytul);
    return { ok: true, opis: twarda ? 'Nagły zwrot dziwi nawet własnych działaczy.' : 'Jako pierwsi nazwaliśmy to, co ludzie czują.' };
  }
  if (opcja === 'przeciw') {
    pchnij(s, s.gracz, -7, `Wbrew modzie: ${b.tytul}`);
    zmienOcene(s, s.gracz, 'wiarygodnosc', 3); zmienOcene(s, s.gracz, 'lider', 1);
    rozpedPartii(s, s.gracz).baza += 0.09;
    return { ok: true, opis: 'Gwizdy z jednej strony, brawa z drugiej. Najwierniejsi zostaną na dłużej.' };
  }
  return { ok: true, opis: 'Nie zmieniamy zdania co tydzień.' };
}

/** Dla ekranu: passa słowami i liczbą, bez prawdziwego poparcia. */
export function widokRozpedu(w: Swiat, s: StanGry) {
  const jedna = (id: string) => { const r = s.rozped[id]; return { impet: Math.round(r?.impet ?? 0), baza: Math.round(100 * (r?.baza ?? 0)) }; };
  return {
    partie: Object.fromEntries(grajace(w, s).map((p) => [p.id, jedna(p.id)])),
    zrodla: [...(s.rozped[s.gracz]?.zrodla ?? [])].sort((a, b) => b.tydzien - a.tydzien || Math.abs(b.ile) - Math.abs(a.ile)).slice(0, 8).map((z) => ({ ...z, ile: Math.round(z.ile * 10) / 10 })),
    boomy: s.boomy.map((b) => ({
      klucz: b.klucz, rodzaj: b.rodzaj, partia: b.partia ?? null, tytul: b.tytul, znak: b.znak, faza: fazaBoomu(b, s.tydzien), od: b.od, zPoparcia: Math.round(b.zPoparcia * 10) / 10,
      ...(b.os ? { os: b.os, zyskuja: grajace(w, s).filter((p) => bliskosc(s, w.t.model.osie.indexOf(b.os!), b.znak, p.id) > 0.3).map((p) => p.id), traca: grajace(w, s).filter((p) => bliskosc(s, w.t.model.osie.indexOf(b.os!), b.znak, p.id) < -0.3).map((p) => p.id) } : { zyskuja: [], traca: [] }),
    })),
    minione: s.boomyMinione.slice(-8).map((b) => ({ tytul: b.tytul, znak: b.znak, od: b.od, koniec: b.koniec, zPoparcia: Math.round(b.zPoparcia * 10) / 10, naj: b.naj === undefined ? null : Math.round(b.naj * 10) / 10 })),
  };
}
