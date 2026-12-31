/** Stosunki z państwami: ambasadorowie, wizyty w obie strony i akty, które wymagają zgody głowy państwa albo szefa rządu. */
import { dodajDni } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { losujPolityka, osoba } from './osoby.ts';
import { partiaResortu } from './rzad.ts';
import { faza, zastosuj, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type AktPanstwa, type Ambasador, type Dyplomacja, type ProgramWizyty, type Sprawa, type StanGry, type Swiat, type Wizyta } from './stan.ts';
import { zmienRelacje } from './unia.ts';
import { duza, szefRzadu } from './ustawy.ts';

type Dodaj = (x: Sprawa) => void;
type Placowka = Swiat['t']['dyplomacja']['placowki'][number];
const RESORT = 'zagraniczne';
const AMBASADORZY = 'ambasadorowie';
const placowka = (w: Swiat, id: string): Placowka => znajdz(w.t.dyplomacja.placowki, id, 'placówka');
const resortDyplomacji = (s: StanGry): string => partiaResortu(s, RESORT);
const stosunki = (s: StanGry, id: string): number => s.unia.panstwa[id]?.relacje ?? s.dyplomacja.relacje[id] ?? 0;
const opisStosunkow = (x: number): string => (x > 45 ? 'bardzo dobre' : x > 15 ? 'dobre' : x > -15 ? 'chłodne' : x > -45 ? 'złe' : 'wrogie');
function zmienStosunki(s: StanGry, id: string, d: number): void {
  if (s.unia.panstwa[id]) { zmienRelacje(s, id, d); return; }
  s.dyplomacja.relacje[id] = ogranicz((s.dyplomacja.relacje[id] ?? 0) + d, -100, 100);
}
const niedawno = (s: StanGry, k: string, n: number): boolean => s.tydzien - (s.dyplomacja.ostatnio[k] ?? -999) < n;
const odnotuj = (s: StanGry, k: string): void => { s.dyplomacja.ostatnio[k] = s.tydzien; };
/** Czy głowa państwa i szef rządu pochodzą z jednego obozu. */
const jedenOboz = (s: StanGry): boolean => !!s.rzad.udzial[s.glowa.partia];

// ---------- Ambasadorowie ----------

function kandydat(w: Swiat, s: StanGry, id: string, rodzaj: Ambasador['rodzaj'], p: string, klucz: string): Ambasador {
  const los = strumien(s.ziarno, `ambasador/${id}/${klucz}`);
  const o = losujPolityka(w, s.ziarno, `ambasador/${id}/${klucz}`, new Set());
  const klasa = Math.round(ogranicz(rodzaj === 'zawodowy' ? 68 + 11 * normalna(los) : 46 + 13 * normalna(los), 20, 95));
  return { nazwa: nazwaOsoby(o), plec: o.plec, rodzaj, partia: rodzaj === 'polityczny' ? p : null, od: s.data, klasa };
}
export function dyplomacjaNaStart(w: Swiat, s: StanGry): void {
  const d: Dyplomacja = { relacje: Object.fromEntries(w.t.dyplomacja.placowki.flatMap((p) => (p.relacje === null ? [] : [[p.id, p.relacje]]))), ambasadorowie: {}, nabor: 'zawodowi', wnioski: [], wizyty: [], akty: [], numer: 0, ostatnio: {} };
  s.dyplomacja = d;
  for (const p of w.t.dyplomacja.placowki) {
    const los = strumien(s.ziarno, `obsada/${p.id}`);
    d.ambasadorowie[p.id] = los.ulamek() < w.t.dyplomacja.obsadzone ? { ...kandydat(w, s, p.id, 'zawodowy', '', 'start'), od: dodajDni(s.data, -120 - los.calkowita(1100)) } : null;
  }
}
/** Trzy osoby do wyboru: dwie z zawodu i jedna z partii. */
function kandydaciNaPlacowke(w: Swiat, s: StanGry, id: string): Ambasador[] {
  const p = resortDyplomacji(s) || szefRzadu(s);
  return [kandydat(w, s, id, 'zawodowy', p, `${Math.floor(s.tydzien / 13)}/a`), kandydat(w, s, id, 'zawodowy', p, `${Math.floor(s.tydzien / 13)}/b`), kandydat(w, s, id, 'polityczny', p, `${Math.floor(s.tydzien / 13)}/c`)];
}
function zlozWniosek(w: Swiat, s: StanGry, lista: { id: string; kto: Ambasador }[], dodaj: Dodaj): void {
  const d = s.dyplomacja;
  const nr = lista.map(({ id, kto }) => { const n = ++d.numer; d.wnioski.push({ nr: n, placowka: id, kandydat: kto, etap: 'glowa', termin: s.tydzien + 6 }); return n; });
  nowyAkt(w, s, AMBASADORZY, 'rzad', dodaj, nr);
}
export function mianujAmbasadora(w: Swiat, s: StanGry, id: string, ktory: number, dodaj: Dodaj): Odpowiedz {
  if (resortDyplomacji(s) !== s.gracz) return { ok: false, powod: 'Kandydatów zgłasza minister, a to resort innej partii.' };
  if (s.rzad.ustepuje) return { ok: false, powod: 'Rząd po dymisji nie zgłasza ambasadorów.' };
  if (s.dyplomacja.wnioski.some((x) => x.placowka === id)) return { ok: false, powod: 'Wniosek w sprawie tej placówki już czeka na podpis.' };
  const k = kandydaciNaPlacowke(w, s, id)[ktory];
  if (!k) return { ok: false, powod: 'Nie ma takiej osoby.' };
  zlozWniosek(w, s, [{ id, kto: k }], dodaj);
  return { ok: true, opis: `Wniosek przyjęty przez szefa rządu. ${duza(w.t.kraj.ustroj.glowa)} zdecyduje o podpisie.` };
}
export function naborDyplomatow(s: StanGry, nabor: Dyplomacja['nabor']): Odpowiedz {
  if (resortDyplomacji(s) !== s.gracz) return { ok: false, powod: 'To resort innej partii.' };
  s.dyplomacja.nabor = nabor;
  return { ok: true, opis: 'Ministerstwo zna zasady naboru.' };
}

// ---------- Akty dwóch podpisów ----------

const opisAktu = (w: Swiat, s: StanGry, a: AktPanstwa): { nazwa: string; opis: string; podstawa: string } => {
  if (a.wzor !== AMBASADORZY) { const x = znajdz(w.t.dyplomacja.akty, a.wzor, 'akt'); return { nazwa: x.nazwa, opis: x.opis, podstawa: x.podstawa }; }
  const l = s.dyplomacja.wnioski.filter((x) => a.ambasadorowie?.includes(x.nr));
  return { nazwa: l.length === 1 ? `Ambasador ${placowka(w, l[0]!.placowka).w}` : `Nominacje ambasadorskie (${l.length})`, opis: l.map((x) => `${placowka(w, x.placowka).nazwa}: ${x.kandydat.nazwa}, ${x.kandydat.rodzaj === 'zawodowy' ? 'dyplomata z zawodu' : `polityk ${x.kandydat.partia ? partia(s, x.kandydat.partia).skrot : ''}`}`).join('. ') + '.', podstawa: 'ustawa o służbie zagranicznej, art. 39 ust. 1' };
};
/** Do kogo trafia prośba. */
const adresat = (s: StanGry, a: AktPanstwa): string => (a.od === 'rzad' ? s.glowa.partia : szefRzadu(s));
function nowyAkt(w: Swiat, s: StanGry, wzor: string, od: AktPanstwa['od'], dodaj: Dodaj, ambasadorowie?: number[]): AktPanstwa {
  const d = s.dyplomacja;
  const a: AktPanstwa = { nr: ++d.numer, wzor, od, data: s.data, termin: s.tydzien + 2 + strumien(s.ziarno, `akt/${d.numer}`).calkowita(3), stan: 'czeka', ...(ambasadorowie ? { ambasadorowie } : {}) };
  d.akty = [...d.akty, a].slice(-40);
  odnotuj(s, `akt/${wzor}`);
  const x = opisAktu(w, s, a);
  const nadawca = od === 'rzad' ? szefRzadu(s) : s.glowa.partia;
  if (adresat(s, a) === s.gracz && nadawca !== s.gracz) dodaj({
    klucz: `akt/${a.nr}`, typ: 'kontrasygnata', tytul: od === 'rzad' ? `Rząd prosi o podpis: ${x.nazwa}` : `Prośba o kontrasygnatę: ${x.nazwa}`, termin: s.tydzien + 3, domyslna: 'zgoda', dane: { nr: a.nr },
    tekst: `${x.opis} ${od === 'rzad' ? 'Bez podpisu dokument nie wejdzie w życie.' : 'Bez podpisu szefa rządu akt jest nieważny. Kto go podpisze, bierze za niego odpowiedzialność przed parlamentem.'} Podstawa: ${x.podstawa}.`,
    opcje: [{ id: 'zgoda', tekst: od === 'rzad' ? 'Podpis' : 'Kontrasygnata', opis: 'Państwo działa sprawnie, a druga strona będzie pamiętać.' }, { id: 'warunek', tekst: 'Podpis za ustępstwo', opis: 'Prosicie o coś w zamian. Może się udać albo rozzłościć drugą stronę.' }, { id: 'odmowa', tekst: 'Odmowa', opis: 'Dokument trafia do szuflady. Swoi biją brawo, spór rośnie.' }],
  });
  else if (nadawca === s.gracz && adresat(s, a) !== s.gracz) zapisz(s, 'rzad', `${x.nazwa}: ${od === 'rzad' ? 'dokument czeka na podpis głowy państwa' : 'pismo z prośbą o kontrasygnatę trafia do szefa rządu'}.`, s.gracz);
  return a;
}
function zakonczAkt(w: Swiat, s: StanGry, a: AktPanstwa, zgoda: boolean): void {
  const x = opisAktu(w, s, a);
  const d = s.dyplomacja;
  a.stan = zgoda ? 'zgoda' : 'odmowa';
  a.odpowiedz = s.data;
  const nadawca = a.od === 'rzad' ? szefRzadu(s) : s.glowa.partia;
  const adr = adresat(s, a);
  if (a.wzor === AMBASADORZY) {
    for (const q of d.wnioski.filter((y) => a.ambasadorowie?.includes(y.nr))) {
      if (zgoda) { d.ambasadorowie[q.placowka] = { ...q.kandydat, od: s.data }; zmienStosunki(s, q.placowka, 3); } else odnotuj(s, `odmowa/${q.placowka}`);
    }
    d.wnioski = d.wnioski.filter((y) => !a.ambasadorowie?.includes(y.nr));
  } else if (nadawca) zastosuj(w, s, zgoda ? znajdz(w.t.dyplomacja.akty, a.wzor, 'akt').podpis : znajdz(w.t.dyplomacja.akty, a.wzor, 'akt').odmowa, nadawca, x.nazwa);
  if (!zgoda) s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.5, 0, 100);
  if (nadawca && adr && nadawca !== adr) { const p = partia(s, nadawca); p.relacje[adr] = ogranicz((p.relacje[adr] ?? 0) + (zgoda ? 2 : -5), -100, 100); }
  const kto = a.od === 'rzad' ? duza(w.t.kraj.ustroj.glowa) : 'Szef rządu';
  zapisz(s, 'rzad', `${x.nazwa}. ${kto} ${zgoda ? 'podpisuje dokument' : 'odmawia podpisu'}.`, nadawca || undefined, !zgoda && (nadawca === s.gracz || adr === s.gracz));
}
/** Czy druga strona podpisze: decyduje przynależność do obozu, relacje i to, czego dotyczy akt. */
export function szansaPodpisu(s: StanGry, a: AktPanstwa): number {
  if (jedenOboz(s)) return 0.96;
  const [kto, nadawca] = [adresat(s, a), a.od === 'rzad' ? szefRzadu(s) : s.glowa.partia];
  if (!kto || !nadawca) return 0.5;
  const polityczni = a.wzor === AMBASADORZY && s.dyplomacja.wnioski.some((x) => a.ambasadorowie?.includes(x.nr) && x.kandydat.rodzaj === 'polityczny');
  return ogranicz(0.52 + (partia(s, kto).relacje[nadawca] ?? 0) / 160 - s.spoleczenstwo.polaryzacja / 450 - (polityczni ? 0.22 : 0) + (niedawno(s, `prosba/${a.nr}`, 20) ? 0.2 : 0) + (a.wzor === 'umowa_obronna' ? 0.2 : 0), 0.05, 0.95);
}
/** Osobista rozmowa o podpis. */
export function prosbaOPodpis(s: StanGry, nr: number): Odpowiedz {
  const a = s.dyplomacja.akty.find((x) => x.nr === nr);
  const ja = partia(s, s.gracz);
  if (a?.stan !== 'czeka') return { ok: false, powod: 'Ten dokument nie czeka już na podpis.' };
  if ((a.od === 'rzad' ? szefRzadu(s) : s.glowa.partia) !== ja.id) return { ok: false, powod: 'To nie jest wasz dokument.' };
  if (niedawno(s, `prosba/${nr}`, 20)) return { ok: false, powod: 'O tym już rozmawialiście.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  ja.dni -= 1;
  odnotuj(s, `prosba/${nr}`);
  return { ok: true, opis: 'Rozmowa w cztery oczy trwała godzinę. Szansa na podpis rośnie.' };
}
export function mozliweAkty(w: Swiat, s: StanGry): { id: string; nazwa: string; opis: string; od: AktPanstwa['od']; przeszkoda: string | null }[] {
  return w.t.dyplomacja.akty.filter((x) => (x.od === 'rzad' ? szefRzadu(s) : s.glowa.partia) === s.gracz).map((x) => ({ id: x.id, nazwa: x.nazwa, opis: x.opis, od: x.od, przeszkoda: s.rzad.ustepuje ? 'Rząd po dymisji tylko administruje.' : niedawno(s, `akt/${x.id}`, 78) ? 'Taki dokument był niedawno.' : s.dyplomacja.akty.some((a) => a.stan === 'czeka' && a.od === x.od && a.wzor !== AMBASADORZY) ? 'Poprzedni dokument jeszcze czeka na podpis.' : null }));
}
export function wyslijAkt(w: Swiat, s: StanGry, wzor: string, dodaj: Dodaj): Odpowiedz {
  const x = mozliweAkty(w, s).find((y) => y.id === wzor);
  if (!x) return { ok: false, powod: 'Tego dokumentu nie przygotowuje wasza partia.' };
  if (x.przeszkoda) return { ok: false, powod: x.przeszkoda };
  nowyAkt(w, s, wzor, x.od, dodaj);
  return { ok: true, opis: x.od === 'rzad' ? `Dokument trafia do podpisu. Zdecyduje ${w.t.kraj.ustroj.glowa}.` : 'Prośba o kontrasygnatę trafia do szefa rządu.' };
}

// ---------- Wizyty ----------

const NAZWA_KTO: Record<Wizyta['kto'], string> = { szef: 'szef rządu', glowa: 'głowa państwa', minister: 'minister spraw zagranicznych', lider: 'lider partii' };
/** Kto z obozu gracza może dziś pojechać i co to kosztuje. */
export function ktoMozeJechac(w: Swiat, s: StanGry): { id: Wizyta['kto']; nazwa: string; dni: number }[] {
  const szef = szefRzadu(s) === s.gracz && !s.rzad.ustepuje;
  return [...(szef ? [{ id: 'szef' as const, nazwa: 'szef rządu', dni: 1 }] : [{ id: 'lider' as const, nazwa: 'lider partii', dni: 1 }]), ...(s.glowa.partia === s.gracz ? [{ id: 'glowa' as const, nazwa: w.t.kraj.ustroj.glowa, dni: 0 }] : []), ...(resortDyplomacji(s) === s.gracz ? [{ id: 'minister' as const, nazwa: 'minister spraw zagranicznych', dni: 0 }] : [])];
}
export function zaplanujWizyte(w: Swiat, s: StanGry, panstwo: string, kto: Wizyta['kto'], temat: string): Odpowiedz {
  const ja = partia(s, s.gracz);
  const x = ktoMozeJechac(w, s).find((y) => y.id === kto);
  const p = placowka(w, panstwo);
  znajdz(w.t.dyplomacja.tematy, temat, 'temat');
  if (!x) return { ok: false, powod: 'Ta osoba nie jeździ w waszym imieniu.' };
  if (faza(s) === 'po') return { ok: false, powod: 'Poczekajcie na nowy rząd.' };
  if (s.dyplomacja.wizyty.some((y) => y.stan === 'plan' && y.kierunek === 'tam' && y.kto === kto)) return { ok: false, powod: `W planie jest już wyjazd (${x.nazwa}).` };
  if (niedawno(s, `wizyta/${panstwo}`, 20)) return { ok: false, powod: `Niedawno byliście ${p.w}.` };
  if (stosunki(s, panstwo) < -55) return { ok: false, powod: 'Stosunki są zbyt złe, żeby ktoś was przyjął.' };
  if (ja.dni < x.dni) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  ja.dni -= x.dni;
  planuj(s, { panstwo, kierunek: 'tam', kto, temat, termin: s.tydzien + 2 });
  return { ok: true, opis: `Wizyta: ${p.stolica}, za dwa tygodnie. Ambasada układa program.` };
}
function planuj(s: StanGry, x: Omit<Wizyta, 'nr' | 'stan'>): void {
  s.dyplomacja.wizyty = [...s.dyplomacja.wizyty, { nr: ++s.dyplomacja.numer, stan: 'plan' as const, ...x }].slice(-50);
  odnotuj(s, `wizyta/${x.panstwo}`);
}
export const PROGRAMY_WIZYT: readonly { id: ProgramWizyty; nazwa: string; opis: string; los: number; stosunki: number; lider: number; premia: number }[] = [
  { id: 'rozmowy', nazwa: 'Długie rozmowy', opis: 'Mniej zdjęć, więcej godzin przy stole. Trudniej o wpadkę i o wielki sukces wizerunkowy.', los: 0.4, stosunki: 1.15, lider: 0.5, premia: 0.15 },
  { id: 'kamery', nazwa: 'Dużo kamer', opis: 'Każdy uścisk dłoni na żywo. Udana wizyta mocno pomaga, a nieudana mocno szkodzi.', los: 1.2, stosunki: 1, lider: 2, premia: 0 },
  { id: 'rodacy', nazwa: 'Spotkanie z rodakami', opis: 'Ciepłe przyjęcie i pewne punkty w kraju. Gospodarze dostają mniej czasu.', los: 0.7, stosunki: 0.6, lider: 1, premia: 0 },
];
/** Program można zmieniać aż do wyjazdu. Nic nie kosztuje, bo układa go ambasada. */
export function ulozProgram(w: Swiat, s: StanGry, nr: number, program: ProgramWizyty): Odpowiedz {
  const x = s.dyplomacja.wizyty.find((y) => y.nr === nr && y.stan === 'plan' && y.kierunek === 'tam');
  const p = PROGRAMY_WIZYT.find((y) => y.id === program);
  if (!x || !p) return { ok: false, powod: 'Tego wyjazdu nie ma już w planie.' };
  if (partiaPodrozy(s, x.kto) !== s.gracz) return { ok: false, powod: 'To nie Wasza wizyta.' };
  x.program = program;
  return { ok: true, opis: `${placowka(w, x.panstwo).stolica}, program wizyty: ${p.nazwa.toLowerCase()}.` };
}
const partiaPodrozy = (s: StanGry, kto: Wizyta['kto']): string => (kto === 'glowa' ? s.glowa.partia : kto === 'minister' ? resortDyplomacji(s) : kto === 'szef' ? szefRzadu(s) : s.gracz);
const WYNIKI = ['Rozmowy zakończyły się wcześniej, niż planowano. Zdjęć prawie nie ma.', 'Poprawna wizyta: uściski dłoni i komunikat na pół strony.', 'Udana wizyta. Delegacje podpisują wspólny plan.', 'Przełom. Zagraniczna prasa pisze o nowym otwarciu.'] as const;
function odbadz(w: Swiat, s: StanGry, x: Wizyta): void {
  const p = placowka(w, x.panstwo);
  const id = partiaPodrozy(s, x.kto);
  const o = x.kto === 'glowa' ? s.glowa : x.kto === 'minister' ? osoba(s, s.rzad.ministrowie[RESORT] ?? null)?.o : id ? partia(s, id).lider : undefined;
  if (!id || !o) { x.stan = 'odwolana'; x.wynik = 'Wyjazd odwołany.'; return; }
  const los = strumien(s.ziarno, `wizyta/${x.nr}`);
  const amb = s.dyplomacja.ambasadorowie[x.panstwo];
  const program = PROGRAMY_WIZYT.find((q) => q.id === x.program);
  // Dobry ambasador przygotowuje wizytę miesiącami. Bez niego łatwiej o wpadkę
  const y = (o.cechy.negocjacje + 0.7 * o.cechy.charyzma + 0.4 * o.cechy.kompetencje - 115) / 45 + stosunki(s, x.panstwo) / 75 + (amb ? (amb.klasa - 45) / 60 : -0.45) + (program?.los ?? 0.8) * normalna(los) + (program?.premia ?? 0) + (x.kto === 'lider' ? -0.2 : 0);
  const ocena = y < -0.7 ? 0 : y < 0.35 ? 1 : y < 1.7 ? 2 : 3;
  const t = znajdz(w.t.dyplomacja.tematy, x.temat, 'temat');
  const urzad = x.kto === 'lider' ? 0.35 : x.kto === 'minister' ? 0.6 : 1;
  zmienStosunki(s, x.panstwo, [-6, 1, 4, 8][ocena]! * urzad * (ocena ? program?.stosunki ?? 1 : 1) + (ocena > 1 ? t.relacje * 0.5 * urzad : 0));
  if (ocena > 1) zastosuj(w, s, x.kto === 'lider' ? t.skutki.filter((q) => q.co !== 'problem') : t.skutki, id, `Wizyta ${p.w}`, (ocena - 1) * 0.6 * urzad * (0.5 + p.ranga / 4));
  zmienOcene(s, id, 'lider', ([-0.8, 0, 0.5, 1.2][ocena]! * (program?.lider ?? 1) + (x.program === 'rodacy' ? 0.3 : 0)) * (x.kto === 'minister' ? 0.4 : 1));
  x.stan = 'odbyta'; x.data = s.data; x.ocena = ocena; x.wynik = WYNIKI[ocena]!;
  zapisz(s, 'unia', `Wizyta ${p.w} (${NAZWA_KTO[x.kto]}: ${nazwaOsoby(o)}). Temat: ${t.nazwa.toLowerCase()}. ${WYNIKI[ocena]}`, id, id === s.gracz && p.ranga >= 2);
}
/** Gość prosi o spotkanie. Najpierw decyzja, czy i kto go przyjmie, potem rozmowa o jego sprawie. */
function gosc(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const los = strumien(s.ziarno, `gosc/${s.tydzien}`);
  const ja = s.gracz;
  const rola: Wizyta['kto'] | null = szefRzadu(s) === ja ? 'szef' : s.glowa.partia === ja ? 'glowa' : (srednia(w, s)[ja] ?? 0) > 0.08 && los.ulamek() < 0.45 ? 'lider' : null;
  const lista = w.t.dyplomacja.placowki.filter((p) => !p.organizacja && !niedawno(s, `gosc/${p.id}`, 60) && stosunki(s, p.id) > -50);
  if (!lista.length) return;
  let r = los.ulamek() * lista.reduce((a, p) => a + p.ranga ** 1.4 * (rola === 'lider' ? Math.max(0.2, 1) : 1), 0);
  const p = lista.find((x) => (r -= x.ranga ** 1.4) < 0) ?? lista[0]!;
  odnotuj(s, `gosc/${p.id}`);
  odnotuj(s, 'gosc');
  if (!rola) { planuj(s, { panstwo: p.id, kierunek: 'tu', kto: 'szef', temat: '', termin: s.tydzien }); const x = s.dyplomacja.wizyty.at(-1)!; x.stan = 'odbyta'; x.data = s.data; x.ocena = 1 + (los.ulamek() < 0.4 ? 1 : 0); x.wynik = 'Gościa przyjmuje rząd.'; zmienStosunki(s, p.id, 2 * x.ocena); zapisz(s, 'unia', `Z wizytą przyjeżdża szef rządu ${p.d}. Rozmowy prowadzi rząd.`, szefRzadu(s) || undefined); return; }
  const prosby = w.t.dyplomacja.prosby.filter((q) => stosunki(s, p.id) >= q.minRelacje && !niedawno(s, `prosba-goscia/${q.id}`, 110) && (q.kto === 'dowolne' || (q.kto === 'sasiad' ? w.t.dyplomacja.sasiedzi.includes(p.id) : q.kto === 'ue' ? !!s.unia.panstwa[p.id] : !s.unia.panstwa[p.id])));
  const prosba = prosby[los.calkowita(Math.max(1, prosby.length))];
  if (!prosba) return;
  dodaj({
    klucz: `gosc/${p.id}/${s.tydzien}`, typ: 'gosc', tytul: `Gość ${p.z} chce się spotkać`, termin: s.tydzien + 2, domyslna: rola === 'lider' ? 'odmow' : 'minister', dane: { panstwo: p.id, prosba: prosba.id, rola },
    tekst: `Szef rządu ${p.d} przyjeżdża z wizytą i prosi o rozmowę${rola === 'lider' ? ' także z opozycją i mniejszymi partiami' : ''}. Dyplomaci uprzedzają, o co będzie chodzić: ${prosba.tytul.toLowerCase()}. Stosunki: ${opisStosunkow(stosunki(s, p.id))}.`,
    opcje: [{ id: 'spotkaj', tekst: 'Osobiste spotkanie', opis: 'Dzień lidera. Usłyszycie prośbę i sami zdecydujecie.' }, ...(rola === 'lider' ? [] : [{ id: 'minister', tekst: 'Niech przyjmie minister', opis: 'Gość wyjedzie z niczym konkretnym, ale bez urazy.' }]), { id: 'odmow', tekst: 'Odmawiamy', opis: rola === 'lider' ? 'Nikt się nie obrazi.' : 'Stosunki się pogorszą. Część wyborców doceni twardość.' }],
  });
}
export function rozstrzygnijDyplomacje(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz & { zostaw?: boolean } {
  const ja = partia(s, s.gracz);
  if (x.typ === 'kontrasygnata') {
    const a = s.dyplomacja.akty.find((y) => y.nr === Number(x.dane['nr']));
    if (a?.stan !== 'czeka' || adresat(s, a) !== ja.id) return { ok: true, opis: 'Ta sprawa jest już nieaktualna.' };
    if (opcja === 'warunek') {
      const nadawca = a.od === 'rzad' ? szefRzadu(s) : s.glowa.partia;
      const dobrze = strumien(s.ziarno, x.klucz).ulamek() < 0.4 + (ja.lider.cechy.negocjacje - 50) / 90;
      if (nadawca) partia(s, nadawca).relacje[ja.id] = ogranicz((partia(s, nadawca).relacje[ja.id] ?? 0) + (dobrze ? 1 : -5), -100, 100);
      if (dobrze) { const moj = s.parlament.druki.find((d) => d.kto === ja.id && ['komisja', 'czytanie', 'glowa'].includes(d.etap)); if (moj && nadawca) moj.umowy[nadawca] = 'za'; else zmienOcene(s, ja.id, 'lider', 0.8); zakonczAkt(w, s, a, true); return { ok: true, opis: moj ? `Podpis za poparcie projektu „${moj.nazwa}”. Umowa stoi.` : 'Druga strona publicznie dziękuje. Punkt dla was.' }; }
      zakonczAkt(w, s, a, false);
      return { ok: true, opis: 'Druga strona mówi o szantażu i nie chce rozmawiać. Dokument zostaje bez podpisu.' };
    }
    zakonczAkt(w, s, a, opcja === 'zgoda');
    if (opcja === 'zgoda') zmienOcene(s, ja.id, 'wiarygodnosc', 0.3); else zastosuj(w, s, [{ co: 'mobilizacja', kto: 'gracz', sila: 0.015 }], ja.id, 'Odmowa podpisu');
    return { ok: true, opis: opcja === 'zgoda' ? 'Dokument podpisany.' : 'Podpisu nie będzie. Prawnicy obu stron idą do telewizji.' };
  }
  const p = placowka(w, String(x.dane['panstwo']));
  const prosba = znajdz(w.t.dyplomacja.prosby, String(x.dane['prosba']), 'prośba');
  const rola = String(x.dane['rola']) as Wizyta['kto'];
  const skala = rola === 'lider' ? 0.35 : rola === 'glowa' ? 0.7 : 1;
  const zapiszWizyte = (ocena: number, wynik: string): void => { planuj(s, { panstwo: p.id, kierunek: 'tu', kto: rola, temat: '', termin: s.tydzien }); Object.assign(s.dyplomacja.wizyty.at(-1)!, { stan: 'odbyta', data: s.data, ocena, wynik }); };
  if (x.typ === 'gosc') {
    if (opcja === 'spotkaj') {
      if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.', zostaw: true };
      ja.dni -= 1;
      zmienStosunki(s, p.id, 3 * skala);
      s.sprawy.push({ klucz: `rozmowy/${p.id}/${s.tydzien}`, typ: 'rozmowy-gosc', tytul: prosba.tytul, termin: s.tydzien + 1, domyslna: prosba.opcje[1]!.id, dane: { ...x.dane }, tekst: `${prosba.tekst}${rola === 'lider' ? ' Nie rządzicie, więc wasza odpowiedź to zapowiedź na przyszłość.' : ''}`, opcje: prosba.opcje.map((q) => ({ id: q.id, tekst: q.tekst, opis: q.opis })) });
      odnotuj(s, `prosba-goscia/${prosba.id}`);
      return { ok: true, opis: `Rozmowa trwa. Gość ${p.z} przechodzi do rzeczy.` };
    }
    zmienStosunki(s, p.id, opcja === 'minister' ? 1 : rola === 'lider' ? -1 : -8);
    if (opcja === 'odmow' && rola !== 'lider') zastosuj(w, s, [{ co: 'mobilizacja', kto: 'gracz', sila: 0.01 }], ja.id, 'Odmowa spotkania');
    zapiszWizyte(opcja === 'minister' ? 1 : 0, opcja === 'minister' ? 'Gościa przyjmuje minister. Uprzejmie i bez ustaleń.' : 'Spotkania nie było.');
    return { ok: true, opis: opcja === 'minister' ? 'Minister pije z gościem herbatę. Sprawa zostaje otwarta.' : 'Gość spotyka się z innymi.' };
  }
  const o = znajdz(prosba.opcje, opcja, 'odpowiedź');
  zmienStosunki(s, p.id, o.relacje * skala);
  zastosuj(w, s, rola === 'lider' ? o.skutki.filter((q) => q.co !== 'problem') : o.skutki, ja.id, prosba.tytul, skala, rola === 'lider' ? 0 : skala);
  zapiszWizyte(o.relacje > 4 ? 2 : o.relacje > -5 ? 1 : 0, `${prosba.tytul}: ${o.tekst.toLowerCase()}.`);
  zapisz(s, 'unia', `Rozmowy z gościem (szef rządu ${p.d}). ${prosba.tytul}: ${o.tekst.toLowerCase()}.`, ja.id, p.ranga >= 2);
  return { ok: true, opis: o.opis };
}

// ---------- Tydzień ----------

export function tydzienDyplomacji(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const d = s.dyplomacja;
  const los = strumien(s.ziarno, `dyplomacja/${s.tydzien}`);
  const szef = szefRzadu(s);
  // Stosunki wracają do zwykłego poziomu, a ambasador je podtrzymuje
  if (s.tydzien % 4 === 0) for (const p of w.t.dyplomacja.placowki) {
    const amb = d.ambasadorowie[p.id];
    if (p.relacje !== null) d.relacje[p.id] = d.relacje[p.id]! + 0.03 * (p.relacje + (amb ? (amb.klasa - 45) / 4 : -6) - d.relacje[p.id]!);
    else if (s.unia.panstwa[p.id]) zmienRelacje(s, p.id, amb ? (amb.klasa - 45) / 160 : -0.1);
    // Kadencja na placówce trwa zwykle kilka lat
    if (amb && Date.parse(s.data) - Date.parse(amb.od) > 4.4 * 365 * 86_400_000 && los.ulamek() < 0.2) { d.ambasadorowie[p.id] = null; if (p.ranga > 1) zapisz(s, 'unia', `Koniec misji ambasadora ${p.w}. Placówką kieruje chargé d’affaires.`); }
  }
  for (const x of d.wizyty) if (x.stan === 'plan' && x.termin <= s.tydzien) odbadz(w, s, x);
  for (const a of d.akty) if (a.stan === 'czeka' && a.termin <= s.tydzien && !s.sprawy.some((x) => x.typ === 'kontrasygnata' && Number(x.dane['nr']) === a.nr)) {
    if (!szef) { a.termin += 2; continue; }
    zakonczAkt(w, s, a, strumien(s.ziarno, `podpis/${a.nr}`).ulamek() < szansaPodpisu(s, a));
  }
  if (!szef || s.rzad.ustepuje || faza(s) === 'po') return;
  // Ministerstwo samo składa wnioski: po kilka, najważniejsze placówki najpierw
  const resort = resortDyplomacji(s);
  if (s.tydzien % 7 === 3 && resort && !d.wnioski.length && (resort !== s.gracz || s.automat.dyplomacja)) {
    const wolne = w.t.dyplomacja.placowki.filter((p) => !d.ambasadorowie[p.id] && !niedawno(s, `odmowa/${p.id}`, 40)).sort((a, b) => b.ranga - a.ranga || (a.id < b.id ? -1 : 1)).slice(0, 3);
    const nabor = resort === s.gracz ? d.nabor : strumien(s.ziarno, `nabor/${resort}/${s.rzad.od}`).ulamek() < 0.3 ? 'partyjni' : 'mieszani';
    if (wolne.length) zlozWniosek(w, s, wolne.map((p, i) => { const k = kandydaciNaPlacowke(w, s, p.id); return { id: p.id, kto: nabor === 'partyjni' || (nabor === 'mieszani' && i === 2) ? k[2]! : k[0]!.klasa >= k[1]!.klasa ? k[0]! : k[1]! }; }), dodaj);
  }
  if (s.tydzien % 8 === 5 && los.ulamek() < 0.75) {
    const od: AktPanstwa['od'] = los.ulamek() < 0.55 ? 'rzad' : 'glowa';
    const nadawca = od === 'rzad' ? szef : s.glowa.partia;
    const x = w.t.dyplomacja.akty.filter((y) => y.od === od && !niedawno(s, `akt/${y.id}`, 78));
    if (x.length && (nadawca !== s.gracz || s.automat.dyplomacja) && !d.akty.some((a) => a.stan === 'czeka' && a.wzor !== AMBASADORZY)) nowyAkt(w, s, x[los.calkowita(x.length)]!.id, od, dodaj);
  }
  // Wyjazdy bez udziału gracza
  if (s.tydzien % 3 === 1 && los.ulamek() < 0.6) {
    const kto: Wizyta['kto'] = (['szef', 'minister', 'glowa'] as const)[los.calkowita(3)]!;
    const p = partiaPodrozy(s, kto);
    if (p && !(p === s.gracz && (kto === 'szef' || !s.automat.dyplomacja)) && !d.wizyty.some((x) => x.stan === 'plan' && x.kto === kto)) {
      const lista = w.t.dyplomacja.placowki.filter((q) => !niedawno(s, `wizyta/${q.id}`, 26) && stosunki(s, q.id) > -40).map((q) => [q.ranga * (0.4 + los.ulamek()), q.id] as const).sort((a, b) => b[0] - a[0]);
      if (lista[0]) planuj(s, { panstwo: lista[0][1], kierunek: 'tam', kto, temat: w.t.dyplomacja.tematy[los.calkowita(w.t.dyplomacja.tematy.length)]!.id, termin: s.tydzien + 2 });
    }
  }
  if (!niedawno(s, 'gosc', 6) && faza(s) === 'przed' && s.sprawy.length < 4 && los.ulamek() < 0.3) gosc(w, s, dodaj);
}
export function widokDyplomacji(w: Swiat, s: StanGry) {
  const d = s.dyplomacja;
  const resort = resortDyplomacji(s);
  const minister = osoba(s, s.rzad.ministrowie[RESORT] ?? null);
  return {
    resort, minister: minister ? nazwaOsoby(minister.o) : null, moj: resort === s.gracz, szef: szefRzadu(s), glowa: { nazwa: nazwaOsoby(s.glowa), partia: s.glowa.partia, tytul: w.t.kraj.ustroj.glowa }, nabor: d.nabor, automat: s.automat.dyplomacja, zrodlo: w.t.dyplomacja.zrodlo,
    placowki: w.t.dyplomacja.placowki.map((p) => ({ id: p.id, nazwa: p.nazwa, stolica: p.stolica, ranga: p.ranga, organizacja: p.organizacja, stosunki: Math.round(stosunki(s, p.id)), ambasador: d.ambasadorowie[p.id] ?? null, wniosek: d.wnioski.find((x) => x.placowka === p.id)?.kandydat.nazwa ?? null, kandydaci: resort === s.gracz && !d.wnioski.some((x) => x.placowka === p.id) ? kandydaciNaPlacowke(w, s, p.id) : [] })),
    obsadzone: Object.values(d.ambasadorowie).filter(Boolean).length,
    akty: [...d.akty].reverse().map((a) => ({ nr: a.nr, od: a.od, data: a.data, stan: a.stan, odpowiedz: a.odpowiedz ?? null, ...(a.wzor === AMBASADORZY && a.stan !== 'czeka' ? { nazwa: `Nominacje ambasadorskie (${a.ambasadorowie?.length ?? 0})`, opis: '', podstawa: 'ustawa o służbie zagranicznej, art. 39 ust. 1' } : opisAktu(w, s, a)), nasz: (a.od === 'rzad' ? szefRzadu(s) : s.glowa.partia) === s.gracz, szansa: a.stan === 'czeka' ? (szansaPodpisu(s, a) > 0.75 ? 'duża' : szansaPodpisu(s, a) > 0.4 ? 'umiarkowana' : 'mała') : null, prosba: !niedawno(s, `prosba/${a.nr}`, 20) })),
    mozliwe: mozliweAkty(w, s), kto: ktoMozeJechac(w, s), tematy: w.t.dyplomacja.tematy.map((t) => ({ id: t.id, nazwa: t.nazwa, opis: t.opis })),
    programy: PROGRAMY_WIZYT.map(({ id, nazwa, opis }) => ({ id, nazwa, opis })),
    wizyty: [...d.wizyty].reverse().map((x) => ({ ...x, nazwa: placowka(w, x.panstwo).nazwa, ktoNazwa: x.kto === 'glowa' ? w.t.kraj.ustroj.glowa : NAZWA_KTO[x.kto], partia: x.stan === 'plan' ? partiaPodrozy(s, x.kto) : null, tematNazwa: w.t.dyplomacja.tematy.find((t) => t.id === x.temat)?.nazwa ?? '', zostalo: x.termin - s.tydzien })),
  };
}
export type WidokDyplomacji = ReturnType<typeof widokDyplomacji>;
