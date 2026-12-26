/** Trybunał konstytucyjny: skład, wybór sędziów, pytania głowy państwa przed podpisem, skargi posłów i wyroki. Sędziowie wszystkich nominacji głosują według tego samego wzoru. */
import { dodajMiesiace } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, wybierzOsobe, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { losujPolityka, mandaty } from './osoby.ts';
import { faza, zmienOcene } from './skutki.ts';
import { grajace, ogranicz, partia, zapisz, znajdz, type Druk, type SprawaTrybunalu, type Sedzia, type Sprawa, type StanGry, type Swiat, type Wiekszosc, type WyrokTrybunalu } from './stan.ts';
import { przyjetePoprawki, wzorPoprawki } from './poprawki.ts';
import { duza, izbaPl, NEUTRALNE, ocenaDruku, szefRzadu } from './ustawy.ts';

type Dodaj = (x: Sprawa) => void;
const ARCHIWUM = 40;
const trybunal = (w: Swiat): string => w.t.kraj.ustroj.trybunal;
export const nazwaSedziego = (x: Sedzia): string => `${x.imie} ${x.nazwisko}`;

// ---------- Skład ----------

function nowySedzia(w: Swiat, s: Pick<StanGry, 'ziarno'>, klucz: string, zajete: ReadonlySet<string>, kto: string, od: string, niezaleznosc: readonly [number, number]): Sedzia {
  const p = losujPolityka(w, s.ziarno, `sedzia/${klucz}`, zajete);
  const [a, b] = niezaleznosc;
  return { id: `sedzia/${klucz}`, imie: p.imie, nazwisko: p.nazwisko, plec: p.plec, wiek: 48 + strumien(s.ziarno, `wiek/${klucz}`).calkowita(18), kto, od, do: dodajMiesiace(od, 12 * w.ustroj<number>(s as StanGry, 'trybunal.kadencjaLat')), niezaleznosc: a + (b - a) * strumien(s.ziarno, `niezaleznosc/${klucz}`).ulamek() };
}
/** Skład z dnia startu: daty i większości są prawdziwe, osoby zmyślone. */
export function skladStartowy(w: Swiat, s: StanGry): StanGry['trybunal'] {
  const zajete = new Set<string>();
  const sedziowie = w.t.sady.trybunal.sedziowie.map((x, i) => {
    const y = nowySedzia(w, s, `start/${i}`, zajete, x.kto, x.od, [0.25, 0.85]);
    zajete.add(`${y.imie} ${y.nazwisko}`);
    return { ...y, ...(x.spor ? { spor: x.spor } : {}) };
  });
  const i = w.t.sady.trybunal.sedziowie.findIndex((x) => x.prezes);
  return { sedziowie, prezes: i < 0 ? null : { id: sedziowie[i]!.id, do: w.t.sady.trybunal.sedziowie[i]!.prezes! }, sprawy: [], wyroki: [], odroczone: [], numer: 0, badane: [], prosby: {}, wybor: null };
}
/** Sędziowie, którzy mogą dziś orzekać. */
export const orzekajacy = (s: StanGry): Sedzia[] => s.trybunal.sedziowie.filter((x) => x.od <= s.data && (x.slubowanie ?? 0) <= s.tydzien);
export const wakaty = (w: Swiat, s: StanGry): number => w.ustroj<number>(s, 'trybunal.liczba') - s.trybunal.sedziowie.length;

const wobecSedziego = (s: StanGry, kto: string, profil: string) => (p: string): Stanowisko => {
  if (p === kto) return { glos: 'za', wynik: 2, powody: [] };
  const x = s.rzad.udzial[p] && s.rzad.udzial[kto] ? 1.1
    : (profil === 'swoj' ? -1 : profil === 'autorytet' ? 0.35 : 0.7) - s.spoleczenstwo.polaryzacja / 170 + (partia(s, p).relacje[kto] ?? 0) / 110;
  return { glos: x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje', wynik: x, powody: [] };
};
/** Izba głosuje nad kandydatem. Głowa państwa może zwlekać z przyjęciem ślubowania. */
export function wybierzSedziego(w: Swiat, s: StanGry, kto: string, profil: string): Odpowiedz {
  if (wakaty(w, s) <= 0) return { ok: false, powod: 'Nie ma wolnego miejsca.' };
  const pr = znajdz(w.t.sady.trybunal.profile, profil, 'profil kandydata');
  const x = nowySedzia(w, s, `${s.tydzien}/${s.trybunal.sedziowie.length}`, new Set(s.trybunal.sedziowie.map(nazwaSedziego)), kto, s.data, pr.niezaleznosc);
  const klub = wobecSedziego(s, kto, profil);
  const g = zapiszGlosowanie(s, glosuj(w, s, { izba: 0, sprawa: `${trybunal(w)}: kandydatura ${nazwaSedziego(x)} (zgłasza ${partia(s, kto).skrot})`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.sedzia'), klub, rzad: s.rzad.udzial[kto] ? { ...NEUTRALNE, glos: 'za' } : NEUTRALNE, wazne: true }));
  s.trybunal.wybor = null;
  s.parlament.wnioski['sedzia'] = s.tydzien;
  if (!g.przyjete) { zapisz(s, 'parlament', `${izbaPl(w, 0).m} nie wybiera sędziego: ${nazwaSedziego(x)} ma ${wynikTekst(g)}. Miejsce w składzie, który tworzy ${trybunal(w)}, zostaje puste.`, kto, true); return { ok: false, powod: `Zabrakło głosów: ${wynikTekst(g)}.` }; }
  return obejmij(w, s, x, kto, profil, wynikTekst(g));
}
function obejmij(w: Swiat, s: StanGry, x: Sedzia, kto: string, profil: string, wynik: string): Odpowiedz {
  const pr = znajdz(w.t.sady.trybunal.profile, profil, 'profil kandydata');
  const wrogi = !s.rzad.udzial[s.glowa.partia] && s.glowa.partia !== kto;
  const los = strumien(s.ziarno, `slubowanie/${s.tydzien}/${x.id}`);
  if (wrogi && los.ulamek() < (profil === 'swoj' ? 0.6 : 0.2)) { x.slubowanie = s.tydzien + 5 + los.calkowita(16); x.spor = `${duza(w.t.kraj.ustroj.glowa)} zwleka z przyjęciem ślubowania`; }
  s.trybunal.sedziowie.push(x);
  if (profil === 'autorytet') { s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja - 0.6, 0, 100); zmienOcene(s, kto, 'wiarygodnosc', 0.6); } else if (profil === 'swoj') s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.6, 0, 100);
  zapisz(s, 'parlament', `Nowy sędzia, ${trybunal(w)}: ${nazwaSedziego(x)}, ${pr.nazwa.toLowerCase()} (${wynik}).${x.slubowanie ? ` ${x.spor}, więc na razie nie orzeka.` : ''}`, kto, true);
  return { ok: true, opis: `Wybrano: ${nazwaSedziego(x)}. ${wynik}.${x.slubowanie ? ` ${x.spor}.` : ''}` };
}
/** Kluby, które podpiszą się pod kandydatem opozycji, gdy jeden klub ma za mało ludzi. */
export function podpisySedziego(w: Swiat, s: StanGry, kto: string): number {
  const m = mandaty(s, 0);
  return Object.keys(m).filter((p) => p !== w.t.kraj.zbiorcza && (p === kto || (!s.rzad.udzial[p] && (partia(s, p).relacje[kto] ?? 0) > 5))).reduce((a, p) => a + m[p]!, 0);
}
export function przeszkodaKandydata(w: Swiat, s: StanGry, kto: string): string | null {
  const y = s.trybunal.wybor;
  const n = w.ustroj<number>(s, 'progi.sedzia');
  if (!y) return 'Teraz nikt nie zgłasza kandydatów.';
  if (y.kandydaci.some((k) => k.kto === kto)) return 'Wasz kandydat jest już zgłoszony.';
  if (s.rzad.udzial[kto] && y.kandydaci.some((k) => s.rzad.udzial[k.kto])) return 'Koalicja ma już wspólnego kandydata.';
  const ile = podpisySedziego(w, s, kto);
  return ile < n ? `Kandydata musi podpisać ${n} ${izbaPl(w, 0).dCzlonkow}. Zbierzecie ${ile}.` : null;
}
/** Zgłoszenie kandydata przez grupę posłów albo koalicję. */
export function zglosSedziego(w: Swiat, s: StanGry, kto: string, profil: string): Odpowiedz {
  const nie = przeszkodaKandydata(w, s, kto);
  if (nie) return { ok: false, powod: nie };
  const pr = znajdz(w.t.sady.trybunal.profile, profil, 'profil kandydata');
  s.trybunal.wybor!.kandydaci.push({ kto, profil });
  s.sprawy = s.sprawy.filter((x) => x.typ !== 'sedzia' || kto !== s.gracz);
  zapisz(s, 'parlament', `${partia(s, kto).nazwa} zgłasza kandydaturę na sędziego: ${pr.nazwa.toLowerCase()}. ${trybunal(w)} ma wolne miejsce.`, kto);
  return { ok: true, opis: 'Kandydat zgłoszony. Głosowanie po opinii komisji.' };
}
/** Głosowanie nad wszystkimi zgłoszonymi. */
export function rozstrzygnijWybor(w: Swiat, s: StanGry): void {
  const l = s.trybunal.wybor!.kandydaci;
  if (l.length < 2) { const k = l[0]; if (k) wybierzSedziego(w, s, k.kto, k.profil); else { s.trybunal.wybor = null; s.parlament.wnioski['sedzia'] = s.tydzien; } return; }
  s.trybunal.wybor = null;
  s.parlament.wnioski['sedzia'] = s.tydzien;
  const zajete = new Set(s.trybunal.sedziowie.map(nazwaSedziego));
  const osoby = l.map((k, i) => { const x = nowySedzia(w, s, `${s.tydzien}/${s.trybunal.sedziowie.length}/${i}`, zajete, k.kto, s.data, znajdz(w.t.sady.trybunal.profile, k.profil, 'profil kandydata').niezaleznosc); zajete.add(nazwaSedziego(x)); return { ...k, x }; });
  const ocena = (klub: string, id: string): number => { const k = osoby.find((q) => q.x.id === id)!; return wobecSedziego(s, k.kto, k.profil)(klub).wynik; };
  const tury = wybierzOsobe(w, s, { izba: 0, sprawa: `Wybór sędziego: ${trybunal(w)}`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.sedzia'), kandydaci: osoby.map((k) => ({ id: k.x.id, nazwa: nazwaSedziego(k.x), partia: k.kto })), ocena: (klub, k) => ocena(klub, k.id), rzad: (k) => (s.rzad.udzial[k.partia] ? 1.2 : 0) });
  const g = tury.at(-1)!;
  const naj = [...g.kandydaci!].sort((a, b) => b.glosy - a.glosy);
  const wynik = naj.map((k) => `${k.nazwa} ${k.glosy}`).join(', ');
  if (!g.przyjete) { zapisz(s, 'parlament', `${izbaPl(w, 0).m} nie wybiera sędziego. Głosy: ${wynik}. Potrzeba było ${g.potrzeba}.`, l[0]!.kto, true); return; }
  const k = osoby.find((q) => q.x.id === naj[0]!.id)!;
  if (!s.rzad.udzial[k.kto]) zmienOcene(s, k.kto, 'lider', 1.5);
  obejmij(w, s, k.x, k.kto, k.profil, `głosy: ${wynik}`);
}
/** Która partia rządząca zgłasza kandydata: ta, która ma najmniej sędziów na swój mandat. */
function kolejny(s: StanGry): string | null {
  const m = mandaty(s, 0);
  const k = Object.keys(s.rzad.udzial).filter((p) => m[p]);
  const ma = (p: string): number => (s.trybunal.sedziowie.filter((x) => x.kto === p).length + 0.5) / m[p]!;
  return k.sort((a, b) => ma(a) - ma(b) || (a < b ? -1 : 1))[0] ?? null;
}

// ---------- Sprawy i wyroki ----------

/** Ile wątpliwości konstytucyjnych budzi ustawa, 0-1. To cecha samej ustawy, a nie tego, kto ją napisał. */
export function watpliwosci(w: Swiat, s: Pick<StanGry, 'ziarno'>, d: Pick<Druk, 'rodzaj' | 'tresc' | 'skala'>): number {
  const u = strumien(s.ziarno, `watpliwosci/${d.rodzaj === 'budzet' ? 'budzet' : [...d.tresc].sort().join('+')}`).ulamek();
  if (d.rodzaj === 'budzet') return 0.1 + 0.3 * u;
  const k = d.tresc.map((t) => (d.rodzaj === 'ustroj' ? znajdz(w.t.ustroj, t, 'zmiana') : znajdz(w.t.programy, t, 'program')).kierunek);
  const skrajnosc = k.reduce((a, x) => a + Math.abs(x - 4), 0) / Math.max(1, k.length);
  // Dobre zaplecze eksperckie wyłapuje błędy, zanim zrobi to sąd
  const autor = 'partie' in s ? (s as StanGry).partie.find((p) => p.id === (d as Druk).kto) : undefined;
  const poprawki = 'wnioski' in d ? przyjetePoprawki(d as Druk).reduce((a, x) => a + wzorPoprawki(w, x).watpliwosci, 0) : 0;
  return ogranicz(poprawki - 0.05 * (autor?.zaplecze.eksperci ?? 0) + (d.rodzaj === 'ustroj' ? 0.22 : 0.06) + 0.55 * u * u + 0.09 * skrajnosc * (d.skala < 1 ? 0.6 : 1), 0, 1);
}
/** Kolejność i tempo zależą od obciążenia i od prezesa: niewygodne dla niego sprawy czekają dłużej. */
function czasSprawy(w: Swiat, s: StanGry, d: Pick<Druk, 'rodzaj' | 'tresc' | 'skala' | 'kto' | 'tryb'>, klucz: string): number {
  const los = strumien(s.ziarno, `termin-tk/${klucz}`);
  const pr = s.trybunal.sedziowie.find((x) => x.id === s.trybunal.prezes?.id);
  const zwloka = pr && partia(s, pr.kto).wycofana === undefined ? ogranicz(-ocenaDruku(w, s, { ...d }, pr.kto).wynik * (1 - pr.niezaleznosc), -0.3, 1) : 0;
  return Math.round((12 + los.calkowita(15) + 1.5 * s.trybunal.sprawy.length) * (1 + 0.35 * zwloka));
}
/** Pytanie głowy państwa przed podpisem. Zwraca tydzień, w którym można się spodziewać wyroku. */
export function pytanieGlowy(w: Swiat, s: StanGry, d: Druk): number {
  const termin = s.tydzien + (d.rodzaj === 'budzet' ? Math.round(w.ustroj<number>(s, 'terminy.budzetTrybunal') * 4.3) : czasSprawy(w, s, d, `${d.id}`));
  s.trybunal.sprawy.push({ id: ++s.trybunal.numer, tryb: 'przed-podpisem', druk: d.id, nazwa: d.nazwa, kto: 'glowa', od: s.tydzien, data: s.data, termin });
  return termin;
}
interface Orzeczenie { glosy: { id: string; nazwa: string; kto: string; zgodna: boolean }[]; wynik: WyrokTrybunalu['wynik'] }
/** Głosowanie sędziów: waga prawa rośnie z niezależnością, a poglądów partii, która ich wybrała, maleje. */
function orzeknij(w: Swiat, s: StanGry, sklad: readonly Sedzia[], d: Pick<Druk, 'rodzaj' | 'tresc' | 'skala' | 'kto' | 'tryb'> & Pick<Druk, 'budzet'>, klucz: string): Orzeczenie {
  const wada = watpliwosci(w, s, d);
  const zdanie = new Map<string, number>();
  const poglad = (p: string): number => { let x = zdanie.get(p); if (x === undefined) zdanie.set(p, x = s.partie.some((q) => q.id === p && q.wycofana === undefined) ? Math.tanh(ocenaDruku(w, s, { ...d }, p).wynik) : 0); return x; };
  const glosy = sklad.map((x) => ({ id: x.id, nazwa: nazwaSedziego(x), kto: x.kto, zgodna: 2.4 * (0.5 - wada) * (0.35 + 0.65 * x.niezaleznosc) + 0.95 * (1 - x.niezaleznosc) * poglad(x.kto) + 0.22 * normalna(strumien(s.ziarno, `glos-tk/${klucz}/${x.id}`)) > 0 }));
  const za = glosy.filter((x) => x.zgodna).length;
  const wynik = za * 2 >= glosy.length ? 'zgodna' : d.rodzaj === 'program' && d.skala === 1 && wada < 0.62 ? 'czesciowo' : 'niezgodna';
  return { glosy, wynik };
}
const OPIS_WYROKU = { zgodna: 'zgodna z konstytucją', czesciowo: 'częściowo niezgodna z konstytucją', niezgodna: 'niezgodna z konstytucją' } as const;
function zapiszWyrok(w: Swiat, s: StanGry, x: SprawaTrybunalu, o: Orzeczenie, kto: string): WyrokTrybunalu {
  const wyrok: WyrokTrybunalu = { ...x, dataWyroku: s.data, wynik: o.wynik, glosy: o.glosy, ogloszony: true };
  s.trybunal.sprawy = s.trybunal.sprawy.filter((y) => y !== x);
  s.trybunal.wyroki = [...s.trybunal.wyroki, wyrok].slice(-ARCHIWUM);
  const za = o.glosy.filter((y) => y.zgodna).length;
  zapisz(s, 'parlament', `${trybunal(w)}: ustawa „${x.nazwa}” jest ${OPIS_WYROKU[o.wynik]} (${Math.max(za, o.glosy.length - za)} do ${Math.min(za, o.glosy.length - za)}).`, kto, true);
  return wyrok;
}
/** Wyrok w sprawie druku, który czeka na podpis. `null`: brakuje sędziów do pełnego składu i sprawa czeka. */
export function wyrokPrzedPodpisem(w: Swiat, s: StanGry, d: Druk): WyrokTrybunalu | null {
  const x = s.trybunal.sprawy.find((y) => y.druk === d.id) ?? { id: ++s.trybunal.numer, tryb: 'przed-podpisem' as const, druk: d.id, nazwa: d.nazwa, kto: 'glowa', od: s.tydzien, data: s.data, termin: s.tydzien };
  const sklad = orzekajacy(s);
  const pelny = w.ustroj<number>(s, 'trybunal.pelny');
  if (sklad.length < pelny) {
    x.termin = s.tydzien + 4;
    if (!x.czeka) { x.czeka = true; zapisz(s, 'parlament', `${trybunal(w)} nie ma pełnego składu: orzekać może ${sklad.length} sędziów z wymaganych ${pelny}. Sprawa „${d.nazwa}” czeka.`, d.kto, true); }
    return null;
  }
  const wyrok = zapiszWyrok(w, s, x, orzeknij(w, s, sklad, d, `d${d.id}`), d.kto);
  // Tej samej ustawy nie bada się drugi raz
  if (d.rodzaj === 'program') s.trybunal.badane.push(d.tresc[0]!);
  return wyrok;
}

// ---------- Skargi na obowiązujące ustawy ----------

const jakDruk = (id: string, kto: string, skala = 1) => ({ rodzaj: 'program' as const, tresc: [id], skala, kto, tryb: 'poselski' as const });
export interface MozliwaSkarga { program: string; pierwsza: number; druga: number; przeszkoda: string | null }
/** Kto podpisałby wniosek: kluby, którym ustawa się nie podoba. */
export function mozliweSkargi(w: Swiat, s: StanGry, kto: string): MozliwaSkarga[] {
  const [m0, m1] = [mandaty(s, 0), mandaty(s, 1)];
  const [a, b] = w.ustroj<[number, number]>(s, 'trybunal.wniosek');
  return s.rzad.programy.map((p) => {
    const kluby = grajace(w, s).filter((q) => q.id !== w.t.kraj.zbiorcza && (q.id === kto || ocenaDruku(w, s, jakDruk(p.id, p.kto, p.skala), q.id).wynik < -0.7)).map((q) => q.id);
    const [pierwsza, druga] = [m0, m1].map((m) => kluby.reduce((x, q) => x + (m[q] ?? 0), 0)) as [number, number];
    const przeszkoda = !(m0[kto] || m1[kto]) ? 'Nie macie przedstawicieli w parlamencie.' : s.trybunal.sprawy.some((x) => x.program === p.id) ? 'Ta sprawa już czeka na wyrok.' : s.trybunal.badane.includes(p.id) ? `${trybunal(w)} już się na ten temat wypowiedział.`
      : pierwsza < a && druga < b ? `Trzeba podpisów ${a} ${izbaPl(w, 0).dCzlonkow} albo ${b} ${izbaPl(w, 1).dCzlonkow}. Zbierzecie ${pierwsza} i ${druga}.` : s.tydzien - (s.parlament.wnioski[`skarga/${kto}`] ?? -99) < 8 ? 'Prawnicy dopiero skończyli poprzednią skargę. Kolejna za kilka tygodni.' : null;
    return { program: p.id, pierwsza, druga, przeszkoda };
  });
}
export function zlozSkarge(w: Swiat, s: StanGry, kto: string, program: string): Odpowiedz {
  const x = znajdz(mozliweSkargi(w, s, kto).map((y) => ({ ...y, id: y.program })), program, 'ustawa');
  if (x.przeszkoda) return { ok: false, powod: x.przeszkoda };
  const p = s.rzad.programy.find((y) => y.id === program)!;
  const d = znajdz(w.t.programy, program, 'program');
  const termin = s.tydzien + czasSprawy(w, s, jakDruk(program, p.kto, p.skala), `skarga/${s.tydzien}/${program}`) + 8;
  s.trybunal.sprawy.push({ id: ++s.trybunal.numer, tryb: 'skarga', program, nazwa: d.nazwa, kto, od: s.tydzien, data: s.data, termin });
  s.parlament.wnioski[`skarga/${kto}`] = s.tydzien;
  zapisz(s, 'parlament', `${partia(s, kto).nazwa} zaskarża ustawę „${d.nazwa}”. Rozstrzygnie ${trybunal(w)}.`, kto, true);
  return { ok: true, opis: `Wniosek złożony. Wyrok za około ${termin - s.tydzien} tyg.` };
}
/** Prośba do głowy państwa, żeby przed podpisem zapytać o zgodność z konstytucją. */
export function poprosOPytanie(s: StanGry, druk: number): Odpowiedz {
  const d = s.parlament.druki.find((x) => x.id === druk);
  const ja = partia(s, s.gracz);
  if (!d || !['czytanie', 'druga', 'ponownie', 'glowa'].includes(d.etap)) return { ok: false, powod: 'Na to jest za wcześnie albo za późno.' };
  if (d.rodzaj === 'konstytucja') return { ok: false, powod: 'Zmiany konstytucji nie da się zaskarżyć w tym trybie.' };
  if (s.trybunal.prosby[druk]) return { ok: false, powod: 'Taka prośba już leży na biurku.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tym tygodniu czasu.' };
  ja.dni -= 1;
  s.trybunal.prosby[druk] = ja.id;
  return { ok: true, opis: s.glowa.partia === ja.id || (partia(s, s.glowa.partia).relacje[ja.id] ?? 0) > 15 ? 'Rozmowa była dobra. Decyzja zapadnie przy podpisie.' : 'Wysłuchano was uprzejmie. To niczego nie gwarantuje.' };
}
/** O ile rośnie szansa, że ustawa trafi do kontroli zamiast do weta. */
export function wagaProsby(s: StanGry, d: Druk): number {
  const kto = s.trybunal.prosby[d.id];
  if (!kto) return 0;
  return s.glowa.partia === kto ? 0.45 : ogranicz(0.12 + (partia(s, s.glowa.partia).relacje[kto] ?? 0) / 150, 0, 0.4);
}

/** Wyrok zaczyna działać: ustawa znika albo zostaje w okrojonej wersji. */
function wykonaj(w: Swiat, s: StanGry, program: string, wynik: 'czesciowo' | 'niezgodna'): void {
  const p = s.rzad.programy.find((x) => x.id === program);
  if (!p) return;
  if (wynik === 'czesciowo') p.skala = Math.min(p.skala ?? 1, 0.5); else s.rzad.programy = s.rzad.programy.filter((x) => x !== p);
  zapisz(s, 'rzad', `${wynik === 'czesciowo' ? 'Część przepisów traci moc' : 'Ustawa traci moc'} po wyroku: ${znajdz(w.t.programy, program, 'program').nazwa}.`, p.kto, true);
}
function odroczenie(w: Swiat, s: StanGry, program: string): number { return Math.abs(znajdz(w.t.programy, program, 'program').kosztMld) >= 5 ? w.ustroj<number>(s, 'trybunal.odroczenieTygodni') : 0; }
function przyjmijWyrok(w: Swiat, s: StanGry, x: WyrokTrybunalu): void {
  const t = odroczenie(w, s, x.program!);
  if (t) { s.trybunal.odroczone.push({ program: x.program!, tydzien: s.tydzien + t, wynik: x.wynik as 'czesciowo' | 'niezgodna' }); zapisz(s, 'rzad', `Przepisy „${x.nazwa}” stracą moc za ${t} tygodni. Tyle czasu ma parlament na poprawki.`, undefined, true); } else wykonaj(w, s, x.program!, x.wynik as 'czesciowo' | 'niezgodna');
}
function odmowOgloszenia(s: StanGry, x: WyrokTrybunalu): void {
  x.ogloszony = false;
  s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 1.6, 0, 100);
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 0.8, -50, 50) };
  const z = s.spoleczenstwo.problemy['zaufanie_panstwa'];
  if (z) { z.poziom = ogranicz(z.poziom + 2.5, 0, 100); z.uwaga = ogranicz(z.uwaga + 5, 0, 100); }
  zapisz(s, 'rzad', `Rząd nie ogłasza wyroku w sprawie „${x.nazwa}”. Ustawa jest nadal stosowana, a prawnicy nie wiedzą, co obowiązuje.`, szefRzadu(s), true);
}
export function rozstrzygnijTrybunal(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  if (x.typ === 'sedzia') return opcja === 'pas' ? { ok: true, opis: s.rzad.udzial[s.gracz] ? 'Koalicja na razie nikogo nie zgłasza.' : 'Zostawiacie wybór innym.' } : zglosSedziego(w, s, s.gracz, opcja);
  const y = s.trybunal.wyroki.find((q) => q.id === Number(x.dane['wyrok']));
  if (!y || !s.rzad.programy.some((q) => q.id === y.program)) return { ok: true, opis: 'Ta sprawa jest już nieaktualna.' };
  if (opcja === 'odmow') { odmowOgloszenia(s, y); return { ok: true, opis: 'Wyrok nie zostaje ogłoszony. Opozycja mówi o łamaniu prawa.' }; }
  przyjmijWyrok(w, s, y);
  zmienOcene(s, s.gracz, 'wiarygodnosc', 0.8);
  return { ok: true, opis: 'Wyrok ogłoszony.' };
}

// ---------- Tydzień ----------

export function tydzienTrybunalu(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const t = s.trybunal;
  for (const x of t.sedziowie.filter((y) => y.do <= s.data)) {
    t.sedziowie = t.sedziowie.filter((y) => y !== x);
    zapisz(s, 'parlament', `Koniec kadencji sędziego: ${nazwaSedziego(x)}. ${trybunal(w)} ma ${t.sedziowie.length} z ${w.ustroj<number>(s, 'trybunal.liczba')} sędziów.`);
  }
  for (const x of t.sedziowie) if (x.slubowanie === s.tydzien) { delete x.slubowanie; delete x.spor; zapisz(s, 'parlament', `${duza(w.t.kraj.ustroj.glowa)} przyjmuje ślubowanie: ${nazwaSedziego(x)}. Od dziś orzeka.`, x.kto); }
  // Prezesa wskazuje głowa państwa spośród sędziów
  if (!t.sedziowie.some((x) => x.id === t.prezes?.id) || t.prezes!.do <= s.data) {
    const g = partia(s, s.glowa.partia);
    const x = [...orzekajacy(s)].filter((y) => y.id !== t.prezes?.id).sort((a, b) => { const o = (y: Sedzia): number => (y.kto === g.id ? 1 : (g.relacje[y.kto] ?? 0) / 100) + 0.6 * y.niezaleznosc; return o(b) - o(a) || (a.id < b.id ? -1 : 1); })[0];
    t.prezes = x ? { id: x.id, do: dodajMiesiace(s.data, 12 * w.ustroj<number>(s, 'trybunal.prezesLat')) } : null;
    if (x) zapisz(s, 'parlament', `${duza(w.t.kraj.ustroj.glowa)} powołuje prezesa. ${trybunal(w)}: ${nazwaSedziego(x)}.`, x.kto, true);
  }
  // Wybór na wolne miejsce
  if (wakaty(w, s) > 0 && faza(s) !== 'po' && !s.rzad.ustepuje && s.tydzien - (s.parlament.wnioski['sedzia'] ?? -99) >= 4) {
    if (!t.wybor) {
      t.wybor = { termin: s.tydzien + 4, kandydaci: [] };
      const kto = kolejny(s);
      const trudno = w.ustroj<Wiekszosc>(s, 'glosowania.sedzia').typ !== 'bezwzgledna';
      const los = strumien(s.ziarno, `kandydat-tk/${s.tydzien}`);
      const u = los.ulamek();
      if (kto && kto !== s.gracz) zglosSedziego(w, s, kto, trudno ? 'kompromis' : u < 0.5 ? 'swoj' : u < 0.8 ? 'autorytet' : 'kompromis');
      const karta = (rzadzacy: boolean): void => dodaj({
        klucz: `sedzia/${s.tydzien}`, typ: 'sedzia', tytul: rzadzacy ? `Kogo do składu? ${trybunal(w)} ma wolne miejsce` : `Własny kandydat? ${trybunal(w)} ma wolne miejsce`, termin: s.tydzien + 3, domyslna: rzadzacy ? 'autorytet' : 'pas', dane: {},
        tekst: `${rzadzacy ? 'W koalicji przyszła wasza kolej na zgłoszenie kandydata.' : `Koalicja ma swojego kandydata, ale prawo zgłoszenia ma każda grupa ${w.ustroj<number>(s, 'progi.sedzia')} ${izbaPl(w, 0).dCzlonkow}. Zbierzecie ${podpisySedziego(w, s, s.gracz)} podpisów.`} Sędzia dostaje kadencję na ${w.ustroj<number>(s, 'trybunal.kadencjaLat')} lat i nikt nie może go odwołać. Zdecyduje głosowanie: ${izbaPl(w, 0).m}.`,
        opcje: [...w.t.sady.trybunal.profile.map((p) => ({ id: p.id, tekst: p.nazwa, opis: p.opis })), { id: 'pas', tekst: rzadzacy ? 'Poczekajmy' : 'Nie zgłaszamy nikogo', opis: rzadzacy ? 'Miejsce zostaje puste. Przy zbyt małym składzie najważniejsze sprawy stoją.' : 'Oszczędzacie czas. Wynik i tak zależy od większości.' }],
      });
      if (kto === s.gracz) karta(true); else if (!s.rzad.udzial[s.gracz] && !przeszkodaKandydata(w, s, s.gracz) && s.tydzien - (s.parlament.wnioski['kandydatOpozycji'] ?? -99) > 12) { s.parlament.wnioski['kandydatOpozycji'] = s.tydzien; karta(false); }
      // Opozycja prowadzona przez komputer: największy klub, który zbierze podpisy
      const m = mandaty(s, 0);
      const opozycja = grajace(w, s).filter((p) => p.id !== s.gracz && !s.rzad.udzial[p.id] && m[p.id]).sort((a, b) => m[b.id]! - m[a.id]!).find((p) => !przeszkodaKandydata(w, s, p.id));
      if (opozycja && los.ulamek() < 0.65) zglosSedziego(w, s, opozycja.id, los.ulamek() < 0.45 ? 'autorytet' : los.ulamek() < 0.5 ? 'kompromis' : 'swoj');
    } else if (t.wybor.termin <= s.tydzien) rozstrzygnijWybor(w, s);
  }
  // Skargi
  for (const x of t.sprawy.filter((y) => y.tryb === 'skarga' && y.termin <= s.tydzien)) {
    const p = s.rzad.programy.find((y) => y.id === x.program);
    if (!p) { t.sprawy = t.sprawy.filter((y) => y !== x); continue; }
    const mozna = orzekajacy(s);
    const ile = w.ustroj<number>(s, 'trybunal.zwykly');
    if (mozna.length < ile) { x.termin = s.tydzien + 4; continue; }
    const los = strumien(s.ziarno, `sklad-tk/${x.id}`);
    const sklad = [...mozna].map((y) => [los.ulamek(), y] as const).sort((a, b) => a[0] - b[0]).slice(0, ile).map(([, y]) => y);
    const wyrok = zapiszWyrok(w, s, x, orzeknij(w, s, sklad, jakDruk(x.program!, p.kto, p.skala), `s${x.id}`), p.kto);
    t.badane.push(x.program!);
    const skarzy = x.kto !== 'glowa' && s.partie.some((q) => q.id === x.kto) ? x.kto : null;
    if (wyrok.wynik === 'zgodna') { if (skarzy) zmienOcene(s, skarzy, 'wiarygodnosc', -0.6); continue; }
    if (skarzy) zmienOcene(s, skarzy, 'lider', 0.8);
    if (s.partie.some((q) => q.id === p.kto)) zmienOcene(s, p.kto, 'wiarygodnosc', -0.8);
    const szef = szefRzadu(s);
    if (!szef || s.rzad.ustepuje) { przyjmijWyrok(w, s, wyrok); continue; }
    if (szef === s.gracz) dodaj({
      klucz: `wyrok/${wyrok.id}`, typ: 'wyrok', tytul: 'Czy ogłosić wyrok?', termin: s.tydzien + 2, domyslna: 'oglos', dane: { wyrok: wyrok.id },
      tekst: `${trybunal(w)} uznał, że ustawa „${x.nazwa}” jest ${OPIS_WYROKU[wyrok.wynik]}. Konstytucja nakazuje ogłosić wyrok niezwłocznie. Część waszych doradców uważa jednak, że skład był wadliwy.`,
      opcje: [{ id: 'oglos', tekst: 'Ogłaszamy', opis: `Przepisy tracą moc${odroczenie(w, s, x.program!) ? ', ale dopiero za pół roku' : ' od razu'}. Zyskujecie na wiarygodności.` }, { id: 'odmow', tekst: 'Nie ogłaszamy', opis: 'Ustawa działa dalej. Rośnie chaos prawny i polaryzacja, a zaufanie do państwa spada.' }],
    });
    else {
      // Rząd tym chętniej ignoruje wyrok, im bardziej ceni ustawę i im mniej sędziów wybrała obecna większość
      const obcy = t.sedziowie.filter((y) => !s.rzad.udzial[y.kto]).length / Math.max(1, t.sedziowie.length);
      const ceni = Math.tanh(ocenaDruku(w, s, jakDruk(x.program!, p.kto, p.skala), szef).wynik);
      if (ceni > 0 && strumien(s.ziarno, `ogloszenie/${x.id}`).ulamek() < 0.75 * ceni * obcy) odmowOgloszenia(s, wyrok); else przyjmijWyrok(w, s, wyrok);
    }
  }
  for (const x of t.odroczone.filter((y) => y.tydzien <= s.tydzien)) wykonaj(w, s, x.program, x.wynik);
  t.odroczone = t.odroczone.filter((y) => y.tydzien > s.tydzien);
  // Opozycja prowadzona przez komputer
  if (s.tydzien % 9 === 4 && faza(s) !== 'po') for (const p of grajace(w, s)) {
    if (p.id === s.gracz || s.rzad.udzial[p.id] || p.id === w.t.kraj.zbiorcza || strumien(s.ziarno, `skarzy/${s.tydzien}/${p.id}`).ulamek() > 0.35) continue;
    const x = mozliweSkargi(w, s, p.id).filter((y) => !y.przeszkoda).map((y) => { const q = s.rzad.programy.find((z) => z.id === y.program)!; return [ocenaDruku(w, s, jakDruk(y.program, q.kto, q.skala), p.id).wynik - watpliwosci(w, s, jakDruk(y.program, q.kto, q.skala)), y.program] as const; }).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1))[0];
    if (x && x[0] < -0.9) { zlozSkarge(w, s, p.id, x[1]); break; }
  }
  for (const k of Object.keys(t.prosby)) if (!s.parlament.druki.some((d) => String(d.id) === k && ['czytanie', 'druga', 'ponownie', 'glowa', 'weto'].includes(d.etap))) delete t.prosby[k];
}
