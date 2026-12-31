/** Posiedzenie izb: porządek obrad, głosowania na oczach gracza i roczny cykl budżetu. */
import { dodajDni, dodajMiesiace } from '../kalendarz.ts';
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { BILANS_BUDZETU, bladBudzetu, reakcjaBudzetu, skutekZlozenia, drukBudzetu, straconeProby, NAZWA_DEFICYTU, propozycjaBudzetu, rokGry } from './budzet.ts';
import { glosuj, opisWiekszosci, prognozaGlosowania, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { mandaty } from './osoby.ts';
import { prognozaRzadu, skrocKadencje, wobecRzadu, wotumZaufania, zebranySklad } from './rzad.ts';
import { faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { dodajSprawe, opcjaSprawy, sprawaGlosowania } from './sprawy.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Budzet, type Druk, type Izba, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import { drukId, izbaPl, krokDruku, krokNaZywo, naPosiedzenie, NEUTRALNE, ocenaDruku, prognozaDruku, prognozaKomisji, przedGlosowaniem, stanowisko, szefRzadu, wymaganaWiekszosc } from './ustawy.ts';
import { glosyKlubow, przeszkodaMowy } from './wystapienia.ts';

// ---------- Porządek obrad ----------

interface Punkt { klucz: string; rodzaj: 'druk' | 'wotum' | 'absolutorium'; druk: number | null; izba: Izba; komisja: string | null; tytul: string; faza: string; wazny: boolean; /** Dlaczego ważne, w kilku słowach. */ waga: string | null }
const FAZA_DRUKU: Partial<Record<Druk['etap'], string>> = { komisja: 'komisja', czytanie: 'trzecie czytanie', druga: 'druga izba', ponownie: 'stanowisko drugiej izby', weto: 'ponowne uchwalenie po wecie' };
const blisko = (p: { za: number; przeciw: number; potrzeba: number }): boolean => Math.abs(p.za - p.potrzeba) <= 8;

/** Powód, dla którego głosowania nad drukiem nie warto przegapić, niezależnie od układu sił. */
const wagaDruku = (s: StanGry, d: Druk): string | null => (d.kto === s.gracz ? 'nasz projekt' : d.rodzaj === 'budzet' ? 'budżet państwa' : d.rodzaj === 'konstytucja' ? 'zmiana konstytucji' : null);
/** Głosowania, które już się odbyły, od podanego numeru: co, z jakim wynikiem i czy było ważne. */
export function wynikiGlosowan(s: StanGry, po: number) {
  const p = s.parlament;
  return [...p.glosowania.map((g) => ({ g, d: null as Druk | null })), ...p.druki.flatMap((d) => d.glosowania.map((g) => ({ g, d: d as Druk | null })))].filter(({ g }) => g.id > po).sort((a, b) => a.g.id - b.g.id).map(({ g, d }) => {
    const waga = g.komisja ? null : !d ? (g.kandydaci ? 'wybór osoby' : 'decyzja izby') : wagaDruku(s, d) ?? (g.izba === 0 && blisko(g) ? 'na styku' : null);
    return { id: g.id, ludzie: !d, sprawa: g.sprawa, izba: g.izba, komisja: !!g.komisja, za: g.za, przeciw: g.przeciw, przyjete: g.przyjete, wybor: !!g.kandydaci, my: g.kandydaci ? null : g.kluby[s.gracz]?.stanowisko ?? null, waga };
  });
}
export type WynikGlosowaniaKrotko = ReturnType<typeof wynikiGlosowan>[number];

/** Głosowania, które odbędą się przed końcem tego tygodnia. */
/**
 * Czy gra ma prowadzić gracza na obrady. Do pierwszych wyborów zawsze, a potem tylko wtedy, gdy partia ma kogoś w którejkolwiek izbie.
 * Salę można otworzyć samemu także bez mandatów.
 */
export const prowadziNaObrady = (s: StanGry): boolean => !s.archiwum.length || ([0, 1] as const).some((i) => (mandaty(s, i)[s.gracz] ?? 0) > 0);

export function porzadekObradTygodnia(w: Swiat, s: StanGry): Punkt[] {
  if (faza(s) === 'po') return [];
  const punkty: Punkt[] = przedGlosowaniem(s).map((d) => {
    const izba: Izba = d.etap === 'druga' ? 1 : 0;
    const wKomisji = d.etap === 'komisja';
    const waga = wagaDruku(s, d) ?? (d.etap === 'weto' ? 'odrzucenie weta' : !wKomisji && izba === 0 && blisko(prognozaDruku(w, s, d, izba)) ? 'na styku' : null);
    return {
      klucz: `druk/${d.id}`, rodzaj: 'druk', druk: d.id, izba, komisja: wKomisji ? prognozaKomisji(w, s, d, 0).id : null, tytul: d.nazwa, faza: FAZA_DRUKU[d.etap]!,
      wazny: waga !== null, waga,
    };
  });
  const p = s.rzad.proces;
  if (p?.kandydat && (p.termin <= s.tydzien + 1 || p.kandydat === s.gracz)) punkty.unshift({ klucz: 'wotum', rodzaj: 'wotum', druk: null, izba: 0, komisja: null, tytul: `Wotum zaufania: ${nazwaOsoby(partia(s, p.kandydat).lider)}`, faza: 'exposé i wotum', wazny: p.termin <= s.tydzien + 1, waga: 'los rządu' });
  const a = s.parlament.absolutorium;
  if (a && a.termin <= s.tydzien + 1) punkty.push({ klucz: 'absolutorium', rodzaj: 'absolutorium', druk: null, izba: 0, komisja: null, tytul: `Absolutorium za budżet ${a.rok}`, faza: 'uchwała', wazny: true, waga: 'ocena rządu' });
  return punkty;
}

const absolutorium = (w: Swiat, s: StanGry) => {
  const a = s.parlament.absolutorium!;
  const klub = (id: string): Stanowisko => {
    const moje = id === s.gracz ? s.parlament.stanowiska['absolutorium'] : undefined;
    const nasz = a.partie.includes(id);
    const r = a.partie.reduce((q, p) => q + (p === id ? 0 : partia(s, id).relacje[p] ?? 0), 0) / Math.max(1, a.partie.length);
    const x = nasz ? 2 : r / 40 + s.nastroje.ocenaRzadu / 40 - 0.6;
    return { glos: moje ?? (x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje'), wynik: x, powody: [nasz ? { tekst: 'To był nasz budżet', sila: 2 } : { tekst: x > 0 ? 'Budżet wykonano rzetelnie' : 'Rząd źle gospodarował pieniędzmi', sila: x }] };
  };
  const szef = a.partie.find((p) => s.partie.some((q) => q.id === p && q.wycofana === undefined));
  return { izba: 0 as Izba, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.absolutorium'), klub, rzad: szef ? klub(szef) : NEUTRALNE };
};
function glosujAbsolutorium(w: Swiat, s: StanGry): Odpowiedz {
  const a = s.parlament.absolutorium;
  if (!a) return { ok: false, powod: 'Nie ma sprawozdania do rozpatrzenia.' };
  const g = zapiszGlosowanie(s, glosuj(w, s, { ...absolutorium(w, s), sprawa: `Absolutorium za wykonanie budżetu ${a.rok}` }));
  s.parlament.absolutorium = null;
  delete s.parlament.stanowiska['absolutorium'];
  zapisz(s, 'parlament', `${izbaPl(w, 0).m} ${g.przyjete ? 'udziela' : 'odmawia'} rządowi absolutorium za ${a.rok} r. (${wynikTekst(g)}).`, a.partie[0], true);
  if (!g.przyjete) { for (const p of a.partie) if (s.partie.some((q) => q.id === p)) zmienOcene(s, p, 'wiarygodnosc', -2.5); if (s.rzad.udzial[a.partie[0]!]) s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 3, -50, 50) }; }
  return { ok: true, opis: g.przyjete ? 'Rząd dostaje absolutorium.' : 'Rząd bez absolutorium. Nie musi odejść, ale to polityczny cios.' };
}

/** Rozgrywa punkt porządku od razu. Skutki są takie same, jak gdyby głosowanie odbyło się na koniec tygodnia. */
export function glosujTeraz(w: Swiat, s: StanGry, klucz: string): Odpowiedz {
  if (!porzadekObradTygodnia(w, s).some((p) => p.klucz === klucz)) return { ok: false, powod: 'Tego głosowania nie ma w porządku obrad na ten tydzień.' };
  // Terminy liczą się tak, jakby ten tydzień właśnie się kończył. Dzięki temu udział w obradach niczego nie przyspiesza
  s.tydzien += 1;
  try {
    if (klucz === 'wotum') return wotumZaufania(w, s);
    if (klucz === 'absolutorium') return glosujAbsolutorium(w, s);
    const d = drukId(s, Number(klucz.slice(5)));
    const ile = d.glosowania.length;
    krokNaZywo(w, s, d, { druk: (x) => sprawaGlosowania(w, s, x) });
    s.sprawy = s.sprawy.filter((x) => !(x.typ === 'glosowanie' && x.dane['druk'] === d.id && x.termin < d.termin));
    const g = d.glosowania.slice(ile).at(-1);
    return { ok: true, opis: g ? `${g.przyjete ? 'Przyjęte' : 'Odrzucone'}: ${wynikTekst(g)}.` : 'Prace trwają dalej.' };
  } finally { s.tydzien -= 1; }
}

const powody = (o: Stanowisko) => o.powody.slice(0, 4).map((p) => ({ tekst: p.tekst, za: p.sila > 0 }));
/** Wszystko, co widać na sali przed głosowaniem: stanowiska, zapowiedź wyniku i głosy w debacie. */
export function widokPosiedzenia(w: Swiat, s: StanGry) {
  const ja = s.gracz;
  return porzadekObradTygodnia(w, s).map((p) => {
    const m = mandaty(s, p.izba);
    const kluby = Object.keys(m).filter((x) => x !== w.t.kraj.zbiorcza && m[x]).sort((a, b) => m[b]! - m[a]! || (a < b ? -1 : 1));
    let klub: (id: string) => Stanowisko;
    let prognoza: { za: number; przeciw: number; wstrzymuje: number; potrzeba: number };
    let wymog: string;
    const d = p.druk === null ? undefined : drukId(s, p.druk);
    if (d) {
      const wiekszosc = p.komisja ? { typ: 'zwykla' as const } : wymaganaWiekszosc(w, s, d, p.izba);
      klub = (id) => stanowisko(w, s, d, id);
      prognoza = p.komisja ? prognozaKomisji(w, s, d, 0) : prognozaDruku(w, s, d, p.izba);
      wymog = opisWiekszosci(wiekszosc);
    } else if (p.rodzaj === 'wotum') {
      const sklad = zebranySklad(s);
      const wiekszosc = w.ustroj<Wiekszosc>(s, s.rzad.proces!.krok === 3 ? 'glosowania.zaufanieOstatnie' : 'glosowania.zaufanie');
      const moje = s.parlament.stanowiska['rzad'];
      klub = (id) => wobecRzadu(w, s, sklad, id, moje ? { [ja]: moje } : {});
      prognoza = prognozaRzadu(w, s, sklad, wiekszosc);
      wymog = opisWiekszosci(wiekszosc);
    } else {
      const g = absolutorium(w, s);
      klub = g.klub;
      prognoza = prognozaGlosowania(w, s, g);
      wymog = opisWiekszosci(g.wiekszosc);
    }
    const stanowiska = kluby.map((id) => { const o = klub(id); return { partia: id, ile: m[id]!, glos: o.glos, umowa: !!d?.umowy[id], niepewny: Math.abs(o.wynik) < 0.5, powody: powody(o), rozmowa: !!d && id !== ja && !d.rozmowy.includes(id) }; });
    return {
      ...p, wymog, prognoza, stanowiska, komisjaNazwa: p.komisja ? znajdz(w.t.komisje, p.komisja, 'komisja').nazwa : null, kto: d?.kto ?? s.rzad.proces?.kandydat ?? null, budzet: d?.budzet ?? null,
      debata: glosyKlubow(w, s, stanowiska, `${p.klucz}/${p.faza}`), mowy: s.mowy.filter((x) => x.okazja === 'debata' && x.tydzien === s.tydzien && x.temat === p.tytul.replace(/\.$/, '')),
      stanowiskoKlucz: d ? String(d.id) : p.rodzaj === 'wotum' ? 'rzad' : 'absolutorium', moje: s.parlament.stanowiska[d ? d.id : p.rodzaj === 'wotum' ? 'rzad' : 'absolutorium'] ?? null,
      mowa: d ? przeszkodaMowy(w, s, ja, 'debata', d.id) : 'W tej debacie głos zabiera szef rządu.', nasz: d?.kto === ja, expose: p.rodzaj === 'wotum' ? s.rzad.proces!.expose ?? null : null, tworze: p.rodzaj === 'wotum' && s.rzad.proces!.kandydat === ja,
    };
  });
}
export type WidokPosiedzenia = ReturnType<typeof widokPosiedzenia>;

// ---------- Budżet ----------

const opisBudzetu = (d: Budzet['deficyt']): string => NAZWA_DEFICYTU[d]!;
/** Rada składa projekt w pierwszej izbie. Prawo do tego ma tylko rząd. */
export function zlozBudzet(w: Swiat, s: StanGry, b: Omit<Budzet, 'przedlozony' | 'rok'> & { rok?: number }): Odpowiedz {
  const szef = szefRzadu(s);
  if (!szef || s.rzad.ustepuje) return { ok: false, powod: 'Projekt budżetu składa tylko urzędujący rząd.' };
  const rok = b.rok ?? rokBudzetuDoZlozenia(w, s);
  if (rok === null) return { ok: false, powod: 'Budżet na najbliższy rok jest już w parlamencie albo na projekt jest za wcześnie.' };
  const blad = bladBudzetu(w, b);
  if (blad) return { ok: false, powod: blad };
  const los = strumien(s.ziarno, `budzet/${rok}/${s.tydzien}`);
  // Projekt złożony po terminie parlament rozpatruje szybciej
  const praca = straconeProby(s, rok) ? 1 : s.data.slice(5) < '10-10' && s.data.slice(5) > '08-31' ? 9 : 4;
  const d: Druk = {
    id: ++s.parlament.numerDruku, rodzaj: 'budzet', budzet: { rok, deficyt: b.deficyt, wiecej: [...b.wiecej], mniej: [...b.mniej], ...(b.suwaki ? { suwaki: { ...b.suwaki } } : {}), przedlozony: s.data }, tresc: [], nazwa: `Ustawa budżetowa na ${rok} r.`, skala: 1, kto: szef, tryb: 'rzadowy',
    etap: 'komisja', od: s.tydzien, termin: naPosiedzenie(s, s.tydzien + praca + los.calkowita(2)), data: s.data, umowy: {}, rozmowy: [], glosowania: [], wnioski: [], przebieg: [],
  };
  krokDruku(s, d, 'zlozony', `Rząd składa projekt: budżet ${opisBudzetu(b.deficyt)}`);
  s.parlament.druki.push(d);
  skutekZlozenia(w, s, d.budzet!);
  const nazwy = (l: readonly string[]): string => l.map((p) => znajdz(w.t.problemy, p, 'problem').nazwa.toLowerCase()).join(', ');
  zapisz(s, 'rzad', `Rząd składa projekt budżetu na ${rok} r. Budżet ${opisBudzetu(b.deficyt)}.${b.wiecej.length ? ` Więcej pieniędzy: ${nazwy(b.wiecej)}.` : ''}${b.mniej.length ? ` Mniej: ${nazwy(b.mniej)}.` : ''}`, szef, true);
  return { ok: true, opis: `Projekt ma numer ${d.id}. Najpierw zajmie się nim komisja finansów.` };
}
/** Rok, na który rząd powinien teraz złożyć projekt, albo null. */
function rokBudzetuDoZlozenia(w: Swiat, s: StanGry): number | null {
  if (faza(s) === 'po' || s.rzad.ustepuje || !szefRzadu(s)) return null;
  const rok = rokGry(s);
  if (!drukBudzetu(s, rok) && Number(s.data.slice(5, 7)) < 9) return rok;
  const [m] = w.ustroj<[number, number]>(s, 'terminy.budzetPrzedlozenie');
  return Number(s.data.slice(5, 7)) >= m && !drukBudzetu(s, rok + 1) ? rok + 1 : null;
}
/** Budżet, sprawozdanie i absolutorium w rocznym rytmie konstytucji. */
export function tydzienBudzetu(w: Swiat, s: StanGry): void {
  const rok = rokGry(s);
  const nowyRok = rokGry({ data: dodajDni(s.data, -7) }) < rok;
  if (nowyRok) {
    if (!s.rzad.ustepuje) s.rzad.wykonawcy = { rok: rok - 1, partie: Object.keys(s.rzad.udzial).sort((a, b) => s.rzad.udzial[b]! - s.rzad.udzial[a]!) }; else s.rzad.wykonawcy = null;
    const d = drukBudzetu(s, rok);
    if (d && d.etap !== 'obowiazuje') zapisz(s, 'rzad', `Rok ${rok} zaczyna się bez ustawy budżetowej. Rząd gospodaruje na podstawie projektu.`, d.kto, true);
  }
  if (faza(s) === 'po') return;
  const cel = rokBudzetuDoZlozenia(w, s);
  // Po odrzuconym projekcie nie ma na co czekać: rząd od razu szykuje następny
  if (cel !== null && (s.tydzien - s.rzad.od >= 2 || straconeProby(s, cel))) {
    const szef = szefRzadu(s);
    const sklad = Object.keys(s.rzad.udzial).sort((a, b) => s.rzad.udzial[b]! - s.rzad.udzial[a]! || (a < b ? -1 : 1));
    const [m, dzien] = w.ustroj<[number, number]>(s, 'terminy.budzetPrzedlozenie');
    const ostatni = `${cel - 1}-${String(m).padStart(2, '0')}-${String(dzien).padStart(2, '0')}`;
    const proba = straconeProby(s, cel) + 1;
    const prob = w.ustroj<number>(s, 'ustroj.budzetProby');
    const spozniony = proba > 1 || dodajDni(s.data, 7) > ostatni;
    const klucz = `budzet/${cel}/${s.parlament.druki.filter((d) => d.budzet?.rok === cel).length}/${s.rzad.od}`;
    if (szef === s.gracz && s.parlament.wnioski[klucz] === undefined) {
      s.parlament.wnioski[klucz] = s.tydzien;
      const termin = spozniony ? s.tydzien + 2 : s.tydzien + Math.max(1, Math.floor((Date.parse(ostatni) - Date.parse(s.data)) / 604_800_000));
      dodajSprawe(s, {
        klucz, typ: 'budzet', tytul: proba > 1 ? `Budżet na ${cel} r.: próba ${proba} z ${prob}` : `Budżet na ${cel} r.`, termin, domyslna: String(propozycjaBudzetu(w, s, cel, sklad).deficyt), dane: { rok: cel },
        tekst: `${proba > 1 ? `${izbaPl(w, 0).m} odrzuca poprzedni projekt. ${proba >= prob ? 'To ostatnia próba: jeśli i ten projekt przepadnie, rząd zostanie rozwiązany i odbędą się wybory. ' : ''}` : ''}Minister finansów przynosi trzy wersje projektu. Trzeba go złożyć ${spozniony ? 'jak najszybciej' : `najpóźniej ${ostatni}`}. Bez budżetu w cztery miesiące ${w.t.kraj.ustroj.glowa} może skrócić kadencję.`,
        opcje: [...([-1, 0, 1] as const).map((d) => { const b = propozycjaBudzetu(w, s, cel, sklad, d); const n = (l: readonly string[]): string => l.map((p) => znajdz(w.t.problemy, p, 'problem').nazwa.toLowerCase()).join(', '); return opcjaSprawy(String(d), { '-1': 'Oszczędny', 0: 'Zrównoważony', 1: 'Rozwojowy' }[String(d) as '0']!, `Więcej: ${n(b.wiecej) || 'nic'}. Mniej: ${n(b.mniej) || 'nic'}. ${d > 0 ? 'Dług rośnie szybciej.' : d < 0 ? 'Dług hamuje.' : ''}`); }), opcjaSprawy('sam', 'Sam ułożę priorytety', 'Otwiera się zakładka „Budżet” na ekranie rządu. Jeśli nie zdążysz, projekt złoży minister.')],
      });
    } else if (!s.sprawy.some((x) => x.klucz === klucz) && (szef === s.gracz ? s.tydzien - s.parlament.wnioski[klucz]! >= (spozniony ? 2 : 1) && spozniony : spozniony)) zlozBudzet(w, s, propozycjaBudzetu(w, s, cel, sklad));
  }
  // Cztery miesiące bez budżetu na biurku: głowa państwa waży, czy opłacają się wcześniejsze wybory
  const d = s.parlament.druki.findLast((x) => x.budzet && !x.budzet.poTerminie && ['komisja', 'czytanie', 'druga', 'ponownie'].includes(x.etap));
  if (d?.budzet && faza(s) === 'przed' && s.data > dodajMiesiace(d.budzet.przedlozony, w.ustroj<number>(s, 'terminy.budzetMiesiace'))) {
    d.budzet.poTerminie = true;
    const g = s.glowa.partia;
    const m = mandaty(s, 0);
    const zysk = (srednia(w, s)[g] ?? 0) - (m[g] ?? 0) / Math.max(1, Object.values(m).reduce((a, b) => a + b, 0));
    if (!s.rzad.udzial[g] && zysk > 0.015) skrocKadencje(w, s, `Mijają cztery miesiące bez budżetu. ${w.t.kraj.ustroj.glowa} skraca kadencję.`);
    else zapisz(s, 'rzad', `Mijają cztery miesiące od złożenia budżetu, a ustawy wciąż nie ma. ${w.t.kraj.ustroj.glowa} nie skraca jednak kadencji.`, d.kto, true);
  }
  const a = s.rzad.wykonawcy;
  if (a && a.rok === rok - 1 && !s.parlament.absolutorium && s.data.slice(5) > `${String(w.ustroj<number>(s, 'terminy.sprawozdanie') + 1).padStart(2, '0')}-20`) {
    s.parlament.absolutorium = { rok: a.rok, termin: naPosiedzenie(s, s.tydzien + 3), partie: a.partie };
    s.rzad.wykonawcy = null;
    zapisz(s, 'parlament', `Do ${izbaPl(w, 0).d} trafia sprawozdanie z wykonania budżetu za ${a.rok} r. Opinię przygotowuje kontrola państwowa.`, a.partie[0]);
  }
  if (s.parlament.absolutorium && s.parlament.absolutorium.termin <= s.tydzien) glosujAbsolutorium(w, s);
}
/** Dane do ułożenia własnego projektu. */
export function widokBudzetu(w: Swiat, s: StanGry) {
  const sklad = Object.keys(s.rzad.udzial).sort((a, b) => s.rzad.udzial[b]! - s.rzad.udzial[a]! || (a < b ? -1 : 1));
  const rok = rokBudzetuDoZlozenia(w, s);
  const druki = s.parlament.druki.filter((d) => d.budzet).map((d) => ({ id: d.id, ...d.budzet!, etap: d.etap, kto: d.kto, nazwaDeficytu: opisBudzetu(d.budzet!.deficyt) })).reverse();
  return { rok, proby: { stracone: rok === null ? 0 : straconeProby(s, rok), limit: w.ustroj<number>(s, 'ustroj.budzetProby') }, moge: rok !== null && szefRzadu(s) === s.gracz, propozycja: rok !== null ? propozycjaBudzetu(w, s, rok, sklad) : null, druki, dlug: Math.round(10 * s.spoleczenstwo.makro['dlug']!) / 10, deficyt: Math.round(10 * s.spoleczenstwo.makro['deficyt']!) / 10 };
}
export const ocenaBudzetu = (w: Swiat, s: StanGry, b: Omit<Budzet, 'przedlozony'>) => {
  const blad = bladBudzetu(w, b);
  const klub = (id: string): Stanowisko => ocenaDruku(w, s, { rodzaj: 'budzet', budzet: { ...b, przedlozony: s.data }, tresc: [], skala: 1, kto: s.gracz, tryb: 'rzadowy' }, id);
  const szef = szefRzadu(s);
  return { blad, bilans: { suma: Object.values(b.suwaki ?? {}).reduce((a, x) => a + x, 0), limit: BILANS_BUDZETU[b.deficyt] ?? 0 }, reakcja: reakcjaBudzetu(w, s, b), prognoza: blad ? null : prognozaGlosowania(w, s, { izba: 0, wiekszosc: { typ: 'zwykla' }, klub, rzad: szef ? klub(szef) : NEUTRALNE }), kluby: blad ? [] : Object.keys(mandaty(s, 0)).filter((x) => x !== w.t.kraj.zbiorcza).map((id) => { const o = klub(id); return { partia: id, glos: o.glos, powody: powody(o) }; }) };
};
/** Budżet z dnia startu: projekt poprzednich miesięcy, nad którym parlament właśnie pracuje. */
export function budzetNaStart(w: Swiat, s: StanGry): void {
  const b = w.t.kraj.ustroj.budzetStart;
  const d: Druk = {
    id: ++s.parlament.numerDruku, rodzaj: 'budzet', budzet: { rok: b.rok, deficyt: b.deficyt, wiecej: [...b.wiecej], mniej: [...b.mniej], przedlozony: b.data }, tresc: [], nazwa: `Ustawa budżetowa na ${b.rok} r.`, skala: 1, kto: b.kto, tryb: 'rzadowy',
    etap: 'druga', od: -13, termin: 1, data: b.data, umowy: {}, rozmowy: [], glosowania: [], wnioski: [], przebieg: [{ data: b.data, krok: 'zlozony', tekst: 'Rząd składa projekt budżetu' }],
  };
  s.parlament.druki.push(d);
  s.rzad.wykonawcy = { rok: b.rok - 1, partie: Object.keys(s.rzad.udzial).sort((x, y) => s.rzad.udzial[y]! - s.rzad.udzial[x]!) };
}
