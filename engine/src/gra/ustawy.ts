/** Droga projektu: od złożenia przez obie izby do podpisu. Kluby głosują według linii, interesu wyborców, umów i relacji. */
import { pchnij } from './rozped.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { sprawdzUmowe } from './koalicja.ts';
import { pytanieGlowy, wagaProsby, watpliwosci, wyrokPrzedPodpisem } from './trybunal.ts';
import { dodajDni } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, glosZWyniku, prognozaGlosowania, wynikTekst, type DoGlosowania, type Powod, type Stanowisko } from './glosowania.ts';
import { mandaty, wIzbie, type Czlowiek } from './osoby.ts';
import { hareNiemeyer } from '../podzial.ts';
import { faza, zmienOcene, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, wielkoscStruktur, zapisz, znajdz, type Druk, type Glosowanie, type Izba, type Porazka, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import type { Program, Skutek, ZmianaUstroju } from './tresc.ts';
import { budzetRoku, powodyBudzetu, straconeProby } from './budzet.ts';
import { skrocKadencje } from './rzad.ts';
import { glosujPoprawki, poprawkiKlubow, przyjetePoprawki, wzorPoprawki } from './poprawki.ts';

export const KONCOWE = new Set<Druk['etap']>(['obowiazuje', 'odrzucony', 'wycofany', 'zawetowany', 'niekonstytucyjny', 'wygasl']);
export const wToku = (s: StanGry): Druk[] => s.parlament.druki.filter((d) => !KONCOWE.has(d.etap));
export const drukId = (s: StanGry, id: number): Druk => { const d = s.parlament.druki.find((x) => x.id === id); if (!d) throw new Error(`Nie ma druku ${id}`); return d; };
export const szefRzadu = (s: StanGry): string => Object.entries(s.rzad.udzial).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
export const izbaPl = (w: Swiat, i: Izba) => w.t.kraj.ustroj.izby[i];
const tygodnie = (dni: number): number => Math.max(1, Math.round(dni / 7));
const ustroj = (w: Swiat, d: Druk): ZmianaUstroju[] => d.tresc.map((t) => znajdz(w.t.ustroj, t, 'zmiana ustroju'));
export const programDruku = (w: Swiat, d: Druk): Program => w.program(d.tresc[0]!);
/** Kierunek po złagodzeniu przesuwa się w stronę środka skali. */
export const kierunekSkali = (k: number, skala: number): number => (skala < 1 ? 4 + (k - 4) * 0.6 : k);

type Czesc = Pick<Druk, 'rodzaj' | 'tresc' | 'skala' | 'kto' | 'tryb'> & Partial<Pick<Druk, 'umowy' | 'nowa' | 'id' | 'budzet' | 'wnioski'>>;
const budzet = (w: Swiat, s: StanGry): number => budzetProgramow(w, s) - s.rzad.programy.reduce((a, p) => a + w.program(p.id).kosztMld * (p.skala ?? 1), 0);
/** Ile rocznie można wydać na nowe programy: zależy od limitu długu i od tego, jak dług rośnie. */
export const budzetProgramow = (w: Swiat, s: StanGry): number => Math.round(Math.max(5, w.t.parametry.budzetNaProgramy + 1.5 * (w.ustroj<number>(s, 'ustroj.limitDlugu') - 60) - 1.5 * Math.max(0, s.spoleczenstwo.makro['dlug']! - w.t.swiat.makro['dlug']!.start) + 6 * Math.max(0, (s.tydzien / 52) - 1) + 8 * (budzetRoku(s)?.b.deficyt ?? 0)));

export function interesGrup(w: Swiat, s: StanGry, id: string, skutki: readonly Skutek[]): number {
  const n = w.sklonnosci(id);
  return skutki.reduce((a, x) => a + (x.co === 'grupa' ? x.delta * (n[x.id] ?? 1) ** 1.6 : 0), 0) / 16 * (s ? 1 : 0);
}

const OS_SUMIENIA = 'swiatopoglad';
/** Klauzula sumienia z umowy koalicyjnej zwalnia klub z lojalności w sprawach światopoglądowych. */
const sumienie = (w: Swiat, s: StanGry, d: Pick<Czesc, 'rodzaj' | 'tresc'>, id: string): boolean => !!s.rzad.umowa[id]?.sumienie && (d.rodzaj === 'program' || d.rodzaj === 'uchylenie') && w.program(d.tresc[0]!).os === OS_SUMIENIA;
/** Co klub myśli o projekcie i dlaczego. Ta sama funkcja dla wszystkich partii, także gracza. */
export function ocenaDruku(w: Swiat, s: StanGry, d: Czesc, id: string): Stanowisko {
  const powody: Powod[] = [];
  const dodaj = (sila: number, tak: string, nie: string): number => { if (Math.abs(sila) >= 0.12) powody.push({ tekst: sila > 0 ? tak : nie, sila: Math.round(sila * 100) / 100 }); return sila; };
  const poz = s.nastroje.pozycje[id]!;
  const linia = w.linia(partia(s, id).linia);
  const oIndeks = (os: string): number => w.t.model.osie.indexOf(os);
  const rozna = (os: string, k: number): number => ogranicz(1.1 - 0.75 * Math.abs(k - poz[oIndeks(os)]!) * (linia.stanowcze.includes(os) ? 1.3 : 1), -2.2, 1.1);
  let x = 0;
  const wRzadzie = !!s.rzad.udzial[id];
  // Budżet to sprawdzian całej koalicji: przeciw własnemu rządowi głosuje tylko partner, który i tak chce odejść
  if (d.budzet && wRzadzie) x += dodaj(0.4 + (s.rzad.zadowolenie[id] ?? 70) / 60, 'To budżet naszego rządu', '');
  if (d.budzet) for (const p of [...powodyBudzetu(w, s, d.budzet, id, srednia(w, s)[id] ?? 0), ...ostatniaProba(w, s, d.budzet.rok, id)]) { powody.push(p); x += p.sila; }
  else if (d.rodzaj === 'program' || d.rodzaj === 'uchylenie') {
    const p = w.program(d.tresc[0]!);
    const znak = d.rodzaj === 'uchylenie' ? -1 : 1;
    const os = znajdz(w.t.osie, p.os, 'oś').nazwa.toLowerCase();
    x += dodaj(znak * rozna(p.os, kierunekSkali(p.kierunek, d.skala)), `Zgodne z linią partii (${os})`, `Sprzeczne z linią partii (${os})`);
    x += dodaj(znak * ogranicz(d.skala * interesGrup(w, s, id, p.skutki), -0.9, 0.9), 'Zyskują nasi wyborcy', 'Tracą nasi wyborcy');
    x += dodaj(znak * ogranicz((-p.efekt / 10) * (s.spoleczenstwo.problemy[p.problem]!.uwaga / 60) * 0.4, -0.4, 0.4), 'Ludzie czekają na rozwiązanie', 'Pogłębi problem');
    const wrazliwosc = 0.4 + (poz[oIndeks(w.t.model.osie[0]!)]! - 1) / 6;
    const koszt = znak * p.kosztMld * d.skala;
    x += dodaj(koszt > 0 ? -(koszt / 30) * wrazliwosc : (-koszt / 60) * wrazliwosc, 'Oszczędność dla budżetu', 'Za drogie');
    if (wRzadzie && koszt > 0 && koszt > Math.max(0, budzet(w, s))) x += dodaj(-1.6, '', 'Minister finansów: brak pieniędzy');
    if (znak > 0 && partia(s, id).obietnice.some((o) => o.program === p.id)) x += dodaj(1, 'To nasza obietnica', '');
    const termin = p.ue && znak > 0 ? s.unia.wdrozenia.find((q) => q.program === p.id) : undefined;
    if (termin) x += dodaj((wRzadzie ? 1 : 0.45) + 0.2 * termin.krok, 'Unijny termin: zwłoka kosztuje', '');
    if (wRzadzie && s.rzad.postulaty.some((q) => q.program === p.id) && znak > 0) x += dodaj(1.3, 'Zapisane w umowie koalicyjnej', '');
    if (wRzadzie && znak > 0 && s.rzad.umowa[id]?.rezygnacje?.includes(p.id)) x += dodaj(-1.6, '', 'Umowa koalicyjna tego zabrania');
  } else {
    const z = d.tresc.map((t) => znajdz(w.t.ustroj, t, 'zmiana ustroju'));
    const sr = srednia(w, s)[id] ?? 0;
    const male = ogranicz((0.13 - sr) * 9, -0.9, 0.9);
    const ile = Math.sqrt(z.length);
    x += dodaj(z.reduce((a, y) => a + rozna(y.os, y.kierunek), 0) / ile, 'Zgodne z naszym programem', 'Sprzeczne z naszym programem');
    x += dodaj(z.reduce((a, y) => a + (y.interes === 'male' ? male : y.interes === 'duze' ? -male : y.interes === 'rzad' ? (wRzadzie ? 0.5 : -0.5) : y.interes === 'opozycja' ? (wRzadzie ? -0.5 : 0.5) : 0), 0) / ile, 'Wzmocni naszą pozycję', 'Osłabi naszą pozycję');
    x += dodaj(ogranicz(z.reduce((a, y) => a + interesGrup(w, s, id, y.skutki), 0) / ile, -0.8, 0.8), 'Zyskują nasi wyborcy', 'Tracą nasi wyborcy');
    if (d.rodzaj === 'konstytucja') x += dodaj(d.nowa ? -0.7 : -0.35, '', d.nowa ? 'Nowa konstytucja wymaga szerokiej zgody' : 'Konstytucji nie zmienia się bez potrzeby');
  }
  if (d.kto === id) x += dodaj(3, 'Nasz projekt', '');
  else {
    if (d.tryb === 'rzadowy' && d.rodzaj !== 'konstytucja') x += wRzadzie ? (sumienie(w, s, d, id) ? dodaj(0, '', '') : dodaj(1.25, 'Lojalność wobec koalicji', '')) : dodaj(-(0.25 + s.spoleczenstwo.polaryzacja / 220), '', 'To projekt rządu, a my jesteśmy w opozycji');
    else if (wRzadzie && !s.rzad.udzial[d.kto] && d.tryb !== 'obywatelski') x += dodaj(-0.35, '', 'To projekt opozycji');
    const r = partia(s, id).relacje[d.kto] ?? 0;
    if (d.tryb !== 'obywatelski') x += dodaj(r / 75, `Dobre relacje: ${partia(s, d.kto).skrot}`, `Złe relacje: ${partia(s, d.kto).skrot}`);
  }
  const poprawki = przyjetePoprawki(d);
  if (poprawki.length) {
    const baza = x;
    for (const q of poprawki) {
      const z = wzorPoprawki(w, q);
      if (q.kto === id) x += dodaj(0.9, 'Przyjęto naszą poprawkę', '');
      else x += dodaj((baza < 0 ? z.laczy * 0.8 : -z.drazni * 0.6) + ogranicz(interesGrup(w, s, id, z.skutki), -0.4, 0.4), `Poprawka: ${z.nazwa.toLowerCase()}`, `Poprawka: ${z.nazwa.toLowerCase()}`);
    }
  }
  const umowa = d.umowy?.[id];
  if (umowa) powody.push({ tekst: 'Uzgodnione w rozmowach', sila: umowa === 'za' ? 2 : umowa === 'przeciw' ? -2 : 0 });
  powody.sort((a, b) => Math.abs(b.sila) - Math.abs(a.sila));
  return { glos: umowa ?? glosZWyniku(x), wynik: x, powody };
}
/** Stanowisko w głosowaniu: gracz może nakazać co innego, niż wynika z linii. */
export function stanowisko(w: Swiat, s: StanGry, d: Druk, id: string): Stanowisko {
  const o = ocenaDruku(w, s, d, id);
  const moje = id === s.gracz ? s.parlament.stanowiska[d.id] : undefined;
  return moje ? { ...o, glos: moje } : o;
}
export const NEUTRALNE: Stanowisko = { glos: 'wolne', wynik: 0, powody: [] };
export const zdanieRzadu = (s: StanGry, f: (id: string) => Stanowisko): Stanowisko => { const p = szefRzadu(s); return p && s.partie.some((x) => x.id === p) ? f(p) : NEUTRALNE; };
const osobiste = (w: Swiat, d: Druk): DoGlosowania['osobiste'] => {
  const o = (os: string, k: number) => ({ os: w.t.model.osie.indexOf(os), kierunek: k });
  if (d.budzet) return [];
  if (d.rodzaj === 'program') { const p = programDruku(w, d); return [o(p.os, kierunekSkali(p.kierunek, d.skala))]; }
  if (d.rodzaj === 'uchylenie') { const p = programDruku(w, d); return [o(p.os, 8 - p.kierunek)]; }
  return ustroj(w, d).map((z) => o(z.os, z.kierunek));
};
function przygotuj(w: Swiat, s: StanGry, d: Druk, izba: Izba, wiekszosc: Wiekszosc, odwroc = false): Omit<DoGlosowania, 'sprawa'> {
  const klub = (id: string): Stanowisko => {
    const x = stanowisko(w, s, d, id);
    return odwroc ? { ...x, wynik: -x.wynik, glos: x.glos === 'za' ? 'przeciw' : x.glos === 'przeciw' ? 'za' : x.glos } : x;
  };
  const os = osobiste(w, d)!;
  return { izba, wiekszosc, klub, rzad: zdanieRzadu(s, klub), osobiste: odwroc ? os.map((o) => ({ ...o, kierunek: 8 - o.kierunek })) : os };
}
function glosowanieDruku(w: Swiat, s: StanGry, d: Druk, izba: Izba, wiekszosc: Wiekszosc, co: string): Glosowanie {
  const g = glosuj(w, s, { ...przygotuj(w, s, d, izba, wiekszosc), sprawa: co });
  d.glosowania.push(g);
  krokDruku(s, d, `izba${izba}`, `${co}: ${g.przyjete ? 'przyjęte' : 'odrzucone'}, ${wynikTekst(g)}`, g.przyjete);
  return g;
}
export const krokDruku = (s: StanGry, d: Druk, krok: string, tekst: string, dobrze?: boolean): void => { d.przebieg.push({ data: s.data, krok, tekst, ...(dobrze === undefined ? {} : { dobrze }) }); };

/** Skład komisji: miejsca według wielkości klubów, a ludzie według zainteresowań, czyli stałego losu. */
export function skladKomisji(s: StanGry, komisja: string, izba: Izba): Czlowiek[] {
  const ludzie = wIzbie(s, izba);
  const ile = Math.min(izba === 0 ? 20 + (komisja.length * 7) % 16 : 9 + (komisja.length % 5), Math.floor(ludzie.length / 3));
  const miejsca = hareNiemeyer(Object.entries(mandaty(s, izba)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, glosy]) => ({ id, glosy })), ile, { los: strumien(s.ziarno, `komisja/${s.parlament.kadencja}/${komisja}`), protokol: [] });
  const zajeci = new Set([...s.parlament.marszalkowie, s.rzad.premier, ...Object.values(s.rzad.ministrowie)]);
  return [...miejsca].flatMap(([p, n]) => ludzie.filter((x) => x.partia === p && !zajeci.has(x.o.id)).map((x) => [strumien(x.o.id, komisja).ulamek(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x));
}
/** Komisja głosuje nad sprawozdaniem: poleca izbie przyjąć albo odrzucić projekt. */
function glosowanieKomisji(w: Swiat, s: StanGry, d: Druk, izba: Izba): Glosowanie {
  const id = komisjaDruku(w, d, izba);
  const [a, b] = w.ustroj<[number, number]>(s, 'progi.kworumKomisji');
  const g = glosuj(w, s, { ...przygotuj(w, s, d, izba, { typ: 'zwykla' }), sprawa: `${znajdz(w.t.komisje, id, 'komisja').nazwa}: ${d.nazwa}`, komisja: { id, sklad: skladKomisji(s, id, izba), kworum: a / b } });
  d.glosowania.push(g);
  krokDruku(s, d, `komisja${izba}`, `Komisja poleca ${g.przyjete ? 'przyjąć' : 'odrzucić'} projekt: ${wynikTekst(g)}`, g.przyjete);
  return g;
}
/** Większość, której druk potrzebuje w najbliższym głosowaniu. */
export function wymaganaWiekszosc(w: Swiat, s: StanGry, d: Pick<Druk, 'rodzaj' | 'etap'>, izba: Izba = 0): Wiekszosc {
  if (d.rodzaj === 'konstytucja') return w.ustroj<Wiekszosc>(s, izba === 0 ? 'glosowania.konstytucja' : 'glosowania.konstytucjaDruga');
  if (izba === 0 && d.etap === 'ponownie') return w.ustroj<Wiekszosc>(s, 'glosowania.sprzeciwDrugiejIzby');
  if (izba === 0 && d.etap === 'weto') return w.ustroj<Wiekszosc>(s, 'glosowania.weto');
  return { typ: 'zwykla' };
}
export const prognozaDruku = (w: Swiat, s: StanGry, d: Druk, izba: Izba = d.etap === 'druga' ? 1 : 0) => prognozaGlosowania(w, s, przygotuj(w, s, d, izba, wymaganaWiekszosc(w, s, d, izba)));

export interface NowyProjekt { rodzaj: Druk['rodzaj']; tresc: string[]; skala?: number; tryb: Druk['tryb']; nowa?: boolean }
const kluczTresci = (d: Pick<Druk, 'rodzaj' | 'tresc'>): string => `${d.rodzaj}/${[...d.tresc].sort().join()}`;
function zapamietaj(s: StanGry, d: Druk): void {
  if (d.budzet) return;
  const p = (s.parlament.porazki ??= {});
  const klucz = kluczTresci(d);
  if (d.etap === 'obowiazuje') {
    delete p[klucz];
    // Świeżo uchylona ustawa też nie wraca następnego dnia
    if (d.rodzaj === 'uchylenie') p[`program/${d.tresc[0]}`] = { etap: 'odrzucony', tydzien: d.termin, glowa: s.glowa.id, kadencja: s.parlament.kadencja, ile: 1 };
  }
  else if (d.etap === 'zawetowany' || d.etap === 'odrzucony' || d.etap === 'niekonstytucyjny') p[klucz] = { etap: d.etap, tydzien: d.termin, glowa: d.decyzja?.kto ?? s.glowa.id, kadencja: s.parlament.kadencja, ile: (p[klucz]?.kadencja === s.parlament.kadencja ? p[klucz]!.ile : 0) + 1 };
}
export function porazka(s: StanGry, n: Pick<Druk, 'rodzaj' | 'tresc'>): Porazka | undefined {
  // Zapis sprzed tej pamięci: zostały w nim jeszcze niedawne druki
  if (!s.parlament.porazki) { s.parlament.porazki = {}; for (const d of s.parlament.druki) if (KONCOWE.has(d.etap)) zapamietaj(s, d); }
  return s.parlament.porazki[kluczTresci(n)];
}
/** Złagodzona wersja, z którą rząd może raz wrócić po wecie. */
export const SKALA_KOMPROMISU = 0.6;
/** Czy na powrót z projektem jest za wcześnie, bo nic się nie zmieniło. Komputer się tego trzyma, a gracza tylko ostrzegamy. */
export function zaWczesnie(s: StanGry, n: Pick<NowyProjekt, 'rodzaj' | 'tresc' | 'skala'>): string | null {
  const p = porazka(s, n);
  if (!p || p.kadencja !== s.parlament.kadencja) return null;
  if (p.etap === 'niekonstytucyjny') return 'Sąd uznał to za niezgodne z konstytucją.';
  if (p.etap === 'odrzucony') return p.ile < 2 && s.tydzien - p.tydzien >= 52 ? null : 'Ta izba już to odrzuciła.';
  if (p.glowa !== s.glowa.id || ((n.skala ?? 1) < 1 && p.ile < 2 && s.tydzien - p.tydzien >= 26)) return null;
  return 'Ta sama głowa państwa już to zawetowała.';
}
const LIMIT = { rzadowy: 6, poselski: 2, obywatelski: 1, 'drugiej-izby': 1 } as const;
export const MIN_NOWA = 6;
/** null = można złożyć projekt; tekst = dlaczego nie. */
export function przeszkodaProjektu(w: Swiat, s: StanGry, id: string, n: NowyProjekt): string | null {
  const [m0, m1] = [mandaty(s, 0)[id] ?? 0, mandaty(s, 1)[id] ?? 0];
  const [i0, i1] = [izbaPl(w, 0), izbaPl(w, 1)];
  if (s.wybory.wynik) return 'Nowy parlament jeszcze się nie zebrał.';
  if (!n.tresc.length) return 'Projekt jest pusty.';
  if (n.tryb === 'rzadowy' && !s.rzad.udzial[id]) return 'Twoja partia nie jest w rządzie.';
  if (n.tryb === 'rzadowy' && s.rzad.ustepuje) return 'Rząd podał się do dymisji i tylko administruje.';
  const [a, b] = w.ustroj<[number, number]>(s, 'progi.konstytucja');
  const prog = n.rodzaj === 'konstytucja' ? Math.ceil((Object.values(mandaty(s, 0)).reduce((q, v) => q + v, 0) * a) / b) : w.ustroj<number>(s, 'progi.projekt');
  if (n.rodzaj === 'konstytucja' && !['poselski', 'drugiej-izby'].includes(n.tryb)) return `Zmianę konstytucji zgłaszają ${i0.czlonkowie}, ${i1.m} albo ${w.t.kraj.ustroj.glowa}.`;
  if (n.tryb === 'poselski' && sygnatariusze(w, s, id, n) < prog) return `Pod projektem musi się podpisać ${prog} ${i0.dCzlonkow}. Wasz klub ma ${m0}, a inni nie chcą podpisać.`;
  if (n.tryb === 'drugiej-izby') { const razem = Object.values(mandaty(s, 1)).reduce((q, v) => q + v, 0); if (m1 * 2 <= razem) return `${i1.m} złoży projekt tylko wtedy, gdy poprze go większość. Macie ${m1} miejsc na ${razem}.`; }
  if (n.tryb === 'obywatelski' && (n.rodzaj === 'konstytucja' || !partia(s, id).zarejestrowana)) return 'Projekt obywatelski nie może dotyczyć konstytucji, a zbiórkę prowadzi zarejestrowana partia.';
  if (wToku(s).filter((d) => d.kto === id && d.tryb === n.tryb).length >= LIMIT[n.tryb]) return 'Najpierw musi się zakończyć praca nad Waszymi poprzednimi projektami.';
  const taki = wToku(s).find((d) => d.rodzaj === n.rodzaj && d.tresc.some((t) => n.tresc.includes(t)));
  if (taki) return `Taki projekt jest już w ${i0.ms} (druk nr ${taki.id}).`;
  const niedawno = s.parlament.druki.find((d) => d.etap === 'odrzucony' && d.rodzaj === n.rodzaj && d.tresc.join() === n.tresc.join() && d.kto === id && s.tydzien - d.termin < 26);
  if (niedawno) return 'Ten projekt niedawno przepadł. Wróć do niego za kilka miesięcy.';
  if (id !== s.gracz) { const nie = zaWczesnie(s, n); if (nie) return nie; }
  if (n.rodzaj === 'program' || n.rodzaj === 'uchylenie') {
    const dziala = s.rzad.programy.some((p) => p.id === n.tresc[0]);
    if (n.rodzaj === 'program' && dziala) return 'To już obowiązuje.';
    if (n.rodzaj === 'uchylenie' && !dziala) return 'Nie ma czego uchylać.';
    if (w.program(n.tresc[0]!).tryb === 'rozporzadzenie' && n.rodzaj === 'program') return 'To decyzja rządu, a nie ustawa.';
    if (w.program(n.tresc[0]!).ue) {
      if (n.rodzaj === 'uchylenie') return 'Te przepisy wdrażają prawo unijne. Samo uchylenie łamałoby traktat.';
      if (!s.unia.wdrozenia.some((x) => x.program === n.tresc[0])) return 'Ta ustawa wdraża dyrektywę, której Unia jeszcze nie przyjęła.';
    }
    return null;
  }
  const z = n.tresc.map((t) => znajdz(w.t.ustroj, t, 'zmiana ustroju'));
  if (n.rodzaj === 'ustroj' && z.some((x) => x.droga === 'konstytucja')) return 'Tego nie da się zmienić zwykłą ustawą: wymaga zmiany konstytucji.';
  const grupy = z.flatMap((x) => (x.grupa ? [x.grupa] : []));
  if (new Set(grupy).size !== grupy.length) return 'W projekcie są dwa wykluczające się przepisy.';
  if (n.nowa && z.length < MIN_NOWA) return `Nowa konstytucja musi rozstrzygać co najmniej ${MIN_NOWA} spraw. Mniejszy zakres zgłoś jako zmianę obecnej.`;
  if (!n.nowa && z.length > 5) return 'Tak szeroka zmiana to już nowa konstytucja. Zaznacz to albo zmniejsz zakres.';
  const juz = z.filter((x) => obowiazuje(w, s, x));
  return juz.length === z.length ? 'To już obowiązuje.' : null;
}
/** Czy zmiana ustroju już działa: porównanie z regułami, a dla praw bez reguł z historią. */
export const obowiazuje = (w: Swiat, s: StanGry, z: ZmianaUstroju): boolean => (z.zmiany.length
  ? z.zmiany.every((x) => { const r = w.reguly(s)[x.zbior][x.regula]!; return JSON.stringify(r.at(-1)!.wartosc) === JSON.stringify(x.wartosc); })
  : s.parlament.druki.some((d) => d.etap === 'obowiazuje' && d.tresc.includes(z.id) && !s.parlament.druki.some((e) => e.etap === 'obowiazuje' && e.termin > d.termin && z.grupa !== null && e.rodzaj === 'konstytucja' && e.tresc.some((t) => t !== z.id && znajdz(w.t.ustroj, t, 'zmiana').grupa === z.grupa))));
/** Podpisy pod projektem: własny klub i ci z pozostałych, którym się podoba. */
export const sygnatariusze = (w: Swiat, s: StanGry, id: string, n: NowyProjekt): number => Object.entries(mandaty(s, 0)).reduce((a, [p, ile]) => {
  if (p === id) return a + ile;
  if (p === w.t.kraj.zbiorcza || !s.nastroje.pozycje[p]) return a;
  return a + (ocenaDruku(w, s, { rodzaj: n.rodzaj, tresc: n.tresc, skala: n.skala ?? 1, kto: id, tryb: n.tryb, ...(n.nowa ? { nowa: true } : {}) }, p).wynik > 0.9 ? ile : 0);
}, 0);

const nazwaProjektu = (w: Swiat, n: NowyProjekt): string => {
  if (n.nowa) return 'Nowa Konstytucja';
  const x = n.tresc.map((t) => (n.rodzaj === 'program' || n.rodzaj === 'uchylenie' ? w.program(t) : znajdz(w.t.ustroj, t, 'zmiana')).nazwa);
  return n.rodzaj === 'uchylenie' ? `Uchylenie: ${x[0]}` : n.rodzaj === 'konstytucja' ? `Zmiana Konstytucji: ${x.join('; ')}` : x.join('; ');
};
const PRACA = { rzadowy: 4, poselski: 13, obywatelski: 20, 'drugiej-izby': 9 } as const;

export function wniesProjekt(w: Swiat, s: StanGry, id: string, n: NowyProjekt): Odpowiedz {
  const nie = przeszkodaProjektu(w, s, id, n);
  if (nie) return { ok: false, powod: nie };
  const d: Druk = {
    id: ++s.parlament.numerDruku, rodzaj: n.rodzaj, tresc: [...n.tresc], nazwa: nazwaProjektu(w, n), skala: n.skala ?? 1, kto: id, tryb: n.tryb, etap: 'komisja', od: s.tydzien, termin: s.tydzien, data: s.data,
    umowy: {}, rozmowy: [], glosowania: [], wnioski: [], przebieg: [], ...(n.nowa ? { nowa: true } : {}),
  };
  if (n.rodzaj === 'program') sprawdzUmowe(w, s, id, n.tresc[0]!);
  krokDruku(s, d, 'zlozony', `Złożony: ${opisTrybu(w, s, d)}`);
  s.parlament.druki.push(d);
  if (n.tryb === 'obywatelski') { d.etap = 'podpisy'; d.termin = s.tydzien + 13; } else d.termin = naPosiedzenie(s, s.tydzien + czasPracy(w, s, d));
  zapisz(s, 'parlament', n.tryb === 'obywatelski' ? `${partia(s, id).skrot} zbiera podpisy pod projektem: ${d.nazwa}.` : `Druk nr ${d.id} (${opisTrybu(w, s, d)}): ${d.nazwa}.`, id, n.rodzaj === 'konstytucja');
  return { ok: true, opis: n.tryb === 'obywatelski' ? `Zbiórka ruszyła. Potrzeba ${w.ustroj<number>(s, 'progi.obywatele').toLocaleString('pl-PL')} podpisów w trzy miesiące.` : `Projekt ma numer ${d.id}. Prace potrwają ok. ${d.termin - s.tydzien} tyg.` };
}
export const opisTrybu = (w: Swiat, s: StanGry, d: Pick<Druk, 'tryb' | 'kto'>): string => ({ rzadowy: `projekt rządowy, ${partia(s, d.kto).skrot}`, poselski: `projekt klubu ${partia(s, d.kto).skrot}`, obywatelski: 'projekt obywatelski', 'drugiej-izby': `projekt ${izbaPl(w, 1).d}` })[d.tryb];
/** Komisja właściwa dla projektu. */
export function komisjaDruku(w: Swiat, d: Pick<Druk, 'rodzaj' | 'tresc'>, izba: Izba = 0): string {
  const problem = d.rodzaj === 'budzet' ? 'finanse' : d.rodzaj === 'program' || d.rodzaj === 'uchylenie' ? w.program(d.tresc[0]!).problem : 'ustroj';
  return (w.t.komisje.find((k) => k.izba === izba && k.problemy.includes(problem)) ?? w.t.komisje.find((k) => k.izba === izba && k.problemy.includes('ustroj'))!).id;
}
/** Marszałek układa porządek obrad, a przewodniczący komisji decyduje o tempie prac. */
function czasPracy(w: Swiat, s: StanGry, d: Druk): number {
  let t: number = PRACA[d.tryb];
  if (d.rodzaj === 'konstytucja') return Math.max(t, tygodnie(w.ustroj<number>(s, 'terminy.konstytucjaCzytanie')) + 1) + (rozdzialyChronione(w, d) ? tygodnie(w.ustroj<number>(s, 'terminy.konstytucjaRozdzialy')) : 2);
  if (d.tryb === 'poselski' && s.rzad.udzial[d.kto]) t *= 0.6;
  if (d.tryb !== 'rzadowy') t *= wplyw(w, s, d, partiaMarszalka(s, 0), 0.65, 1.6);
  t *= wplyw(w, s, d, s.parlament.komisje[komisjaDruku(w, d)] ?? '', 0.88, 1.2);
  return Math.max(2, Math.round(t + strumien(s.ziarno, `praca/${d.id}`).ulamek() * 2 - 1));
}
const wplyw = (w: Swiat, s: StanGry, d: Druk, id: string, tak: number, nie: number): number => { if (!s.nastroje.pozycje[id] || id === w.t.kraj.zbiorcza) return 1; const x = ocenaDruku(w, s, d, id).wynik; return x > 0.5 ? tak : x < -0.5 ? nie : 1; };
export const partiaMarszalka = (s: StanGry, izba: Izba): string => { const id = s.parlament.marszalkowie[izba]; return s.osoby.find((o) => o.id === id)?.partia ?? s.partie.find((p) => p.lider.id === id)?.id ?? ''; };
export const rozdzialyChronione = (w: Swiat, d: Pick<Druk, 'tresc' | 'nowa' | 'rodzaj'>): boolean => d.rodzaj === 'konstytucja' && (!!d.nowa || d.tresc.some((t) => ['I', 'II', 'XII'].includes(znajdz(w.t.ustroj, t, 'zmiana').rozdzial)));

/** Rozmowa z innym klubem o konkretnym druku: o poparcie albo o głos przeciw. Dla obu kierunków liczą się te same argumenty. */
export type Sposob = 'rozmowa' | 'przysluga' | 'lagodniej';
export function przekonaj(w: Swiat, s: StanGry, id: string, druk: number, q: string, sposob: Sposob, cel: 'za' | 'przeciw' = 'za'): Odpowiedz {
  const d = drukId(s, druk);
  const p = partia(s, id);
  if (KONCOWE.has(d.etap)) return { ok: false, powod: 'Prace nad tym projektem są zakończone.' };
  if (p.dni < 1) return { ok: false, powod: 'Rozmowa wymaga jednego dnia lidera.' };
  if (q === id || !(mandaty(s, 0)[q] ?? 0) || q === w.t.kraj.zbiorcza) return { ok: false, powod: 'Wybierz inny klub.' };
  if (d.rozmowy.includes(q)) return { ok: false, powod: 'Z tym klubem już o tym rozmawialiście.' };
  if (d.umowy[q] === cel) return { ok: false, powod: 'Ten klub już się zgodził.' };
  if (cel === 'przeciw' && d.kto === id) return { ok: false, powod: 'To Wasz projekt. Można go wycofać, ale nie zwalczać.' };
  if (cel === 'przeciw' && d.kto === q) return { ok: false, powod: 'Wnioskodawcy nie zagłosują przeciw własnemu projektowi.' };
  if (sposob === 'lagodniej' && (cel === 'przeciw' || d.skala < 1 || d.rodzaj !== 'program' || d.kto !== id)) return { ok: false, powod: 'Złagodzić można tylko własny projekt programu, i to raz.' };
  p.dni -= 1;
  d.rozmowy.push(q);
  const Q = partia(s, q);
  if (sposob === 'lagodniej') d.skala = 0.5;
  const o = ocenaDruku(w, s, d, q);
  // Kto wcześniej dostał od nas głosy, ten teraz je oddaje
  const winni = s.parlament.wnioski[`dlug/${q}/${id}`] !== undefined;
  if (winni) delete s.parlament.wnioski[`dlug/${q}/${id}`];
  const x = (cel === 'za' ? 1 : -1) * o.wynik + (winni ? 1.6 : 0) + (p.lider.cechy.negocjacje - 45) / 70 + 0.2 * normalna(strumien(s.ziarno, `rozmowa/${d.id}/${q}`)) + (sposob === 'przysluga' ? 0.9 : 0);
  if (x > 0.12) {
    d.umowy[q] = cel;
    if (sposob === 'przysluga') { Q.relacje[id] = ogranicz((Q.relacje[id] ?? 0) + 4, -100, 100); s.parlament.wnioski[`dlug/${id}/${q}`] = s.tydzien; return { ok: true, opis: `${Q.nazwa} zagłosuje ${cel}. Poproszą o wzajemność przy swoim projekcie.` }; }
    return { ok: true, opis: `${Q.nazwa} zagłosuje ${cel}${sposob === 'lagodniej' ? ' złagodzoną wersją' : ''}.` };
  }
  if (x > -0.4) { d.umowy[q] = 'wstrzymuje'; return { ok: true, opis: cel === 'za' ? `${Q.nazwa} nie poprze projektu, ale wstrzyma się od głosu.` : `${Q.nazwa} nie zagłosuje przeciw, ale obiecuje wstrzymać się od głosu.` }; }
  return { ok: false, powod: `${Q.nazwa} odmawia. ${o.powody.find((y) => (y.sila > 0) === (cel === 'przeciw'))?.tekst ?? (cel === 'za' ? 'Projekt jest im daleki' : 'Projekt im odpowiada')}.` };
}
/** Marszałek lub przewodniczący komisji z partii gracza przesuwa prace nad drukiem. */
export function porzadekObrad(w: Swiat, s: StanGry, id: string, druk: number, szybciej: boolean): Odpowiedz {
  const d = drukId(s, druk);
  if (d.etap !== 'komisja') return { ok: false, powod: 'Ten projekt nie jest już w komisji.' };
  if (d.rodzaj === 'konstytucja') return { ok: false, powod: 'Terminy przy zmianie konstytucji wyznacza sama konstytucja.' };
  if (partiaMarszalka(s, 0) !== id && s.parlament.komisje[komisjaDruku(w, d)] !== id) return { ok: false, powod: 'O tempie decyduje marszałek albo przewodniczący właściwej komisji, a to nie są Wasi ludzie.' };
  const klucz = `tempo/${d.id}/${id}`;
  if (s.parlament.wnioski[klucz] !== undefined) return { ok: false, powod: 'Tempo tych prac już raz zmieniliście.' };
  s.parlament.wnioski[klucz] = s.tydzien;
  d.termin = szybciej ? Math.max(s.tydzien + 1, d.termin - 5) : d.termin + 9;
  if (d.kto !== id) { const q = partia(s, d.kto); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) + (szybciej ? 5 : -10), -100, 100); }
  if (!szybciej) zmienOcene(s, id, 'wiarygodnosc', -0.4);
  return { ok: true, opis: szybciej ? 'Prace przyspieszają.' : 'Projekt trafia na koniec kolejki. Wnioskodawcy mówią o „zamrażarce”.' };
}
export function wycofaj(s: StanGry, id: string, druk: number): Odpowiedz {
  const d = drukId(s, druk);
  if (d.kto !== id) return { ok: false, powod: 'Wycofać projekt może tylko wnioskodawca.' };
  if (!['podpisy', 'komisja'].includes(d.etap)) return { ok: false, powod: 'Za późno: drugie czytanie już się skończyło.' };
  d.etap = 'wycofany'; d.termin = s.tydzien;
  zmienOcene(s, id, 'wiarygodnosc', -0.5);
  return { ok: true, opis: 'Projekt wycofany.' };
}

/** Izby zbierają się co trzy tygodnie. */
export const CO_ILE_POSIEDZENIE = 3;
/** Głosowania wypadają na posiedzeniach: termin przesuwa się na najbliższe wcześniejsze, a gdy już minęło, na następne. */
export function naPosiedzenie(s: StanGry, termin: number): number {
  const wczesniej = Math.floor(termin / CO_ILE_POSIEDZENIE) * CO_ILE_POSIEDZENIE;
  return wczesniej > s.tydzien ? wczesniej : Math.ceil((s.tydzien + 1) / CO_ILE_POSIEDZENIE) * CO_ILE_POSIEDZENIE;
}
function wyrownajTerminy(s: StanGry): void {
  for (const d of wToku(s)) if (GLOSOWANE.has(d.etap) && d.termin % CO_ILE_POSIEDZENIE) {
    const nowy = naPosiedzenie(s, d.termin);
    for (const x of s.sprawy) if (x.dane['druk'] === d.id && x.termin === d.termin) x.termin = nowy;
    d.termin = nowy;
  }
}
/** Wywołania zwrotne: karta decyzji powstaje, gdy druk dochodzi do głosowania. */
export interface Skrzynka { druk: (d: Druk) => void }
/** Tydzień prac parlamentu: każdy druk, któremu minął termin, idzie krok dalej. */
export function tydzienDrukow(w: Swiat, s: StanGry, o: Skrzynka): void {
  for (const d of wToku(s)) { poprawkiKlubow(w, s, d); if (d.termin <= s.tydzien) krok(w, s, d, o); }
  wyrownajTerminy(s);
  // Archiwum: w stanie zostają ustawy obowiązujące i ostatnie z zakończonych
  const stare = s.parlament.druki.filter((d) => KONCOWE.has(d.etap) && s.tydzien - d.termin > 30);
  for (const d of stare) d.glosowania = [];
  s.parlament.druki = s.parlament.druki.filter((d) => !stare.includes(d) || (d.etap === 'obowiazuje' && s.tydzien - d.termin < 400) || d.rodzaj === 'konstytucja');
}
/** Najbliższe głosowanie nad drukiem, zanim skończy się bieżący tydzień. */
export const GLOSOWANE = new Set<Druk['etap']>(['komisja', 'czytanie', 'druga', 'ponownie', 'weto']);
export const przedGlosowaniem = (s: StanGry): Druk[] => wToku(s).filter((d) => GLOSOWANE.has(d.etap) && d.termin <= s.tydzien + 1);
/** Głosowanie w komisji: kto w niej zasiada i jak zapowiadają się głosy. */
export function prognozaKomisji(w: Swiat, s: StanGry, d: Druk, izba: Izba) {
  const id = komisjaDruku(w, d, izba);
  return { id, ...prognozaGlosowania(w, s, przygotuj(w, s, d, izba, { typ: 'zwykla' }), skladKomisji(s, id, izba)) };
}
/** Przeprowadza najbliższy krok druku od razu, na oczach gracza. */
export const krokNaZywo = (w: Swiat, s: StanGry, d: Druk, o: Skrzynka): void => krok(w, s, d, o);
const koniec = (s: StanGry, d: Druk, etap: Druk['etap']): void => { d.etap = etap; d.termin = s.tydzien; zapamietaj(s, d); };

function krok(w: Swiat, s: StanGry, d: Druk, o: Skrzynka): void {
  const [i0, i1] = [izbaPl(w, 0), izbaPl(w, 1)];
  const konst = d.rodzaj === 'konstytucja';
  const budz = d.rodzaj === 'budzet';
  const doDrugiej = (): void => { d.etap = 'druga'; d.termin = s.tydzien + 1 + strumien(s.ziarno, `druga/${d.id}`).calkowita(Math.min(budz ? 2 : 4, tygodnie(w.ustroj<number>(s, budz ? 'terminy.budzetDruga' : konst ? 'terminy.konstytucjaDruga' : 'terminy.drugaIzba')))); };
  const doGlowy = (): void => { d.etap = 'glowa'; d.termin = budz ? s.tydzien + tygodnie(w.ustroj<number>(s, 'terminy.budzetGlowa')) : s.tydzien + Math.max(1, tygodnie(w.ustroj<number>(s, 'terminy.glowa')) - strumien(s.ziarno, `podpis/${d.id}`).calkowita(3)); };
  const wazne = d.kto === s.gracz || konst || budz;
  switch (d.etap) {
    case 'podpisy': {
      const cel = w.ustroj<number>(s, 'progi.obywatele');
      const p = partia(s, d.kto);
      const ile = Math.round((26_000 + 2_300 * wielkoscStruktur(p) + 1.4 * p.czlonkowie) * (0.85 + 0.3 * strumien(s.ziarno, `zbiorka/${d.id}`).ulamek()));
      if (ile < cel) { koniec(s, d, 'odrzucony'); zapisz(s, 'parlament', `Zbiórka pod projektem „${d.nazwa}” kończy się na ${ile.toLocaleString('pl-PL')} podpisów. To za mało.`, d.kto, wazne); return; }
      d.etap = 'komisja'; d.termin = s.tydzien + czasPracy(w, s, d);
      p.znajomosc = ogranicz(p.znajomosc + 3 * (1 - p.znajomosc / 100), 0, 100);
      zapisz(s, 'parlament', `Projekt obywatelski „${d.nazwa}” ma ${ile.toLocaleString('pl-PL')} podpisów i trafia do ${i0.d}.`, d.kto, wazne);
      return;
    }
    case 'komisja': {
      glosujPoprawki(w, s, d);
      const g = glosowanieKomisji(w, s, d, 0);
      // Komisja, która nie chce projektu spoza rządu, raz odsyła go do dalszych prac
      if (!g.przyjete && d.tryb !== 'rzadowy' && !konst && !d.przebieg.some((x) => x.krok === 'odeslany') && strumien(s.ziarno, `podkomisja/${d.id}`).ulamek() < 0.4) {
        d.termin = s.tydzien + 4;
        krokDruku(s, d, 'odeslany', 'Komisja odsyła projekt do podkomisji. Prace potrwają dłużej.', false);
        return;
      }
      if (!g.przyjete && d.kto !== s.gracz && d.rodzaj === 'program' && d.skala === 1) {
        const p = prognozaGlosowania(w, s, przygotuj(w, s, { ...d, skala: 0.5 }, 0, { typ: 'zwykla' }));
        if (p.za > p.przeciw) { d.skala = 0.5; krokDruku(s, d, 'poprawki', 'Komisja łagodzi projekt poprawkami, żeby miał szansę na większość.'); }
      }
      d.etap = 'czytanie'; d.termin = s.tydzien + 1; o.druk(d);
      return;
    }
    case 'czytanie': {
      const g = glosowanieDruku(w, s, d, 0, wymaganaWiekszosc(w, s, d), d.nazwa);
      skutkiGlosowania(w, s, d, g);
      zapisz(s, 'parlament', `${i0.m} ${g.przyjete ? 'uchwala' : 'odrzuca'}: ${d.nazwa} (${wynikTekst(g)}${konst ? `, potrzeba ${g.potrzeba}` : ''}).`, d.kto, wazne);
      if (g.przyjete) doDrugiej(); else { koniec(s, d, 'odrzucony'); if (budz) poOdrzuceniuBudzetu(w, s, d); }
      return;
    }
    case 'druga': {
      glosowanieKomisji(w, s, d, 1);
      const g = glosowanieDruku(w, s, d, 1, wymaganaWiekszosc(w, s, d, 1), d.nazwa);
      if (konst) {
        zapisz(s, 'parlament', `${i1.m} ${g.przyjete ? 'przyjmuje' : 'odrzuca'} zmianę Konstytucji (${wynikTekst(g)}).`, d.kto, true);
        if (!g.przyjete) koniec(s, d, 'odrzucony');
        else if (rozdzialyChronione(w, d)) { d.etap = 'wniosek'; d.termin = s.tydzien + tygodnie(w.ustroj<number>(s, 'terminy.wniosekReferendum')); } else doGlowy();
        return;
      }
      if (g.przyjete) { doGlowy(); return; }
      // Ustawy budżetowej druga izba nie może odrzucić: gdy się nie zgadza, zostają jej poprawki
      if (budz) d.poprawki = true;
      // Gdy złagodzona wersja miałaby większość, druga izba poprawia zamiast odrzucać
      if (d.rodzaj === 'program' && d.skala === 1 && !d.poprawki) {
        const p = prognozaGlosowania(w, s, przygotuj(w, s, { ...d, skala: 0.5 }, 1, { typ: 'zwykla' }));
        if (p.za > p.przeciw) d.poprawki = true;
      }
      d.etap = 'ponownie'; d.termin = s.tydzien + 1;
      zapisz(s, 'parlament', `${i1.m} ${budz ? 'zgłasza poprawki' : d.poprawki ? 'łagodzi ustawę poprawkami' : 'odrzuca ustawę'}: ${d.nazwa} (${wynikTekst(g)}). Wraca do ${i0.d}.`, d.kto, wazne);
      return;
    }
    case 'ponownie': {
      const g = glosowanieDruku(w, s, d, 0, wymaganaWiekszosc(w, s, d), `${d.nazwa}: odrzucenie stanowiska ${i1.d}`);
      if (!g.przyjete && !d.poprawki) { koniec(s, d, 'odrzucony'); zapisz(s, 'parlament', `${i0.m} nie odrzuca sprzeciwu ${i1.d}. Ustawa „${d.nazwa}” upada.`, d.kto, wazne); return; }
      if (!g.przyjete) { if (!budz) d.skala = 0.5; zapisz(s, 'parlament', `Zostają poprawki ${i1.d}: ${d.nazwa}${budz ? '' : ' w łagodniejszej wersji'}.`, d.kto, wazne); }
      doGlowy();
      return;
    }
    case 'glowa': decyzjaGlowy(w, s, d); return;
    case 'weto': {
      const g = glosowanieDruku(w, s, d, 0, wymaganaWiekszosc(w, s, d), `${d.nazwa}: ponowne uchwalenie po wecie`);
      zapisz(s, 'parlament', `${i0.m} ${g.przyjete ? 'odrzuca weto' : 'nie ma głosów na odrzucenie weta'}: ${d.nazwa} (${g.za} za, potrzeba ${g.potrzeba}).`, d.kto, true);
      if (g.przyjete) wejdzWZycie(w, s, d); else koniec(s, d, 'zawetowany');
      return;
    }
    case 'trybunal': {
      const x = wyrokPrzedPodpisem(w, s, d);
      if (!x) { d.termin = s.tydzien + 4; return; }
      krokDruku(s, d, 'wyrok', `${w.t.kraj.ustroj.trybunal}: ustawa ${x.wynik === 'zgodna' ? 'zgodna' : x.wynik === 'czesciowo' ? 'częściowo niezgodna' : 'niezgodna'} z Konstytucją`, x.wynik === 'zgodna');
      if (x.wynik === 'niezgodna') { koniec(s, d, 'niekonstytucyjny'); if (budz) poOdrzuceniuBudzetu(w, s, d); return; }
      // Bez zakwestionowanych przepisów ustawę można podpisać w okrojonej wersji
      if (x.wynik === 'czesciowo') d.skala = 0.5;
      wejdzWZycie(w, s, d);
      return;
    }
    case 'wniosek': {
      // O referendum może wystąpić 1/5 pierwszej izby, druga izba albo głowa państwa
      const przeciw = Object.entries(mandaty(s, 0)).reduce((a, [p, n]) => a + (s.nastroje.pozycje[p] && p !== w.t.kraj.zbiorcza && stanowisko(w, s, d, p).glos === 'przeciw' ? n : 0), 0);
      const [a, b] = w.ustroj<[number, number]>(s, 'progi.konstytucja');
      const chetni = przeciw >= Math.ceil((Object.values(mandaty(s, 0)).reduce((q, v) => q + v, 0) * a) / b) || ocenaDruku(w, s, d, s.glowa.partia).wynik < 0;
      if (chetni || d.nowa) { d.etap = 'referendum'; d.termin = s.tydzien + tygodnie(w.ustroj<number>(s, 'terminy.referendum')); zapisz(s, 'parlament', `Zarządzono referendum w sprawie: ${d.nazwa}.`, d.kto, true); } else doGlowy();
      return;
    }
    case 'referendum': {
      const x = referendum(w, s, d);
      d.referendum = x;
      krokDruku(s, d, 'referendum', `Referendum: ${x.tak.toFixed(1).replace('.', ',')}% za`, x.tak > 50);
      zapisz(s, 'wybory', `Referendum: ${x.tak.toFixed(1).replace('.', ',')}% za, frekwencja ${x.frekwencja.toFixed(0)}%. ${d.nazwa} ${x.tak > 50 ? 'przyjęta' : 'odrzucona'} przez głosujących.`, d.kto, true);
      if (x.tak > 50) doGlowy(); else koniec(s, d, 'odrzucony');
      return;
    }
  }
}
/** Głosują zwolennicy partii, ale nie wszyscy słuchają jej wskazania, a własne poglądy też mają znaczenie. */
export function referendum(w: Swiat, s: StanGry, d: Druk): { tak: number; frekwencja: number } {
  const sr = srednia(w, s);
  const los = strumien(s.ziarno, `referendum/${d.id}`);
  let [tak, razem] = [0, 0];
  for (const p of grajace(w, s)) {
    const u = sr[p.id] ?? 0;
    const x = ocenaDruku(w, s, d, p.id);
    const wskazanie = stanowisko(w, s, d, p.id).glos;
    tak += u * ogranicz(0.5 + (wskazanie === 'za' ? 0.27 : wskazanie === 'przeciw' ? -0.27 : 0) + 0.1 * x.wynik, 0.05, 0.95);
    razem += u;
  }
  return { tak: ogranicz(100 * (tak / (razem || 1) + 0.035 * normalna(los)), 1, 99), frekwencja: ogranicz(44 + 0.15 * s.spoleczenstwo.polaryzacja + 6 * normalna(los), 15, 85) };
}

/** Przed ostatnią próbą każdy liczy, czy opłacają mu się wcześniejsze wybory: rządzący ratują gabinet, silna w sondażach opozycja nie ma powodu. */
function ostatniaProba(w: Swiat, s: StanGry, rok: number, id: string): Powod[] {
  const stracone = straconeProby(s, rok);
  // Po porażce rząd ustępuje w poprawkach tym, z którymi da się rozmawiać
  const daleko = s.rzad.udzial[id] ? 9 : roznicaPogladow(w, s, id, szefRzadu(s));
  const ustepstwa: Powod[] = stracone && daleko < 1.8 ? [{ tekst: 'Rząd uwzględnił nasze poprawki', sila: 0.45 * stracone }] : [];
  if (stracone < w.ustroj<number>(s, 'ustroj.budzetProby') - 1) return ustepstwa;
  const m = mandaty(s, 0);
  const zysk = (srednia(w, s)[id] ?? 0) - (m[id] ?? 0) / Math.max(1, Object.values(m).reduce((a, b) => a + b, 0));
  const sila = Math.round(100 * ((s.rzad.udzial[id] ? 0.9 : 0.6) + ogranicz(-8 * zysk, -0.7, 1.1))) / 100;
  return Math.abs(sila) < 0.05 ? ustepstwa : [...ustepstwa, { tekst: sila > 0 ? 'Upadek budżetu oznacza wybory, których teraz nie chcemy' : 'Upadek budżetu oznacza wybory, a na nich zyskujemy', sila }];
}
/** Budżet, którego izba nie chce: po kilku nieudanych próbach rząd upada i odbywają się wybory. */
function poOdrzuceniuBudzetu(w: Swiat, s: StanGry, d: Druk): void {
  const [ile, limit] = [straconeProby(s, d.budzet!.rok), w.ustroj<number>(s, 'ustroj.budzetProby')];
  if (faza(s) !== 'przed' || s.rzad.ustepuje) return;
  if (ile >= limit) skrocKadencje(w, s, `${izbaPl(w, 0).m} po raz ${ile}. odrzuca budżet na ${d.budzet!.rok} r. Rząd zostaje rozwiązany, a kadencja skrócona. Odbędą się wcześniejsze wybory.`);
  else zapisz(s, 'rzad', `To ${ile}. z ${limit} prób uchwalenia budżetu. Rząd musi przynieść nowy projekt${limit - ile === 1 ? ', a kolejna porażka oznacza jego koniec i wybory' : ''}.`, d.kto, true);
}

function decyzjaGlowy(w: Swiat, s: StanGry, d: Druk): void {
  const { glowa, trybunal } = w.t.kraj.ustroj;
  // Zmiany konstytucji nie można zawetować
  const decyzja = (co: 'podpis' | 'weto' | 'trybunal'): void => { d.decyzja = { data: s.data, co, kto: s.glowa.id, nazwa: nazwaOsoby(s.glowa) }; };
  if (d.rodzaj === 'konstytucja') { decyzja('podpis'); wejdzWZycie(w, s, d); return; }
  const los = strumien(s.ziarno, `decyzja-glowy/${d.id}`);
  const x = ocenaDruku(w, s, { ...d, umowy: {} }, s.glowa.partia).wynik + 0.35 + 0.45 * normalna(los);
  // Ustawy budżetowej nie można zawetować: zostaje podpis albo pytanie do trybunału
  if (d.rodzaj === 'budzet') {
    if (x > -1.6 || los.ulamek() > 0.3) { decyzja('podpis'); krokDruku(s, d, 'podpis', `${duza(glowa)} podpisuje ustawę budżetową`, true); wejdzWZycie(w, s, d); return; }
    d.etap = 'trybunal'; decyzja('trybunal'); d.termin = pytanieGlowy(w, s, d);
    krokDruku(s, d, 'trybunal', `${duza(glowa)} pyta ${trybunal} o ustawę budżetową`, false);
    zapisz(s, 'parlament', `${duza(glowa)} kieruje budżet do kontroli: ${trybunal}. Do wyroku rząd działa na podstawie projektu.`, d.kto, true);
    return;
  }
  // Poważne wątpliwości albo prośba z parlamentu mogą skłonić do pytania nawet wtedy, gdy ustawa się podoba
  const prosba = wagaProsby(s, d);
  if (x > -0.35 && !(los.ulamek() < 0.55 * Math.max(0, watpliwosci(w, s, d) - 0.45) + (x < 0.6 ? 0.8 : 0.35) * prosba)) { decyzja('podpis'); krokDruku(s, d, 'podpis', `${duza(glowa)} podpisuje ustawę`, true); wejdzWZycie(w, s, d); return; }
  const doTrybunalu = !w.ustroj<boolean>(s, 'ustroj.vetoObecne') || x > -0.35 || los.ulamek() < 0.28 + prosba;
  d.etap = doTrybunalu ? 'trybunal' : 'weto';
  decyzja(doTrybunalu ? 'trybunal' : 'weto');
  krokDruku(s, d, doTrybunalu ? 'trybunal' : 'weto', doTrybunalu ? `${duza(glowa)} kieruje ustawę do kontroli: ${trybunal}` : `${duza(glowa)} odmawia podpisu: weto`, false);
  d.termin = doTrybunalu ? pytanieGlowy(w, s, d) : s.tydzien + 3;
  zapisz(s, 'parlament', doTrybunalu ? `${duza(glowa)} pyta ${trybunal} o ustawę: ${d.nazwa}.` : `Weto: ${glowa} nie podpisuje ustawy „${d.nazwa}”.`, d.kto, true);
}
export const duza = (x: string): string => x[0]!.toUpperCase() + x.slice(1);

function skutkiGlosowania(w: Swiat, s: StanGry, d: Druk, g: Glosowanie): void {
  if (d.tryb === 'rzadowy' && !g.przyjete) { s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 1.5, -50, 50) }; zmienOcene(s, d.kto, 'lider', -0.8); }
  // Własny projekt pod głosowaniem pokazuje wyborcom, czego partia chce, nawet gdy przepadnie
  if (d.tryb !== 'rzadowy' && d.tryb !== 'obywatelski') { zmienOcene(s, d.kto, 'wiarygodnosc', 0.9); s.rozglos[d.kto] = (s.rozglos[d.kto] ?? 0) + 0.7; if (d.rodzaj === 'program') { const q = s.spoleczenstwo.problemy[programDruku(w, d).problem]!; q.uwaga = ogranicz(q.uwaga + 3, 0, 100); } }
  if (d.rodzaj === 'budzet' && !g.przyjete) { s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 2, -50, 50) }; }
  if (d.tryb !== 'obywatelski' && d.rodzaj !== 'budzet') pchnij(s, d.kto, d.tryb === 'rzadowy' ? (g.przyjete ? 0.6 : -3) : g.przyjete ? 6 : 1.6, `${g.przyjete ? 'Wygrane głosowanie' : d.tryb === 'rzadowy' ? 'Przegrane głosowanie' : 'Własny projekt na sali'}: ${d.nazwa}`);
  if (d.tryb !== 'rzadowy' && g.przyjete && !s.rzad.udzial[d.kto]) { zmienOcene(s, d.kto, 'lider', 1.5); s.rozglos[d.kto] = (s.rozglos[d.kto] ?? 0) + 0.8; }
  // Głosowanie wbrew linii albo danemu słowu kosztuje, i gracza, i komputer
  for (const id of Object.keys(g.kluby)) {
    if (id === w.t.kraj.zbiorcza) continue;
    const st = stanowisko(w, s, d, id);
    if (st.glos === 'wolne') continue;
    const wbrew = (st.glos === 'za' && st.wynik < -0.7) || (st.glos === 'przeciw' && st.wynik > 0.7);
    if (wbrew) { zmienOcene(s, id, 'wiarygodnosc', -0.8); for (const o of s.osoby) if (o.partia === id && o.izba === 0) o.lojalnosc = Math.max(0, o.lojalnosc - 1.2); }
    if (id !== s.gracz) continue;
    if (d.umowy[id] && d.umowy[id] !== st.glos) { zmienOcene(s, id, 'wiarygodnosc', -2); const q = partia(s, d.kto); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) - 25, -100, 100); }
    else if (d.kto !== id && d.tryb !== 'obywatelski') { const q = partia(s, d.kto); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) + (st.glos === 'za' ? 3 : st.glos === 'przeciw' ? (s.rzad.udzial[id] && s.rzad.udzial[d.kto] ? -9 : -1.5) : 0), -100, 100); }
    if (partia(s, id).obietnice.some((x) => d.rodzaj === 'program' && x.program === d.tresc[0]) && st.glos === 'przeciw') zmienOcene(s, id, 'wiarygodnosc', -4);
  }
}

function wejdzWZycie(w: Swiat, s: StanGry, d: Druk): void {
  koniec(s, d, 'obowiazuje');
  krokDruku(s, d, 'obowiazuje', 'Ogłoszona i obowiązuje', true);
  if (d.rodzaj === 'program') {
    const p = programDruku(w, d);
    s.rzad.programy.push({ id: p.id, od: s.tydzien, kto: d.kto, ...(d.skala < 1 ? { skala: d.skala } : {}) });
    for (const q of przyjetePoprawki(d)) zastosuj(w, s, wzorPoprawki(w, q).skutki, q.kto, wzorPoprawki(w, q).nazwa);
    spelnij(w, s, p.id);
    zapisz(s, 'rzad', `Ustawa podpisana: ${p.nazwa}${d.skala < 1 ? ' (wersja złagodzona)' : ''}. ${p.opis}`, d.kto, true);
  } else if (d.rodzaj === 'uchylenie') {
    const p = programDruku(w, d);
    const t = s.rzad.programy.find((x) => x.id === p.id);
    s.rzad.programy = s.rzad.programy.filter((x) => x !== t);
    // Zyskujący i tracący zamieniają się miejscami, ale słabiej: część skutków już zaszła
    zastosuj(w, s, p.skutki.filter((x) => x.co === 'grupa'), d.kto, d.nazwa, -0.6 * (t?.skala ?? 1));
    zapisz(s, 'rzad', `Uchylono ustawę: ${p.nazwa}.`, d.kto, true);
  } else if (d.budzet) {
    // Grupy, które zyskują na podziale pieniędzy, są zadowolone, a te po cięciach nie
    const grupy = (l: readonly string[], sila: number): void => { for (const p of l) for (const [g, v] of Object.entries(znajdz(w.t.problemy, p, 'problem').grupy)) s.spoleczenstwo.grupy[g] = ogranicz(s.spoleczenstwo.grupy[g]! + sila * v, 0, 100); };
    grupy(d.budzet.wiecej, 1.3); grupy(d.budzet.mniej, -1.7);
    s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 0.8, -50, 50) };
    zapisz(s, 'rzad', `Ustawa budżetowa na ${d.budzet.rok} r. podpisana.`, d.kto, true);
  } else wprowadzZmiany(w, s, d);
}
/** Spełniona obietnica i punkt umowy koalicyjnej. */
export function spelnij(w: Swiat, s: StanGry, program: string): void {
  for (const p of grajace(w, s)) if (p.obietnice.some((x) => x.program === program) && s.rzad.udzial[p.id]) { zmienOcene(s, p.id, 'wiarygodnosc', 2.5); p.obietnice = p.obietnice.filter((x) => x.program !== program); }
  for (const q of s.rzad.postulaty) if (q.program === program && !q.spelniony) { q.spelniony = true; s.rzad.zadowolenie[q.partia] = ogranicz((s.rzad.zadowolenie[q.partia] ?? 60) + 14, 0, 100); }
}
/** Uchwalona zmiana ustroju dopisuje nową wersję reguły, z której od tej chwili korzysta cały silnik. */
export function wprowadzZmiany(w: Swiat, s: StanGry, d: Druk): void {
  for (const z of ustroj(w, d)) {
    let od = s.data;
    // Istotna zmiana ordynacji tuż przed wyborami działa dopiero w następnej kadencji
    const wyborcza = z.zmiany.some((x) => x.zbior === 'wybory');
    if (wyborcza && d.rodzaj === 'ustroj' && (s.wybory.data || s.data > dodajDni(s.parlament.koniec, -w.ustroj<number>(s, 'terminy.ciszaUstawodawcza') - 90))) od = dodajDni(s.parlament.koniec, 45);
    for (const x of z.zmiany) s.zmianyRegul.push({ zbior: x.zbior, regula: x.regula, od, wartosc: x.wartosc, podstawa: d.nazwa });
    zastosuj(w, s, z.skutki, d.kto, z.nazwa);
    if (od !== s.data) zapisz(s, 'parlament', `${z.nazwa}: przepis zacznie działać po najbliższych wyborach, bo ordynacji nie zmienia się w ostatniej chwili.`, d.kto, true);
  }
  zmienOcene(s, d.kto, 'lider', d.nowa ? 8 : d.rodzaj === 'konstytucja' ? 4 : 1);
  zapisz(s, 'parlament', d.nowa ? 'Ogłoszono nową Konstytucję.' : `Weszła w życie zmiana: ${d.nazwa}.`, d.kto, true);
}
/** Koniec kadencji: niedokończone projekty przepadają, z wyjątkiem obywatelskich. */
export function dyskontynuacja(s: StanGry): void { for (const d of wToku(s)) if (d.tryb !== 'obywatelski' && !['glowa', 'trybunal', 'referendum'].includes(d.etap)) { d.etap = 'wygasl'; d.termin = s.tydzien; } }
