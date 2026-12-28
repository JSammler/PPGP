/** Powstawanie partii, ich liderzy, pieniądze i struktury. */
import { kosztZaplecza } from './frakcje.ts';
import { losujPolityka, odejscie, zacznij, zakoncz } from './osoby.ts';
import { bladPracowni, srednia } from './sondazeGry.ts';
import { liczbaRegulyPartii } from './akcje.ts';
import { dniDoWyborow, faza, zastosuj } from './skutki.ts';
import { strumien, type Los } from '../losowosc.ts';
import { CECHY, grajace, nazwaOsoby, ogranicz, wielkoscStruktur, zapisz, znajdz, type Cecha, type Partia, type DaneLidera, type Polityk, type StanGry, type Swiat } from './stan.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { FUNKCJE_ZARZADU, obsadzZarzad, wplywZarzadu } from './zarzad.ts';

const wybierz = <T>(l: readonly T[], los: Los): T => l[los.calkowita(l.length)]!;
export const nazwiskaZajete = (partie: readonly Partia[]): Set<string> => new Set(partie.map((p) => p.lider.nazwisko));

export interface NowaPartiaDane {
  id: string; nazwa: string; skrot: string; kolor: string; linia: string; lider: DaneLidera;
  /** Własne stanowiska; bez nich partia bierze stanowiska swojej linii. */
  pozycje?: readonly number[];
  region?: string;
  logo?: string;
  styl?: string;
  /** Ruch społeczny daje partii rozgłos na starcie. */
  rozped?: number;
}

/** Suma cech lidera, którą gracz rozdziela przy zakładaniu partii: tyle, ile średnio mają inni liderzy. */
export const PUNKTY_CECH = 330;
export const ZAKRES_CECH = [30, 85] as const;
/** Lista błędów w danych nowej partii; pusta = można zakładać. */
export function bledyNowejPartii(w: Swiat, istniejace: readonly Pick<Partia, 'nazwa' | 'skrot'>[], d: Omit<NowaPartiaDane, 'id'>): string[] {
  const b: string[] = [];
  const rowne = (x: string, y: string): boolean => x.trim().toLocaleLowerCase('pl') === y.trim().toLocaleLowerCase('pl');
  if (d.nazwa.trim().length < 3 || d.nazwa.length > 60) b.push('Nazwa musi mieć od 3 do 60 znaków.');
  if (d.skrot.trim().length < 1 || d.skrot.length > 8) b.push('Skrót musi mieć od 1 do 8 znaków.');
  if (istniejace.some((p) => rowne(p.nazwa, d.nazwa))) b.push('Taka partia już istnieje. Sąd nie zarejestruje tej samej nazwy.');
  if (istniejace.some((p) => rowne(p.skrot, d.skrot))) b.push('Ten skrót jest zajęty.');
  if (!/^#[0-9a-f]{6}$/i.test(d.kolor)) b.push('Wybierz kolor.');
  if (!w.t.linie.some((l) => l.id === d.linia)) b.push('Wybierz linię ideową.');
  if (d.pozycje && (d.pozycje.length !== w.t.model.osie.length || d.pozycje.some((x) => !(x >= 1 && x <= 7)))) b.push('Stanowiska programowe muszą mieścić się w skali 1-7.');
  if (!d.lider.imie.trim() || !d.lider.nazwisko.trim()) b.push('Podaj imię i nazwisko lidera.');
  if (!(d.lider.wiek >= 25 && d.lider.wiek <= 85)) b.push('Lider musi mieć od 25 do 85 lat.');
  if (!w.t.przeszlosci.some((x) => x.id === d.lider.przeszlosc)) b.push('Wybierz przeszłość lidera.');
  const cechy = CECHY.map((c) => d.lider.cechy[c]);
  if (cechy.some((x) => !(x >= ZAKRES_CECH[0] && x <= ZAKRES_CECH[1]))) b.push(`Każda cecha musi mieć od ${ZAKRES_CECH[0]} do ${ZAKRES_CECH[1]} punktów.`);
  if (cechy.reduce((x, y) => x + y, 0) > PUNKTY_CECH) b.push(`Rozdzielono za dużo punktów cech (najwyżej ${PUNKTY_CECH}).`);
  if (d.region && !w.t.swiat.wojewodztwa.some((x) => x.id === d.region)) b.push('Wybierz region startowy.');
  return b;
}
/** Cechy z doświadczeniem sprzed polityki. */
export function zDoswiadczeniem<T extends DaneLidera>(w: Swiat, p: T): T {
  const x = znajdz(w.t.przeszlosci, p.przeszlosc, 'przeszłość').cechy;
  return { ...p, cechy: Object.fromEntries(CECHY.map((c) => [c, ogranicz(p.cechy[c] + (x[c] ?? 0), 0, 95)])) as Record<Cecha, number> };
}

/** Gracz podaje tylko podstawowe dane lidera; resztę dopisuje los. */
const pelny = (w: Swiat, s: StanGry, d: NowaPartiaDane): Polityk => ({ ...losujPolityka(w, s.ziarno, `lider/${d.id}`, new Set()), ...d.lider, ...(d.region ? { region: d.region } : {}) });
export function utworzPartie(w: Swiat, s: StanGry, d: NowaPartiaDane): Partia {
  if (s.partie.some((p) => p.id === d.id)) throw new Error(`Partia ${d.id} już istnieje`);
  const p: Partia = {
    id: d.id, nazwa: d.nazwa, skrot: d.skrot, kolor: d.kolor, linia: d.linia, styl: d.styl ?? 'internetowy', lider: pelny(w, s, d), nowa: true, zarejestrowana: false, wniosek: null, podpisyPartii: 0, podpisy: {},
    znajomosc: 8 + (d.rozped ?? 0), czlonkowie: 300, struktury: Object.fromEntries(w.t.swiat.wojewodztwa.map((x) => [x.id, 3])), kasa: w.t.parametry.startNowejKasa, kredyt: 0, subwencja: 0, wydatkiKampanii: 0,
    dni: w.t.parametry.dniLidera, sztab: w.t.parametry.sztabBaza, ostatnio: {}, obietnice: [], relacje: {}, zarzad: {}, frakcje: [], zaplecze: { mlodziez: 0, prasa: 0, eksperci: 0 }, ...(d.logo ? { logo: d.logo } : {}),
  };
  s.partie.push(p);
  s.branza[p.id] = bladPracowni(w, s, p.id);
  s.nastroje = {
    ...s.nastroje, oceny: { ...s.nastroje.oceny, [p.id]: { lider: (d.lider.cechy.charyzma - 55) / 5, wiarygodnosc: 0 } },
    pozycje: { ...s.nastroje.pozycje, [p.id]: [...(d.pozycje ?? w.linia(d.linia).pozycje)] }, szum: { ...s.nastroje.szum, [p.id]: 0 },
  };
  const przeszlosc = znajdz(w.t.przeszlosci, d.lider.przeszlosc, 'przeszłość');
  zastosuj(w, s, przeszlosc.skutki, p.id, przeszlosc.nazwa);
  if (d.region) {
    if (p.struktury[d.region] === undefined) throw new Error(`Nieznane województwo: ${d.region}`);
    p.struktury[d.region]! += przeszlosc.strukturyWRegionie;
  }
  for (const q of s.partie) if (q !== p) q.relacje[p.id] = p.relacje[q.id] = relacjaStartowa(w, s, q.id, p.id);
  return p;
}

export function relacjaStartowa(w: Swiat, s: StanGry, a: string, b: string): number {
  const [x, y] = [s.rzad.udzial[a] ?? 0, s.rzad.udzial[b] ?? 0];
  return Math.round(ogranicz(25 - 20 * roznicaPogladow(w, s, a, b) + (x && y ? 30 : x || y ? -15 : 0), -80, 80));
}

/** Tydzień w kasie i biurach partii. */
export function tydzienPartii(w: Swiat, s: StanGry, p: Partia): void {
  const { parametry: par } = w.t;
  const u = srednia(w, s)[p.id] ?? 0;
  p.kasa += bilansTygodnia(w, s, p).razem;
  // Opinia o liderze i wiarygodności blednie: bez nowych powodów połowa znika w niecały rok
  const op = s.nastroje.oceny[p.id]!;
  s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [p.id]: { ...op, lider: op.lider * 0.98, wiarygodnosc: op.wiarygodnosc * 0.985 } } };
  p.wydatkiKampanii = faza(s) === 'kampania' ? p.wydatkiKampanii : 0;
  // Im gęstsza sieć biur, tym więcej pracy trzeba, żeby ją utrzymać. Bez pracy organizacyjnej struktury i członkowie powoli się wykruszają, a partie z sondażowym wiatrem same rosną
  // Koło bez ludzi istnieje tylko na papierze: gęstszą sieć, niż są w stanie obsłużyć członkowie, coraz trudniej utrzymać
  const udzwig = Math.max(38, 21 * Math.log(p.czlonkowie / 1500));
  for (const v of Object.keys(p.struktury)) p.struktury[v] = ogranicz(p.struktury[v]! * (0.998 - 0.00006 * p.struktury[v]!) + 0.12 * Math.min(1, u * 8) + 0.3 * (wplywZarzadu(s, p, 'sekretarz') - 1) - par.strukturyNadmiar * Math.max(0, p.struktury[v]! - udzwig), 0, 100);
  s.rozglos[p.id] = (s.rozglos[p.id] ?? 0) + 0.8 * (wplywZarzadu(s, p, 'rzecznik') - 1);
  // Partia nie zapisze więcej ludzi, niż ma chętnych: tłok ponad pojemność to martwe dusze, które przestają płacić składki. Stare partie mają pojemność z tradycji
  const pojemnosc = Math.max(w.t.partie.find((x) => x.id === p.id)?.czlonkowie ?? 0, par.czlonkowiePodstawa + par.czlonkowieZPoparcia * u);
  p.czlonkowie = Math.max(100, Math.round(p.czlonkowie * (0.998 - par.martweDusze * ogranicz(p.czlonkowie / pojemnosc - 1, 0, 2)) + 100 * u));
  if (p.wysilek) for (const id of Object.keys(p.wysilek)) p.wysilek[id]! *= 0.8;
  p.znajomosc = ogranicz(p.znajomosc + (p.nowa ? 8 * u * (1 - p.znajomosc / 100) - 0.2 : 0), 0, 100);
  for (const [id, r] of Object.entries(p.relacje)) p.relacje[id] = r * 0.995;
  if (p.kasa < 0) {
    // Brak pieniędzy: partia zwalnia ludzi i traci struktury
    for (const v of Object.keys(p.struktury)) p.struktury[v]! *= p.subwencja ? 0.97 : 0.995;
    s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [p.id]: { ...s.nastroje.oceny[p.id]!, wiarygodnosc: s.nastroje.oceny[p.id]!.wiarygodnosc - (p.subwencja ? 0.3 : 0.1) } } };
  }
  p.dni = Math.min(par.dniLidera, par.dniLidera + Math.min(0, p.dni));
  p.sztab = sztabTygodnia(w, p);
  rejestracja(w, s, p);
  smiercLidera(w, s, p);
  obsadzZarzad(s, p);
  korektaProgramu(w, s, p);
}
export const sztabTygodnia = (w: Swiat, p: Partia): number => w.t.parametry.sztabBaza + Math.floor(wielkoscStruktur(p) / 20) + (p.czlonkowie > 10000 ? 1 : 0);

/** Przy pustej kasie biura pracują na pół gwizdka: zostają wolontariusze i najtańsze lokale. */
const oszczednie = (p: Partia): boolean => p.kasa < 300_000;
/** Ludzie wpłacają na zwycięzców: passa zwiększa darowizny, zła passa je zmniejsza. */
const hojnosc = (s: StanGry, p: Partia): number => { const i = s.rozped[p.id]?.impet ?? 0; return i > 0 ? 1 + i / 45 : 1 + i / 180; };
export function bilansTygodnia(w: Swiat, s: StanGry, p: Partia) {
  const { parametry: par } = w.t;
  const x = {
    skladki: Math.round(p.czlonkowie * par.skladka),
    darowizny: Math.round((srednia(w, s)[p.id] ?? 0) * 100 * par.darowiznyTydzien * wplywZarzadu(s, p, 'skarbnik') * hojnosc(s, p)),
    // Partia bez subwencji żyje z drobnych, regularnych wpłat; płacą chętniej, gdy widać, że coś z tego będzie
    ...(p.subwencja ? {} : { sympatycy: Math.round(par.wplatySympatykow * ogranicz(Math.sqrt((srednia(w, s)[p.id] ?? 0) / 0.015), 0.6, 2.2) * hojnosc(s, p)) }),
    subwencja: Math.round(p.subwencja / 52),
    biura: -Math.round((oszczednie(p) ? 0.55 : 1) * (p.subwencja ? 1 : 0.6) * (par.pensjaSztabu * (0.35 + p.czlonkowie / 40000) + wielkoscStruktur(p) * (0.4 + wielkoscStruktur(p) / 167) * par.kosztStruktury)),
    zaplecze: -kosztZaplecza(w, p),
    // Bogata partia obrasta w etaty, biura i zlecenia: pieniądze bez przydziału nie leżą na koncie latami
    ...(p.kasa > 20_000_000 ? { aparat: -Math.round((p.kasa - 20_000_000) * par.aparatPartii) } : {}),
    odsetki: -Math.round((p.kredyt * 0.09) / 52),
  };
  // Bez subwencji i zapasów nikt nie wynajmuje biur na kredyt: zostaje tyle, na ile starcza z wpłat, a resztę robią wolontariusze
  if (!p.subwencja && oszczednie(p)) x.biura = -Math.min(-x.biura, Math.round(0.7 * (x.skladki + x.darowizny + (x.sympatycy ?? 0))));
  return { ...x, razem: Object.values(x).reduce((a, b) => a + b, 0) };
}

function rejestracja(w: Swiat, s: StanGry, p: Partia): void {
  if (p.zarejestrowana) return;
  if (p.wniosek === null) {
    if (p.podpisyPartii >= liczbaRegulyPartii(w, s, 'partia.podpisyRejestracja')) {
      p.wniosek = s.tydzien;
      zapisz(s, 'partie', `${p.nazwa}: wniosek o rejestrację trafia do sądu.`, p.id);
    }
  } else if (s.tydzien - p.wniosek >= w.t.parametry.rejestracjaTygodnie) {
    p.zarejestrowana = true;
    zapisz(s, 'partie', `Sąd zarejestrował partię ${p.nazwa}.`, p.id, true);
  }
}

/** Politycy się starzeją i umierają z takim samym prawdopodobieństwem jak inni ludzie w ich wieku. */
function smiercLidera(w: Swiat, s: StanGry, p: Partia): void {
  const { umieralnosc } = w.t.swiat;
  const q = umieralnosc[Math.min(umieralnosc.length - 1, Math.floor(p.lider.wiek / 5))]!;
  if (s.tydzien % 52 === 0) p.lider.wiek++;
  if (strumien(s.ziarno, `smierc/${s.tydzien}/${p.id}`).ulamek() >= q / 52) return;
  zmianaLidera(w, s, p, `Zmarł${p.lider.plec === 'k' ? 'a' : ''} ${nazwaOsoby(p.lider)}, lat ${p.lider.wiek}. Partie zawiesiły na kilka dni spór.`, false);
  s.spoleczenstwo.polaryzacja = Math.max(0, s.spoleczenstwo.polaryzacja - 4);
}
/** Następcę wybiera partia spośród swoich ludzi. `zostaje`: poprzedni lider wraca do szeregu, a nie odchodzi z polityki. */
export function zmianaLidera(w: Swiat, s: StanGry, p: Partia, powod: string, zostaje = true, kto?: string): void {
  const stary = p.lider;
  const nowy = s.osoby.find((o) => o.id === kto && o.partia === p.id) ?? s.osoby.filter((o) => o.partia === p.id).sort((a, b) => b.cechy.charyzma + 0.6 * b.ambicja + 0.4 * b.lojalnosc + (b.izba === 0 ? 8 : 0) - a.cechy.charyzma - 0.6 * a.ambicja - 0.4 * a.lojalnosc - (a.izba === 0 ? 8 : 0))[0];
  if (nowy) { const { partia: _p, zaRzadem: _z, ...o } = nowy; p.lider = o; s.osoby = s.osoby.filter((x) => x !== nowy); } else p.lider = losujPolityka(w, s.ziarno, `${p.id}/${s.tydzien}`, nazwiskaZajete(s.partie));
  const funkcja = 'lider partii ' + p.skrot;
  zakoncz(stary, funkcja, s.data);
  zacznij(p.lider, funkcja, s.data);
  if (zostaje) s.osoby.push({ ...stary, partia: p.id, lojalnosc: 55 });
  else if (stary.izba !== null) odejscie(w, s, { o: stary, partia: p.id, lider: false, zaRzadem: false });
  for (const [f, id] of Object.entries(p.zarzad)) if (id === p.lider.id) delete p.zarzad[f];
  for (const f of FUNKCJE_ZARZADU) zakoncz(p.lider, f.funkcja, s.data);
  for (const [r, id] of Object.entries(s.rzad.ministrowie)) if (id === p.lider.id) delete s.rzad.ministrowie[r];
  if (s.rzad.premier === stary.id) { s.rzad.premier = p.lider.id; zakoncz(stary, 'premier', s.data); zacznij(p.lider, 'premier', s.data); }
  const o = s.nastroje.oceny[p.id]!;
  s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [p.id]: { ...o, lider: o.lider * 0.2 + (p.lider.cechy.charyzma - 55) / 6 } } };
  zapisz(s, 'partie', `${powod} ${p.nazwa}: na czele staje ${nazwaOsoby(p.lider)}.`, p.id, true);
}

/**
 * Program idzie za społeczeństwem: raz w roku partia prowadzona przez komputer dopasowuje się do części zmian poglądów.
 * Spraw, w których jej zwolennicy są stanowczy, prawie nie rusza. Gracz zmienia program sam.
 */
export function korektaProgramu(w: Swiat, s: StanGry, p: Partia): void {
  if (p.id === s.gracz || (s.tydzien + p.id.length * 7) % 52 || s.wybory.data) return;
  const linia = w.linia(p.linia);
  const m = w.model(s);
  const wlasne = m.dane.pozycje[p.id] ?? m.nowe.find((n) => n.id === p.id)?.pozycje ?? linia.pozycje;
  const zmiany: string[] = [];
  const poz = s.nastroje.pozycje[p.id]!.map((x, o) => {
    const os = w.t.osie.find((y) => y.id === w.t.model.osie[o])!;
    const przesuniecie = s.spoleczenstwo.opinie.reduce((a, t) => a + t[o]!, 0) / s.spoleczenstwo.opinie.length;
    const cel = wlasne[o]! + w.t.parametry.korektaProgramu * (linia.stanowcze.includes(os.id) ? 0.3 : 1) * przesuniecie;
    const krok = ogranicz(cel - x, -0.4, 0.4);
    if (Math.abs(krok) >= 0.2) zmiany.push(`${os.nazwa.toLowerCase()} (${(krok < 0 ? os.lewy : os.prawy).toLowerCase()})`);
    return ogranicz(x + krok, 1, 7);
  });
  s.nastroje = { ...s.nastroje, pozycje: { ...s.nastroje.pozycje, [p.id]: poz } };
  if (zmiany.length) zapisz(s, 'partie', `Kongres programowy: ${p.nazwa} idzie za zmianą nastrojów. Nowe akcenty: ${zmiany.join(', ')}.`, p.id);
}

/** Z fali społecznej może wyrosnąć nowa partia prowadzona przez komputer. */
export function noweRuchy(w: Swiat, s: StanGry): void {
  if (s.wybory.data && dniDoWyborow(s) < 100) return;
  for (const f of s.spoleczenstwo.fale) {
    const d = znajdz(w.t.fale, f.id, 'fala');
    const x = (s.tydzien - f.od) / f.tygodni;
    if (!d.ruch || f.ruchPowstal || x < 0.25 || x > 0.7) continue;
    const komputerowe = s.partie.filter((p) => p.nowa && p.id !== s.gracz && p.wycofana === undefined);
    if (komputerowe.length >= 3 || s.partie.some((p) => p.linia === d.ruch && p.wycofana === undefined)) continue;
    const los = strumien(s.ziarno, `ruch/${s.tydzien}/${f.id}`);
    if (los.ulamek() >= ((w.t.parametry.ruchProg / (0.45 * f.tygodni)) * s.spoleczenstwo.antysystem) / 50) continue;
    f.ruchPowstal = true;
    const linia = w.linia(d.ruch);
    const wolne = w.t.nazwy.partie[linia.rodzina]!.filter((n) => !s.partie.some((p) => p.nazwa === n));
    if (!wolne.length) continue;
    const nazwa = wybierz(wolne, los);
    const kolory = w.t.nazwy.kolory.filter((k) => !s.partie.some((p) => p.kolor === k));
    const p = utworzPartie(w, s, {
      id: `ruch-${s.tydzien}-${f.id}`, nazwa, skrot: skrotNazwy(nazwa, s.partie), kolor: kolory.length ? wybierz(kolory, los) : '#666666', linia: linia.id,
      lider: losujPolityka(w, s.ziarno, `ruch/${s.tydzien}/${f.id}`, nazwiskaZajete(s.partie)), rozped: 22, styl: wybierz(['internetowy', 'terenowy', 'radykalny'], los), region: wybierz(w.t.swiat.wojewodztwa, los).id,
    });
    zapisz(s, 'partie', `Powstaje nowa partia: ${nazwa} (${linia.nazwa.toLowerCase()}). Wyrosła ze zjawiska „${d.nazwa}”. Prowadzi ją ${nazwaOsoby(p.lider)}.`, p.id, true);
  }
}
export function skrotNazwy(nazwa: string, partie: readonly Partia[]): string {
  const slowa = nazwa.replace(/[^\p{L} ]/gu, '').split(' ').filter((x) => x.length > 1);
  let x = slowa.length > 1 ? slowa.map((y) => y[0]!.toUpperCase()).join('') : nazwa.toUpperCase();
  while (partie.some((p) => p.skrot === x)) x += '2';
  return x;
}
export const przeciwnicy = (w: Swiat, s: StanGry, id: string): Partia[] => grajace(w, s).filter((p) => p.id !== id);
