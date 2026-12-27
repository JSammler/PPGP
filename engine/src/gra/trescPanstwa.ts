/** Kształt treści dla referendów, poprawek, komisji śledczej, spółek, organizacji, kryzysów i dyplomacji. */
import { z } from 'zod';
import { Skutek } from './skutek.ts';

const T = z.string().min(1);
const N = z.number();
const Skutki = z.array(Skutek);
/** Poprawka: `laczy` zmiękcza przeciwników ustawy, `drazni` zniechęca jej zwolenników. */
export const WzorPoprawki = z.strictObject({ id: T, nazwa: T, opis: T, skala: N, laczy: N, drazni: N, watpliwosci: N, skutki: Skutki });
export const PytanieReferendum = z.strictObject({ id: T, nazwa: T, pytanie: T, os: T, kierunek: N, problem: T, program: T.nullable(), /** Czy wolno o to wnioskować obywatelom. */ obywatele: z.boolean() });
export const TrescSledczej = z.strictObject({
  role: z.array(z.strictObject({ id: T, nazwa: T, odpornosc: N, wie: N })).min(5),
  pytania: z.array(z.strictObject({ id: T, nazwa: T, opis: T, cecha: z.enum(['charyzma', 'kompetencje', 'negocjacje', 'medialnosc', 'odpornosc']), dowody: N, rozglos: N, ryzyko: N, teksty: z.array(T).min(1) })).min(3),
  odpowiedzi: z.strictObject({ szczera: z.array(T).min(1), wymijajaca: z.array(T).min(1), odmowa: z.array(T).min(1), atak: z.array(T).min(1) }),
  obrona: z.array(z.strictObject({ id: z.enum(['szczerze', 'spokojnie', 'odmowa', 'atak']), nazwa: T, opis: T })).length(4),
});
export const TrescSpolek = z.strictObject({
  typy: z.array(z.strictObject({ id: z.enum(['swoi', 'fachowcy', 'konkurs']), nazwa: T, opis: T, jakosc: z.tuple([N, N]), ryzyko: z.tuple([N, N]), /** Jak przyjmują to działacze: 1 dobrze, -1 źle. */ partia: N })).length(3),
  lista: z.array(z.strictObject({ id: T, nazwa: T, branza: T, problem: T, waga: N })).min(1),
  afery: z.array(z.strictObject({ id: T, tytul: T, tekst: T, skutki: Skutki })).min(1),
});
export const TrescOrganizacji = z.strictObject({
  metody: z.array(z.strictObject({ id: T, nazwa: T, opis: T, skutki: Skutki })),
  lista: z.array(z.strictObject({ id: T, nazwa: T, rodzaj: z.enum(['zwiazek', 'kosciol', 'biznes', 'spoleczna', 'samorzad']), grupy: z.array(T).min(1), problemy: z.array(T).min(1), sila: N, nerwowosc: N, metoda: T, os: T, kierunek: N })).min(1),
});
export const TrescKryzysow = z.strictObject({
  opozycja: z.array(z.strictObject({ id: T, tekst: T, opis: T, skutki: Skutki, opanowanie: N })).min(2),
  lista: z.array(z.strictObject({
    id: T, nazwa: T, problem: T, /** Miesiące, w których może się zacząć. */ miesiace: z.array(N).min(1), /** Zestawy regionów; pusty: cały kraj. */ regiony: z.array(z.array(T)).min(1), szansa: N, opis: T,
    etapy: z.array(z.strictObject({ nazwa: T, tygodni: N, opis: T, opcje: z.array(z.strictObject({ id: T, tekst: T, opis: T, opanowanie: N, skutki: Skutki })).length(3) })).min(2),
  })).min(1),
});
export const WarunekTresci = z.strictObject({ pole: T, op: z.enum(['=', '>=', '<=']), wartosc: z.union([N, T]) });
/** Nieprzewidziane zdarzenia: trwają kilka tygodni i działają co tydzień. `opcje` ma ten, kogo dotyczą; `postawy` ma reszta. Skutki dotyczą zawsze tego, kto decyduje. */
export const TrescWstrzasow = z.strictObject({
  postawy: z.record(T, z.array(z.strictObject({ id: T, tekst: T, opis: T, udany: T, nieudany: T, szansa: N, skutki: Skutki, porazka: Skutki, /** Zmiana rozpędu tego, kogo dotyczy zdarzenie. */ cel: N, relacja: N })).length(3)),
  lista: z.array(z.strictObject({
    id: T, obszar: z.enum(['partia', 'rzad', 'izba', 'zagranica', 'samorzad', 'unia']), nazwa: T, tekst: T, waga: N, tygodnie: z.tuple([N, N]), warunki: z.array(WarunekTresci), start: Skutki, tydzien: Skutki, koniec: z.strictObject({ opis: T, skutki: Skutki }),
    opcje: z.array(z.strictObject({ id: T, tekst: T, opis: T, wynik: T, /** O ile tygodni krócej to potrwa. */ skraca: N, skutki: Skutki })).length(3),
  })).min(20),
});
/** Duża inwestycja miasta, powiatu albo regionu. `dlug`: koszt w procentach rocznych dochodów. */
export const WzorProjektu = z.strictObject({ id: T, nazwa: T, opis: T, rodzaje: z.array(z.enum(['region', 'powiat', 'miasto'])).min(1), dlug: N, tygodni: N, ryzyko: N, problem: T, efekt: N, ocena: N, gotowe: T });
export const ZadanieDelegacji = z.strictObject({ id: z.enum(['pieniadze', 'wizerunek', 'kontrola', 'sojusze']), nazwa: T, opis: T, raport: z.array(T).min(3) });
export const TrescDyplomacji = z.strictObject({
  placowki: z.array(z.strictObject({ id: T, nazwa: T, d: T, w: T, z: T, stolica: T, ranga: N, /** `null`: stosunki z państwem Unii prowadzi moduł unijny. */ relacje: N.nullable(), organizacja: z.boolean() })).min(1),
  obsadzone: N, sasiedzi: z.array(T), zrodlo: T,
  tematy: z.array(z.strictObject({ id: T, nazwa: T, opis: T, problem: T, skutki: Skutki, relacje: N })).min(1),
  prosby: z.array(z.strictObject({ id: T, kto: z.enum(['ue', 'sasiad', 'swiat', 'dowolne']), minRelacje: N, tytul: T, tekst: T, opcje: z.array(z.strictObject({ id: T, tekst: T, opis: T, relacje: N, skutki: Skutki })).length(3) })).min(1),
  akty: z.array(z.strictObject({ id: T, /** Kto przygotowuje akt i prosi o zgodę drugą stronę. */ od: z.enum(['rzad', 'glowa']), nazwa: T, opis: T, podstawa: T, podpis: Skutki, odmowa: Skutki })).min(2),
});
export const TrescUrzedow = z.strictObject({
  dawne: z.array(z.strictObject({ funkcja: T, partia: T, od: T, do: T })), glowy: z.array(z.strictObject({ partia: T, od: T, do: T })), wagi: z.array(z.strictObject({ wzor: T, waga: N })).min(1),
});
