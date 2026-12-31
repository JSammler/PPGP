/** Kształt treści gry. Silnik zna tylko te pola, a nie konkretny kraj, partie ani wydarzenia. */
import { z } from 'zod';
import { DniWolne } from '../kalendarz.ts';
import { ZbiorRegul } from '../reguly.ts';
import { DaneModelu, Parametry } from '../elektorat.ts';
import { Pracownia } from '../sondaze.ts';
import { CECHY } from './cechy.ts';
import { Epoka, Fabula, Osiagniecie, PytanieStudia, Scenariusz, TrescCharakterow } from './trescOpowiesci.ts';
import { Skutek } from './skutek.ts';
import { PytanieReferendum, TrescDyplomacji, TrescKryzysow, TrescOrganizacji, TrescSledczej, TrescSpolek, TrescUrzedow, TrescWstrzasow, WzorProjektu, ZadanieDelegacji, WzorPoprawki } from './trescPanstwa.ts';

const T = z.string().min(1);
const N = z.number();
const Wiek = z.array(N);
export { Skutek };
export const Warunek = z.strictObject({ pole: T, op: z.enum(['>=', '<=', '=']), wartosc: z.union([N, T]) });
export type Warunek = z.infer<typeof Warunek>;

export const Linia = z.strictObject({ id: T, nazwa: T, opis: T, rodzina: T, pozycje: z.array(N), centralizacja: N, elity: N, antysystem: N, stanowcze: z.array(T) });
export type Linia = z.infer<typeof Linia>;
const PartiaStartowa = z.strictObject({
  id: T, nazwa: T, skrot: T, kolor: z.string().regex(/^#[0-9a-f]{6}$/i), linia: T, czlonkowie: N, struktury: N, kasa: N, subwencja: N, styl: T, klub: z.string(),
  /** Od kiedy partia działa: potrzebne w życiorysach jej ludzi. */
  rok: N,
  /** Średni wynik w dawnych wyborach w procentach, świeże ważą więcej: z niego wynika żelazny elektorat. */
  korzenie: N.default(0),
});
const Problem = z.strictObject({
  id: T, nazwa: T, opis: T, start: N, naturalny: N, wahanie: N, winaRzadu: N, osie: z.record(T, N), regiony: z.record(T, N), grupy: z.record(T, N), sprzezenia: z.record(T, N),
  /** O ile rośnie równowaga problemu, gdy wskaźnik gospodarki rośnie o 1 wobec startu. */
  makro: z.record(T, N).default({}),
  /** Jak mocno problem budzi bunt przeciw całej klasie politycznej. */
  bunt: N.default(0),
});
const Grupa = z.strictObject({ id: T, nazwa: T, wiek: z.array(N), wyksztalcenie: z.array(N), start: N, cecha: T.optional(), wojewodztwa: z.record(T, N).optional() });
export const Fala = z.strictObject({
  id: T, nazwa: T, opis: T, szansaRoczna: N, tygodnie: z.tuple([N, N]), warunki: z.array(Warunek), skutki: z.array(Skutek), ruch: T.optional(), wyklucza: z.array(T),
});
export type Fala = z.infer<typeof Fala>;
export const Program = z.strictObject({
  id: T, problem: T, nazwa: T, opis: T, kosztMld: N, opoznienie: N, czas: N, efekt: N, os: T, kierunek: N, skutki: z.array(Skutek),
  /** Rozporządzenie wydaje sam rząd; ustawa przechodzi przez parlament. */
  tryb: z.enum(['ustawa', 'rozporzadzenie']),
  /** O ile procent zmienia dochody samorządów. */
  samorzad: N.optional(),
  /** Ustawa, która wdraża dyrektywę: można ją złożyć tylko wtedy, gdy taki obowiązek istnieje. */
  ue: z.literal(true).optional(),
});
export type Program = z.infer<typeof Program>;
export const Akcja = z.strictObject({
  id: T, nazwa: T, opis: T, koszt: N, dni: N, sztab: N, cel: z.enum(['wojewodztwo', 'medium', 'partia', 'problem', 'os', 'zasieg', 'cecha', 'program']).nullable(),
  efekt: N, cecha: T.nullable().optional(), wiek: Wiek.optional(), odstep: N.optional(),
  /** Działania opisane samymi danymi: gdzie je pokazać, jak chętnie robi je sztab i co z nich wynika. */
  grupa: z.enum(['kampania', 'organizacja', 'program']).optional(), chec: z.strictObject({ zwykla: N, kampania: N }).optional(),
  wyniki: z.strictObject({ szansa: N, udany: z.strictObject({ opis: T, skutki: z.array(Skutek) }), nieudany: z.strictObject({ opis: T, skutki: z.array(Skutek) }) }).optional(),
});
export type Akcja = z.infer<typeof Akcja>;
const Medium = z.strictObject({ id: T, nazwa: T, typ: T, zasieg: N, pozycje: z.array(N).nullable(), wiek: Wiek, styl: T, ostrosc: N });
const Wynik = z.strictObject({ szansa: N, opis: z.string(), skutki: z.array(Skutek) });
const Opcja = z.strictObject({ tekst: T, ryzyko: T, wyniki: z.array(Wynik).min(1), styl: T.optional() })
  .refine((o) => Math.abs(o.wyniki.reduce((s, w) => s + w.szansa, 0) - 1) < 1e-9, 'Szanse wyników muszą dawać razem 1');
export const Wydarzenie = z.strictObject({
  id: T, kategoria: T, tytul: T, tekst: T, zasieg: z.enum(['partia', 'kraj']), szansaRoczna: N, szansaTygodniowa: N.optional(), pewne: z.boolean().optional(), tylkoZLancucha: z.boolean().optional(),
  /** Czeka na gracza w pierwszym tygodniu gry. */
  naStart: z.boolean().optional(),
  /** Cecha lidera, która zmniejsza szansę wydarzenia w jego partii. */
  chroni: z.enum(CECHY).optional(),
  warunki: z.array(Warunek), skutkiNaStart: z.array(Skutek), odstepTygodni: N, terminTygodni: N, opcje: z.array(Opcja).min(2).max(5), brakReakcji: z.strictObject({ opis: T, skutki: z.array(Skutek) }),
});
export type Wydarzenie = z.infer<typeof Wydarzenie>;
/** Wieść z kraju: bez decyzji, z drobnym skutkiem dla całego społeczeństwa. */
export const Wiesc = z.strictObject({ id: T, dzial: T, tytul: T, tekst: T, warunki: z.array(Warunek), skutki: z.array(Skutek) });
const Naglowki = z.strictObject({ problemGorzej: z.array(T), problemLepiej: z.array(T), problemStoi: z.array(T), partiaDobrze: z.array(T), partiaZle: z.array(T), partiaNeutralnie: z.array(T), ujeciePrzychylne: z.array(T).min(1), ujecieNeutralne: z.array(T).min(1), ujecieKrytyczne: z.array(T).min(1), /** Słowa na pasku informacyjnym. */ pasek: z.array(T).min(1) });
/** Kim był lider przed polityką: co daje na start. */
const Przeszlosc = z.strictObject({ id: T, nazwa: T, opis: T, cechy: z.record(T, N), skutki: z.array(Skutek), strukturyWRegionie: N });
const Resort = z.strictObject({ id: T, nazwa: T, minister: T, problemy: z.array(T).min(1), waga: N });
const Komisja = z.strictObject({ id: T, izba: z.union([z.literal(0), z.literal(1)]), nazwa: T, problemy: z.array(T) });
/** Zmiana reguł gry: ustawowa (np. ordynacja) albo wymagająca zmiany konstytucji. */
export const ZmianaUstroju = z.strictObject({
  id: T, droga: z.enum(['ustawa', 'konstytucja']), rozdzial: z.string(), kategoria: T, nazwa: T, opis: T, os: T, kierunek: N, interes: z.enum(['male', 'duze', 'rzad', 'opozycja']).nullable(),
  zmiany: z.array(z.strictObject({ zbior: z.enum(['wybory', 'ustroj']), regula: T, wartosc: z.unknown() })), skutki: z.array(Skutek),
  /** Zmiany z tej samej grupy wykluczają się w jednym projekcie. */
  grupa: T.nullable(),
});
export type ZmianaUstroju = z.infer<typeof ZmianaUstroju>;
const Izba = z.strictObject({ m: T, d: T, ms: T, czlonek: T, czlonkini: T, czlonkowie: T, dCzlonkow: T, marszalek: T });
const Ustroj = z.strictObject({
  izby: z.tuple([Izba, Izba]), trybunal: T, glowa: T, glowaD: T, wyboryGlowy: T, rada: T, poczatek: T, marszalkowie: z.tuple([T, T]), komisje: z.record(T, T), drugaIzba: z.record(T, N), niezrzeszeniZaRzadem: z.tuple([N, N]),
  glowaPanstwa: z.strictObject({ partia: T, koniec: T, kadencja: N }), kancelaria: z.array(z.strictObject({ id: T, nazwa: T })), zrodla: T,
  /** Roty przysiąg z konstytucji. `osDodatku`: oś poglądów, od której zależy, kto dodaje słowa dobrowolne. */
  przysiegi: z.strictObject({ glowa: z.strictObject({ m: T, k: T }), rzad: T, urzadSzefa: z.strictObject({ m: T, k: T }), dodatek: T, osDodatku: T, zgromadzenie: T, zrodlo: T }),
  /** Budżet, nad którym parlament pracuje w dniu startu. */
  budzetStart: z.strictObject({ rok: N, kto: T, data: T, deficyt: z.union([z.literal(-1), z.literal(0), z.literal(1)]), wiecej: z.array(T), mniej: z.array(T), uwaga: T }),
});
/** Szablony życiorysów. Lata i kolejność dobiera silnik. */
const Zyciorysy = z.strictObject({
  wyksztalcenie: z.record(T, z.array(T)), praca: z.record(T, z.array(T)), lokalne: z.array(T), partyjne: z.array(T), parlament: z.tuple([T, T]), kadencje: z.array(z.tuple([N, N])), urzedy: z.array(T), dawniej: T,
  pasje: z.array(T), cechyMocne: z.record(T, T), cechySlabe: z.record(T, T), ambicja: z.tuple([T, T, T]), lojalnosc: z.tuple([T, T, T]),
});
/** Gotowe ustawienia pracy sztabu między decyzjami lidera. */
const PlanSztabu = z.strictObject({ id: T, nazwa: T, opis: T, chec: z.record(T, N) });
/** Punkt obrad zarządu partii. `kto`: funkcje, które z natury popierają tę opcję; `odwazna`: ciągnie ku niej ambitnych. */
export const PunktZarzadu = z.strictObject({
  id: T, tytul: T, tekst: T, warunki: z.array(Warunek),
  opcje: z.array(z.strictObject({ tekst: T, opis: T, wynik: T, kto: z.array(z.enum(['zastepca', 'sekretarz', 'skarbnik', 'sztab', 'rzecznik', 'program'])), odwazna: z.boolean().optional(), skutki: z.array(Skutek) })).min(2).max(4),
});
export type PunktZarzadu = z.infer<typeof PunktZarzadu>;
const SkutekKampanii = z.strictObject({ opis: T, /** Zmiana rozpędu kampanii, w logarytmie szans. */ impet: N, skutki: z.array(Skutek) });
/** Zdarzenie w kampanii prezydenckiej, samorządowej albo europejskiej. {kandydat} to osoba, która firmuje kampanię. */
const ZdarzenieKampanii = z.strictObject({
  id: T, rodzaje: z.array(z.enum(['glowa', 'samorzad', 'unia'])).min(1), tura: z.literal(2).optional(), warunek: z.enum(['kandydat', 'bezKandydata', 'finalista', 'rzadzi', 'opozycja']).optional(), tytul: T, tekst: T, domyslna: N.optional(),
  opcje: z.array(z.strictObject({ tekst: T, opis: T, cecha: z.enum(['charyzma', 'kompetencje', 'negocjacje', 'medialnosc', 'odpornosc']).optional(), szansa: N, udany: SkutekKampanii, nieudany: SkutekKampanii.optional() })).min(2).max(4),
});
type ZdarzenieKampanii = z.infer<typeof ZdarzenieKampanii>;
/** Prawdziwe wybory sprzed początku gry. */
const WynikHistoryczny = z.strictObject({
  id: T, rodzaj: z.enum(['parlament', 'glowa', 'samorzad', 'unia']), tura: z.union([z.literal(1), z.literal(2)]).nullable(), tytul: T, data: T, frekwencja: N,
  listy: z.array(z.strictObject({ id: T, skrot: T, nazwa: T, procent: N, mandaty: N.nullable() })), regiony: z.record(z.string(), z.array(N)), dodatkowe: z.array(z.strictObject({ nazwa: T, ile: z.record(z.string(), N) })),
});
/** Zdarzenie między dwiema partiami: {a} zaczyna, {b} odpowiada. */
const Zakres = z.tuple([N, N]);
export const Interakcja = z.strictObject({
  id: T, tytul: T, tekst: T, waga: N, /** Gracz może zacząć to sam. */ gracz: T.optional(),
  warunki: z.strictObject({ relacja: Zakres.optional(), roznica: Zakres.optional(), wRzadzie: z.boolean().optional(), faza: z.enum(['przed', 'kampania']).optional(), stronaA: z.enum(['rzad', 'opozycja']).optional() }),
  opcje: z.array(z.strictObject({ tekst: T, opis: T, /** 1 przyjaźnie, 0 obojętnie, -1 wrogo */ ton: N, styl: T.optional(), relacja: N, skutki: z.array(Skutek), skutkiA: z.array(Skutek), kronika: T, wynik: T })).min(2).max(4),
});
export type Interakcja = z.infer<typeof Interakcja>;
const Ton = z.strictObject({ id: T, nazwa: T, opis: T, cecha: z.enum(CECHY), wiarygodnosc: N, lider: N, mobilizacja: N, polaryzacja: N, rzad: N, relacje: N });
const Teksty = z.array(T).min(1);
/** Wystąpienia w parlamencie: okazje z regulaminu, tony i gotowe zdania. */
const Wystapienia = z.strictObject({
  okazje: z.array(z.strictObject({ id: z.enum(['debata', 'informacja', 'pytania', 'oswiadczenie', 'premier', 'oredzie']), nazwa: T, opis: T, kto: z.enum(['klub', 'posel', 'premier', 'glowa']), dni: N, odstep: N, sila: N, uwaga: N, temat: z.boolean(), minuty: N, podstawa: T })),
  tony: z.array(Ton), klub: z.strictObject({ za: Teksty, przeciw: Teksty, wstrzymuje: Teksty, wolne: Teksty, bezPowodu: T }), zdania: z.record(T, Teksty), oceny: z.strictObject({ dobre: Teksty, srednie: Teksty, slabe: Teksty }),
}).refine((x) => x.tony.every((t) => x.zdania[t.id]), 'Każdy ton potrzebuje zdań');
const Debaty = z.strictObject({
  lista: z.array(z.strictObject({ id: T, nazwa: T, opis: T, uczestnicy: z.enum(['listy', 'czolowka', 'dwoje']), ile: N, dniPrzed: z.tuple([N, N]), podstawa: T })),
  komentarze: z.strictObject({ przewaga: z.array(T).min(1), remis: z.array(T).min(1), pytania: z.array(T).min(1) }),
});
const RODZAJE = ['region', 'powiat', 'miasto'] as const;
const Rodzaj = z.enum(RODZAJE);
/** Samorządy: stan z dnia startu i to, co mogą robić. */
export const JednostkaStartowa = z.strictObject({
  id: T, rodzaj: Rodzaj, nazwa: T, woj: T, sklad: z.record(T, N), zarzad: z.array(T).optional(),
  /** m: mandaty; u: część głosów jednostki; d: [numer jednostki modelu, część]; odch: logarytm odchylenia grupy partii od całości. */
  okregi: z.array(z.strictObject({ m: N, u: N.optional(), d: z.array(z.tuple([N, N])).optional(), odch: z.record(T, N).optional() })).min(1),
  /** Udział grup partii w głosach do rady w ostatnich wyborach. */
  udzialy: z.record(T, N), ludnosc: N, glosy: N, dochody: N, wydatki: N, inwestycje: N, szef: z.strictObject({ partia: T, plec: z.enum(['k', 'm']), wiek: N, kadencje: N }).optional(),
});
export type JednostkaStartowa = z.infer<typeof JednostkaStartowa>;
export const KierunekWydatkow = z.strictObject({ id: T, nazwa: T, opis: T, rodzaje: z.array(Rodzaj).min(1), problemy: z.record(T, N), /** % dochodów rocznie dokładany do długu */ koszt: N, ocena: N });
export type KierunekWydatkow = z.infer<typeof KierunekWydatkow>;
export const Dylemat = z.strictObject({
  id: T, rodzaje: z.array(Rodzaj).min(1), tytul: T, tekst: T, warunek: z.enum(['obcyNadzor', 'koalicja']).optional(),
  opcje: z.array(z.strictObject({ tekst: T, opis: T, wynik: T, ocena: N, koszt: N, relacja: N, skutki: z.array(Skutek) })).min(2).max(4),
});
export type Dylemat = z.infer<typeof Dylemat>;
const OpisRodzaju = z.strictObject({ ordynacja: T, nazwa: T, mnoga: T, rada: T, szef: z.tuple([T, T]), szefD: T, /** Szefa wybierają mieszkańcy, a nie rada. */ tura: z.boolean() });
const TrescSamorzadu = z.strictObject({
  rodzaje: z.strictObject({ region: OpisRodzaju, powiat: OpisRodzaju, miasto: OpisRodzaju }), koniecKadencji: T, ordynacjaSzefa: T, referendum: T, poparcie: T,
  namiestnik: z.strictObject({ nazwa: T, izba: T }), pochodzenie: z.record(T, T), rozdrobnienie: z.strictObject({ region: N, powiat: N, miasto: N }), /** Waga poprzedniego wyniku w tej samej radzie; reszta to dzisiejsze poparcie. */ tradycja: z.strictObject({ region: N, powiat: N, miasto: N }),
  kierunki: z.array(KierunekWydatkow), dylematy: z.array(Dylemat), jednostki: z.array(JednostkaStartowa),
});
/** Projekt aktu unijnego. `kierunek` to miejsce na osi poglądów (1-7), tak jak w programach krajowych. */
export const AktUnijny = z.strictObject({
  id: T, rodzaj: z.enum(['dyrektywa', 'rozporzadzenie', 'decyzja']), tryb: z.enum(['kwalifikowana', 'jednomyslnosc']), nazwa: T, opis: T, os: T, kierunek: N, problem: T, interesy: z.record(T, N), skutki: z.array(Skutek),
  /** Dyrektywa: ustawa krajowa, która ją wdraża, i liczba tygodni na wdrożenie. */
  program: T.optional(), wdrozenie: N.optional(), /** Zmiana poziomu funduszy dla kraju. */ fundusze: N.optional(),
});
export type AktUnijny = z.infer<typeof AktUnijny>;
export const Szczyt = z.strictObject({
  id: T, temat: T, tekst: T, tryb: z.enum(['budzet', 'zwykly']), problem: T,
  cele: z.array(z.strictObject({ id: T, nazwa: T, opis: T, os: T, kierunek: N, skutki: z.array(Skutek), fundusze: N })).min(2),
});
export type Szczyt = z.infer<typeof Szczyt>;
const PanstwoStartowe = z.strictObject({ id: T, nazwa: T, ludnosc: N, grupa: T, pozycje: z.array(N), wybory: T, poslowie: z.record(T, N), zalozenie: z.boolean().optional() });
const TrescUnii = z.strictObject({
  kraj: T, ordynacja: T, wybory: T, /** Połowa kadencji: nowy podział stanowisk. */ polowa: T,
  grupy: z.array(z.strictObject({ id: T, nazwa: T, skrot: T, kolor: T, opis: T, bezGrupy: z.literal(true).optional() })), akty: z.array(AktUnijny), szczyty: z.array(Szczyt),
  stanowiska: z.array(z.strictObject({ id: T, nazwa: T, waga: N, ile: N, problem: T.optional() })), teki: z.array(z.strictObject({ id: T, nazwa: T, fundusze: N, problem: T })),
  komisarz: z.strictObject({ partia: T, teka: T, do: T }), start: z.strictObject({ akty: z.array(z.tuple([T, z.enum(['parlament', 'rada']), N])), wdrozenia: z.array(z.tuple([T, N])) }),
  praworzadnosc: z.strictObject({ start: N, prog: N, odblokowanie: N, zmiany: z.record(T, N), programy: z.record(T, N) }),
  fundusze: z.strictObject({ /** Część dochodów samorządów. */ udzialDochodow: N, /** Mld zł rocznie dla kraju. */ mld: N }), terminySzczytow: z.array(T).min(1), szczytBudzetu: T, poczatekBudzetu: T,
  panstwa: z.array(PanstwoStartowe), pozycjeGrup: z.record(T, z.array(N)), delegacja: z.record(T, z.record(T, N)), okregi: z.record(T, T),
});
const Nazwy = z.strictObject({ zenskie: z.array(z.tuple([T, T])), imiona: z.strictObject({ k: z.array(T), m: z.array(T) }), nazwiska: z.array(T), partie: z.record(T, z.array(T)), kolory: z.array(T) });

const NAZWY_PARAMETROW = [
  'dniLidera', 'sztabBaza', 'pensjaSztabu', 'kosztStruktury', 'skladka', 'darowiznyTydzien', 'darowiznyAkcja', 'znuzenie', 'sprzezenia', 'pracaMinistra', 'dryfWygasanie', 'uwagaWygasanie', 'grupaPowrot', 'termostat', 'cenaRzadzenia',
  'grupaSila', 'antysystemSila', 'rozpoznawalnoscMin', 'rozpoznawalnoscMax', 'ruchProg', 'karaKoalicji', 'karaRoznicy', 'podpisyAkcja', 'podpisyStruktury', 'rejestracjaTygodnie', 'startNowejKasa',
  'skalaWydarzen', 'czestoscWydarzen', 'waznoscTematu', 'polaryzacjaSila', 'budzetNaProgramy', 'mediaSila', 'dniKampaniiCodziennie', 'kandydaciBaza', 'kandydaciStruktury', 'podpisyWazne', 'glosyPaktu', 'frekwencjaBaza', 'frekwencjaPolaryzacja', 'frekwencjaLos',
  'zakorzenienie', 'zelaznyUdzial', 'zelaznyPamiec', 'zuzycieRzadu', 'wstrzasyCzestosc', 'epokiCzestosc', 'formaTempo', 'projektyMaks', 'zuzycieWladzy', 'urazPamiec', 'urazUdzial', 'szerokiNamiot', 'aparatPartii', 'omylnosc', 'rozpedUtrwalanie', 'glosZmarnowany', 'potencjalNowej', 'potencjalTempo', 'oczekiwaniaTempo', 'korektaProgramu', 'bladSondazyZnanych', 'bladSondazyGranica', 'sondazeZbieznosc', 'rozlam', 'lojalnoscKlubu', 'progNaturalny', 'umowaMiejsca', 'umowaJedynki', 'frekwencjaGlowa1', 'frekwencjaGlowa2',
  'rozpedSila', 'rozpedPamiec', 'rozpedSzum', 'wybiciaCzestosc', 'zapasciCzestosc', 'ideeCzestosc', 'aferyPamiec', 'strukturyNadmiar', 'czlonkowiePodstawa', 'czlonkowieZPoparcia', 'martweDusze', 'zuzyciePrzegranej', 'wrazliwoscDuzych', 'wrazliwoscMalych', 'wplatySympatykow', 'zuzycieWpadki', 'zaufaniePamiec', 'odplywSila', 'rywalizacja', 'decyzjeNiezdecydowanych', 'przeplywyPamiec', 'pokoleniaTempo',
] as const;
type Nazwa = (typeof NAZWY_PARAMETROW)[number];
const ParametryGry = z.looseObject({ uwaga: z.string() }).transform((p, ctx): Record<Nazwa, number> => {
  const wynik = {} as Record<Nazwa, number>;
  for (const n of NAZWY_PARAMETROW) {
    const w = (p[n] as { wartosc?: unknown } | undefined)?.wartosc;
    if (typeof w === 'number') wynik[n] = w;
    else ctx.addIssue({ code: 'custom', message: `Brak parametru gry: ${n}` });
  }
  for (const n of Object.keys(p)) if (n !== 'uwaga' && !(NAZWY_PARAMETROW as readonly string[]).includes(n)) ctx.addIssue({ code: 'custom', message: `Nieznany parametr gry: ${n}` });
  return wynik;
});

/** Liczby o świecie policzone przez potok danych. */
const DaneSwiata = z.strictObject({
  wojewodztwa: z.array(z.strictObject({ id: T, nazwa: T })), nazwy: z.record(T, T), wskazniki: z.record(T, z.array(N)), cechy: z.record(T, z.array(N)),
  wiek: z.array(z.array(N)), umieralnosc: z.array(N), migracja: z.array(N), urodzenia: z.array(N),
  makro: z.record(T, z.strictObject({ start: N, miesieczneWahanie: N.optional() })),
  podzieloneJednostki: z.record(T, z.record(T, z.record(T, N))), okregJednomandatowy: z.record(T, T), kluby: z.record(T, N),
});

const FrakcjaPartii = z.strictObject({ id: T, nazwa: T, opis: T, os: T.nullable(), kierunek: N.nullable(), waga: N });
const Zaplecze = z.strictObject({ id: z.enum(['mlodziez', 'prasa', 'eksperci']), nazwa: T, opis: T, skutek: T, poziomy: z.array(T).length(4), wejscie: z.array(N).length(3), tydzien: z.array(N).length(3) });
const TekstSporu = z.strictObject({ id: T, my: T, oni: T });
/** Trybunał i sądy: skład startowy, nazwy sądów, zarzuty i powody sporów. */
const Sady = z.strictObject({
  trybunal: z.strictObject({
    zrodlo: T, sedziowie: z.array(z.strictObject({ od: T, kto: T, prezes: T.optional(), spor: T.optional() })), profile: z.array(z.strictObject({ id: T, nazwa: T, opis: T, niezaleznosc: z.tuple([N, N]) })).min(1),
  }),
  sady: z.strictObject({ okregowy: T, apelacyjny: T, najwyzszy: T, administracyjny: T, nsa: T, komisja: T }),
  zarzuty: z.array(z.strictObject({ id: T, nazwa: T, opis: T })).min(1), wyborcze: z.array(TekstSporu).min(1), dobra: z.array(TekstSporu).min(1), administracyjne: z.array(z.strictObject({ id: T, tytul: T, opis: T })).min(1),
});
export type Sady = z.infer<typeof Sady>;

export const Tresc = z.strictObject({
  kraj: z.strictObject({
    nazwa: T, start: T, rzad: z.record(T, N), listy: T, jednomandatowe: T, koniecKadencji: T, kadencja: N, zbiorcza: T, ustroj: Ustroj,
    okregi: z.record(T, z.strictObject({ mandaty: N, nazwa: T })),
  }),
  reguly: ZbiorRegul, regulyPartii: ZbiorRegul, regulyUstroju: ZbiorRegul, dniWolne: DniWolne, model: DaneModelu, parametryModelu: Parametry, pracownie: z.array(Pracownia), swiat: DaneSwiata,
  /** Opis osi poglądów: co znaczy lewy (1) i prawy (7) koniec skali. */
  osie: z.array(z.strictObject({ id: T, nazwa: T, lewy: T, prawy: T, /** Nazwy fal opinii: ku lewemu i prawemu końcowi osi. */ fale: z.tuple([T, T]) })),
  linie: z.array(Linia), partie: z.array(PartiaStartowa), problemy: z.array(Problem), grupy: z.array(Grupa), fale: z.array(Fala), programy: z.array(Program), akcje: z.array(Akcja),
  poprawki: z.array(WzorPoprawki).min(5), referenda: z.array(PytanieReferendum).min(5), sledcza: TrescSledczej, spolki: TrescSpolek, organizacje: TrescOrganizacji, kryzysy: TrescKryzysow, dyplomacja: TrescDyplomacji, urzedy: TrescUrzedow, wstrzasy: TrescWstrzasow, projekty: z.array(WzorProjektu).min(6), delegacja: z.array(ZadanieDelegacji).length(4),
  media: z.array(Medium), wydarzenia: z.array(Wydarzenie), wiesci: z.array(Wiesc), naglowki: Naglowki, nazwy: Nazwy, przeszlosci: z.array(Przeszlosc).min(1),
  charaktery: TrescCharakterow, fabuly: z.array(Fabula).min(10), epoki: z.array(Epoka).min(3), studio: z.array(PytanieStudia).min(4), scenariusze: z.array(Scenariusz), osiagniecia: z.array(Osiagniecie),
  resorty: z.array(Resort), komisje: z.array(Komisja), ustroj: z.array(ZmianaUstroju), zyciorysy: Zyciorysy, plany: z.array(PlanSztabu), zarzad: z.array(PunktZarzadu), kampanie: z.array(ZdarzenieKampanii), sady: Sady, frakcje: z.array(FrakcjaPartii).min(4), zaplecze: z.array(Zaplecze).length(3), historia: z.array(WynikHistoryczny), interakcje: z.array(Interakcja), debaty: Debaty, wystapienia: Wystapienia, samorzad: TrescSamorzadu, unia: TrescUnii, parametry: ParametryGry,
}).superRefine((t, ctx) => {
  // Każde odwołanie w treści musi do czegoś prowadzić
  const idki = (x: readonly { id: string }[]): Set<string> => new Set(x.map((y) => y.id));
  const zbiory = { problem: idki(t.problemy), uwaga: idki(t.problemy), grupa: idki(t.grupy), typ: new Set(t.model.typy) };
  const os = new Set(t.model.osie);
  const wymagaj = (ok: boolean, message: string): void => { if (!ok) ctx.addIssue({ code: 'custom', message }); };
  const skutki = (s: readonly Skutek[], gdzie: string): void => s.forEach((x) => {
    if (x.co === 'uwaga' || x.co === 'problem' || x.co === 'grupa' || x.co === 'typ') wymagaj(zbiory[x.co].has(x.id), `${gdzie}: nieznane ${x.co} ${x.id}`);
    if (x.co === 'opinia') wymagaj(os.has(x.os) && (!x.typ || zbiory.typ.has(x.typ)), `${gdzie}: nieznana oś ${x.os}`);
    if (x.co === 'wydarzenie') wymagaj(idki(t.wydarzenia).has(x.id), `${gdzie}: nieznane wydarzenie ${x.id}`);
  });
  for (const e of t.wydarzenia) { skutki([...e.skutkiNaStart, ...e.brakReakcji.skutki, ...e.opcje.flatMap((o) => o.wyniki.flatMap((w) => w.skutki))], e.id); }
  for (const e of t.wiesci) skutki(e.skutki, e.id);
  for (const e of t.zarzad) skutki(e.opcje.flatMap((o) => o.skutki), e.id);
  for (const e of t.kampanie) skutki(e.opcje.flatMap((o) => [...o.udany.skutki, ...(o.nieudany?.skutki ?? [])]), e.id);
  for (const e of t.interakcje) skutki(e.opcje.flatMap((o) => [...o.skutki, ...o.skutkiA]), e.id);
  for (const d of t.samorzad.dylematy) skutki(d.opcje.flatMap((o) => o.skutki), d.id);
  for (const k of t.samorzad.kierunki) Object.keys(k.problemy).forEach((p) => wymagaj(zbiory.problem.has(p), `${k.id}: nieznany problem ${p}`));
  for (const f of t.fale) { skutki(f.skutki, f.id); wymagaj(!f.ruch || idki(t.linie).has(f.ruch), `${f.id}: nieznana linia`); f.wyklucza.forEach((w) => wymagaj(idki(t.fale).has(w), `${f.id}: nieznana fala ${w}`)); }
  for (const p of t.programy) { skutki(p.skutki, p.id); wymagaj(zbiory.problem.has(p.problem) && os.has(p.os), `${p.id}: zły problem lub oś`); }
  for (const a of t.unia.akty) { skutki(a.skutki, a.id); wymagaj(zbiory.problem.has(a.problem) && os.has(a.os), `${a.id}: zły problem lub oś`); wymagaj(a.rodzaj === 'dyrektywa' ? idki(t.programy).has(a.program ?? '') && !!a.wdrozenie : !a.program, `${a.id}: dyrektywa potrzebuje ustawy i terminu`); }
  for (const x of t.unia.szczyty) { wymagaj(zbiory.problem.has(x.problem), `${x.id}: nieznany problem`); for (const c of x.cele) { skutki(c.skutki, `${x.id}/${c.id}`); wymagaj(os.has(c.os), `${x.id}: nieznana oś`); } }
  for (const g of t.unia.grupy) wymagaj(t.unia.pozycjeGrup[g.id]?.length === os.size, `${g.id}: brak pozycji grupy`);
  for (const x of t.poprawki) skutki(x.skutki, x.id);
  for (const x of t.referenda) wymagaj(os.has(x.os) && zbiory.problem.has(x.problem) && (x.program === null || idki(t.programy).has(x.program)), `${x.id}: zła oś, problem albo ustawa`);
  for (const x of t.spolki.lista) wymagaj(zbiory.problem.has(x.problem), `${x.id}: nieznany problem`);
  for (const x of [...t.spolki.afery, ...t.organizacje.metody, ...t.kryzysy.opozycja, ...t.dyplomacja.tematy]) skutki(x.skutki, x.id);
  for (const x of t.organizacje.lista) wymagaj(os.has(x.os) && x.grupy.every((g) => zbiory.grupa.has(g)) && x.problemy.every((g) => zbiory.problem.has(g)) && idki(t.organizacje.metody).has(x.metoda), `${x.id}: złe odwołanie`);
  for (const x of t.kryzysy.lista) { wymagaj(zbiory.problem.has(x.problem) && x.regiony.flat().every((r) => idki(t.swiat.wojewodztwa).has(r)), `${x.id}: nieznany problem albo region`); for (const e of x.etapy) for (const c of e.opcje) skutki(c.skutki, `${x.id}/${c.id}`); }
  for (const x of t.dyplomacja.prosby) for (const c of x.opcje) skutki(c.skutki, `${x.id}/${c.id}`);
  for (const x of t.wstrzasy.lista) skutki([...x.start, ...x.tydzien, ...x.koniec.skutki, ...x.opcje.flatMap((o) => o.skutki)], x.id);
  for (const [k, l] of Object.entries(t.wstrzasy.postawy)) skutki(l.flatMap((o) => [...o.skutki, ...o.porazka]), k);
  for (const x of t.fabuly) { skutki([...Object.values(x.sceny).flatMap((q) => q.opcje.flatMap((o) => o.skutki)), ...Object.values(x.zakonczenia).flatMap((q) => q.skutki)], x.id); for (const q of Object.values(x.sceny)) for (const d of q.opcje.flatMap((o) => o.dalej)) wymagaj(d.do in x.sceny || d.do in x.zakonczenia, `${x.id}: nie ma sceny ${d.do}`); wymagaj(x.start in x.sceny, `${x.id}: zły początek`); for (const q of Object.values(x.zakonczenia)) wymagaj(!q.powrot || idki(t.fabuly).has(q.powrot.watek), `${x.id}: nieznany powrót`); }
  for (const x of t.epoki) skutki([...x.koniec.dobrze, ...x.koniec.zle, ...x.etapy.flatMap((e) => [...e.start, ...e.tydzien, ...e.karta.rzad.flatMap((o) => o.skutki), ...e.karta.opozycja.flatMap((o) => o.skutki)])], x.id);
  for (const x of t.charaktery.plany) skutki([...x.skutki, ...x.kara], x.id);
  for (const x of t.scenariusze) skutki(x.skutki, x.id);
  for (const x of t.studio) skutki(x.odpowiedzi.flatMap((o) => o.skutki), x.id);
  for (const x of t.projekty) wymagaj(zbiory.problem.has(x.problem), `${x.id}: nieznany problem`);
  for (const x of t.dyplomacja.akty) { skutki(x.podpis, x.id); skutki(x.odmowa, x.id); }
  for (const x of t.dyplomacja.placowki) wymagaj(x.relacje !== null || idki(t.unia.panstwa).has(x.id), `${x.id}: nie wiadomo, jakie są stosunki`);
  for (const x of [...t.urzedy.dawne, ...t.urzedy.glowy]) wymagaj(idki(t.partie).has(x.partia), `nieznana partia ${x.partia}`);
  for (const p of t.programy) wymagaj(!p.ue || t.unia.akty.some((a) => a.program === p.id), `${p.id}: ustawa bez dyrektywy`);
  for (const z of t.ustroj) {
    skutki(z.skutki, z.id); wymagaj(os.has(z.os), `${z.id}: nieznana oś`);
    for (const x of z.zmiany) wymagaj(x.regula in (x.zbior === 'wybory' ? t.reguly : t.regulyUstroju), `${z.id}: nieznana reguła ${x.regula}`);
  }
  for (const r of [...t.resorty, ...t.komisje]) r.problemy.forEach((p) => wymagaj(p === 'ustroj' || zbiory.problem.has(p), `${r.id}: nieznany problem ${p}`));
  for (const r of t.plany) Object.keys(r.chec).forEach((a) => wymagaj(idki(t.akcje).has(a), `${r.id}: nieznane działanie ${a}`));
  for (const p of t.partie) wymagaj(idki(t.linie).has(p.linia) && t.model.partie.includes(p.id), `${p.id}: zła linia lub brak w modelu`);
  for (const p of t.problemy) {
    Object.keys(p.grupy).forEach((g) => wymagaj(zbiory.grupa.has(g), `${p.id}: nieznana grupa ${g}`));
    Object.keys(p.sprzezenia).forEach((g) => wymagaj(zbiory.problem.has(g), `${p.id}: nieznany problem ${g}`));
    Object.keys(p.regiony).forEach((g) => wymagaj(g in t.swiat.wskazniki, `${p.id}: nieznany wskaźnik ${g}`));
    Object.keys(p.osie).forEach((o) => wymagaj(os.has(o), `${p.id}: nieznana oś ${o}`));
  }
  for (const [nazwa, lista] of Object.entries({ poprawki: t.poprawki, referenda: t.referenda, spolki: t.spolki.lista, organizacje: t.organizacje.lista, kryzysy: t.kryzysy.lista, placowki: t.dyplomacja.placowki, prosby: t.dyplomacja.prosby, aktyPanstwa: t.dyplomacja.akty, linie: t.linie, problemy: t.problemy, grupy: t.grupy, fale: t.fale, programy: t.programy, ustroj: t.ustroj, resorty: t.resorty, komisje: t.komisje, akcje: t.akcje, media: t.media, wydarzenia: t.wydarzenia, wiesci: t.wiesci, zarzad: t.zarzad, kampanie: t.kampanie, interakcje: t.interakcje, kierunki: t.samorzad.kierunki, dylematy: t.samorzad.dylematy, samorzady: t.samorzad.jednostki, akty: t.unia.akty, szczyty: t.unia.szczyty, panstwa: t.unia.panstwa })) wymagaj(idki(lista).size === lista.length, `${nazwa}: powtórzony identyfikator`);
  wymagaj(t.osie.map((o) => o.id).join() === t.model.osie.join(), 'Osie poglądów inne niż w modelu');
  for (const l of t.linie) wymagaj(l.rodzina in t.nazwy.partie && l.pozycje.length === os.size, `${l.id}: brak nazw partii dla rodziny albo zła liczba osi`);
});
export type Tresc = z.infer<typeof Tresc>;
