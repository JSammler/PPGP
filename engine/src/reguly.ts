/** Reguły są danymi z datami obowiązywania. Ustawa uchwalona w grze dopisuje nową wersję reguły. */
import { z } from 'zod';

const Data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Dni = z.number().int();
const Udzial = z.tuple([z.number().int().positive(), z.number().int().positive()]);

export const WersjaReguly = z.strictObject({
  od: Data,
  /** Ostatni dzień obowiązywania; null = bezterminowo. */
  do: Data.nullable(),
  wartosc: z.unknown(),
  podstawa: z.string().min(1),
  uwaga: z.string().optional(),
});
export const ZbiorRegul = z.record(z.string().regex(/^[a-z-]+\.[a-zA-Z]+$/), z.array(WersjaReguly).min(1));
export type ZbiorRegul = z.infer<typeof ZbiorRegul>;

const Procent = z.number().min(0).max(100);
const Progi = z.strictObject({ komitet: Procent, koalicja: Procent });

const Termin = z.strictObject({
  /** Zwykłe wybory: okno dni liczone względem końca kadencji. */
  zwykly: z.strictObject({ odDni: Dni, doDni: Dni, zarzadzenieDo: Dni }).optional(),
  /** Przedterminowe: najpóźniej tyle dni od zdarzenia, w tym na samo zarządzenie. */
  przedterminowy: z.strictObject({ doDni: Dni, zarzadzenieDo: Dni.optional() }).optional(),
  /** Uzupełniające w okręgu: najpóźniej tyle miesięcy od wakatu; blokada przed końcem kadencji lub terminem jej zakończenia. */
  uzupelniajacy: z.strictObject({ doMiesiecy: Dni, blokadaMiesiecy: Dni, blokadaPrzed: z.enum(['koniecKadencji', 'terminZarzadzenia']) }).optional(),
  /** Bez wyborów przedterminowych, gdyby wypadły tuż przed końcem kadencji. */
  blokadaPrzedterminowychMiesiecy: Dni.optional(),
  /** Gdy do końca kadencji zostaje mniej niż tyle miesięcy, rada może zrezygnować z wyborów przedterminowych. */
  rezygnacjaRadyMiesiecy: Dni.optional(),
});

const Wspolne = {
  nazwa: z.string(),
  poziom: z.enum(['samorzad', 'kraj', 'ue']),
  kadencjaLat: z.number().int().positive(),
  wiek: z.number().int().positive().optional(),
  termin: Termin.optional(),
};
const Listy = {
  prog: Progi,
  /** Sposób podziału mandatów w okręgu; „krajowa” dzieli najpierw w skali kraju, „wiekszosc” oddaje cały okręg zwycięzcy. */
  metoda: z.enum(['dhondt', 'sainte-lague', 'hare-niemeyer', 'krajowa', 'wiekszosc']).default('dhondt'),
  /** Zamiast zwykłych progów, gdy przekroczy je najwyżej jeden komitet. */
  progZapasowy: Progi.optional(),
  /** Czy komitety mniejszości narodowych, które złożyły oświadczenie, są zwolnione z progu. */
  zwolnienieMniejszosci: z.boolean().default(false),
  lista: z.strictObject({
    minimum: z.union([z.number().int(), z.literal('mandaty')]),
    maksimum: z.strictObject({ razyMandaty: z.number(), plus: z.number().int() }),
    minUdzialPlci: Procent,
    /** Lista o dokładnie takiej liczbie nazwisk potrzebuje tylko tylu osób każdej płci. */
    krotkaLista: z.strictObject({ nazwisk: z.number().int(), minPlci: z.number().int() }).optional(),
  }),
  podpisy: z.strictObject({
    liczba: z.number().int(),
    /** Listy z podpisami w takiej części okręgów zwalniają pozostałe listy komitetu. */
    zwolnieniePoCzesciOkregow: Udzial.optional(),
    elektroniczne: z.boolean(),
  }),
  wakat: z.enum(['ta-sama-lista', 'ta-sama-lista-potem-inne']),
  /** Rada rozwiązuje się, gdy ubędzie więcej niż taka część składu. */
  rozwiazaniePoUbytku: Udzial.optional(),
};
const PodpisyKandydata = z.strictObject({ liczba: z.number().int(), elektroniczne: z.boolean() });

export const LiczbaRadnych = z.discriminatedUnion('typ', [
  z.strictObject({ typ: z.literal('stala'), liczba: z.number().int() }),
  /** Baza do progu ludności, potem przyrost na każdy rozpoczęty krok. */
  z.strictObject({ typ: z.literal('przyrost'), progi: z.array(z.tuple([z.number(), z.number().int()])).min(1), krok: z.number(), przyrost: z.number().int(), maksimum: z.number().int().optional() }),
]);
export type LiczbaRadnych = z.infer<typeof LiczbaRadnych>;

export const Ordynacja = z.discriminatedUnion('system', [
  z.strictObject({ system: z.literal('listy-w-okregach'), ...Wspolne, ...Listy, sklad: LiczbaRadnych, wyjatkiSkladu: z.record(z.string(), z.number().int()).default({}), okreg: z.strictObject({ minimum: z.number().int(), maksimum: z.number().int().optional() }) }),
  z.strictObject({ system: z.literal('listy-krajowe'), ...Wspolne, ...Listy, sklad: LiczbaRadnych }),
  z.strictObject({ system: z.literal('okregi-jednomandatowe'), ...Wspolne, sklad: LiczbaRadnych, podpisy: PodpisyKandydata }),
  z.strictObject({
    system: z.literal('dwie-tury'), ...Wspolne, podpisy: PodpisyKandydata.optional(),
    /** Kandydata może zgłosić tylko komitet z listami do rady w takiej części okręgów. */
    listyDoRady: Udzial.optional(),
    /** Gdy głosuje się tylko na ten urząd: podpisy zależnie od liczby mieszkańców. */
    podpisyPrzedterminowe: z.strictObject({ progi: z.array(z.tuple([z.number(), z.number().int()])), ponad: z.number().int() }).optional(),
    dniDoDrugiejTury: Dni,
    /** Co po wycofaniu finalisty: wchodzi następny (i później) albo głosuje się na jednego. */
    wycofanie: z.discriminatedUnion('typ', [
      z.strictObject({ typ: z.literal('nastepny-kandydat'), odroczenieDni: Dni }),
      z.strictObject({ typ: z.literal('jeden-kandydat') }),
    ]),
    /** Jedyny kandydat: nowe wybory albo głosowanie tak/nie, a po porażce wybór przez radę. */
    jedynyKandydat: z.enum(['nowe-wybory', 'glosowanie-tak-nie']),
    maksKadencji: z.number().int().nullable(),
  }),
  z.strictObject({
    system: z.literal('referendum'), nazwa: z.string(), poziom: z.enum(['samorzad', 'kraj', 'ue']),
    /** Wymagany udział: część uprawnionych albo część głosujących w wyborach organu. */
    frekwencja: z.strictObject({ czego: z.enum(['uprawnieni', 'glosujacy-w-wyborach']), czesc: Udzial, wiecejNiz: z.boolean() }),
    podpisyProcent: z.record(z.string(), Procent).optional(),
    podpisyLiczba: z.number().int().optional(),
    /** Wniosek o odwołanie: nie wcześniej i nie później niż tyle miesięcy po wyborze i przed końcem kadencji. */
    wniosek: z.strictObject({ poMiesiacach: Dni, przedKoncemMiesiecy: Dni }).optional(),
    wniosekRady: z.strictObject({ poMiesiacach: Dni, przedKoncemMiesiecy: Dni, wiekszosc: Udzial, radaUpadaPrzyObronie: z.boolean() }).optional(),
  }),
]);
export type Ordynacja = z.infer<typeof Ordynacja>;
export type OrdynacjaTypu<S extends Ordynacja['system']> = Extract<Ordynacja, { system: S }>;

/** Wartość reguły obowiązująca danego dnia. Dwie wersje naraz to błąd danych, a nie wybór silnika. */
export function regula(zbior: ZbiorRegul, id: string, data: string): z.infer<typeof WersjaReguly> {
  const pasujace = (zbior[id] ?? []).filter((w) => w.od <= data && (w.do === null || data <= w.do));
  if (pasujace.length !== 1) throw new Error(`Reguła ${id} na dzień ${data}: ${pasujace.length ? 'więcej niż jedna wersja' : 'brak wersji'}`);
  return pasujace[0]!;
}

const gotowe = new WeakMap<ZbiorRegul, Map<string, Ordynacja>>();
/** Składa wszystkie reguły danego typu wyborów w ordynację obowiązującą danego dnia. */
export function ordynacja(zbior: ZbiorRegul, typ: string, data: string): Ordynacja {
  let pamiec = gotowe.get(zbior);
  if (!pamiec) gotowe.set(zbior, (pamiec = new Map()));
  const klucz = `${typ}/${data}`;
  const znana = pamiec.get(klucz);
  if (znana) return znana;
  const pola = Object.keys(zbior).filter((id) => id.startsWith(`${typ}.`));
  if (!pola.length) throw new Error(`Nieznany typ wyborów: ${typ}`);
  const wartosci = pola.filter((id) => (zbior[id] ?? []).some((w) => w.od <= data)).map((id) => [id.slice(typ.length + 1), regula(zbior, id, data).wartosc]);
  const o = Ordynacja.parse(Object.fromEntries(wartosci));
  pamiec.set(klucz, o);
  return o;
}

export function ordynacjaTypu<S extends Ordynacja['system']>(zbior: ZbiorRegul, typ: string, data: string, system: S): OrdynacjaTypu<S> {
  const o = ordynacja(zbior, typ, data);
  if (o.system !== system) throw new Error(`${typ}: oczekiwano systemu ${system}, jest ${o.system}`);
  return o as OrdynacjaTypu<S>;
}

/** Nowa wersja reguły od podanego dnia: poprzednia kończy się dzień wcześniej. */
export function zmienRegule(zbior: ZbiorRegul, id: string, od: string, wartosc: unknown, podstawa: string): ZbiorRegul {
  const dzienPrzed = new Date(Date.parse(od) - 86_400_000).toISOString().slice(0, 10);
  const wersje = (zbior[id] ?? []).filter((w) => w.od < od).map((w) => (w.do === null || w.do >= od ? { ...w, do: dzienPrzed } : w));
  return { ...zbior, [id]: [...wersje, { od, do: null, wartosc, podstawa }] };
}

export function skladRady(regula: LiczbaRadnych, mieszkancy: number): number {
  if (regula.typ === 'stala') return regula.liczba;
  for (const [prog, liczba] of regula.progi) if (mieszkancy <= prog) return liczba;
  const [prog, liczba] = regula.progi.at(-1)!;
  const n = liczba + regula.przyrost * Math.ceil((mieszkancy - prog) / regula.krok);
  return Math.min(n, regula.maksimum ?? n);
}
