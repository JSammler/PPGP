/** Popularni szefowie miast w krajowej polityce: lista do parlamentu, ministerstwo, najwyższy urząd albo inna partia. */
import { normalna, strumien } from '../losowosc.ts';
import { ordynacjaTypu } from '../reguly.ts';
import type { Odpowiedz } from './akcje.ts';
import { nowyDom, osoba, przenies } from './osoby.ts';
import { powolajMinistra } from './rzad.ts';
import { funkcjaWZyciorysie } from './samorzad.ts';
import { dodajWplyw } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Osoba, type Sprawa, type StanGry, type Swiat } from './stan.ts';

type Dodaj = (x: Omit<Sprawa, 'dane'> & { dane?: Sprawa['dane'] }) => void;
const PROG_OCENY = 64;
const nazwaMiasta = (w: Swiat, id: string): string => w.samorzady.get(id)!.nazwa;

/** Szef miasta staje się znaną osobą w partii: można go od tej pory powoływać i wystawiać. */
export function znanaOsoba(w: Swiat, s: StanGry, id: string): Osoba {
  const j = s.samorzad.jednostki[id]!;
  const x = j.szef!;
  const jest = x.osoba ? osoba(s, x.osoba) : undefined;
  if (jest && !jest.lider) return jest.o as Osoba;
  const los = strumien(s.ziarno, `gwiazda/${id}/${s.tydzien}`);
  const c = (sr: number): number => Math.round(ogranicz(sr + 9 * normalna(los), 25, 95));
  const nr = `gwiazda-${id}-${s.tydzien}`;
  const o: Osoba = {
    id: nr, imie: x.imie, nazwisko: x.nazwisko, plec: x.plec, wiek: x.wiek, region: w.samorzady.get(id)!.woj, izba: null, partia: x.partia, lojalnosc: c(58), ambicja: c(66), przeszlosc: w.t.przeszlosci[0]!.id,
    cechy: { charyzma: c(48 + (j.ocena - 50) * 0.6), kompetencje: x.kompetencje, medialnosc: c(50 + (j.ocena - 50) * 0.5), uczciwosc: c(62), negocjacje: c(58), odpornosc: c(56) },
    kariera: [{ od: w.t.kraj.start, do: null, funkcja: funkcjaWZyciorysie(w, id, x) }],
  };
  s.osoby.push(o);
  x.osoba = nr;
  return o;
}
const wolnaGlowa = (w: Swiat, s: StanGry, p: string): boolean => s.glowa.partia !== p || s.glowa.kadencja >= (ordynacjaTypu(w.reguly(s).wybory, w.t.kraj.ustroj.wyboryGlowy, s.data, 'dwie-tury').maksKadencji ?? 99);
/** Najsłabszy minister partii: jego miejsce może zająć popularny szef miasta. */
function najslabszyResort(s: StanGry, p: string): string | null {
  return Object.entries(s.rzad.ministrowie).map(([r, id]) => ({ r, x: osoba(s, id), id })).filter(({ x, id }) => x?.partia === p && !x.lider && id !== s.rzad.premier).sort((a, b) => a.x!.o.cechy.kompetencje - b.x!.o.cechy.kompetencje || (a.r < b.r ? -1 : 1))[0]?.r ?? null;
}
export function tydzienGwiazd(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  s.samorzad.naListy = s.samorzad.naListy.filter((id) => { const o = osoba(s, id)?.o; return o && o.izba === null; });
  if (s.tydzien < 16 || s.samorzad.data || s.tydzien - (s.ostatnieWydarzenia['gwiazda'] ?? 0) < 26) return;
  const los = strumien(s.ziarno, `gwiazdy/${s.tydzien}`);
  if (los.ulamek() > 0.06) return;
  const lista = w.t.samorzad.jednostki.filter((d) => d.rodzaj === 'miasto').flatMap((d) => {
    const j = s.samorzad.jednostki[d.id]!;
    const p = j.szef?.partia;
    return p && grajace(w, s).some((q) => q.id === p) && j.ocena > PROG_OCENY && s.tydzien - (s.ostatnieWydarzenia[`gwiazda/${d.id}`] ?? -999) > 104 ? [[Math.log(d.ludnosc) + j.ocena / 12 + (p === s.gracz ? 2 : 0) + 2 * los.ulamek(), d.id] as const] : [];
  }).sort((a, b) => b[0] - a[0]);
  const id = lista[0]?.[1];
  if (!id) return;
  s.ostatnieWydarzenia['gwiazda'] = s.tydzien;
  s.ostatnieWydarzenia[`gwiazda/${id}`] = s.tydzien;
  const o = znanaOsoba(w, s, id);
  const resort = najslabszyResort(s, o.partia);
  if (o.partia !== s.gracz) {
    // Inne partie korzystają ze swoich gwiazd według tych samych zasad
    const plan = resort && los.ulamek() < 0.35 ? 'minister' : los.ulamek() < 0.55 ? 'lista' : o.ambicja > 68 && o.lojalnosc < 60 ? 'zostan' : 'glowa';
    wykonaj(w, s, o, id, plan, resort);
    return;
  }
  dodaj({
    klucz: `gwiazda/${id}/${s.tydzien}`, typ: 'gwiazda', termin: s.tydzien + 4, domyslna: 'zostan', dane: { id, osoba: o.id, resort: resort ?? '' }, tytul: `${nazwaMiasta(w, id)}: popularność rośnie. Czas na krajową politykę?`,
    tekst: `${nazwaOsoby(o)} kieruje miastem i ma bardzo dobre oceny mieszkańców. Media pytają, co dalej. Ambicja: ${o.ambicja}, lojalność: ${Math.round(o.lojalnosc)}.`,
    opcje: [
      { id: 'lista', tekst: 'Czołowe miejsce na liście do parlamentu', opis: 'Partia zyskuje w regionie od razu. Po wygranej miasto wybierze kogoś nowego.' },
      ...(resort ? [{ id: 'minister', tekst: `Ministerstwo: ${znajdz(w.t.resorty, resort, 'resort').nazwa}`, opis: 'Zastąpi najsłabszą osobę z Waszych ministrów. Miasto czekają przedterminowe wybory.' }] : []),
      ...(o.wiek >= 34 && wolnaGlowa(w, s, s.gracz) ? [{ id: 'glowa', tekst: `Kandydatura na urząd: ${w.t.kraj.ustroj.glowa}`, opis: 'Zapowiedź na następne wybory. Nazwisko zaczyna być znane w całym kraju.' }] : []),
      { id: 'zostan', tekst: 'Niech rządzi miastem', opis: 'Miasto zostaje w dobrych rękach. Osoba bardzo ambitna i mało lojalna może odejść do rywali.' },
    ],
  });
}
function wykonaj(w: Swiat, s: StanGry, o: Osoba, id: string, plan: string, resort: string | null): string {
  const p = partia(s, o.partia);
  const kto = `${nazwaOsoby(o)} (${nazwaMiasta(w, id)})`;
  if (plan === 'lista') {
    s.samorzad.naListy.push(o.id);
    o.lojalnosc = ogranicz(o.lojalnosc + 10, 0, 100);
    if (p.struktury[o.region] !== undefined) p.struktury[o.region] = ogranicz(p.struktury[o.region]! + 5, 0, 100);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Popularny samorządowiec na liście', partia: p.id, sila: 0.02 });
    zapisz(s, 'partie', `${kto} wystartuje w wyborach do parlamentu z listy ${p.skrot}.`, p.id, true);
    return 'Zapowiedziane. W regionie od razu widać więcej ludzi do pracy.';
  }
  if (plan === 'minister' && resort && s.rzad.ministrowie[resort]) {
    powolajMinistra(w, s, resort, o.id);
    o.lojalnosc = ogranicz(o.lojalnosc + 14, 0, 100);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Popularny samorządowiec w rządzie', partia: p.id, sila: 0.018 });
    zapisz(s, 'rzad', `${kto} obejmuje ministerstwo: ${znajdz(w.t.resorty, resort, 'resort').nazwa}. Miasto czekają przedterminowe wybory.`, p.id, true);
    return 'Nominacja przyjęta. Miasto wybierze kogoś nowego.';
  }
  if (plan === 'glowa') {
    if (p.id === s.gracz) s.samorzad.doGlowy = o.id;
    o.cechy.medialnosc = ogranicz(o.cechy.medialnosc + 8, 0, 100);
    o.lojalnosc = ogranicz(o.lojalnosc + 8, 0, 100);
    zapisz(s, 'partie', `${kto} zapowiada start w wyborach na urząd „${w.t.kraj.ustroj.glowa}” z poparciem ${p.skrot}.`, p.id, true);
    return 'Zapowiedź poszła w świat. Przed wyborami partia dostanie tę kandydaturę do zatwierdzenia.';
  }
  o.lojalnosc = ogranicz(o.lojalnosc - o.ambicja / 6, 0, 100);
  if (o.ambicja > 62 && o.lojalnosc < 48) {
    const dokad = nowyDom(w, s, o);
    const dawna = p.id;
    przenies(w, s, o, dokad);
    s.samorzad.jednostki[id]!.szef!.partia = dokad;
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Odejście popularnego samorządowca', partia: dawna, sila: -0.025 });
    if (dokad !== w.t.kraj.zbiorcza) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Popularny samorządowiec przechodzi do partii', partia: dokad, sila: 0.025 });
    zapisz(s, 'partie', `${kto} odchodzi z ${p.skrot}${dokad === w.t.kraj.zbiorcza ? ' i buduje własne zaplecze' : ` do ${partia(s, dokad).skrot}`}.`, dawna, true);
    return `${nazwaOsoby(o)} nie chce czekać i odchodzi${dokad === w.t.kraj.zbiorcza ? '' : ` do ${partia(s, dokad).skrot}`}. To teraz Wasz rywal.`;
  }
  return 'Miasto zostaje w dobrych rękach, ale ambicja nie zniknęła.';
}
export function rozstrzygnijGwiazde(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const o = osoba(s, String(x.dane['osoba']));
  const id = String(x.dane['id']);
  if (!o || o.lider || o.partia !== s.gracz || s.samorzad.jednostki[id]?.szef?.osoba !== o.o.id) return { ok: true, opis: 'Ta sprawa sama się rozwiązała.' };
  const resort = String(x.dane['resort']);
  if (opcja === 'minister' && !(resort && s.rzad.ministrowie[resort] && s.rzad.udzial[s.gracz])) return { ok: false, powod: 'Nie macie już tego ministerstwa.' };
  return { ok: true, opis: wykonaj(w, s, o.o as Osoba, id, opcja, resort || null) };
}
