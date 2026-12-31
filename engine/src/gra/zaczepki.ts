/** Ludzie, którzy sami podchodzą do lidera. Zawsze z powodu, który naprawdę zaszedł w grze: głosowanie, uraza w koalicji, plan rywala, zaniedbany problem. Rzadko i najwyżej jedna osoba naraz. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { osoba, wszyscy } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { faza, zastosuj, zmienOcene } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Druk, type Polityk, type StanGry, type Swiat } from './stan.ts';
import { stanowisko, szefRzadu, wToku } from './ustawy.ts';
import { ludzieGry, zmienWiez } from './wiezi.ts';

export type RodzajZaczepki = 'dziennikarz' | 'koalicjant' | 'plotka' | 'rada' | 'protest';
interface Opcja { id: string; tekst: string; opis: string }
export interface Zaczepka {
  klucz: string; rodzaj: RodzajZaczepki; tytul: string; tekst: string; opcje: Opcja[];
  /** Nikt znany: pyta redakcja. */ kto: { id: string; nazwa: string; partia: string; plec: 'k' | 'm'; wiek: number } | null; medium: string | null;
}
type Pomysl = Zaczepka & { waga: number; dane: Record<string, string> };
/** Tyle tygodni spokoju po każdej rozmowie, a tyle do następnej tego samego rodzaju. */
const ODSTEP = 3;
const ODSTEP_RODZAJU: Record<RodzajZaczepki, number> = { dziennikarz: 6, koalicjant: 9, plotka: 11, rada: 8, protest: 8 };
const SWIEZE_DNI = 16;
/** Kto nie dostał odpowiedzi, po dwóch, trzech tygodniach odpuszcza i wraca dopiero w następnym okresie. */
const CZEKA = 3;

const kiedy = (s: StanGry, co: string): number => partia(s, s.gracz).ostatnio[`zaczepka/${co}`] ?? -99;
const ktos = (o: Polityk, p: string): NonNullable<Zaczepka['kto']> => ({ id: o.id, nazwa: nazwaOsoby(o), partia: p, plec: o.plec, wiek: o.wiek });
const szansa = (s: StanGry, z: Pick<Zaczepka, 'klucz'>, opcja: string): number => strumien(s.ziarno, `zaczepka/${z.klucz}/${opcja}`).ulamek();

const PYTANIE: Opcja[] = [
  { id: 'rzeczowo', tekst: 'Odpowiedzieć rzeczowo', opis: 'Bez fajerwerków. Buduje wiarygodność, jeśli lider zna temat.' },
  { id: 'zart', tekst: 'Rzucić żartem', opis: 'Udany obiega sieć, nieudany też. Decydują charyzma i obycie z kamerą.' },
  { id: 'dalej', tekst: 'Minąć bez słowa', opis: 'Nic nie zyskujesz i nic nie ryzykujesz.' },
];
/** Pytanie po głosowaniu, które przeszło albo przepadło o włos, albo dotyczyło naszego projektu. */
function dziennikarz(w: Swiat, s: StanGry): Pomysl | null {
  const l = s.parlament.druki.flatMap((d) => d.glosowania.filter((g) => !g.komisja && !g.kandydaci).map((g) => ({ d, g })));
  const x = l.filter(({ g }) => Date.parse(s.data) - Date.parse(g.data) <= SWIEZE_DNI * 86_400_000).sort((a, b) => b.g.id - a.g.id).find(({ d, g }) => (d.kto === s.gracz && !g.przyjete) || Math.abs(g.za - g.potrzeba) <= Math.max(2, 0.018 * (g.za + g.przeciw + g.wstrzymalo)));
  if (!x) return null;
  const { d, g } = x;
  const nasz = d.kto === s.gracz;
  const m = w.t.media[strumien(s.ziarno, `zaczepka/medium/${g.id}`).calkowita(w.t.media.length)]!;
  return {
    klucz: `dziennikarz/${g.id}`, rodzaj: 'dziennikarz', waga: nasz ? 3 : 1.6, dane: {}, kto: null, medium: m.nazwa, tytul: `${m.nazwa}: krótkie pytanie`,
    tekst: `„${nasz && !g.przyjete ? `Wasz projekt «${d.nazwa}» właśnie przepadł, ${g.za} do ${g.przeciw}. Co poszło nie tak?` : nasz ? `Projekt «${d.nazwa}» przeszedł ledwie, ${g.za} do ${g.przeciw}. Zabrakło chętnych?` : `«${d.nazwa}»: ${g.za} do ${g.przeciw}, ${g.przyjete ? 'przeszło o włos. Czyja to zasługa?' : 'przepadło o włos. Kto za to odpowiada?'}`}” Mikrofon już jest włączony.`,
    opcje: PYTANIE,
  };
}
/** Pytanie o wyraźną zmianę w sondażach w ostatnim miesiącu. */
function oSondaz(w: Swiat, s: StanGry): Pomysl | null {
  const teraz = s.historia.at(-1);
  const dawniej = s.historia.findLast((x) => teraz && teraz.tydzien - x.tydzien >= 4);
  const [a, b] = [100 * (dawniej?.sondaze[s.gracz] ?? 0), 100 * (teraz?.sondaze[s.gracz] ?? 0)];
  if (!a || !b || Math.abs(b - a) < Math.max(1, a * 0.12)) return null;
  const m = w.t.media[strumien(s.ziarno, `zaczepka/sondaz/${s.tydzien}`).calkowita(w.t.media.length)]!;
  const n = (x: number): string => x.toFixed(1).replace('.', ',');
  return { klucz: `dziennikarz/sondaz/${Math.floor(s.tydzien / CZEKA)}`, rodzaj: 'dziennikarz', waga: 1.4, dane: {}, kto: null, medium: m.nazwa, tytul: `${m.nazwa}: krótkie pytanie`, tekst: `„Miesiąc temu ${n(a)}%, dziś ${n(b)}%. ${b > a ? 'To sukces czy sufit?' : 'Kto w partii za to odpowie?'}” Mikrofon już jest włączony.`, opcje: PYTANIE };
}
/** Nasz koalicjant, który czuje się pomijany. */
function koalicjant(w: Swiat, s: StanGry): Pomysl | null {
  if (!s.rzad.udzial[s.gracz] || s.rzad.ustepuje) return null;
  const ja = s.gracz;
  const zal = (id: string): number => Math.max((4 - (partia(s, id).relacje[ja] ?? 0)) / 4, szefRzadu(s) === ja ? 48 - (s.rzad.zadowolenie[id] ?? 60) : 0, ichProjekt(w, s, id) ? 5 : 0);
  const [zly] = grajace(w, s).filter((p) => p.id !== ja && s.rzad.udzial[p.id] && zal(p.id) > 0).sort((a, b) => zal(b.id) - zal(a.id));
  if (!zly) return null;
  const o = osoba(s, s.parlament.przewodniczacy[`${zly.id}/0`] ?? null)?.o ?? zly.lider;
  const d = ichProjekt(w, s, zly.id);
  return {
    klucz: `koalicjant/${zly.id}/${s.tydzien}`, rodzaj: 'koalicjant', waga: 1 + zal(zly.id) / 12, dane: { partia: zly.id, osoba: o.id, druk: d ? String(d.id) : '' }, kto: ktos(o, zly.id), medium: null, tytul: `${zly.skrot}: „Musimy porozmawiać”`,
    tekst: `„O wszystkim dowiadujemy się z telewizji. Jesteśmy w tej koalicji czy tylko do zdjęcia?” ${d ? `Na stole leży ich projekt „${d.nazwa}” i nikt od Was nie powiedział, jak zagłosujecie.` : 'Nie chodzi o żadną ustawę. Chodzi o to, że nikt nie zadzwonił.'}`,
    opcje: [
      { id: 'wysluchaj', tekst: 'Usiąść i wysłuchać', opis: 'Stosunki się poprawią. Jak bardzo, zależy od Twojego talentu do rozmów.' },
      ...(d ? [{ id: 'poparcie', tekst: `Obiecać głosy za „${d.nazwa}”`, opis: 'Klub zagłosuje za. To mocny gest, ale słowo wiąże.' }] : []),
      { id: 'twardo', tekst: 'Powiedzieć, że każdy ma tyle, ile ugrał', opis: 'Nasi to lubią. Oni zapamiętają.' },
    ],
  };
}
const ichProjekt = (w: Swiat, s: StanGry, id: string): Druk | undefined => wToku(s).find((d) => d.kto === id && d.rodzaj === 'program' && ['komisja', 'czytanie'].includes(d.etap) && !d.umowy[s.gracz] && stanowisko(w, s, d, s.gracz).glos !== 'za');
/** Ktoś z cudzego klubu, komu nie podoba się własne kierownictwo, opowiada, co się tam szykuje. */
function plotka(w: Swiat, s: StanGry): Pomysl | null {
  const l = grajace(w, s).filter((p) => p.id !== s.gracz).flatMap((p) => { const x = s.ludzie?.plany[p.id]; return x && !x.odkryty && x.postep > 35 ? [{ p, x }] : []; }).sort((a, b) => b.x.postep - a.x.postep);
  for (const { p, x } of l) {
    const [o] = wszyscy(s).filter((y) => y.partia === p.id && !y.lider && y.o.izba !== null && y.o.lojalnosc < 58).sort((a, b) => a.o.lojalnosc - b.o.lojalnosc);
    if (!o) continue;
    const z = w.t.charaktery.plany.find((q) => q.id === x.id)!;
    return {
      klucz: `plotka/${p.id}/${x.od}`, rodzaj: 'plotka', waga: 1.4, dane: { partia: p.id, osoba: o.o.id }, kto: ktos(o.o, p.id), medium: null, tytul: 'Ktoś mówi szeptem',
      tekst: `„Tego nie słyszeliście ode mnie. ${z.slad}” ${nazwaOsoby(o.o)} ma dość własnego kierownictwa i rozgląda się, czy nikt nie patrzy.`,
      opcje: [
        { id: 'pytaj', tekst: 'Dopytać o szczegóły', opis: 'Może poznacie cały plan bez pracy sztabu. Możecie też usłyszeć tylko plotkę.' },
        { id: 'przyjaciel', tekst: 'Zapytać, co słychać w klubie', opis: 'Znajomość na przyszłość zamiast informacji na dziś.' },
        { id: 'nie', tekst: 'Nie słuchać plotek', opis: `Ktoś to powtórzy, a w partii ${p.skrot} docenią klasę.` },
      ],
    };
  }
  return null;
}
/** Przed parlamentem trwa protest i ktoś z tłumu poznaje lidera. */
function protest(w: Swiat, s: StanGry): Pomysl | null {
  const x = powodyProtestow(w, s)[0];
  if (!x) return null;
  return {
    klucz: `protest/${x.id}/${Math.floor(s.tydzien / CZEKA)}`, rodzaj: 'protest', waga: 2.4, dane: { organizacja: x.organizacja ?? '', grupa: x.grupa ?? '', druk: x.druk ? String(x.druk) : '' }, kto: null, medium: null, tytul: `Protest: ${x.kto}`,
    tekst: `„Wreszcie ktoś z polityków!” Tłum robi miejsce, ktoś podaje megafon. Na transparencie: „${x.haslo}”. Wszyscy czekają, co powiesz.`,
    opcje: [
      { id: 'wesprzyj', tekst: 'Wziąć megafon i poprzeć protest', opis: `${x.druk ? 'Obiecujesz głosy przeciw tej ustawie.' : 'Organizacja zapamięta to na długo.'} Rząd też zapamięta.` },
      { id: 'rozmowa', tekst: 'Odłożyć megafon i porozmawiać', opis: 'Bez kamer i bez obietnic. Ludzie docenią, że ktoś ich wysłuchał.' },
      { id: 'dalej', tekst: 'Przejść szybkim krokiem', opis: 'Nikt się nie obrazi bardziej, niż już jest obrażony.' },
    ],
  };
}
/** Na posiedzeniu rządu: resort pilnuje jednej sprawy, a pod bokiem rośnie druga. */
function rada(w: Swiat, s: StanGry): Pomysl | null {
  if (!s.rzad.udzial[s.gracz] || s.rzad.ustepuje) return null;
  const poziom = (q: string): number => s.spoleczenstwo.problemy[q]?.poziom ?? 0;
  const l = w.t.resorty.flatMap((r) => {
    const teraz = s.rzad.priorytety[r.id];
    const [gorszy] = r.problemy.filter((q) => q !== teraz && s.spoleczenstwo.problemy[q]).sort((a, b) => poziom(b) - poziom(a));
    const min = osoba(s, s.rzad.ministrowie[r.id] ?? null);
    return teraz && gorszy && min && min.o.id !== partia(s, s.gracz).lider.id && poziom(gorszy) - poziom(teraz) > 7 ? [{ r, teraz, gorszy, min, o: (poziom(gorszy) - poziom(teraz)) * r.waga }] : [];
  }).sort((a, b) => b.o - a.o);
  const x = l.find((y) => kiedy(s, `rada/${y.r.id}`) < s.tydzien - 40);
  if (!x) return null;
  const nazwa = (q: string): string => znajdz(w.t.problemy, q, 'problem').nazwa;
  const szef = szefRzadu(s) === s.gracz;
  return {
    klucz: `rada/${x.r.id}/${s.tydzien}`, rodzaj: 'rada', waga: 2.2, dane: { resort: x.r.id, problem: x.gorszy, partia: x.min.partia, osoba: x.min.o.id }, kto: ktos(x.min.o, x.min.partia), medium: null, tytul: szef ? 'Minister pyta o decyzję' : 'Szef rządu pyta Was o zdanie',
    tekst: `${x.r.nazwa} zajmuje się przede wszystkim jednym: ${nazwa(x.teraz)} (${Math.round(poziom(x.teraz))} na 100). Tymczasem gorzej jest gdzie indziej: ${nazwa(x.gorszy)} (${Math.round(poziom(x.gorszy))} na 100). ${szef ? '„Zostajemy przy planie czy przerzucamy ludzi?”' : 'Przy stole zapada cisza i wszyscy patrzą na Was.'}`,
    opcje: [
      { id: 'zmiana', tekst: `Przerzucić siły: ${nazwa(x.gorszy)}`, opis: 'Resort zmieni priorytet. Dotychczasowa sprawa zejdzie na drugi plan.' },
      { id: 'zostaw', tekst: `Trzymać się planu: ${nazwa(x.teraz)}`, opis: 'Minister będzie wdzięczny za spokój.' },
      { id: 'dopytaj', tekst: 'Poprosić o liczby na następny raz', opis: 'Decyzji nie ma. Lider wygląda na dobrze przygotowanego albo na niezdecydowanego.' },
    ],
  };
}
function pomysl(w: Swiat, s: StanGry): Pomysl | null {
  if (faza(s) === 'po' || s.tydzien - kiedy(s, 'kiedy') < ODSTEP) return null;
  const l = [dziennikarz, oSondaz, koalicjant, plotka, rada, protest].flatMap((f, i) => { const x = f(w, s); return x && (i === 0 || (s.tydzien + i * 2) % ODSTEP_RODZAJU[x.rodzaj] < CZEKA) && s.tydzien - kiedy(s, x.rodzaj) >= ODSTEP_RODZAJU[x.rodzaj] && kiedy(s, x.klucz) < 0 ? [x] : []; });
  let r = strumien(s.ziarno, `zaczepka/${s.tydzien}`).ulamek() * l.reduce((a, x) => a + x.waga, 0);
  return l.find((x) => (r -= x.waga) < 0) ?? l[0] ?? null;
}
export function widokZaczepki(w: Swiat, s: StanGry): Zaczepka | null {
  const x = pomysl(w, s);
  return x && { klucz: x.klucz, rodzaj: x.rodzaj, tytul: x.tytul, tekst: x.tekst, opcje: x.opcje, kto: x.kto, medium: x.medium };
}
export function odpowiedzNaZaczepke(w: Swiat, s: StanGry, klucz: string, opcja: string): Odpowiedz {
  const x = pomysl(w, s);
  if (!x || x.klucz !== klucz || !x.opcje.some((o) => o.id === opcja)) return { ok: false, powod: 'Ta rozmowa już się skończyła.' };
  const ja = partia(s, s.gracz);
  for (const k of Object.keys(ja.ostatnio)) if (k.startsWith('zaczepka/') && s.tydzien - ja.ostatnio[k]! > 60) delete ja.ostatnio[k];
  for (const k of ['kiedy', x.rodzaj, x.klucz]) ja.ostatnio[`zaczepka/${k}`] = s.tydzien;
  const c = ja.lider.cechy;
  const [los, d] = [szansa(s, x, opcja), x.dane];
  const nastaw = (id: string, ile: number): void => { const q = partia(s, id); q.relacje[ja.id] = ogranicz((q.relacje[ja.id] ?? 0) + ile, -100, 100); ja.relacje[id] = ogranicz((ja.relacje[id] ?? 0) + ile / 2, -100, 100); if (szefRzadu(s) === ja.id && s.rzad.zadowolenie[id] !== undefined) s.rzad.zadowolenie[id] = ogranicz(s.rzad.zadowolenie[id]! + ile, 0, 100); };
  const wynik = (opis: string): Odpowiedz => ({ ok: true, opis });
  switch (`${x.rodzaj}/${opcja}`) {
    case 'dziennikarz/rzeczowo': { const u = los < 0.25 + c.kompetencje / 125; zmienOcene(s, ja.id, 'wiarygodnosc', u ? 0.6 : -0.2); return wynik(u ? 'Trzy zdania i żadnego uniku. Redakcja puszcza całość.' : 'Zdanie podrzędnie złożone nie mieści się w materiale. Zostaje samo „eee”.'); }
    case 'dziennikarz/zart': { const u = los < 0.1 + (c.charyzma + c.medialnosc) / 230; pchnij(s, ja.id, u ? 2 : -2, 'Żart po głosowaniu'); zmienOcene(s, ja.id, 'lider', u ? 0.6 : -0.7); return wynik(u ? 'Operator parska śmiechem. Wieczorem nagranie jest wszędzie.' : 'Nikt się nie śmieje. Wieczorem nagranie też jest wszędzie.'); }
    case 'dziennikarz/dalej': return wynik('Plecy lidera w wieczornym wydaniu, cztery sekundy.');
    case 'koalicjant/wysluchaj': { const ile = 3 + Math.round((c.negocjacje - 40) / 12); nastaw(d['partia']!, Math.max(2, ile)); zmienWiez(s, ja.lider.id, d['osoba']!, 7, 'rozmowa na korytarzu'); return wynik('Kwadrans na korytarzu, dwie kawy z automatu. „Dobrze, że ktoś w końcu zapytał”.'); }
    case 'koalicjant/poparcie': { const druk = s.parlament.druki.find((y) => String(y.id) === d['druk']); if (druk) { druk.umowy[ja.id] = 'za'; if (!druk.rozmowy.includes(ja.id)) druk.rozmowy.push(ja.id); } nastaw(d['partia']!, 9); zmienWiez(s, ja.lider.id, d['osoba']!, 9, 'dotrzymane słowo'); zapisz(s, 'partie', `${ja.nazwa} zapowiada poparcie projektu koalicjanta: ${druk?.nazwa ?? ''}.`, ja.id); return wynik('Uścisk dłoni przy świadkach. Klub zagłosuje za.'); }
    case 'koalicjant/twardo': nastaw(d['partia']!, -5); zmienWiez(s, ja.lider.id, d['osoba']!, -8, 'ostra wymiana zdań na korytarzu'); pchnij(s, ja.id, 1.5, 'Twardo wobec koalicjanta'); return wynik('Drzwi trzaskają na pół korytarza. Wasi działacze przysyłają kciuki w górę.');
    case 'plotka/pytaj': {
      const plan = ludzieGry(s).plany[d['partia']!];
      if (!plan || los > 0.2 + c.negocjacje / 220) { zmienWiez(s, ja.lider.id, d['osoba']!, -2, 'zbyt wiele pytań'); return wynik('„I tak padło już za dużo słów”. Kroki na schodach i tyle.'); }
      plan.odkryty = true;
      const z = w.t.charaktery.plany.find((q) => q.id === plan.id)!;
      return wynik(`Teraz znacie całość: ${z.nazwa.toLowerCase()}. ${z.opis}${plan.cel ? ` Cel: ${partia(s, plan.cel).skrot}.` : ''}`);
    }
    case 'plotka/przyjaciel': zmienWiez(s, ja.lider.id, d['osoba']!, 9, 'zaufanie z korytarza'); return wynik('Rozmawiacie dłużej, niż wypada. Ten numer telefonu może się jeszcze przydać.');
    case 'plotka/nie': nastaw(d['partia']!, 3); return wynik(`Do wieczora wie o tym cały klub ${partia(s, d['partia']!).skrot}. „Jednak ktoś tu ma klasę”.`);
    case 'protest/wesprzyj': case 'protest/rozmowa': {
      const mocno = opcja === 'wesprzyj';
      const o = s.organizacje[d['organizacja']!];
      if (o) o.wobec[ja.id] = ogranicz((o.wobec[ja.id] ?? 0) + (mocno ? 12 : 5), -100, 100);
      const druk = s.parlament.druki.find((y) => String(y.id) === d['druk']);
      if (mocno && druk && druk.kto !== ja.id) { druk.umowy[ja.id] = 'przeciw'; if (!druk.rozmowy.includes(ja.id)) druk.rozmowy.push(ja.id); }
      if (d['grupa']) zastosuj(w, s, [{ co: 'mobilizacja', kto: 'gracz', sila: mocno ? 0.012 : 0.005 }], ja.id, 'Spotkanie z protestującymi');
      const szef = szefRzadu(s);
      if (mocno && szef && szef !== ja.id) nastaw(szef, -4); else if (mocno) zmienOcene(s, ja.id, 'wiarygodnosc', -0.8);
      if (mocno) zapisz(s, 'spoleczenstwo', `${nazwaOsoby(ja.lider)} przemawia na proteście przed parlamentem.`, ja.id);
      return wynik(mocno ? `Megafon piszczy, tłum odpowiada chórem. ${szef === ja.id ? 'Dziennikarze pytają, przeciw komu protestuje szef rządu.' : 'W gmachu ktoś zamyka okno.'}` : 'Dwadzieścia minut przy termosie z herbatą. Ktoś zapisuje Twój numer na ulotce.');
    }
    case 'protest/dalej': return wynik('Gwizdy cichną dopiero za rogiem.');
    case 'rada/zmiana': ja.ostatnio[`zaczepka/rada/${d['resort']}`] = s.tydzien; s.rzad.priorytety[d['resort']!] = d['problem']!; if (d['partia'] !== ja.id) nastaw(d['partia']!, -2); return wynik('Protokolant dopisuje punkt. Od jutra resort pracuje nad czymś innym.');
    case 'rada/zostaw': ja.ostatnio[`zaczepka/rada/${d['resort']}`] = s.tydzien; if (d['partia'] !== ja.id) nastaw(d['partia']!, 2); zmienWiez(s, ja.lider.id, d['osoba']!, 6, 'wsparcie na posiedzeniu rządu'); return wynik('„Dziękuję za zaufanie”. Minister zamyka teczkę z wyraźną ulgą.');
    default: { ja.ostatnio[`zaczepka/rada/${d['resort']}`] = s.tydzien - 30; const u = los < 0.2 + c.kompetencje / 140; zmienOcene(s, ja.id, 'lider', u ? 0.4 : -0.3); return wynik(u ? 'Pytania są celne. Minister notuje, a pozostali szukają swoich liczb.' : 'Ktoś przy stole zerka na zegarek. Ktoś inny już pisze o tym do dziennikarza.'); }
  }
}
interface PowodProtestu { id: string; kto: string; haslo: string; powod: string; organizacja?: string; grupa?: string; druk?: number }
/** Organizacje w trakcie protestu i grupy, którym szkodzi ustawa w toku. */
function powodyProtestow(w: Swiat, s: StanGry): PowodProtestu[] {
  const zOrganizacji = w.t.organizacje.lista.flatMap((d): PowodProtestu[] => { const o = s.organizacje?.[d.id]; return o?.protest != null && o.zadanie ? [{ id: d.id, organizacja: d.id, kto: d.nazwa, haslo: w.program(o.zadanie.program).nazwa, powod: 'Protest trwa, dopóki rząd nie zareaguje.' }] : []; });
  const zUstaw = wToku(s).filter((d) => d.rodzaj === 'program' && ['czytanie', 'druga', 'ponownie', 'glowa'].includes(d.etap)).flatMap((d): (PowodProtestu & { ile: number })[] => {
    const traci = w.program(d.tresc[0]!).skutki.flatMap((x) => (x.co === 'grupa' && x.delta * d.skala <= -2 ? [x] : [])).sort((a, b) => a.delta - b.delta)[0];
    return traci ? [{ id: `druk${d.id}`, ile: traci.delta, grupa: traci.id, druk: d.id, kto: znajdz(w.t.grupy, traci.id, 'grupa').nazwa, haslo: `Nie dla: ${d.nazwa}`, powod: 'Ta grupa straci na ustawie, nad którą trwają prace.' }] : [];
  }).sort((a, b) => a.ile - b.ile);
  return [...zOrganizacji, ...zUstaw].slice(0, 2);
}
/** Jak wygląda siedziba partii po wyborach: przez pół roku widać klęskę, przez dwa miesiące sukces. */
export function widokPoWyborach(s: StanGry): 'sukces' | 'porazka' | null {
  const x = s.wyniki.findLast((y) => y.rodzaj === 'parlament');
  if (!x || x.data > s.data) return null;
  const moja = (y: typeof x) => y.listy.find((l) => l.czlonkowie?.includes(s.gracz) || l.id === s.gracz);
  const [teraz, przed] = [moja(x), s.wyniki.filter((y) => y.rodzaj === 'parlament' && y.data < x.data).map(moja).at(-1)];
  const tygodni = (Date.parse(s.data) - Date.parse(x.data)) / (7 * 86_400_000);
  const mandaty = teraz?.podzial?.[s.gracz] ?? 0;
  const dawniej = przed?.podzial?.[s.gracz] ?? s.archiwum.find((a) => a.data === x.data)?.przed[s.gracz]?.sondaz;
  const zle = !mandaty || (przed ? mandaty < 0.7 * (przed.podzial?.[s.gracz] ?? 0) : dawniej !== undefined && (teraz?.procent ?? 0) < 0.75 * dawniej);
  return zle ? (tygodni < 26 ? 'porazka' : null) : tygodni < 9 ? 'sukces' : null;
}
/** Kto stoi przed parlamentem i z jakim hasłem. */
export const widokProtestow = (w: Swiat, s: StanGry) => powodyProtestow(w, s).map(({ kto, haslo, powod }) => ({ kto, haslo, powod }));
