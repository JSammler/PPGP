/**
 * Duże inwestycje samorządowe: tramwaj, szpital, mieszkania. Trwają rok albo dwa, drożeją, opóźniają się, a na końcu ktoś przecina wstęgę.
 * Zaczynają je ludzie na miejscu, także z partii gracza, bez pytania centrali. Gracz może zacząć własne, dopilnować ich i dołożyć pieniądze z Unii.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { pchnij } from './rozped.ts';
import { nazwaJednostki, opisJednostki } from './samorzad.ts';
import { dodajWplyw, faza, zastosuj, zmienOcene } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Projekt, type Sprawa, type StanGry, type Swiat } from './stan.ts';

/** Wpływ w Unii, za który delegacja załatwia dotację na wskazany projekt. */
export const KOSZT_DOTACJI = 20;
export const MAKS_MOICH = 4;
export const MAKS_GLOSOW = 4;
const PROG_DLUGU = 48;
const wzor = (w: Swiat, p: Pick<Projekt, 'wzor'>) => znajdz(w.t.projekty, p.wzor, 'projekt');
const stan = (s: StanGry): NonNullable<StanGry['projekty']> => (s.projekty ??= { numer: 0, lista: [] });
const trwajace = (s: StanGry): Projekt[] => (s.projekty?.lista ?? []).filter((p) => p.stan === 'trwa');
const prowadzi = (s: StanGry, miejsce: string): string | undefined => s.samorzad.jednostki[miejsce]?.szef?.partia;

/** `sami`: budowę zaczynają ludzie na miejscu, bez udziału centrali. */
export function przeszkodaInwestycji(w: Swiat, s: StanGry, miejsce: string, id: string, kto: string, sami = false): string | null {
  const j = s.samorzad.jednostki[miejsce];
  const z = w.t.projekty.find((x) => x.id === id);
  if (!j || !z) return 'Nie ma takiej inwestycji.';
  if (prowadzi(s, miejsce) !== kto) return 'Tu na czele stoi ktoś z innej partii.';
  if (!z.rodzaje.includes(opisJednostki(w, miejsce).rodzaj)) return 'To zadanie innego szczebla samorządu.';
  if (trwajace(s).some((p) => p.miejsce === miejsce)) return 'Jedna wielka budowa naraz wystarczy.';
  if (stan(s).lista.some((p) => p.miejsce === miejsce && p.wzor === id && p.stan === 'gotowy')) return 'To już tu zbudowano.';
  if (j.naprawczy > s.tydzien) return 'Trwa program naprawczy. Nie wolno zaczynać inwestycji.';
  if (j.dlug + z.dlug > PROG_DLUGU + 10) return `Dług jest za duży (${Math.round(j.dlug)}% dochodów).`;
  if (!sami && kto === s.gracz && trwajace(s).filter((p) => prowadzi(s, p.miejsce) === kto).length >= MAKS_MOICH) return `Partia dopilnuje najwyżej ${MAKS_MOICH} budów naraz.`;
  return null;
}
export function zacznijInwestycje(w: Swiat, s: StanGry, miejsce: string, id: string, kto: string, sami = false): Odpowiedz {
  const nie = przeszkodaInwestycji(w, s, miejsce, id, kto, sami);
  if (nie) return { ok: false, powod: nie };
  const [x, z, j] = [stan(s), znajdz(w.t.projekty, id, 'projekt'), s.samorzad.jednostki[miejsce]!];
  x.lista.push({ nr: ++x.numer, wzor: id, miejsce, kto, od: s.tydzien, data: s.data, postep: 0, opoznienie: 0, unia: false, stan: 'trwa', ryzyko: z.ryzyko });
  j.ocena = ogranicz(j.ocena + 1.5, 5, 95);
  if (kto === s.gracz) zapisz(s, 'samorzad', `${nazwaJednostki(w, miejsce)}: rusza budowa. ${z.nazwa}.`, kto);
  return { ok: true, opis: `Pierwsza łopata wbita. Koniec za ok. ${Math.round(z.tygodni / 4.3)} mies., jeśli wszystko pójdzie dobrze.` };
}
export function dotujProjekt(w: Swiat, s: StanGry, nr: number): Odpowiedz {
  const p = trwajace(s).find((x) => x.nr === nr);
  if (!p) return { ok: false, powod: 'Ta budowa już się skończyła.' };
  if (p.unia) return { ok: false, powod: 'Ta budowa ma już pieniądze z Unii.' };
  if (prowadzi(s, p.miejsce) !== s.gracz) return { ok: false, powod: 'Tu na czele stoi ktoś z innej partii.' };
  if ((s.unia.wplyw[s.gracz] ?? 0) < KOSZT_DOTACJI) return { ok: false, powod: `Potrzeba ${KOSZT_DOTACJI} punktów wpływu w Unii. Zbierają je nasi europosłowie.` };
  s.unia.wplyw[s.gracz]! -= KOSZT_DOTACJI;
  przyznajDotacje(w, s, p);
  return { ok: true, opis: `${nazwaJednostki(w, p.miejsce)}: na płocie budowy pojawia się tablica z gwiazdkami. Budżet oddycha, a prace przyspieszają.` };
}
export function przyznajDotacje(w: Swiat, s: StanGry, p: Projekt): void {
  p.unia = true; p.ryzyko *= 0.6; p.postep = Math.min(0.97, p.postep + 0.12);
  const j = s.samorzad.jednostki[p.miejsce]!;
  j.dlug = ogranicz(j.dlug - 0.35 * wzor(w, p).dlug, 0, 120); j.ocena = ogranicz(j.ocena + 2.5, 5, 95);
}
/** Partia, która tu nie rządzi, też może mieć zdanie: poparcie daje część zasługi przy otwarciu, krytyka popłaca, gdy budowa się opóźni. */
export function glosWSprawieBudowy(w: Swiat, s: StanGry, nr: number, glos: 'za' | 'przeciw'): Odpowiedz {
  const p = trwajace(s).find((x) => x.nr === nr);
  const ja = partia(s, s.gracz);
  if (!p) return { ok: false, powod: 'Ta budowa już się skończyła.' };
  if (prowadzi(s, p.miejsce) === ja.id) return { ok: false, powod: 'To nasza budowa.' };
  if (p.glosy?.[ja.id]) return { ok: false, powod: 'Mieszkańcy znają już nasze zdanie.' };
  if (trwajace(s).filter((x) => x.glosy?.[ja.id]).length >= MAKS_GLOSOW) return { ok: false, powod: `Partia pilnuje najwyżej ${MAKS_GLOSOW} cudzych budów naraz.` };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  ja.dni -= 1;
  zajmijGlos(w, s, p, ja.id, glos);
  return { ok: true, opis: glos === 'za' ? `${nazwaJednostki(w, p.miejsce)}: lider w kasku chwali cudzy projekt. Gospodarz nie wie, czy dziękować.` : `${nazwaJednostki(w, p.miejsce)}: lider przy płocie budowy pyta o koszty i terminy. Płot milczy.` };
}
function zajmijGlos(w: Swiat, s: StanGry, p: Projekt, kto: string, glos: 'za' | 'przeciw'): void {
  (p.glosy ??= {})[kto] = glos;
  const q = partia(s, kto); const woj = opisJednostki(w, p.miejsce).woj;
  q.struktury[woj] = ogranicz(q.struktury[woj]! + 0.8, 0, 100);
  const szef = prowadzi(s, p.miejsce);
  if (szef && szef !== w.t.kraj.zbiorcza) { const r = partia(s, szef); r.relacje[kto] = ogranicz((r.relacje[kto] ?? 0) + (glos === 'za' ? 5 : -5), -100, 100); }
}
/** Budowa się opóźniła albo właśnie ją otwarto: kto miał rację? */
function rozliczGlosy(w: Swiat, s: StanGry, p: Projekt, otwarta: boolean): void {
  for (const [kto, glos] of Object.entries(p.glosy ?? {})) {
    if (partia(s, kto).wycofana !== undefined || prowadzi(s, p.miejsce) === kto) continue;
    const racja = (glos === 'za') === otwarta;
    // Otwarcie w terminie boli krytyków, a opóźnienie tych, którzy ręczyli
    if (!racja && otwarta && p.opoznienie) continue;
    pchnij(s, kto, racja ? 3 : -1.5, `${wzor(w, p).nazwa}: ${racja ? 'mieliśmy rację' : 'pomyliliśmy się'}`); zmienOcene(s, kto, 'wiarygodnosc', racja ? 0.7 : -0.4);
    if (racja) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Nasz głos: ${nazwaJednostki(w, p.miejsce)}`, partia: kto, sila: 0.09, jednostki: zasieg(w, p.miejsce) });
    if (kto === s.gracz) zapisz(s, 'samorzad', `${nazwaJednostki(w, p.miejsce)}, ${wzor(w, p).nazwa.toLowerCase()}: ${otwarta ? (racja ? 'stoimy w drugim rzędzie, ale na zdjęciu.' : 'otwarcie w terminie. Nasze pytania o koszty ktoś przypomniał z mównicy.') : racja ? 'opóźnienie. Ostrzegaliśmy i mamy nagranie.' : 'opóźnienie. Nasze pochwały krążą po sieci.'}`, kto, true);
  }
}
const zasieg = (w: Swiat, miejsce: string): readonly string[] => { const d = opisJednostki(w, miejsce); return d.rodzaj === 'region' ? w.jednostkiWoj.get(d.woj)!.map((i) => w.t.model.jednostki[i]!.id) : [d.id]; };
/** Kto prowadzi budowę, od tego zależy tempo i spokój. */
const tempo = (w: Swiat, s: StanGry, p: Projekt): number => (0.75 + (s.samorzad.jednostki[p.miejsce]!.szef?.kompetencje ?? 40) / 220 + (s.samorzad.opieka.includes(p.miejsce) ? 0.12 : 0) + (p.unia ? 0.08 : 0)) / wzor(w, p).tygodni;

/** W dniu startu i po wczytaniu zapisu sprzed 1.5 część budów już trwa. */
function rozpoczete(w: Swiat, s: StanGry): void {
  const los = strumien(s.ziarno, 'budowy/start');
  const miejsca = Object.keys(s.samorzad.jednostki).filter((id) => { const p = prowadzi(s, id); return p && p !== w.t.kraj.zbiorcza && partia(s, p).wycofana === undefined && opisJednostki(w, id).rodzaj !== 'powiat'; });
  for (let i = 0; i < Math.min(12, miejsca.length); i++) {
    const [id] = miejsca.splice(los.calkowita(miejsca.length), 1) as [string];
    const mozliwe = w.t.projekty.filter((z) => przeszkodaInwestycji(w, s, id, z.id, prowadzi(s, id)!, true) === null);
    if (!mozliwe.length) continue;
    const z = mozliwe[los.calkowita(mozliwe.length)]!;
    const wstecz = Math.round(0.8 * los.ulamek() * z.tygodni);
    stan(s).lista.push({ nr: ++stan(s).numer, wzor: z.id, miejsce: id, kto: prowadzi(s, id)!, od: s.tydzien - wstecz, data: new Date(Date.parse(s.data) - wstecz * 604_800_000).toISOString().slice(0, 10), postep: wstecz / z.tygodni, opoznienie: 0, unia: false, stan: 'trwa', ryzyko: z.ryzyko });
  }
}
export function tydzienProjektow(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  if (!s.projekty) rozpoczete(w, s);
  const x = stan(s);
  for (const p of trwajace(s)) {
    const z = wzor(w, p);
    const j = s.samorzad.jednostki[p.miejsce]!;
    const los = strumien(s.ziarno, `budowa/${p.nr}/${s.tydzien}`);
    if (!j.szef) continue; // komisarz niczego nie popycha
    const t = tempo(w, s, p);
    p.postep += t;
    j.dlug = ogranicz(j.dlug + z.dlug * t * (p.unia ? 0.6 : 1), 0, 120);
    if (p.postep >= 1) { oddaj(w, s, p); continue; }
    if (los.ulamek() < (p.ryzyko * 2.2) / z.tygodni && p.postep > 0.12 && p.postep < 0.9) klopot(w, s, p, los.calkowita(KLOPOTY.length), dodaj);
  }
  if (x.lista.length > 90) x.lista = x.lista.filter((p, i) => p.stan === 'trwa' || i > x.lista.length - 70);
  if (faza(s) === 'po' || s.samorzad.data) return;
  // Ludzie na miejscu sami zaczynają budowy tam, gdzie ich stać
  const los = strumien(s.ziarno, `budowy/${s.tydzien}`);
  if (trwajace(s).length >= w.t.parametry.projektyMaks || los.ulamek() > 0.45) return;
  const miejsca = Object.entries(s.samorzad.jednostki).filter(([id, j]) => j.szef && j.szef.partia !== w.t.kraj.zbiorcza && partia(s, j.szef.partia).wycofana === undefined && opisJednostki(w, id).rodzaj !== 'powiat' && !s.samorzad.opieka.includes(id));
  const m = miejsca[los.calkowita(Math.max(1, miejsca.length))];
  if (!m) return;
  const kto = m[1].szef!.partia;
  const mozliwe = w.t.projekty.filter((z) => przeszkodaInwestycji(w, s, m[0], z.id, kto, true) === null);
  const z = mozliwe[los.calkowita(Math.max(1, mozliwe.length))];
  if (!z || !zacznijInwestycje(w, s, m[0], z.id, kto, true).ok) return;
  // Druga partia w radzie też czasem zabiera głos
  const [rywal] = Object.entries(m[1].sklad).filter(([q]) => q !== kto && q !== s.gracz && q !== w.t.kraj.zbiorcza && s.partie.some((r) => r.id === q && r.wycofana === undefined)).sort((a, b) => b[1] - a[1]);
  if (rywal && los.ulamek() < 0.4) zajmijGlos(w, s, x.lista.at(-1)!, rywal[0], los.ulamek() < 0.3 ? 'za' : 'przeciw');
}
const KLOPOTY = [
  ['Pod budową znaleziono osadę sprzed trzech tysięcy lat', 'Archeolodzy są zachwyceni. Wykonawca mniej.'],
  ['Wykonawca schodzi z budowy', 'Zostawił dźwig, dwie koparki i niezapłacone faktury.'],
  ['Kosztorys trzeba liczyć od nowa', 'Stal podrożała, beton też. Potaniał tylko optymizm.'],
  ['Mieszkańcy idą do sądu', 'Hałas od szóstej, kurz do ósmej. Pozew ma trzysta podpisów.'],
] as const;
function klopot(w: Swiat, s: StanGry, p: Projekt, nr: number, dodaj: (x: Sprawa) => void): void {
  const [tytul, tekst] = KLOPOTY[nr]!;
  const kto = prowadzi(s, p.miejsce)!;
  p.ryzyko *= 0.45;
  if (kto === s.gracz && s.sprawy.length < 5) {
    dodaj({
      klucz: `budowa/${p.nr}/${s.tydzien}`, typ: 'budowa', tytul, termin: s.tydzien + 3, domyslna: 'czekac', dane: { nr: p.nr }, tekst: `${nazwaJednostki(w, p.miejsce)}, ${wzor(w, p).nazwa.toLowerCase()}. ${tekst} Budowa jest gotowa w ${Math.round(100 * p.postep)}%.`,
      opcje: [{ id: 'doplacic', tekst: 'Dopłacić i skończyć na czas', opis: 'Dług rośnie, termin zostaje.' }, { id: 'okroic', tekst: 'Okroić projekt', opis: 'Taniej i szybciej, ale mieszkańcy dostaną mniej, niż obiecano.' }, { id: 'czekac', tekst: 'Przesunąć termin', opis: 'Bez dodatkowych kosztów. Kilka miesięcy później.' }],
    });
    return;
  }
  // Komputer: im lepszy gospodarz, tym częściej płaci zamiast czekać
  rozwiaz(w, s, p, strumien(s.ziarno, `budowa/ai/${p.nr}/${s.tydzien}`).ulamek() * 90 < (s.samorzad.jednostki[p.miejsce]!.szef?.kompetencje ?? 40) ? 'doplacic' : 'czekac');
  if (opisJednostki(w, p.miejsce).ludnosc > 250_000) zapisz(s, 'samorzad', `${nazwaJednostki(w, p.miejsce)}: ${tytul.toLowerCase()}. Chodzi o inwestycję: ${wzor(w, p).nazwa.toLowerCase()}.`, kto);
}
function rozwiaz(w: Swiat, s: StanGry, p: Projekt, co: string): string {
  const [z, j] = [wzor(w, p), s.samorzad.jednostki[p.miejsce]!];
  if (co === 'doplacic') { j.dlug = ogranicz(j.dlug + 0.35 * z.dlug, 0, 120); return 'Pieniądze się znalazły. Betoniarki wróciły tego samego dnia.'; }
  if (co === 'okroic') { p.postep = Math.min(0.97, p.postep + 0.15); p.ryzyko = -1; j.ocena = ogranicz(j.ocena - 3, 5, 95); return 'Projekt schudł o jedną trzecią. Makieta w holu urzędu znikła w nocy.'; }
  const ile = Math.round(z.tygodni * 0.22);
  rozliczGlosy(w, s, p, false);
  p.opoznienie += ile; p.postep = Math.max(0, p.postep - 0.18); j.ocena = ogranicz(j.ocena - 2, 5, 95);
  return `Nowy termin jest o ${ile} tygodni późniejszy. Tablicę z datą trzeba było przemalować.`;
}
export function rozstrzygnijBudowe(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const p = trwajace(s).find((q) => q.nr === x.dane['nr']);
  return p ? { ok: true, opis: rozwiaz(w, s, p, opcja) } : { ok: true, opis: 'Ta budowa już się skończyła.' };
}
/** Wstęgę przecina ten, kto rządzi w dniu otwarcia, a nie ten, kto zaczął. */
function oddaj(w: Swiat, s: StanGry, p: Projekt): void {
  const [z, d] = [wzor(w, p), opisJednostki(w, p.miejsce)];
  const j = s.samorzad.jednostki[p.miejsce]!;
  const kto = j.szef!.partia;
  const skala = p.ryzyko < 0 ? 0.55 : 1;
  p.stan = 'gotowy'; p.koniec = s.data; p.postep = 1;
  j.ocena = ogranicz(j.ocena + z.ocena * skala - Math.min(4, p.opoznienie / 12), 5, 95);
  const wielkosc = Math.min(1, d.ludnosc / 1_500_000);
  zastosuj(w, s, [{ co: 'problem', id: z.problem, delta: z.efekt * skala * (0.15 + 0.5 * wielkosc) }], kto === w.t.kraj.zbiorcza ? s.gracz : kto, z.nazwa);
  if (kto !== w.t.kraj.zbiorcza && partia(s, kto).wycofana === undefined) {
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `${z.nazwa}: ${nazwaJednostki(w, p.miejsce)}`, partia: kto, sila: 0.16 * skala, jednostki: zasieg(w, p.miejsce) });
    pchnij(s, kto, skala * (1 + 3 * wielkosc), 'Otwarta inwestycja'); zmienOcene(s, kto, 'wiarygodnosc', 0.5 * skala);
    const q = partia(s, kto); q.struktury[d.woj] = ogranicz(q.struktury[d.woj]! + 2 * skala, 0, 100);
  }
  rozliczGlosy(w, s, p, true);
  const cudze = p.kto !== kto ? ` Budowę zaczęła inna partia: ${partia(s, p.kto).nazwa}.` : '';
  if (kto === s.gracz || d.rodzaj === 'region' || d.ludnosc > 250_000) zapisz(s, 'samorzad', `${nazwaJednostki(w, p.miejsce)}: ${z.nazwa.toLowerCase()} gotowe${p.opoznienie ? `, ${p.opoznienie} tyg. po terminie` : ' w terminie'}. ${z.gotowe}${cudze}`, kto === w.t.kraj.zbiorcza ? undefined : kto, kto === s.gracz);
}
export function widokProjektow(w: Swiat, s: StanGry) {
  const opisz = (p: Projekt) => {
    const z = wzor(w, p);
    const j = s.samorzad.jednostki[p.miejsce]!;
    return { nr: p.nr, nazwa: z.nazwa, opis: z.opis, id: p.miejsce, miejsce: nazwaJednostki(w, p.miejsce), partia: j.szef?.partia ?? null, zaczela: p.kto, szef: j.szef ? nazwaOsoby(j.szef) : null, postep: Math.round(100 * p.postep), zostalo: p.stan === 'trwa' && j.szef ? Math.max(1, Math.ceil((1 - p.postep) / tempo(w, s, p))) : null, opoznienie: p.opoznienie, unia: p.unia, stan: p.stan, nasz: p.glosy?.[s.gracz] ?? null, od: p.data, koniec: p.koniec ?? null, gotowe: z.gotowe };
  };
  const l = s.projekty?.lista ?? [];
  const moje = Object.entries(s.samorzad.jednostki).filter(([id, j]) => j.szef?.partia === s.gracz && !trwajace(s).some((p) => p.miejsce === id)).map(([id, j]) => ({
    id, nazwa: nazwaJednostki(w, id), dlug: Math.round(j.dlug), wzory: w.t.projekty.filter((z) => z.rodzaje.includes(opisJednostki(w, id).rodzaj)).map((z) => ({ id: z.id, przeszkoda: przeszkodaInwestycji(w, s, id, z.id, s.gracz) })),
  })).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  return { trwa: l.filter((p) => p.stan === 'trwa').map(opisz), gotowe: l.filter((p) => p.stan === 'gotowy').slice(-12).reverse().map(opisz), wzory: w.t.projekty.map(({ id, nazwa, opis, dlug, tygodni }) => ({ id, nazwa, opis, dlug, tygodni })), moje, maks: MAKS_MOICH, kosztDotacji: KOSZT_DOTACJI, wplyw: Math.round(s.unia.wplyw[s.gracz] ?? 0) };
}
