/** Dane ekranu Unii Europejskiej. */
import { funduszeWDochodach, potraceniaZaZwloke, wyplatyFunduszy, PODZIALY } from './fundusze.ts';
import { naUrzedzieLokalnym, osoba } from './osoby.ts';
import { grajace, nazwaOsoby, partia, znajdz, type AktUnii, type Glos, type StanGry, type Swiat } from './stan.ts';
import { srednia } from './sondazeGry.ts';
import {
  bezGrupy, chetneDelegacje, chetniDoListy, czegoChce, czyPrzechodzi, doGlosowaniaUE, glosKraju, glosPoslow, grupaPartiiPE, grupyPE, izolowana, KAMPANIE_PE, KOSZT_SPRAWOZDANIA, KOSZT_STANOWISKA, KOSZT_ZAPROSZENIA, KROKI_NARUSZENIA,
  MAKS_LOKOMOTYW, odlegloscGrupy, opiniaPanstwa, opiniaPartiiUE, policzPE, pozycjaGrupy, policzRade, poslowiePartii, praworzadnosc, przeszkodaGrupy, ROZMOWY_W_TYGODNIU, skladPE, stanWlasnej, szansaRozmowy, wGrze, wzorAktu, type ProgRady,
} from './unia.ts';
import { szefRzadu, wToku } from './ustawy.ts';

const zaokr = (x: number, n = 1): number => Math.round(x * 10 ** n) / 10 ** n;
function akt(w: Swiat, s: StanGry, a: AktUnii) {
  const t = wzorAktu(w, a);
  const kraj = w.t.unia.kraj;
  const w2 = wGrze(a);
  const pr = w2 ? policzRade(w, s, a) : a.rada;
  return {
    nr: a.nr, nazwa: t.nazwa, opis: t.opis, rodzaj: t.rodzaj, tryb: t.tryb, etap: a.etap, za: w2 ? a.termin - s.tydzien : null, od: a.data, skala: a.skala, wdrozenie: t.wdrozenie ?? null, fundusze: t.fundusze ?? 0,
    os: znajdz(w.t.osie, t.os, 'oś').nazwa, kierunek: t.kierunek, problem: znajdz(w.t.problemy, t.problem, 'problem').nazwa, sprawozdawca: a.sprawozdawca && a.sprawozdawca !== '-' ? partia(s, a.sprawozdawca).skrot : a.sprawozdawca ? 'poseł z innego kraju' : null,
    kraj: { glos: a.rada?.glosy[kraj] ?? glosKraju(w, s, a), nasze: a.stanowisko, powody: opiniaPanstwa(w, s, a, kraj).powody }, partia: zaokr(opiniaPartiiUE(w, s, a, s.gracz), 2), poslowie: { glos: poslowiePartii(s, s.gracz) ? a.pe?.nasi[s.gracz] ?? glosPoslow(w, s, a, s.gracz) : null, nasze: a.poslowie },
    prognoza: pr && { przyjete: pr.przyjete, za: pr.za, ludnosc: zaokr(pr.ludnosc), powod: pr.powod }, pe: a.pe, rada: a.rada, doGlosowania: doGlosowaniaUE(s).includes(a), peprognoza: a.etap === 'parlament' ? (({ za, przeciw, wstrzymalo, przyjete }) => ({ za, przeciw, wstrzymalo, przyjete }))(policzPE(w, s, a)) : null,
  };
}
export function widokUnii(w: Swiat, s: StanGry) {
  const { unia: u } = s;
  const t = w.t.unia;
  const szef = szefRzadu(s);
  const sklad = skladPE(w, s);
  const f = u.fundusze;
  const mlnPkb = t.fundusze.mld;
  return {
    kraj: t.kraj, kieruje: szef === s.gracz && !s.rzad.ustepuje, szef: szef ? partia(s, szef).skrot : null, progi: w.ustroj<ProgRady>(s, 'ue.wiekszosc'),
    akty: [...u.akty].filter(wGrze).sort((a, b) => a.termin - b.termin).map((a) => akt(w, s, a)), dawne: [...u.akty].filter((a) => !wGrze(a)).sort((a, b) => b.termin - a.termin).slice(0, 12).map((a) => akt(w, s, a)),
    rozmowy: { zostalo: ROZMOWY_W_TYGODNIU - u.rozmowy, razem: ROZMOWY_W_TYGODNIU }, obietnice: u.obietnice.map((o) => ({ kraj: u.panstwa[o.kraj]!.nazwa, glos: o.glos, akt: wzorAktu(w, u.akty.find((a) => a.nr === o.nr)!).nazwa })),
    wdrozenia: u.wdrozenia.map((x) => { const p = znajdz(w.t.programy, x.program, 'program'); const d = wToku(s).find((y) => y.tresc.includes(x.program)); return { nr: x.nr, nazwa: znajdz(t.akty, x.akt, 'akt').nazwa, program: x.program, ustawa: p.nazwa, opis: p.opis, zostalo: x.termin - s.tydzien, krok: x.krok, etap: KROKI_NARUSZENIA[x.krok]!, kary: zaokr(x.kary), druk: d?.id ?? null }; }),
    fundusze: { rocznie: zaokr(mlnPkb * wyplatyFunduszy(s)), start: mlnPkb, poziom: zaokr(100 * wyplatyFunduszy(s)), zamrozone: Math.round(100 * f.zamrozone), potracone: zaokr(100 * potraceniaZaZwloke(s)), wDochodach: zaokr(100 * funduszeWDochodach(w, s), 2), indeks: zaokr(100 * s.samorzad.indeks), nowy: f.nowy === null ? null : Math.round(100 * f.nowy), uzgodnione: f.uzgodnione, podzial: f.podzial, podzialy: Object.entries(PODZIALY).map(([id, x]) => ({ id, ...x })), kary: zaokr(u.karyRazem), od: t.poczatekBudzetu },
    prawo: { wynik: Math.round(praworzadnosc(w, s)), prog: t.praworzadnosc.prog, odblokowanie: t.praworzadnosc.odblokowanie, glosowanieZa: u.warunkowosc === null || f.zamrozone ? null : u.warunkowosc - s.tydzien },
    deficyt: { trwa: u.deficyt.trwa, jest: zaokr(s.spoleczenstwo.makro['deficyt']!), prog: w.ustroj<number>(s, 'ue.deficyt') },
    panstwa: Object.entries(u.panstwa).map(([id, p]) => ({ id, nazwa: p.nazwa, ludnosc: p.ludnosc, grupa: p.grupa, wybory: id === t.kraj ? (s.wybory.data ?? s.parlament.koniec) : p.wybory, relacje: Math.round(p.relacje), europa: zaokr(p.pozycje[w.t.model.osie.indexOf('europa')]!), poslowie: id === t.kraj ? Object.values(u.nasi).reduce((a, x) => a + Object.values(x).reduce((q, n) => q + n, 0), 0) : Object.values(p.poslowie).reduce((a, n) => a + n, 0) })).sort((a, b) => b.ludnosc - a.ludnosc),
    pe: {
      grupy: grupyPE(w, s).map((g) => ({ id: g.id, nazwa: g.nazwa, skrot: g.skrot, kolor: g.kolor, opis: g.opis, /** Od lewej do prawej strony sali. */ miejsce: g.id === bezGrupy(w) ? 99 : pozycjaGrupy(w, s, g.id).reduce((a, b) => a + b, 0), mandaty: sklad[g.id] ?? 0, izolowana: g.id !== bezGrupy(w) && izolowana(w, s, g.id), europa: zaokr((g.id === 'wlasna' ? s.nastroje.pozycje[u.wlasna!.partia]! : t.pozycjeGrup[g.id]!)[w.t.model.osie.indexOf('europa')]!), odleglosc: zaokr(odlegloscGrupy(w, s, s.gracz, g.id), 2), przeszkoda: przeszkodaGrupy(w, s, s.gracz, g.id), nasi: Object.entries(u.nasi).filter(([, x]) => x[g.id]).map(([p, x]) => ({ partia: p, skrot: partia(s, p).skrot, kolor: partia(s, p).kolor, n: x[g.id]! })) })),
      razem: Object.values(sklad).reduce((a, b) => a + b, 0), koniec: u.koniec, moi: poslowiePartii(s, s.gracz), grupa: grupaPartiiPE(s, s.gracz), wplyw: Math.round(u.wplyw[s.gracz] ?? 0), koszty: { sprawozdanie: KOSZT_SPRAWOZDANIA, stanowisko: KOSZT_STANOWISKA, zaproszenie: KOSZT_ZAPROSZENIA },
      stanowiska: t.stanowiska.map((x) => ({ id: x.id, nazwa: x.nazwa, waga: x.waga, ile: x.ile, nasze: u.stanowiska.filter((y) => y.id === x.id).map((y) => ({ partia: y.partia, skrot: partia(s, y.partia).skrot })) })), podzial: u.podzial,
      wlasna: u.wlasna, warunki: stanWlasnej(w, s), delegacje: poslowiePartii(s, s.gracz) ? chetneDelegacje(w, s).filter((x) => x.szansa > 0.12 || x.zaproszona).slice(0, 24).map((x) => ({ ...x, grupa: znajdz(t.grupy, x.grupa, 'grupa').skrot, id: x.grupa, szansa: Math.round(100 * x.szansa) })) : [],
    },
    osoby: Object.entries(u.osoby).flatMap(([id, f2]) => { const x = osoba(s, id); return x ? [{ id, nazwa: nazwaOsoby(x.o), partia: x.partia, skrot: partia(s, x.partia).skrot, funkcja: f2, moja: x.partia === s.gracz }] : []; }),
    komisarz: { ...u.komisarz, skrot: partia(s, u.komisarz.partia).skrot, teka: znajdz(t.teki, u.komisarz.teka, 'teka').nazwa, nominacja: u.nominacja },
    szczyty: [...u.szczyty].reverse().map((x) => ({ ...x, temat: znajdz(t.szczyty, x.id, 'szczyt').temat, kto: partia(s, x.kto).skrot })), szczyt: u.szczyt && { temat: znajdz(t.szczyty, u.szczyt.id, 'szczyt').temat, runda: u.szczyt.runda, wynik: u.szczyt.wynik, przebieg: u.szczyt.przebieg },
    wybory: {
      data: u.dataWyborow, nastepne: u.koniec, kampania: u.kampania, kampanie: KAMPANIE_PE.map(({ nazwa, zl }) => ({ nazwa, zl })), wspolna: u.wspolna, chetni: u.dataWyborow ? chetniDoListy(w, s).map((p) => ({ id: p, nazwa: partia(s, p).nazwa })) : [], maks: MAKS_LOKOMOTYW, listy: u.listy.flatMap((id) => { const o = osoba(s, id)?.o; return o ? [{ id, nazwa: nazwaOsoby(o) }] : []; }),
      ludzie: u.dataWyborow ? s.osoby.filter((o) => o.partia === s.gracz && !naUrzedzieLokalnym(s, o.id) && !u.listy.includes(o.id)).sort((a, b) => b.cechy.medialnosc + b.cechy.charyzma - a.cechy.medialnosc - a.cechy.charyzma).slice(0, 40).map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), znana: Math.round((o.cechy.medialnosc + o.cechy.charyzma) / 2), funkcja: s.rzad.premier === o.id ? 'premier' : Object.values(s.rzad.ministrowie).includes(o.id) ? 'w rządzie' : o.izba === null ? '' : w.t.kraj.ustroj.izby[o.izba].czlonek })) : [],
      wynik: u.wynik && { ...u.wynik, frekwencja: zaokr(u.wynik.frekwencja), partie: Object.entries(u.wynik.partie).map(([p, x]) => ({ id: p, skrot: partia(s, p).skrot, kolor: partia(s, p).kolor, ...x, procent: zaokr(x.procent), sondaz: zaokr(x.sondaz) })).filter((x) => x.procent >= 0.3).sort((a, b) => b.procent - a.procent) },
      sondaze: grajace(w, s).map((p) => ({ id: p.id, skrot: p.skrot, sondaz: zaokr(100 * (srednia(w, s)[p.id] ?? 0)) })).sort((a, b) => b.sondaz - a.sondaz).slice(0, 8),
    },
  };
}
export type WidokUnii = ReturnType<typeof widokUnii>;
/** Projekt z głosami każdego państwa i z tym, co da się z nim wynegocjować. */
export function widokAktu(w: Swiat, s: StanGry, nr: number) {
  const a = s.unia.akty.find((x) => x.nr === nr);
  if (!a) return null;
  const cel = glosKraju(w, s, a);
  const trwa = wGrze(a);
  return {
    ...akt(w, s, a),
    panstwa: Object.entries(s.unia.panstwa).map(([id, p]) => {
      const o = opiniaPanstwa(w, s, a, id);
      const swoj = id === w.t.unia.kraj;
      const glos: Glos = a.rada?.glosy[id] ?? (swoj ? cel : o.glos);
      const chce = trwa && !swoj ? czegoChce(w, s, nr, id) : null;
      return { id, nazwa: p.nazwa, ludnosc: p.ludnosc, glos, pewny: Math.abs(o.wynik) > 0.6, powod: o.powody[0]!, umowa: !!a.umowy[id], relacje: Math.round(p.relacje), presja: trwa && !swoj ? Math.round(100 * szansaRozmowy(w, s, a, id, 'presja')) : null, wymiana: chce ? { szansa: Math.round(100 * szansaRozmowy(w, s, a, id, 'glos')), glos: chce.glos, akt: wzorAktu(w, s.unia.akty.find((x) => x.nr === chce.nr)!).nazwa } : null };
    }).sort((x, y) => y.ludnosc - x.ludnosc),
    jednomyslnie: wzorAktu(w, a).tryb === 'jednomyslnosc', bezNas: trwa ? czyPrzechodzi(w, s, wzorAktu(w, a).tryb, { ...policzRade(w, s, a).glosy, [w.t.unia.kraj]: 'wstrzymuje' }).przyjete : null,
  };
}
export type WidokAktu = NonNullable<ReturnType<typeof widokAktu>>;
