/** Kształt treści dla charakterów, fabuł, epok, rozmów w studiu, scenariuszy i osiągnięć. */
import { z } from 'zod';
import { Skutek } from './skutek.ts';

const T = z.string().min(1);
const N = z.number();
const Skutki = z.array(Skutek);
const Warunki = z.array(z.strictObject({ pole: T, op: z.enum(['>=', '<=', '=']), wartosc: z.union([N, T]) }));
const Cecha = z.enum(['charyzma', 'kompetencje', 'medialnosc', 'uczciwosc', 'negocjacje', 'odpornosc']);
const Ton = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
export const TrescCharakterow = z.strictObject({
  usposobienia: z.array(z.strictObject({ cecha: Cecha, nazwa: T, opis: T })).min(6),
  cele: z.array(z.strictObject({ id: T, nazwa: T, opis: T, ambicja: z.tuple([N, N]) })).min(5),
  slabosci: z.array(z.strictObject({ nazwa: T, opis: T })).min(5),
  poczatki: z.strictObject({ dobre: z.array(T).min(1), zle: z.array(T).min(1) }),
  zdarzenia: z.array(z.strictObject({ ton: Ton, ile: N, gdzie: z.enum(['wszedzie', 'partia', 'inne']), powod: T })).min(8),
  plany: z.array(z.strictObject({ id: T, nazwa: T, opis: T, slad: T, tygodni: N, celem: z.boolean(), style: z.array(T), udany: T, nieudany: T, skutki: Skutki, kara: Skutki })).min(4),
});
/** Kogo wątek szuka w grze. `postac` to człowiek spoza polityki, wymyślony na potrzeby wątku. */
export const KtoWWatku = z.enum(['zastepca', 'sztab', 'rzecznik', 'skarbnik', 'posel', 'lojalny', 'ambitny', 'mlody', 'doswiadczony', 'burmistrz', 'rywal', 'maly', 'obcy', 'premier', 'glowa', 'postac']);
/** Co staje się z człowiekiem po decyzji. */
const Ludzie = z.array(z.strictObject({ rola: T, relacja: N.optional(), lojalnosc: N.optional(), ambicja: N.optional(), slawa: N.optional(), los: z.enum(['odchodzi', 'znika', 'dolacza', 'awans']).optional(), wspomnienie: T.optional(), /** Zmiana stosunku do innej osoby z wątku. */ do: T.optional(), miedzy: N.optional() }));
const OpcjaWatku = z.strictObject({
  tekst: T, opis: T, wynik: T, skutki: Skutki, ludzie: Ludzie, flaga: T.optional(),
  /** Następna scena albo zakończenie. `waga` zmienia się z cechą lidera, a `gdy` wymaga wcześniejszej decyzji („!” na początku: jej braku). */
  dalej: z.array(z.strictObject({ do: T, za: z.tuple([N, N]), waga: N, gdy: T.optional(), cecha: Cecha.optional() })).min(1),
});
export const Fabula = z.strictObject({
  id: T, nazwa: T, opis: T, obraz: T, waga: N, warunki: Warunki, obsada: z.record(T, z.strictObject({ kto: KtoWWatku, opis: T.optional() })), start: T, tylkoPowrot: z.boolean().optional(),
  sceny: z.record(T, z.strictObject({ tytul: T, tekst: T, obraz: T.optional(), opcje: z.array(OpcjaWatku).min(2).max(4) })),
  zakonczenia: z.record(T, z.strictObject({ tytul: T, tekst: T, ton: Ton, skutki: Skutki, ludzie: Ludzie, /** Coś więcej niż skutki: zmienia układ w grze. */ czyn: z.enum(['wspolne-kolo']).optional(), powrot: z.strictObject({ watek: T, za: z.tuple([N, N]), szansa: N }).optional() })),
});
export const Epoka = z.strictObject({
  id: T, nazwa: T, opis: T, obraz: T, waga: N,
  etapy: z.array(z.strictObject({
    tytul: T, tekst: T, tygodnie: z.tuple([N, N]), start: Skutki, tydzien: Skutki, /** Jak mocno rządzący zyskują na jedności albo tracą na zmęczeniu, w punktach impetu tygodniowo. */ rzad: N,
    karta: z.strictObject({ tekst: T, rzad: z.array(z.strictObject({ id: T, tekst: T, opis: T, wynik: T, skutki: Skutki, dobra: N })).min(2).max(4), opozycja: z.array(z.strictObject({ id: T, tekst: T, opis: T, wynik: T, skutki: Skutki, dobra: N })).min(2).max(4) }),
  })).min(2),
  koniec: z.strictObject({ tekst: T, dobrze: Skutki, zle: Skutki }),
});
/** Rozmowa w studiu w noc wyborczą. */
export const PytanieStudia = z.strictObject({ id: T, kiedy: z.enum(['sukces', 'porazka', 'pod-progiem', 'zawsze']), pytanie: T, odpowiedzi: z.array(z.strictObject({ id: T, tekst: T, komentarz: T, skutki: Skutki, /** Co ta odpowiedź znaczy dla koalicji: z kim rozmawiamy, a kogo wykluczamy. */ koalicja: z.enum(['otwarci', 'nigdy', 'milczy']).optional() })).min(2).max(4) });
export const Scenariusz = z.strictObject({ id: T, nazwa: T, opis: T, obraz: T, trudnosc: z.enum(['latwy', 'sredni', 'trudny']), /** Dla kogo: nowa partia, jedna z istniejących albo obie. */ dla: z.enum(['nowa', 'istniejaca', 'obie']), skutki: Skutki, zmiana: z.enum(['rozlam', 'przyspieszone', 'skandal', 'pustka', 'odwilz']), wstep: T });
export const Osiagniecie = z.strictObject({ id: T, nazwa: T, opis: T, obraz: T, prog: N });
