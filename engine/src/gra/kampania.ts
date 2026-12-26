/** Droga do wyborów i sam dzień głosowania: terminy, wspólne listy, pakty, rejestracja, wyniki, pieniądze po wyborach. */
import { policzPoparcie, type Model } from '../elektorat.ts';
import { skutkiLacznie, type Taktyka } from '../nastroje.ts';
import { dniWolneWOknie, dodajDni, niedziela, oknoPrzedterminowe, oknoZwykle } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { hareNiemeyer } from '../podzial.ts';
import { oddajGlosy } from '../prognoza.ts';
import { ordynacja, regula } from '../reguly.ts';
import { rejestrujListy, type Zgloszenie } from '../rejestracja.ts';
import { podzielWOkregach, wiekszosciowo, type Komitet } from '../wybory.ts';
import { liczbaRegulyPartii, type Odpowiedz } from './akcje.ts';
import { mandatyWLiscie, skrotListy } from './listy.ts';
import { zapiszWynik } from './wyniki.ts';
import { dniDoWyborow, udzialyPrawdziwe } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { NIE_STARTUJE, nastrojeZeStanu, roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, partia, wielkoscStruktur, zapisz, type KomitetWyborczy, type Partia, type StanGry, type Swiat, type WynikWyborow } from './stan.ts';

/** Zarządzenie wyborów: dzień wolny w oknie wynikającym z końca kadencji, ogłoszony nieco przed ostatecznym terminem. */
export function kalendarzWyborow(w: Swiat, s: StanGry): void {
  if (s.wybory.data) return;
  const wczesniej = s.wybory.przedterminowe ? oknoPrzedterminowe(w.ordynacjaList(s), s.data, s.parlament.koniec) : null;
  const okno = wczesniej ?? oknoZwykle(w.ordynacjaList(s), s.parlament.koniec);
  const los = strumien(s.ziarno, `kalendarz/wybory/${s.parlament.kadencja}`);
  if (wczesniej) {
    const dni = dniWolneWOknie(okno, w.t.dniWolne).filter(niedziela);
    s.wybory.data = dni.at(-1)!;
    zapisz(s, 'wybory', `Wybory przedterminowe odbędą się ${s.wybory.data}. Czasu na kampanię jest mało.`, undefined, true);
    return;
  }
  if (s.data < dodajDni(okno.zarzadzenieDo!, -21 + los.calkowita(14))) return;
  const dni = dniWolneWOknie(okno, w.t.dniWolne).filter(niedziela);
  s.wybory.data = dni[los.calkowita(dni.length)]!;
  zapisz(s, 'wybory', `Zarządzono wybory na ${s.wybory.data}. Rusza kampania.`, undefined, true);
}
/** Terminy kampanii; przy wyborach przedterminowych kalendarz się skraca. */
export const terminKampanii = (w: Swiat, s: StanGry, id: 'kampania.komitetDni' | 'kampania.listyDni'): number => Math.round(liczbaRegulyPartii(w, s, id) * (s.wybory.przedterminowe ? 0.6 : 1));
/** Ile dni zostało na zgłoszenie komitetów i wspólnych list. */
export const tydzienKoncaListy = (w: Swiat, s: StanGry): number => (s.wybory.data ? dniDoWyborow(s) - terminKampanii(w, s, 'kampania.komitetDni') : 999);

/** Zgoda gracza na wspólnych kandydatów w okręgach jednomandatowych. */
export function ustawPakt(s: StanGry, zgoda: boolean): Odpowiedz {
  if (s.wybory.komitety.length) return { ok: false, powod: 'Kandydaci są już zgłoszeni.' };
  s.wybory.pakt = zgoda;
  return { ok: true, opis: zgoda ? 'Partia jest gotowa na wspólnych kandydatów.' : 'Partia wystawi własnych kandydatów wszędzie, gdzie zdoła.' };
}
export const komitety = (w: Swiat, s: StanGry): KomitetWyborczy[] => {
  const zajete = new Set(s.porozumienia.parlament.flatMap((k) => k.czlonkowie));
  return [
    ...s.porozumienia.parlament.map((k): KomitetWyborczy => ({ id: k.forma === 'lista' ? k.gospodarz : `koalicja-${k.gospodarz}`, nazwa: k.nazwa, skrot: skrotListy(s, k), rodzaj: k.forma === 'lista' ? 'komitet' : 'koalicja', czlonkowie: k.czlonkowie, kolor: partia(s, k.gospodarz).kolor })),
    ...s.partie.filter((p) => !zajete.has(p.id) && p.wycofana === undefined).map((p): KomitetWyborczy => ({ id: p.id, nazwa: p.nazwa, skrot: p.skrot, rodzaj: 'komitet', czlonkowie: [p.id], kolor: p.kolor })),
  ].filter((k) => k.id !== w.t.kraj.zbiorcza || s.partie.some((p) => p.id === k.id));
};

/** Lista kandydatów w okręgu: ilu ludzi partia jest w stanie wystawić. */
export function zgloszenia(w: Swiat, s: StanGry, czlonkowie: readonly Partia[]): Zgloszenie[] {
  const { kandydaciBaza, kandydaciStruktury } = w.t.parametry;
  const { minUdzialPlci } = w.ordynacjaList(s).lista;
  const ludzi = czlonkowie.reduce((a, p) => a + kandydaciBaza + kandydaciStruktury * wielkoscStruktur(p) + p.czlonkowie / 12, 0);
  const wszystkie = [...w.okregi(s).values()].reduce((a, b) => a + b, 0);
  return [...w.okregi(s)].map(([okreg, mandaty]) => {
    const chetni = Math.min(2 * mandaty, Math.floor((ludzi * mandaty) / wszystkie));
    // Przy pełnym parytecie lista musi mieć parzystą długość
    const n = minUdzialPlci >= 50 ? chetni - (chetni % 2) : chetni;
    const kobiety = Math.ceil(n * Math.max(0.42, minUdzialPlci / 100));
    return { okreg, podpisy: Math.max(...czlonkowie.map((p) => p.podpisy[okreg] ?? 0)), kobiety, mezczyzni: n - kobiety };
  });
}

/** Termin zgłoszenia list: komitety bez dostatecznej liczby podpisów lub kandydatów odpadają. */
export function rejestracjaList(w: Swiat, s: StanGry): void {
  if (!s.wybory.data || s.wybory.komitety.length || dniDoWyborow(s) > terminKampanii(w, s, 'kampania.listyDni')) return;
  const o = w.ordynacjaList(s);
  for (const k of komitety(w, s)) {
    const czlonkowie = k.czlonkowie.map((id) => partia(s, id));
    const odmowy = k.id === w.t.kraj.zbiorcza ? [] : [...rejestrujListy(o, w.okregi(s), zgloszenia(w, s, czlonkowie)).values()].filter((x) => x.length);
    if (czlonkowie.some((p) => !p.zarejestrowana) || odmowy.length > w.okregi(s).size / 2) {
      s.wybory.niezarejestrowane.push(...k.czlonkowie);
      zapisz(s, 'wybory', `${k.nazwa} nie zarejestruje list: ${czlonkowie.some((p) => !p.zarejestrowana) ? 'partia nie zdążyła z rejestracją' : 'zabrakło podpisów lub kandydatów'}.`, k.czlonkowie[0], true);
    } else s.wybory.komitety.push(k);
  }
  s.wybory.bloki = bloki(w, s);
  const wspolne = s.wybory.bloki.filter((b) => b.length > 1).map((b) => b.map((x) => partia(s, x).skrot).join(', '));
  zapisz(s, 'wybory', `Listy zarejestrowane. Startuje ${s.wybory.komitety.length} komitetów.${wspolne.length ? ` Wspólni kandydaci w okręgach jednomandatowych: ${wspolne.join('; ')}.` : ''}`, undefined, true);
}

/** Partie, które nie wystawiają kandydatów przeciw sobie w okręgach jednomandatowych. */
export function bloki(w: Swiat, s: StanGry): string[][] {
  const sr = srednia(w, s);
  const wolne = grajace(w, s).filter((p) => p.zarejestrowana && !s.wybory.niezarejestrowane.includes(p.id)).sort((a, b) => (sr[b.id] ?? 0) - (sr[a.id] ?? 0) || (a.id < b.id ? -1 : 1));
  const wynik: string[][] = [];
  const razem = (a: string, b: string): boolean => s.porozumienia.parlament.some((k) => k.czlonkowie.includes(a) && k.czlonkowie.includes(b));
  while (wolne.length) {
    const a = wolne.shift()!;
    const blok = [a.id];
    for (const b of [...wolne]) {
      const chca = roznicaPogladow(w, s, a.id, b.id) < 1.7 && (a.relacje[b.id] ?? 0) >= 8 && (b.relacje[a.id] ?? 0) >= 8;
      const odmowaGracza = !s.wybory.pakt && [a.id, b.id].includes(s.gracz);
      if (razem(a.id, b.id) || (chca && !odmowaGracza)) { blok.push(b.id); wolne.splice(wolne.indexOf(b), 1); }
    }
    wynik.push(blok);
  }
  return wynik;
}

function taktyka(w: Swiat, s: StanGry): Taktyka {
  const { prog } = w.ordynacjaList(s);
  const sr = srednia(w, s);
  const sondaze: Record<string, number> = {};
  const progi: Record<string, number> = {};
  for (const k of s.wybory.komitety) {
    const razem = k.czlonkowie.reduce((a, id) => a + (sr[id] ?? 0), 0);
    for (const id of k.czlonkowie) { sondaze[id] = razem; progi[id] = (k.rodzaj === 'koalicja' ? prog.koalicja : prog.komitet) / 100; }
  }
  return { sondaze, progi, tygodniDoWyborow: Math.max(0, dniDoWyborow(s) / 7) };
}

/** Nastroje w kampanii: część wyborców nie chce zmarnować głosu, a na niezarejestrowane partie nie można głosować. */
export function nastrojeWyborcze(w: Swiat, s: StanGry): { n: ReturnType<typeof nastrojeZeStanu>; t: Taktyka | undefined } {
  const n = nastrojeZeStanu(w, s);
  if (!s.wybory.komitety.length) return { n, t: undefined };
  return { t: taktyka(w, s), n: { ...n, dodatki: [...n.dodatki!, ...s.wybory.niezarejestrowane.map((id) => ({ przyczyna: 'wydarzenie' as const, partia: id, sila: NIE_STARTUJE }))] } };
}

function okregiJednomandatowe(w: Swiat, s: StanGry, m: Model): WynikWyborow['jednomandatowe'] {
  const { n, t } = nastrojeWyborcze(w, s);
  const skutki = skutkiLacznie(m, n, t);
  const baza = policzPoparcie(m, skutki, w.t.kraj.listy).glosy;
  const czesci = w.t.swiat.podzieloneJednostki;
  // okręg -> [jednostka, część]
  const sklad = new Map<string, { d: number; czesc?: Record<string, number> }[]>();
  const dodaj = (numer: string, x: { d: number; czesc?: Record<string, number> }): void => { const o = w.okregJednomandatowy(s, numer); const l = sklad.get(o); if (l) l.push(x); else sklad.set(o, [x]); };
  m.dane.jednostki.forEach((j, d) => {
    if (czesci[j.id]) for (const [o, c] of Object.entries(czesci[j.id]!)) dodaj(o, { d, czesc: c });
    else dodaj(w.t.swiat.okregJednomandatowy[j.id]!, { d });
  });
  const okregi = [...sklad.keys()].sort((a, b) => Number(a) - Number(b));
  const udzial = (o: string, p: string): number => {
    const i = m.indeks.get(p)!;
    let [moje, razem] = [0, 0];
    for (const { d, czesc } of sklad.get(o)!) for (let q = 0; q < m.P; q++) { const g = baza[d * m.P + q]! * (czesc?.['udzial'] ?? 1); razem += g; if (q === i) moje += g * Math.exp(czesc?.[p] ?? 0); }
    return moje / razem;
  };
  const kraj = srednia(w, s);
  // Każdy blok dzieli okręgi między swoje partie proporcjonalnie do sondaży i daje je tam, gdzie są najsilniejsze względem siebie
  const kandydat = new Map<string, Map<string, string>>(okregi.map((o) => [o, new Map()]));
  s.wybory.bloki.forEach((b, i) => {
    const blok = b.filter((id) => partia(s, id).czlonkowie > 0);
    const przydzial = hareNiemeyer(blok.map((id) => ({ id, glosy: Math.max(1, Math.round((kraj[id] ?? 0) * 1e6)) })), okregi.length, { los: strumien(s.ziarno, `okregi/blok/${i}`), protokol: [] });
    const wolne = new Map([...przydzial]);
    const pary = okregi.flatMap((o) => blok.map((id) => [udzial(o, id) / Math.max(kraj[id] ?? 0, 0.005), o, id] as const)).sort((x, y) => y[0] - x[0]);
    const zajete = new Set<string>();
    for (const [, o, id] of pary) {
      if (zajete.has(o) || !wolne.get(id)) continue;
      // Bez choćby szczątkowych struktur nie ma kto zebrać podpisów pod kandydatem
      if (blok.length === 1 && wielkoscStruktur(partia(s, id)) < 6) continue;
      zajete.add(o); wolne.set(id, wolne.get(id)! - 1);
      kandydat.get(o)!.set(`${i}`, id);
    }
  });
  const los = strumien(s.ziarno, `wybory/jednomandatowe/${s.wybory.data}`);
  return okregi.map((o) => {
    const kandydaci = kandydat.get(o)!;
    const start = new Set(kandydaci.values());
    const e = { ...skutki, teren: Float64Array.from(skutki.teren) };
    const jednostki = sklad.get(o)!;
    for (const { d, czesc } of jednostki) for (const id of m.partie) {
      const k = d * m.P + m.indeks.get(id)!;
      if (!start.has(id)) { e.teren[k] = NIE_STARTUJE; continue; }
      const blok = s.wybory.bloki.find((b) => b.includes(id))!;
      const g = (x: string): number => baza[d * m.P + m.indeks.get(x)!]!;
      e.teren[k]! += (czesc?.[id] ?? 0) + w.t.parametry.glosyPaktu * Math.log(blok.reduce((a, x) => a + g(x), 0) / Math.max(1, g(id)));
    }
    const wynik = policzWybrane(m, e, w.t.kraj.listy, jednostki.map((x) => x.d));
    const glosy = [...start].map((id) => {
      const i = m.indeks.get(id)!;
      // Osobowość kandydata i lokalne sprawy: odchylenie ok. 12% wyniku
      return { id, glosy: Math.round(jednostki.reduce((a, x, j) => a + wynik[j * m.P + i]! * (x.czesc?.['udzial'] ?? 1), 0) * Math.exp(0.12 * normalna(strumien(s.ziarno, `wybory/kandydat/${s.wybory.data}/${o}/${id}`)))) };
    });
    const z = wiekszosciowo(glosy, { los, protokol: [] }, 0, `okręg ${o}`);
    const zwyciezca = z.wybrany ?? glosy[0]!.id;
    return { okreg: o, zwyciezca, blok: s.wybory.bloki.find((b) => b.includes(zwyciezca))!.join('+'), procent: (100 * glosy.find((x) => x.id === zwyciezca)!.glosy) / glosy.reduce((a, x) => a + x.glosy, 0) };
  });
}
/** Poparcie tylko w wybranych jednostkach: okręgi liczymy osobno, a pełny model dla każdego byłby niepotrzebnie drogi. */
function policzWybrane(m: Model, e: Parameters<typeof policzPoparcie>[1], rodzaj: string, jednostki: readonly number[]): Float64Array {
  const wez = <T>(x: readonly T[]): T[] => jednostki.map((d) => x[d]!);
  const kawalek = (x: Float64Array, szer: number): Float64Array => Float64Array.from(jednostki.flatMap((d) => [...x.subarray(d * szer, (d + 1) * szer)]));
  const maly: Model = {
    ...m, D: jednostki.length, p0: kawalek(m.p0, m.C * m.dane.partie.length), klasy: kawalek(m.klasy, m.C * m.K),
    dane: {
      ...m.dane, jednostki: wez(m.dane.jednostki), uprawnieni: wez(m.dane.uprawnieni), sklad: wez(m.dane.sklad), lokalny: wez(m.dane.lokalny),
      frekwencja: { ...Object.fromEntries(Object.entries(m.dane.frekwencja).map(([k, x]) => [k, k === 'komorka' ? x : wez(x)])), komorka: m.dane.frekwencja.komorka },
      odchylkiRodzaju: Object.fromEntries(Object.entries(m.dane.odchylkiRodzaju).map(([k, x]) => [k, wez(x)])),
    },
  };
  return policzPoparcie(maly, { ...e, teren: kawalek(e.teren, m.P), mobilizacja: kawalek(e.mobilizacja, m.P) }, rodzaj).glosy;
}

/** Subwencja roczna za wynik w wyborach: stawka za głos maleje w kolejnych przedziałach poparcia. */
export function subwencjaRoczna(w: Swiat, s: StanGry, glosy: number, glosyWazne: number, rodzaj: 'komitet' | 'koalicja'): number {
  const od = regula(w.t.regulyPartii, 'finanse.subwencjaOd', s.data).wartosc as Record<string, number>;
  const stawki = regula(w.t.regulyPartii, 'finanse.subwencjaStawki', s.data).wartosc as [number, number][];
  if (glosy * 100 < od[rodzaj]! * glosyWazne) return 0;
  let [dol, razem] = [0, 0];
  for (const [gora, zl] of stawki) {
    const [a, b] = [(dol / 100) * glosyWazne, (gora / 100) * glosyWazne];
    razem += zl * Math.max(0, Math.min(glosy, b) - a);
    dol = gora;
  }
  return Math.round(razem);
}

export function dzienWyborow(w: Swiat, s: StanGry): void {
  const m = w.model(s);
  const { n, t } = nastrojeWyborcze(w, s);
  const poparcie = policzPoparcie(m, skutkiLacznie(m, n, t), w.t.kraj.listy);
  const glosyPartii = oddajGlosy(m, poparcie, w.pole, s.ziarno, `kraj/${s.wybory.data}`);
  const listy = s.wybory.komitety;
  const glosy = m.dane.jednostki.map((_, d) => listy.map((k) => k.czlonkowie.reduce((a, id) => a + glosyPartii[d * m.P + m.indeks.get(id)!]!, 0)));
  const okregi = [...w.okregi(s)].map(([id, mandaty]) => ({
    id, mandaty, listy: listy.map((k, i) => ({ id: k.id, glosy: m.dane.jednostki.reduce((a, j, d) => a + (j.okreg === id ? glosy[d]![i]! : 0), 0) })),
  }));
  const o = w.ordynacjaList(s);
  const wynik = podzielWOkregach(o, listy.map((k): Komitet => ({ id: k.id, rodzaj: k.rodzaj })), okregi, strumien(s.ziarno, `wybory/remisy/${s.wybory.data}`));
  const jednomandatowe = okregiJednomandatowe(w, s, m);

  const poKomitecie = new Map(wynik.komitety.map((k) => [k.id, k]));
  const suma = (id: string): number => { const i = m.indeks.get(id)!; let a = 0; for (let d = 0; d < m.D; d++) a += glosyPartii[d * m.P + i]!; return a; };
  const partie: WynikWyborow['partie'] = {};
  for (const k of listy) {
    const x = poKomitecie.get(k.id)!;
    const glosyCzlonkow = k.czlonkowie.map((id) => ({ id, glosy: Math.max(1, suma(id)) }));
    // Mandaty i subwencję wspólnej listy dzieli umowa stron
    const umowa = s.porozumienia.parlament.find((y) => y.czlonkowie.includes(k.czlonkowie[0]!));
    const podzial = mandatyWLiscie(w, umowa, k.czlonkowie, (id) => glosyCzlonkow.find((g) => g.id === id)!.glosy, x.mandaty, s.ziarno, `wybory/umowa/${s.wybory.data}/${k.id}`);
    const subwencja = subwencjaRoczna(w, s, x.glosy, wynik.glosyWazne, k.rodzaj);
    for (const g of glosyCzlonkow) partie[g.id] = {
      mandaty: podzial.get(g.id) ?? 0, drugaIzba: jednomandatowe.filter((j) => j.zwyciezca === g.id).length,
      subwencja: Math.round(subwencja * (umowa ? umowa.subwencja[g.id]! : 1)), zwrot: 0, procentSzacowany: (100 * g.glosy) / wynik.glosyWazne,
    };
  }
  const zMandatem = Object.entries(partie).filter(([, x]) => x.mandaty + x.drugaIzba > 0);
  const wydatki = zMandatem.reduce((a, [id]) => a + partia(s, id).wydatkiKampanii, 0);
  for (const [id, x] of zMandatem) x.zwrot = Math.round(Math.min(partia(s, id).wydatkiKampanii, (wydatki / liczbaRegulyPartii(w, s, 'finanse.zwrotDzielnik')) * (x.mandaty + x.drugaIzba)));

  const losExit = strumien(s.ziarno, `wybory/exit/${s.wybory.data}`);
  const surowy = wynik.komitety.map((k) => [k.id, Math.max(0.001, k.procent / 100 + 0.02 * Math.sqrt(k.procent / 100) * normalna(losExit))] as const);
  const razemExit = surowy.reduce((a, [, x]) => a + x, 0);
  const losCzas = strumien(s.ziarno, `wybory/kolejnosc/${s.wybory.data}`);
  const kolejnosc = m.dane.jednostki.map((_, d) => [Math.log(1 + m.dane.uprawnieni[d]!) + 0.45 * normalna(losCzas), d] as const).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
  const nastrojeDnia = udzialyPrawdziwe(w, s);
  const sondaz = srednia(w, s);
  s.wybory.wynik = {
    przed: Object.fromEntries(Object.keys(nastrojeDnia).map((id) => [id, { sondaz: 100 * (sondaz[id] ?? 0), nastroje: 100 * nastrojeDnia[id]! }])),
    data: s.wybory.data!, uprawnieni: Math.round(m.dane.uprawnieni.reduce((a, b) => a + b, 0)), glosyWazne: wynik.glosyWazne,
    komitety: wynik.komitety.map((k) => ({ id: k.id, glosy: k.glosy, procent: k.procent, prog: k.prog, mandaty: k.mandaty, dopuszczony: k.dopuszczony, drugaIzba: listy.find((l) => l.id === k.id)!.czlonkowie.reduce((a, id) => a + partie[id]!.drugaIzba, 0) })),
    exitPoll: Object.fromEntries(surowy.map(([id, x]) => [id, x / razemExit])), glosy, kolejnosc,
    okregi: Object.fromEntries([...wynik.okregi].map(([id, x]) => [id, Object.fromEntries(x)])), jednomandatowe, partie,
  };
  const okregOsoby = listy.map((k) => { const x = poKomitecie.get(k.id)!; return { id: k.id, nazwa: k.nazwa, skrot: k.skrot, czlonkowie: k.czlonkowie, forma: k.rodzaj === 'koalicja' ? 'koalicja' as const : k.czlonkowie.length > 1 ? 'lista' as const : 'komitet' as const, kolor: k.kolor, procent: x.procent, mandaty: x.mandaty, podzial: Object.fromEntries(k.czlonkowie.map((id) => [id, partie[id]!.mandaty])) }; });
  zapiszWynik(w, s, { rodzaj: 'parlament', tura: null, tytul: 'Wybory parlamentarne', data: s.wybory.data!, frekwencja: (100 * wynik.glosyWazne) / s.wybory.wynik.uprawnieni, listy: okregOsoby, zwyciezca: null, opis: '', jednostki: glosy, dodatkowe: [{ nazwa: ordynacja(w.reguly(s).wybory, w.t.kraj.jednomandatowe, s.data).nazwa, ile: Object.fromEntries(listy.map((k) => [k.id, k.czlonkowie.reduce((a, id) => a + partie[id]!.drugaIzba, 0)])) }] }, false);
  const nazwaCiala = (typ: string): string => ordynacja(w.reguly(s).wybory, typ, s.data).nazwa;
  const pierwszy = [...wynik.komitety].sort((a, b) => b.glosy - a.glosy)[0]!;
  zapisz(s, 'wybory', `Wyniki wyborów (${nazwaCiala(w.t.kraj.listy)}): wygrywa ${listy.find((k) => k.id === pierwszy.id)!.nazwa}, ${pierwszy.procent.toFixed(1).replace('.', ',')}% głosów i ${pierwszy.mandaty} mandatów.`, undefined, true);
}
