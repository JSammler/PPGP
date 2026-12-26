/** Wybory głowy państwa: zgłoszenia, podpisy, pierwsza tura, rozmowy o poparciu, druga tura i objęcie urzędu. */
import { policzPoparcie } from '../elektorat.ts';
import { dniWolneWOknie, dodajDni, dodajMiesiace, niedziela, oknoZwykle } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { skutkiLacznie } from '../nastroje.ts';
import { oddajGlosy } from '../prognoza.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { drugaTura, pierwszaTura } from '../wybory.ts';
import type { Odpowiedz } from './akcje.ts';
import { obsadzKancelarie } from './kancelaria.ts';
import { POZIOMY_GLOWY, silaKampanii } from './kampanie.ts';
import { mandaty, osoba, zacznij, zakoncz } from './osoby.ts';
import { zmianaLidera } from './partieGry.ts';
import { dodajWplyw, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { nastrojeZeStanu, roznicaPogladow } from './spoleczenstwo.ts';
import { dodajSprawe, opcjaSprawy } from './sprawy.ts';
import { grajace, nazwaOsoby, ogranicz, partia, wielkoscStruktur, zapisz, type Polityk, type StanGry, type Swiat } from './stan.ts';
import { izbaPl } from './ustawy.ts';
import { zapiszWynik } from './wyniki.ts';

export interface Kandydatura { p: string; id: string; o: Polityk }
const DNI_ZGLOSZEN = 44;
const DNI_DO_DRUGIEJ = 14;
const ordynacjaGlowy = (w: Swiat, s: StanGry) => ordynacjaTypu(w.reguly(s).wybory, w.t.kraj.ustroj.wyboryGlowy, s.data, 'dwie-tury');
const powszechne = (w: Swiat, s: StanGry): boolean => w.ustroj<string>(s, 'ustroj.wyborGlowy') === 'powszechny';
export const doGlosowania = (s: StanGry): number => (s.glowa.wybory ? Math.round((Date.parse(s.glowa.wybory.druga?.data ?? s.glowa.wybory.data) - Date.parse(s.data)) / 86_400_000) : 999);
export const szukajKandydata = (s: StanGry, id: string): { o: Polityk; partia: string } | undefined => (id === s.glowa.id ? { o: s.glowa, partia: s.glowa.partia } : osoba(s, id));
export const potrzebnePodpisy = (w: Swiat, s: StanGry): number => w.ustroj<number>(s, 'ustroj.podpisyGlowy');
/** Kandydaci, którzy są w grze: przed terminem zgłoszeń wszyscy zapowiedziani, potem tylko zarejestrowani. */
export function zgloszeni(_w: Swiat, s: StanGry): Kandydatura[] {
  const g = s.glowa.wybory;
  if (!g) return [];
  return Object.entries(g.kandydaci).sort((a, b) => (a[0] < b[0] ? -1 : 1)).flatMap(([p, id]) => { const x = szukajKandydata(s, id); return x && partia(s, p).wycofana === undefined && !g.odpadli.includes(p) ? [{ p, id, o: x.o }] : []; });
}
export const zmianyKandydata = (w: Swiat, s: StanGry): boolean => !!s.glowa.wybory && !s.glowa.wybory.zamkniete && powszechne(w, s);

/** Jak dobrze sam kandydat pociąga wyborców, niezależnie od partii. */
export const silaKandydata = (s: StanGry, x: Kandydatura): number => (x.o.cechy.charyzma + x.o.cechy.medialnosc - 116) / 75 + (x.id === s.glowa.id ? 0.35 : 0);
function silaPieniedzy(s: StanGry, p: string): number {
  if (p === s.gracz) return POZIOMY_GLOWY[s.glowa.wybory!.poziom]!.sila;
  const kasa = partia(s, p).kasa;
  return POZIOMY_GLOWY[kasa > 22e6 ? 3 : kasa > 9e6 ? 2 : kasa > 3e6 ? 1 : 0]!.sila;
}
/** Głosy na kandydatów w każdej jednostce. Wyborcy partii wybierają głównie jej kandydata, a bez własnego: najbliższego albo wskazanego przez partię. */
export function glosyKandydatow(w: Swiat, s: StanGry, kand: readonly Kandydatura[], klucz: string, tura: 1 | 2 = s.glowa.wybory?.druga ? 2 : 1): number[][] {
  const m = w.model(s);
  const plan = s.glowa.wybory!;
  const poparcie = policzPoparcie(m, skutkiLacznie(m, nastrojeZeStanu(w, s)), w.t.kraj.listy);
  const glosy = klucz === 'badanie' ? poparcie.glosy : oddajGlosy(m, poparcie, w.pole, s.ziarno, `glowa/${klucz}/${tura}`);
  const sr = srednia(w, s);
  const wojewodztwa = [...new Set(m.dane.jednostki.map((j) => j.woj))];
  const frekwencja = w.t.parametry[tura === 1 ? 'frekwencjaGlowa1' : 'frekwencjaGlowa2'];
  const podstawa = kand.map((x) => 1.3 * (silaKandydata(s, x) + silaPieniedzy(s, x.p)) + 1.1 * Math.sqrt(sr[x.p] ?? 0));
  const regionalna = new Map(wojewodztwa.map((v) => [v, kand.map((x) => silaKampanii(w, s, 'glowa', x.p, v))]));
  // Podział wyborców każdej partii w każdym województwie
  const podzial = new Map(wojewodztwa.map((v) => [v, m.partie.map((p) => {
    const q = partia(s, p);
    const wskazany = tura === 2 ? plan.druga?.poparcia[p] : plan.poparcia[p];
    const wagi = kand.map((x, i) => Math.exp(podstawa[i]! + 2.2 * regionalna.get(v)![i]! + (x.p === p ? 3.4 : wskazany === x.p ? 1.3 : 0) - (tura === 2 ? 1.9 : 1.5) * roznicaPogladow(w, s, p, x.p) + (q.relacje[x.p] ?? 0) / 110));
    const razem = wagi.reduce((a, b) => a + b, 0);
    return wagi.map((x) => x / razem);
  })]));
  return m.dane.jednostki.map((j, d) => { const r = podzial.get(j.woj)!; return kand.map((_, i) => { let a = 0; for (let q = 0; q < m.P; q++) a += glosy[d * m.P + q]! * r[q]![i]!; return a * frekwencja; }); });
}

// ---------- Kalendarz ----------

export function tydzienGlowy(w: Swiat, s: StanGry): void {
  const g = s.glowa;
  const { umieralnosc } = w.t.swiat;
  if (s.tydzien % 52 === 0) g.wiek++;
  if (g.elekt && s.data >= g.do) { obejmijUrzad(w, s); return; }
  if (!g.wybory && !g.elekt && strumien(s.ziarno, `glowa/${s.tydzien}`).ulamek() < umieralnosc[Math.min(umieralnosc.length - 1, Math.floor(g.wiek / 5))]! / 52) {
    zapisz(s, 'wybory', `Umiera ${w.t.kraj.ustroj.glowa} ${nazwaOsoby(g)}. Obowiązki przejmuje ${izbaPl(w, 0).marszalek}, a wybory odbędą się w ciągu dwóch miesięcy.`, undefined, true);
    zapowiedz(w, s, dodajDni(s.data, 70 - new Date(s.data).getUTCDay()));
    g.do = s.data;
    return;
  }
  if (!g.wybory) {
    if (g.elekt) return;
    const okno = oknoZwykle(ordynacjaGlowy(w, s), g.do);
    if (s.data < dodajDni(okno.od, -140)) return;
    const dni = dniWolneWOknie(okno, w.t.dniWolne).filter(niedziela);
    zapowiedz(w, s, dni[strumien(s.ziarno, `termin-glowy/${g.do}`).calkowita(dni.length)]!);
    return;
  }
  if (!powszechne(w, s)) { if (s.data >= g.wybory.data) { zglosPartie(w, s, true); wyborPrzezIzby(w, s); } return; }
  zglosPartie(w, s, false);
  zbierajPodpisy(s);
  if (!g.wybory.zamkniete && doGlosowania(s) <= DNI_ZGLOSZEN) zamknijZgloszenia(w, s);
  if (g.wybory.druga) { if (s.data >= g.wybory.druga.data) turaDruga(w, s); else poparciaPartii(w, s); } else if (s.data >= g.wybory.data) turaPierwsza(w, s);
}
function zapowiedz(w: Swiat, s: StanGry, data: string): void {
  const { glowa } = w.t.kraj.ustroj;
  s.glowa.wybory = { data, kandydaci: {}, poparcia: {}, podpisy: {}, odpadli: [], zamkniete: false, poziom: 0 };
  zapisz(s, 'wybory', powszechne(w, s) ? `Wybory, których stawką jest urząd „${glowa}”, odbędą się ${data}.` : `Nową osobę na urząd „${glowa}” wybiorą połączone izby ${data}.`, undefined, true);
  if (s.partie.every((p) => p.id !== s.gracz)) return;
  const ja = partia(s, s.gracz);
  const sr = srednia(w, s);
  if (mozeKandydowac(w, s, s.glowa.id) === null && s.glowa.partia === ja.id) { s.glowa.wybory.kandydaci[ja.id] = s.glowa.id; return; }
  const naj = najlepszyKandydat(w, s, ja.id, false);
  const inny = s.osoby.find((o) => o.id === s.samorzad.doGlowy && o.partia === ja.id && o.wiek >= 35) ?? naj;
  const sojusznik = grajace(w, s).filter((p) => p !== ja && (sr[p.id] ?? 0) > (sr[ja.id] ?? 0)).sort((a, b) => roznicaPogladow(w, s, ja.id, a.id) - roznicaPogladow(w, s, ja.id, b.id))[0];
  dodajSprawe(s, {
    klucz: `glowa/${data}`, typ: 'glowa', tytul: `Kogo wystawiamy? Urząd: ${glowa}`, termin: s.tydzien + 6, domyslna: inny ? 'inny' : 'nikt', dane: { inny: inny?.id ?? '', sojusznik: sojusznik?.id ?? '' }, tekst: `Głosowanie ${data}. Kampania kandydata pokaże partię całemu krajowi, ale słaby wynik zostanie zapamiętany. Pełna lista nazwisk jest na ekranie „Wybory”.`,
    opcje: [
      ...(ja.lider.wiek >= 35 ? [opcjaSprawy('lider', `Kandyduje ${nazwaOsoby(ja.lider)}`, 'Najbardziej znana twarz. Po wygranej partia będzie potrzebować nowego lidera.')] : []),
      ...(inny ? [opcjaSprawy('inny', `Kandyduje ${nazwaOsoby(inny)}`, `Charyzma ${Math.round(inny.cechy.charyzma)}, medialność ${Math.round(inny.cechy.medialnosc)}.`)] : []),
      opcjaSprawy('prawybory', 'Prawybory w partii', 'Wybiorą członkowie. Mobilizuje ludzi, ale wynik nie zależy od Ciebie.'),
      ...(sojusznik ? [opcjaSprawy('poprzyj', `Poprzeć kandydata ${sojusznik.skrot}`, 'Lepsze relacje i mniej kosztów.')] : []), opcjaSprawy('nikt', 'Nie wystawiać nikogo', 'Partia znika z rozmów na kilka miesięcy.'),
    ],
  });
}
/** Powód, dla którego dana osoba nie może kandydować, albo null. */
export function mozeKandydowac(w: Swiat, s: StanGry, id: string): string | null {
  const x = szukajKandydata(s, id);
  if (!x) return 'Nie ma takiej osoby.';
  if (x.o.wiek < 35) return 'Kandydować można od 35. roku życia.';
  if (id === s.glowa.id && s.glowa.kadencja >= (ordynacjaGlowy(w, s).maksKadencji ?? 99)) return 'To już ostatnia dozwolona kadencja.';
  return null;
}
const najlepszyKandydat = (w: Swiat, s: StanGry, p: string, zLiderem = true): Polityk | undefined => [...(zLiderem ? [partia(s, p).lider] : []), ...s.osoby.filter((x) => x.partia === p)].filter((x) => mozeKandydowac(w, s, x.id) === null)
  .map((x) => [x.cechy.charyzma + x.cechy.medialnosc + (x === partia(s, p).lider ? 12 : 0), x] as const).sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1))[0]?.[1];
/** Partie komputera ogłaszają kandydatów w różnych tygodniach. Najmniejsze wolą poprzeć kogoś bliskiego. */
function zglosPartie(w: Swiat, s: StanGry, wszyscy: boolean): void {
  const g = s.glowa.wybory!;
  if (g.zamkniete) return;
  const sr = srednia(w, s);
  const pilne = wszyscy || doGlosowania(s) <= DNI_ZGLOSZEN + 10;
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz || g.kandydaci[p.id] || g.poparcia[p.id] || !p.zarejestrowana || (sr[p.id] ?? 0) < 0.012) continue;
    if (s.glowa.partia === p.id && mozeKandydowac(w, s, s.glowa.id) === null) { oglos(w, s, p.id, s.glowa.id); continue; }
    const los = strumien(s.ziarno, `ogloszenie/${g.data}/${p.id}/${s.tydzien}`);
    if (!pilne && los.ulamek() > 0.16) continue;
    const bliski = (sr[p.id] ?? 0) < 0.06 ? Object.keys(g.kandydaci).filter((q) => (sr[q] ?? 0) > 1.6 * (sr[p.id] ?? 0) && roznicaPogladow(w, s, p.id, q) < 0.85 && (p.relacje[q] ?? 0) > 5).sort((a, b) => roznicaPogladow(w, s, p.id, a) - roznicaPogladow(w, s, p.id, b))[0] : undefined;
    if (bliski) { g.poparcia[p.id] = bliski; zapisz(s, 'wybory', `${p.nazwa} nie wystawia własnego kandydata i popiera kandydaturę ${partia(s, bliski).skrot}.`, p.id, bliski === s.gracz); continue; }
    const naj = najlepszyKandydat(w, s, p.id);
    if (naj) oglos(w, s, p.id, naj.id);
  }
}
function oglos(w: Swiat, s: StanGry, p: string, id: string): void {
  const g = s.glowa.wybory!;
  g.kandydaci[p] = id;
  delete g.poparcia[p];
  zapisz(s, 'wybory', `${partia(s, p).nazwa} ogłasza kandydaturę: ${nazwaOsoby(szukajKandydata(s, id)!.o)}. Urząd: ${w.t.kraj.ustroj.glowa}.`, p, true);
}
/** Decyzja gracza o kandydacie: osoba z partii, poparcie innej partii (`partia/…`) albo nikt. */
export function wystawKandydata(w: Swiat, s: StanGry, kto: string | null): Odpowiedz {
  const g = s.glowa.wybory;
  const ja = partia(s, s.gracz);
  if (!g) return { ok: false, powod: 'Tych wyborów nie ma jeszcze w kalendarzu.' };
  if (g.zamkniete) return { ok: false, powod: 'Zgłoszenia są już zamknięte.' };
  s.sprawy = s.sprawy.filter((x) => x.typ !== 'glowa');
  const zmiana = g.kandydaci[ja.id] && g.kandydaci[ja.id] !== kto;
  if (zmiana) { zmienOcene(s, ja.id, 'wiarygodnosc', -1.5); const x = s.kampanie.glowa?.partie[ja.id]; if (x) x.impet -= 0.04; }
  if (kto === null) { delete g.kandydaci[ja.id]; delete g.poparcia[ja.id]; return { ok: true, opis: 'Partia nie wystawia kandydata.' }; }
  if (kto.startsWith('partia/')) {
    const q = kto.slice(7);
    if (!g.kandydaci[q] && !grajace(w, s).some((p) => p.id === q)) return { ok: false, powod: 'Ta partia nie ma kandydata.' };
    delete g.kandydaci[ja.id];
    if (g.poparcia[ja.id] !== q) { const p = partia(s, q); p.relacje[ja.id] = ogranicz((p.relacje[ja.id] ?? 0) + 15, -100, 100); }
    g.poparcia[ja.id] = q;
    zapisz(s, 'wybory', `${ja.nazwa} popiera kandydaturę ${partia(s, q).skrot}.`, ja.id, true);
    return { ok: true, opis: `Popieracie kandydata partii ${partia(s, q).skrot}.` };
  }
  const nie = mozeKandydowac(w, s, kto);
  if (nie) return { ok: false, powod: nie };
  if (szukajKandydata(s, kto)!.partia !== ja.id) return { ok: false, powod: 'Ta osoba nie należy do Waszej partii.' };
  if (g.kandydaci[ja.id] !== kto) { oglos(w, s, ja.id, kto); g.podpisy[ja.id] = zmiana ? 0 : (g.podpisy[ja.id] ?? 0); }
  return { ok: true, opis: `Kandyduje ${nazwaOsoby(szukajKandydata(s, kto)!.o)}. ${zmiana ? 'Podpisy trzeba zbierać od nowa.' : 'Rusza zbiórka podpisów.'}` };
}
export function prawybory(w: Swiat, s: StanGry): Odpowiedz {
  const ja = partia(s, s.gracz);
  const los = strumien(s.ziarno, `prawybory/${s.tydzien}`);
  const lista = [ja.lider, ...s.osoby.filter((o) => o.partia === ja.id)].filter((o) => mozeKandydowac(w, s, o.id) === null).map((o) => [o.cechy.charyzma + 0.6 * o.cechy.medialnosc + 0.4 * o.lojalnosc + (o === ja.lider ? 10 : 0) + 14 * normalna(los), o] as const).sort((a, b) => b[0] - a[0]).slice(0, 3);
  if (!lista.length) return { ok: false, powod: 'Nikt w partii nie spełnia warunków.' };
  for (const o of s.osoby) if (o.partia === ja.id) o.lojalnosc = ogranicz(o.lojalnosc + 2, 0, 100);
  dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: 'Prawybory', partia: ja.id, sila: 0.04 });
  const x = wystawKandydata(w, s, lista[0]![1].id);
  if (!x.ok) return x;
  return { ok: true, opis: `Prawybory wygrywa ${nazwaOsoby(lista[0]![1])}${lista[1] ? `, dalej ${lista.slice(1).map(([, o]) => nazwaOsoby(o)).join(' i ')}` : ''}. ${x.opis}` };
}
function zbierajPodpisy(s: StanGry): void {
  const g = s.glowa.wybory!;
  if (g.zamkniete) return;
  for (const p of Object.keys(g.kandydaci)) {
    const q = partia(s, p);
    const popiera = Object.entries(g.poparcia).filter(([, x]) => x === p).map(([x]) => partia(s, x));
    const ile = [q, ...popiera].reduce((a, x) => a + 8500 + 700 * wielkoscStruktur(x), 0) * (0.85 + 0.3 * strumien(s.ziarno, `podpisy-glowa/${s.tydzien}/${p}`).ulamek());
    g.podpisy[p] = Math.round((g.podpisy[p] ?? 0) + ile);
  }
}
/** Dzień lidera przy zbiórce podpisów. */
export function zbiorkaPodpisow(w: Swiat, s: StanGry): Odpowiedz {
  const g = s.glowa.wybory;
  const ja = partia(s, s.gracz);
  if (!g?.kandydaci[ja.id] || g.zamkniete) return { ok: false, powod: 'Zbiórka się nie toczy.' };
  if ((g.podpisy[ja.id] ?? 0) >= 1.2 * potrzebnePodpisy(w, s)) return { ok: false, powod: 'Podpisów jest już dość, razem z zapasem.' };
  if (ja.dni < 1) return { ok: false, powod: 'Potrzebny jest jeden dzień lidera.' };
  ja.dni -= 1;
  const ile = Math.round(9000 + 350 * wielkoscStruktur(ja));
  g.podpisy[ja.id] = (g.podpisy[ja.id] ?? 0) + ile;
  return { ok: true, opis: `Lider staje przy stoliku. Przybyło ${ile.toLocaleString('pl-PL')} podpisów.` };
}
export function poziomKampaniiGlowy(s: StanGry, poziom: number): Odpowiedz {
  const g = s.glowa.wybory;
  const k = POZIOMY_GLOWY[poziom];
  const ja = partia(s, s.gracz);
  if (!g?.kandydaci[ja.id]) return { ok: false, powod: 'Partia nie ma kandydata.' };
  if (!k) return { ok: false, powod: 'Nie ma takiej kampanii.' };
  const doplata = k.zl - POZIOMY_GLOWY[g.poziom]!.zl;
  if (doplata < 0) return { ok: false, powod: 'Te pieniądze są już wydane.' };
  if (doplata > ja.kasa) return { ok: false, powod: 'Nie ma tylu pieniędzy w kasie.' };
  ja.kasa -= doplata; g.poziom = poziom;
  return { ok: true, opis: `Kampania kandydata: ${k.nazwa.toLowerCase()}.` };
}
function zamknijZgloszenia(w: Swiat, s: StanGry): void {
  const g = s.glowa.wybory!;
  g.zamkniete = true;
  const prog = potrzebnePodpisy(w, s);
  for (const p of Object.keys(g.kandydaci)) if ((g.podpisy[p] ?? 0) < prog) {
    g.odpadli.push(p);
    zapisz(s, 'wybory', `${nazwaOsoby(szukajKandydata(s, g.kandydaci[p]!)!.o)} (${partia(s, p).skrot}) nie wystartuje. Zebrano ${(g.podpisy[p] ?? 0).toLocaleString('pl-PL')} z ${prog.toLocaleString('pl-PL')} wymaganych podpisów.`, p, true);
  }
  for (const [p, q] of Object.entries(g.poparcia)) if (g.odpadli.includes(q)) delete g.poparcia[p];
  zapisz(s, 'wybory', `Kandydaci zarejestrowani. W wyborach startują: ${zgloszeni(w, s).map((x) => `${nazwaOsoby(x.o)} (${partia(s, x.p).skrot})`).join(', ')}.`, undefined, true);
}

// ---------- Głosowania ----------

const procent = (x: number): string => `${x.toFixed(1).replace('.', ',')}%`;
/** Kandydata niezależnego od listy partyjnej opisujemy nazwiskiem, a partię podajemy w nawiasie. */
function zapiszTure(w: Swiat, s: StanGry, kand: readonly Kandydatura[], g: number[][], tura: 1 | 2, zwyciezca: string | null, opis: string): Record<string, number> {
  const suma = kand.map((_, i) => g.reduce((a, x) => a + x[i]!, 0));
  const razem = suma.reduce((a, b) => a + b, 0) || 1;
  const data = tura === 1 ? s.glowa.wybory!.data : s.glowa.wybory!.druga!.data;
  zapiszWynik(w, s, {
    rodzaj: 'glowa', tura, tytul: `Wybory prezydenckie, ${tura === 1 ? 'pierwsza' : 'druga'} tura`, data, frekwencja: (100 * razem) / s.ludnosc.uprawnieni.reduce((a, b) => a + b, 0), jednostki: g, zwyciezca, opis,
    listy: kand.map((x, i) => ({ id: x.p, nazwa: `${nazwaOsoby(x.o)} (${partia(s, x.p).skrot})`, skrot: x.o.nazwisko, czlonkowie: [x.p, ...Object.entries((tura === 2 ? s.glowa.wybory!.druga!.poparcia : s.glowa.wybory!.poparcia)).filter(([, q]) => q === x.p).map(([p]) => p)], forma: 'komitet' as const, kolor: partia(s, x.p).kolor, procent: (100 * suma[i]!) / razem, mandaty: null, podzial: {} })), dodatkowe: [],
  });
  return Object.fromEntries(kand.map((x, i) => [x.p, (100 * suma[i]!) / razem]));
}
function turaPierwsza(w: Swiat, s: StanGry): void {
  const g = s.glowa.wybory!;
  const kand = zgloszeni(w, s);
  if (!kand.length) { s.glowa.do = dodajMiesiace(s.glowa.do, 3); delete s.glowa.wybory; return; }
  const glosy = glosyKandydatow(w, s, kand, g.data, 1);
  const los = { los: strumien(s.ziarno, `glowa-remis/${g.data}`), protokol: [] };
  const suma = kand.map((x, i) => ({ id: x.p, glosy: Math.round(glosy.reduce((a, y) => a + y[i]!, 0)) }));
  const r = kand.length === 1 ? ({ typ: 'wybrany', kto: kand[0]!.p } as const) : pierwszaTura(ordynacjaGlowy(w, s), suma, los);
  const kto = r.typ === 'wybrany' ? r.kto : null;
  const osobaP = (p: string): string => nazwaOsoby(kand.find((x) => x.p === p)!.o);
  const wynik = zapiszTure(w, s, kand, glosy, 1, kto, r.typ === 'druga-tura' ? `Nikt nie zdobył połowy głosów. Za dwa tygodnie druga tura: ${r.finalisci.map(osobaP).join(' i ')}.` : 'Rozstrzygnięcie już w pierwszej turze.');
  g.pierwsza = wynik;
  const kolej = Object.entries(wynik).sort((a, b) => b[1] - a[1]);
  zapisz(s, 'wybory', `Pierwsza tura wyborów, urząd „${w.t.kraj.ustroj.glowa}”: ${kolej.slice(0, 5).map(([p, x]) => `${osobaP(p)} ${procent(x)}`).join(', ')}.${kto ? '' : ' Będzie druga tura.'}`, undefined, true);
  const sr = srednia(w, s);
  for (const x of kand) {
    const roznica = wynik[x.p]! / 100 - (sr[x.p] ?? 0);
    zmienOcene(s, x.p, 'lider', ogranicz(roznica * 25, -3, 3));
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Wybory prezydenckie', partia: x.p, sila: ogranicz(0.6 * roznica, -0.05, 0.08) });
    const p = partia(s, x.p); p.znajomosc = ogranicz(p.znajomosc + 25 * (1 - p.znajomosc / 100), 0, 100);
  }
  if (kto) { rozstrzygnij(w, s, kto, [wynik], kand); return; }
  if (r.typ !== 'druga-tura') throw new Error('Pierwsza tura bez rozstrzygnięcia');
  g.druga = { data: dodajDni(g.data, DNI_DO_DRUGIEJ), finalisci: [...r.finalisci] as [string, string], poparcia: {}, proszeni: [], dlugi: [] };
  const [a, b] = g.druga.finalisci;
  if (g.druga.finalisci.includes(s.gracz)) return;
  dodajSprawe(s, {
    klucz: `glowa-druga/${g.data}`, typ: 'glowa-druga', tytul: 'Kogo poprzecie w drugiej turze?', termin: s.tydzien + 1, domyslna: 'nikt', dane: {},
    tekst: `W grze zostali ${osobaP(a)} (${partia(s, a).skrot}, ${procent(wynik[a]!)}) i ${osobaP(b)} (${partia(s, b).skrot}, ${procent(wynik[b]!)}). Oba sztaby dzwonią do Was od rana.`,
    opcje: [
      ...[a, b].flatMap((p) => [opcjaSprawy(`za/${p}`, `Poprzeć: ${osobaP(p)}`, `Różnica programowa: ${roznicaPogladow(w, s, s.gracz, p) < 0.9 ? 'mała' : roznicaPogladow(w, s, s.gracz, p) < 1.7 ? 'spora' : 'ogromna, Wasi wyborcy tego nie zrozumieją'}. Relacje wyraźnie się poprawią.`), opcjaSprawy(`umowa/${p}`, `Poparcie dla ${partia(s, p).skrot} za obietnicę`, 'Zażądacie głosów przy Waszym projekcie. Mogą odmówić, a wtedy zostaniecie bez niczego.')]),
      opcjaSprawy('nikt', 'Nie wskazywać nikogo', 'Wyborcy zdecydują sami.'),
    ],
  });
}
export function rozstrzygnijDruga(w: Swiat, s: StanGry, opcja: string): Odpowiedz {
  const g = s.glowa.wybory?.druga;
  if (!g) return { ok: true, opis: 'Wybory już się odbyły.' };
  const [co, p] = opcja.split('/') as [string, string?];
  if (co === 'nikt' || !p) { g.poparcia[s.gracz] = null; return { ok: true, opis: 'Każdy wyborca zdecyduje sam.' }; }
  const q = partia(s, p);
  const roznica = roznicaPogladow(w, s, s.gracz, p);
  if (co === 'umowa') {
    const chce = 0.35 + 6 * (srednia(w, s)[s.gracz] ?? 0) - 0.3 * roznica + (q.relacje[s.gracz] ?? 0) / 150;
    if (strumien(s.ziarno, `umowa-druga/${s.data}/${p}`).ulamek() > chce) { g.poparcia[s.gracz] = null; return { ok: true, opis: `${q.nazwa} odmawia targów. Zostajecie z boku.` }; }
    s.parlament.wnioski[`dlug/${p}/${s.gracz}`] = s.tydzien;
  }
  g.poparcia[s.gracz] = p;
  q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) + 14, -100, 100);
  if (roznica > 1.6) { zmienOcene(s, s.gracz, 'wiarygodnosc', -3); dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Zaskakujące poparcie w drugiej turze', partia: s.gracz, sila: -0.04 }); }
  zapisz(s, 'wybory', `${partia(s, s.gracz).nazwa} popiera w drugiej turze: ${nazwaOsoby(szukajKandydata(s, s.glowa.wybory!.kandydaci[p]!)!.o)}.`, s.gracz, true);
  return { ok: true, opis: `Poparcie ogłoszone.${co === 'umowa' ? ` ${q.skrot} jest Wam winna głosy przy następnym projekcie.` : ''}${roznica > 1.6 ? ' Część wyborców jest w szoku.' : ''}` };
}
/** Partie, które odpadły, wskazują swojego kandydata albo milczą. */
function poparciaPartii(w: Swiat, s: StanGry): void {
  const g = s.glowa.wybory!.druga!;
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz || g.finalisci.includes(p.id) || p.id in g.poparcia) continue;
    const x = g.finalisci.map((q) => [roznicaPogladow(w, s, p.id, q) - (p.relacje[q] ?? 0) / 70, q] as const).sort((a, b) => a[0] - b[0]);
    const pewne = x[1]![0] - x[0]![0] > 0.35 && x[0]![0] < 1.5;
    // Do sztabu gracza można jeszcze zadzwonić, więc niezdecydowani czekają kilka dni
    if (!pewne && g.finalisci.includes(s.gracz) && s.data < dodajDni(g.data, -4)) continue;
    g.poparcia[p.id] = pewne ? x[0]![1] : null;
    zapisz(s, 'wybory', pewne ? `${p.nazwa} wzywa do głosowania w drugiej turze na kandydata ${partia(s, x[0]![1]).skrot}.` : `${p.nazwa} nie wskazuje nikogo w drugiej turze.`, p.id, g.finalisci.includes(s.gracz));
  }
}
/** Finalista prosi o poparcie. Każdą partię można poprosić raz. */
export function prosOPoparcie(w: Swiat, s: StanGry, p: string, sposob: 'program' | 'obietnica'): Odpowiedz {
  const g = s.glowa.wybory?.druga;
  const ja = partia(s, s.gracz);
  if (!g?.finalisci.includes(ja.id)) return { ok: false, powod: 'Waszego kandydata nie ma w drugiej turze.' };
  const q = partia(s, p);
  if (g.finalisci.includes(p) || q.wycofana !== undefined || p === w.t.kraj.zbiorcza) return { ok: false, powod: 'Z tą partią nie ma o czym rozmawiać.' };
  if (g.poparcia[p] === ja.id) return { ok: false, powod: 'Już Was popierają.' };
  if (g.poparcia[p]) return { ok: false, powod: 'Poparli już Waszego rywala.' };
  if (g.proszeni.includes(p)) return { ok: false, powod: 'Odpowiedź już znacie.' };
  if (ja.dni < 1) return { ok: false, powod: 'Rozmowa zajmuje jeden dzień lidera.' };
  ja.dni -= 1; g.proszeni.push(p);
  const rywal = g.finalisci.find((x) => x !== ja.id)!;
  const szansa = 0.45 + 0.45 * (roznicaPogladow(w, s, p, rywal) - roznicaPogladow(w, s, p, ja.id)) + (q.relacje[ja.id] ?? 0) / 160 + (ja.lider.cechy.negocjacje - 55) / 160 + (sposob === 'obietnica' ? 0.25 : 0);
  if (strumien(s.ziarno, `prosba/${g.data}/${p}`).ulamek() > szansa) { g.poparcia[p] = null; return { ok: false, powod: `${q.nazwa} nie poprze nikogo.` }; }
  g.poparcia[p] = ja.id;
  if (sposob === 'obietnica') s.parlament.wnioski[`dlug/${ja.id}/${p}`] = s.tydzien;
  zapisz(s, 'wybory', `${q.nazwa} popiera Waszego kandydata w drugiej turze.${sposob === 'obietnica' ? ' W zamian liczy na Wasze głosy przy swoim projekcie.' : ''}`, ja.id, true);
  return { ok: true, opis: `${q.nazwa} wzywa do głosowania na Waszego kandydata.` };
}
function turaDruga(w: Swiat, s: StanGry): void {
  const g = s.glowa.wybory!;
  const kand = zgloszeni(w, s).filter((x) => g.druga!.finalisci.includes(x.p));
  if (!kand.length) { s.glowa.do = dodajMiesiace(s.glowa.do, 3); delete s.glowa.wybory; return; }
  const glosy = glosyKandydatow(w, s, kand, g.data, 2);
  const los = { los: strumien(s.ziarno, `glowa-remis2/${g.data}`), protokol: [] };
  const d = kand.length === 1 ? ({ typ: 'wybrany', kto: kand[0]!.p } as const) : drugaTura(kand.map((x, i) => ({ id: x.p, glosy: Math.round(glosy.reduce((a, y) => a + y[i]!, 0)) })), los);
  const kto = d.typ === 'wybrany' ? d.kto : kand[0]!.p;
  const druga = zapiszTure(w, s, kand, glosy, 2, kto, `Wygrywa ${nazwaOsoby(kand.find((x) => x.p === kto)!.o)}.`);
  rozstrzygnij(w, s, kto, [g.pierwsza!, druga], kand);
}
function rozstrzygnij(w: Swiat, s: StanGry, kto: string, tury: Record<string, number>[], kand: readonly Kandydatura[]): void {
  const g = s.glowa;
  const plan = g.wybory!;
  const x = kand.find((y) => y.p === kto)!;
  const { glowa } = w.t.kraj.ustroj;
  const od = g.do > s.data ? g.do : s.data;
  zapisz(s, 'wybory', `Wybory, urząd „${glowa}”: wygrywa ${nazwaOsoby(x.o)} (${partia(s, kto).skrot}), ${procent(tury.at(-1)![kto]!)}. ${od > s.data ? `Kadencja zaczyna się ${od}.` : 'Urząd obejmie od razu.'}`, kto, true);
  dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Zwycięstwo w wyborach prezydenckich', partia: kto, sila: 0.06 });
  const wszyscy = Object.fromEntries(Object.entries(plan.kandydaci).filter(([p]) => p in tury[0]!).map(([p, id]) => [p, nazwaOsoby(szukajKandydata(s, id)?.o ?? x.o)]));
  const nowa = JSON.parse(JSON.stringify(x.o)) as Polityk;
  g.elekt = { osoba: nowa, partia: kto, ostatnie: { data: plan.druga?.data ?? plan.data, tury, kandydaci: wszyscy } };
  delete g.wybory;
  if (g.elekt && s.data >= g.do) obejmijUrzad(w, s);
}
function obejmijUrzad(w: Swiat, s: StanGry): void {
  const g = s.glowa;
  const { osoba: o, partia: p, ostatnie } = g.elekt!;
  const { glowa } = w.t.kraj.ustroj;
  const od = g.do > s.data ? g.do : s.data;
  const zostaje = o.id === g.id;
  if (!zostaje) zakoncz(g, glowa, od);
  const swieza = osoba(s, o.id)?.o ?? o;
  s.glowa = { ...(JSON.parse(JSON.stringify(swieza)) as Polityk), izba: null, partia: p, do: dodajMiesiace(od, 12 * ordynacjaGlowy(w, s).kadencjaLat), kadencja: zostaje ? g.kadencja + 1 : 1, ostatnie, kancelaria: zostaje ? g.kancelaria : {} };
  zapisz(s, 'wybory', `Zaprzysiężenie: ${nazwaOsoby(s.glowa)} obejmuje urząd „${glowa}”.`, p, true);
  if (zostaje) return;
  zacznij(s.glowa, glowa, od);
  obsadzKancelarie(w, s);
  const q = partia(s, p);
  if (q.lider.id === o.id) { zmianaLidera(w, s, q, `${nazwaOsoby(q.lider)} obejmuje najwyższy urząd i oddaje partię.`, false); if (s.rzad.premier === o.id) s.rzad.premier = q.lider.id; } else s.osoby = s.osoby.filter((x) => x.id !== o.id);
}
/** Po zmianie ustroju wybierają połączone izby: kluby popierają najbliższego kandydata, a bez większości odpada najsłabszy. */
function wyborPrzezIzby(w: Swiat, s: StanGry): void {
  const [a, b] = [mandaty(s, 0), mandaty(s, 1)];
  const kand = zgloszeni(w, s);
  let zostali = [...kand];
  if (!zostali.length) { s.glowa.do = dodajMiesiace(s.glowa.do, 3); delete s.glowa.wybory; return; }
  const tury: Record<string, number>[] = [];
  let kto: string | undefined;
  while (!kto) {
    const glosy: Record<string, number> = Object.fromEntries(zostali.map((x) => [x.p, 0]));
    for (const p of s.partie) { const ile = (a[p.id] ?? 0) + (b[p.id] ?? 0); const wybor = zostali.map((x) => [x.p === p.id ? -9 : roznicaPogladow(w, s, p.id, x.p) - (p.relacje[x.p] ?? 0) / 60, x.p] as const).sort((q, r) => q[0] - r[0])[0]!; glosy[wybor[1]]! += ile; }
    const razem = Object.values(glosy).reduce((q, r) => q + r, 0) || 1;
    tury.push(Object.fromEntries(Object.entries(glosy).map(([p, n]) => [p, (100 * n) / razem])));
    const naj = Object.entries(glosy).sort((q, r) => r[1] - q[1])[0]!;
    if (naj[1] * 2 > razem || zostali.length === 1) kto = naj[0];
    else { const odpada = Object.entries(glosy).sort((q, r) => q[1] - r[1])[0]![0]; zostali = zostali.filter((x) => x.p !== odpada); }
  }
  rozstrzygnij(w, s, kto, tury, kand);
}
