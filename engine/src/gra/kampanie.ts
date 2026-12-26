/** Kampanie samorządowa, europejska i prezydencka: hasło, regiony, wyjazdy, zdarzenia i sondaże. Zasady są te same dla wszystkich partii. */
import { policzPoparcie, udzialy } from '../elektorat.ts';
import { normalna, strumien } from '../losowosc.ts';
import { skutkiLacznie } from '../nastroje.ts';
import type { Odpowiedz } from './akcje.ts';
import { osoba } from './osoby.ts';
import { zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { nastrojeZeStanu } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Kampania, type PlanKampanii, type Polityk, type RodzajKampanii, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import { listyAreny } from './wyniki.ts';
import { glosyKandydatow, szukajKandydata, zgloszeni } from './glowa.ts';

export const MAKS_REGIONOW = 4;
const MAKS_WYJAZDOW = 3;
export const POZIOMY_GLOWY = [{ nazwa: 'Bez pieniędzy z centrali', zl: 0, sila: 0 }, { nazwa: 'Skromna', zl: 3_000_000, sila: 0.07 }, { nazwa: 'Zwykła', zl: 8_000_000, sila: 0.12 }, { nazwa: 'Duża', zl: 15_000_000, sila: 0.16 }] as const;
const RODZAJE: readonly RodzajKampanii[] = ['glowa', 'samorzad', 'unia'];

export const dataKampanii = (s: StanGry, r: RodzajKampanii): string | null => (r === 'samorzad' ? (s.samorzad.data ?? s.samorzad.terminy.find((t) => t.typ === 'druga-tura' && t.powszechne)?.data ?? null) : r === 'unia' ? s.unia.dataWyborow : (s.glowa.wybory?.druga?.data ?? s.glowa.wybory?.data ?? null));
export const dniMiedzy = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** Dni do najbliższych wyborów innych niż parlamentarne; 999, gdy żadnych nie ma w kalendarzu. */
export const dniDoInnych = (s: StanGry): number => Math.min(999, ...RODZAJE.flatMap((r) => { const d = dataKampanii(s, r); return d ? [dniMiedzy(s.data, d)] : []; }).filter((d) => d > 0));

const pustyPlan = (): PlanKampanii => ({ temat: null, regiony: [], impet: 0, wyjazdy: {} });
export const planKampanii = (s: StanGry, r: RodzajKampanii, id: string): PlanKampanii => s.kampanie[r]?.partie[id] ?? pustyPlan();

/** Ile daje hasło: głośny temat pomaga, ale rządzący odpowiadają za jego stan. */
export function wartoscTematu(w: Swiat, s: StanGry, id: string, temat: string | null): number {
  if (!temat) return 0;
  const p = s.spoleczenstwo.problemy[temat]!;
  const wina = znajdz(w.t.problemy, temat, 'problem').winaRzadu * (s.rzad.udzial[id] ?? 0);
  return ogranicz(0.05 * ((p.uwaga - 25) / 50) - 0.05 * wina * ((p.poziom - 45) / 40), -0.05, 0.06);
}
/** Siła kampanii partii w regionie, w logarytmie szans, bez wydanych pieniędzy. */
export function silaKampanii(w: Swiat, s: StanGry, r: RodzajKampanii, id: string, woj: string): number {
  const x = planKampanii(s, r, id);
  return x.impet + wartoscTematu(w, s, id, x.temat) + (x.regiony.length ? (x.regiony.includes(woj) ? 0.12 / x.regiony.length + 0.02 : -0.012) : 0) + 0.035 * (x.wyjazdy[woj] ?? 0);
}

/** Zakłada kampanię, gdy tylko wybory trafią do kalendarza, i pilnuje wszystkich tygodniowych spraw. */
export function tydzienKampanii(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  for (const r of RODZAJE) {
    const data = dataKampanii(s, r);
    if (!data || data <= s.data) { if (!data) delete s.kampanie[r]; continue; }
    const k = (s.kampanie[r] ??= { data, od: s.tydzien, partie: {}, sondaze: [], zdarzenia: [], nastepne: s.tydzien + 2, dziennik: [] });
    k.data = data;
    for (const p of grajace(w, s)) {
      const x = (k.partie[p.id] ??= p.id === s.gracz ? pustyPlan() : planKomputera(w, s, p.id, r));
      const los = strumien(s.ziarno, `kampania/${r}/${s.tydzien}/${p.id}`);
      // Zwykła praca sztabów i jej przypadki; rozgłos sprzed miesięcy słabnie
      x.impet = ogranicz(0.95 * x.impet + 0.008 * normalna(los), -0.3, 0.3);
      const l = r === 'glowa' ? szukajKandydata(s, s.glowa.wybory!.kandydaci[p.id] ?? '')?.o : p.lider;
      if (p.id !== s.gracz) {
        // Zdarzenia rywali rozstrzygają się tymi samymi szansami, tylko bez karty dla gracza
        if (los.ulamek() < 0.4) x.impet = ogranicz(x.impet + (los.ulamek() < 0.62 + ((l?.cechy.charyzma ?? 50) - 55) / 150 ? 0.022 : -0.022), -0.3, 0.3);
        if (los.ulamek() < 0.5 && x.regiony.length) { const v = x.regiony[los.calkowita(x.regiony.length)]!; x.wyjazdy[v] = Math.min(MAKS_WYJAZDOW, (x.wyjazdy[v] ?? 0) + 1); }
      } else if (s.plan.lider && p.dni >= 1) {
        const v = (x.regiony.length ? x.regiony : [...w.t.swiat.wojewodztwa].sort((a, b) => p.struktury[b.id]! - p.struktury[a.id]!).slice(0, 3).map((q) => q.id)).find((q) => (x.wyjazdy[q] ?? 0) < MAKS_WYJAZDOW);
        if (v) wyjazd(w, s, r, v);
      }
    }
    const moj = k.partie[s.gracz];
    // Sztab podpowiada hasło, jeśli lider go nie wybrał
    if (moj && !moj.temat && s.tydzien - k.od >= 3) { moj.temat = najlepszyTemat(w, s, s.gracz); k.dziennik.push({ data: s.data, tekst: `Sztab sam wybrał hasło: ${znajdz(w.t.problemy, moj.temat, 'problem').nazwa.toLowerCase()}.` }); }
    if ((s.tydzien - k.od) % 2 === 0 || dniMiedzy(s.data, data) <= 10) sondazKampanii(w, s, r, k);
    if (s.tydzien >= k.nastepne) noweZdarzenie(w, s, r, k, dodaj);
  }
}
const najlepszyTemat = (w: Swiat, s: StanGry, id: string): string => [...w.t.problemy].sort((a, b) => wartoscTematu(w, s, id, b.id) - wartoscTematu(w, s, id, a.id) || (a.id < b.id ? -1 : 1))[0]!.id;
function planKomputera(w: Swiat, s: StanGry, id: string, r: RodzajKampanii): PlanKampanii {
  const p = partia(s, id);
  const los = strumien(s.ziarno, `plan-kampanii/${r}/${s.tydzien}/${id}`);
  const tematy = [...w.t.problemy].map((q) => [wartoscTematu(w, s, id, q.id) + 0.02 * los.ulamek(), q.id] as const).sort((a, b) => b[0] - a[0]);
  return { temat: tematy[0]![1], regiony: [...w.t.swiat.wojewodztwa].map((v) => [p.struktury[v.id]! + 12 * los.ulamek(), v.id] as const).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, v]) => v), impet: 0, wyjazdy: {} };
}

const aktywna = (s: StanGry, r: RodzajKampanii): Kampania | null => { const k = s.kampanie[r]; return k && k.data > s.data ? k : null; };
export function ustawTemat(w: Swiat, s: StanGry, r: RodzajKampanii, temat: string): Odpowiedz {
  const k = aktywna(s, r);
  if (!k?.partie[s.gracz]) return { ok: false, powod: 'Ta kampania się nie toczy.' };
  if (!w.t.problemy.some((p) => p.id === temat)) return { ok: false, powod: 'Nie ma takiego tematu.' };
  const x = k.partie[s.gracz]!;
  if (x.temat === temat) return { ok: true, opis: 'To już jest Wasze hasło.' };
  // Zmiana hasła w trakcie kampanii wygląda na brak pomysłu
  if (x.temat && s.tydzien - k.od > 3) x.impet -= 0.02;
  x.temat = temat;
  return { ok: true, opis: `Hasło kampanii: ${znajdz(w.t.problemy, temat, 'problem').nazwa.toLowerCase()}.` };
}
export function ustawRegiony(w: Swiat, s: StanGry, r: RodzajKampanii, regiony: readonly string[]): Odpowiedz {
  const k = aktywna(s, r);
  if (!k?.partie[s.gracz]) return { ok: false, powod: 'Ta kampania się nie toczy.' };
  const x = [...new Set(regiony)].filter((v) => w.t.swiat.wojewodztwa.some((q) => q.id === v));
  if (x.length > MAKS_REGIONOW) return { ok: false, powod: `Najwyżej ${MAKS_REGIONOW} województwa. Pieniądze rozłożone wszędzie nie działają nigdzie.` };
  k.partie[s.gracz]!.regiony = x;
  return { ok: true, opis: x.length ? 'Plakaty i ludzie jadą tam w pierwszej kolejności.' : 'Kampania równo w całym kraju.' };
}
export function wyjazd(w: Swiat, s: StanGry, r: RodzajKampanii, woj: string): Odpowiedz {
  const k = aktywna(s, r);
  const p = partia(s, s.gracz);
  const x = k?.partie[p.id];
  const v = w.t.swiat.wojewodztwa.find((q) => q.id === woj);
  if (!k || !x || !v) return { ok: false, powod: 'Ta kampania się nie toczy.' };
  if ((x.wyjazdy[woj] ?? 0) >= MAKS_WYJAZDOW) return { ok: false, powod: 'Byliście tam już trzy razy. Kolejna wizyta nic nie zmieni.' };
  if (p.dni < 1) return { ok: false, powod: 'Wyjazd zajmuje jeden dzień lidera.' };
  p.dni -= 1;
  x.wyjazdy[woj] = (x.wyjazdy[woj] ?? 0) + 1;
  x.impet = ogranicz(x.impet + 0.004, -0.3, 0.3);
  k.dziennik.push({ data: s.data, tekst: `Spotkania w terenie: ${v.nazwa}.` });
  return { ok: true, opis: `Dzień w trasie: ${v.nazwa}. Rynek, targ i trzy spotkania.` };
}

/** Kto reprezentuje partię w tej kampanii. */
function twarz(s: StanGry, r: RodzajKampanii, id: string): Polityk {
  const p = partia(s, id);
  if (r === 'glowa') return szukajKandydata(s, s.glowa.wybory?.kandydaci[id] ?? '')?.o ?? p.lider;
  if (r === 'unia') return osoba(s, s.unia.listy[0] ?? null)?.o ?? p.lider;
  return p.lider;
}
function noweZdarzenie(w: Swiat, s: StanGry, r: RodzajKampanii, k: Kampania, dodaj: (x: Sprawa) => void): void {
  const druga = r === 'glowa' ? !!s.glowa.wybory?.druga : r === 'samorzad' && !s.samorzad.data;
  const kandydat = r !== 'glowa' || !!s.glowa.wybory?.kandydaci[s.gracz];
  const finalista = r === 'glowa' && !!s.glowa.wybory?.druga?.finalisci.includes(s.gracz);
  const los = strumien(s.ziarno, `zdarzenie-kampanii/${r}/${s.tydzien}`);
  k.nastepne = s.tydzien + (druga ? 1 : 2) + los.calkowita(2);
  const pasuje = w.t.kampanie.filter((d) => d.rodzaje.includes(r) && !k.zdarzenia.includes(d.id) && (d.tura === 2) === druga
    && (d.warunek === 'kandydat' ? kandydat && (!druga || finalista) : d.warunek === 'finalista' ? finalista : d.warunek === 'bezKandydata' ? !kandydat : d.warunek === 'rzadzi' ? !!s.rzad.udzial[s.gracz] && kandydat : d.warunek === 'opozycja' ? !s.rzad.udzial[s.gracz] && kandydat : true));
  if (!pasuje.length) return;
  const d = pasuje[los.calkowita(pasuje.length)]!;
  k.zdarzenia.push(d.id);
  const o = twarz(s, r, s.gracz);
  const rywal = [...grajace(w, s)].filter((p) => p.id !== s.gracz).sort((a, b) => (srednia(w, s)[b.id] ?? 0) - (srednia(w, s)[a.id] ?? 0))[0]!;
  const wstaw = (t: string): string => t.replaceAll('{kandydat}', nazwaOsoby(o)).replaceAll('{partia}', partia(s, s.gracz).nazwa).replaceAll('{rywal}', rywal.nazwa);
  dodaj({
    klucz: `kampania/${r}/${d.id}/${s.tydzien}`, typ: 'kampania', tytul: wstaw(d.tytul), tekst: wstaw(d.tekst), termin: s.tydzien + (druga ? 1 : 2), domyslna: String(d.domyslna ?? 0), dane: { rodzaj: r, id: d.id },
    opcje: d.opcje.map((x, i) => ({ id: String(i), tekst: wstaw(x.tekst), opis: `${wstaw(x.opis)}${x.cecha ? ` Liczy się ${NAZWY_CECH[x.cecha]} (${Math.round(o.cechy[x.cecha])}).` : ''}` })),
  });
}
const NAZWY_CECH = { charyzma: 'charyzma', kompetencje: 'wiedza', negocjacje: 'talent do rozmów', medialnosc: 'medialność', odpornosc: 'odporność' } as const;
export function rozstrzygnijZdarzenieKampanii(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const r = String(x.dane['rodzaj']) as RodzajKampanii;
  const d = znajdz(w.t.kampanie, String(x.dane['id']), 'zdarzenie kampanii');
  const o = d.opcje[Number(opcja)];
  if (!o) return { ok: false, powod: 'Nie ma takiej możliwości.' };
  const k = s.kampanie[r];
  const os = twarz(s, r, s.gracz);
  const szansa = ogranicz(o.szansa + (o.cecha ? (os.cechy[o.cecha] - 55) / 90 : 0), 0.05, 0.97);
  const udane = strumien(s.ziarno, `wynik-zdarzenia/${x.klucz}`).ulamek() < szansa;
  const y = udane ? o.udany : (o.nieudany ?? o.udany);
  const plan = k?.partie[s.gracz];
  if (plan) plan.impet = ogranicz(plan.impet + y.impet, -0.3, 0.3);
  zastosuj(w, s, y.skutki, s.gracz, x.tytul);
  k?.dziennik.push({ data: s.data, tekst: `${x.tytul}: ${o.tekst.toLowerCase()}. ${y.opis}` });
  zapisz(s, 'wybory', `${x.tytul}. ${y.opis}`, s.gracz);
  return { ok: true, opis: `${y.opis}${y.impet > 0.012 ? ' Kampania zyskuje.' : y.impet < -0.012 ? ' Kampania traci.' : ''}` };
}

/** Badanie na konkretne wybory. Pracownie mylą się tak samo we wszystkich kampaniach. */
function sondazKampanii(w: Swiat, s: StanGry, r: RodzajKampanii, k: Kampania): void {
  const los = strumien(s.ziarno, `sondaz-kampanii/${r}/${s.data}`);
  let u: Record<string, number>;
  if (r === 'glowa') {
    const kand = zgloszeni(w, s).filter((x) => !s.glowa.wybory!.druga || s.glowa.wybory!.druga.finalisci.includes(x.p));
    if (kand.length < 2) return;
    const g = glosyKandydatow(w, s, kand, 'badanie');
    const suma = kand.map((_, i) => g.reduce((a, x) => a + x[i]!, 0));
    const razem = suma.reduce((a, b) => a + b, 0) || 1;
    u = Object.fromEntries(kand.map((x, i) => [x.p, suma[i]! / razem]));
  } else {
    if (r === 'samorzad' && !s.samorzad.data) return;
    const m = w.model(s);
    const surowe = udzialy(m, policzPoparcie(m, skutkiLacznie(m, nastrojeZeStanu(w, s)), r === 'unia' ? w.t.unia.ordynacja : w.t.samorzad.poparcie).glosy);
    const startuja = m.partie.filter((p) => partia(s, p).wycofana === undefined && (p !== w.t.kraj.zbiorcza || r === 'samorzad'));
    u = Object.fromEntries(listyAreny(s, r, startuja).map((b) => [b.id, b.czlonkowie.reduce((a, p) => a + surowe[m.indeks.get(p)!]! * Math.exp(silaKampanii(w, s, r, p, '')), 0)]));
  }
  const zSzumem = Object.entries(u).map(([p, x]) => [p, Math.max(0.001, x + 0.055 * Math.sqrt(x * (1 - x)) * normalna(los))] as const);
  const razem = zSzumem.reduce((a, [, x]) => a + x, 0);
  k.sondaze = [...k.sondaze.filter((x) => x.data !== s.data), { data: s.data, procent: Object.fromEntries(zSzumem.map(([p, x]) => [p, Math.round((1000 * x) / razem) / 10])) }].slice(-20);
}
