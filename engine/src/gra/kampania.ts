/** Droga do wyborów i sam dzień głosowania: terminy, wspólne listy, pakty, rejestracja, wyniki, pieniądze po wyborach. */
import { policzPoparcie, type Model } from '../elektorat.ts';
import { skutkiLacznie, dystrybuanta, type Taktyka } from '../nastroje.ts';
import { dniWolneWOknie, dodajDni, niedziela, oknoPrzedterminowe, oknoZwykle } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { hareNiemeyer } from '../podzial.ts';
import { oddajGlosy } from '../prognoza.ts';
import { ordynacja, regula } from '../reguly.ts';
import { rejestrujListy, type Zgloszenie } from '../rejestracja.ts';
import { podzielWOkregach, wiekszosciowo, type Komitet } from '../wybory.ts';
import { liczbaRegulyPartii, type Odpowiedz } from './akcje.ts';
import { dniDoWyborow, faza, udzialyPrawdziwe } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { NIE_STARTUJE, nastrojeZeStanu, roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, ogranicz, partia, wielkoscStruktur, zapisz, type KomitetWyborczy, type Partia, type StanGry, type Swiat, type WynikWyborow } from './stan.ts';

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

export interface Ocena { zgoda: boolean; wynik: number; powody: { tekst: string; za: boolean }[] }
/** Ocena wspólnej listy oczami partii `oczami`. Zna tylko sondaże, dlatego może się pomylić. */
export function ocenPropozycje(w: Swiat, s: StanGry, a: string, b: string, forma: 'koalicja' | 'lista', oczami: string): Ocena {
  const sr = srednia(w, s);
  const { prog } = w.ordynacjaList(s);
  const inny = oczami === a ? b : a;
  const [moje, jego] = [sr[oczami] ?? 0, sr[inny] ?? 0];
  const wejscie = (x: number, p: number): number => dystrybuanta(Math.log(Math.max(x, 1e-3) / p) / 0.2);
  const samodzielnie = wejscie(moje, prog.komitet / 100);
  const roznica = roznicaPogladow(w, s, a, b);
  const razem = (moje + jego) * (1 - 0.05 * roznica);
  const wspolnie = wejscie(razem, (forma === 'koalicja' ? prog.koalicja : prog.komitet) / 100);
  const relacja = partia(s, oczami).relacje[inny] ?? 0;
  const p = partia(s, inny).lider.cechy.negocjacje;
  const gosc = moje < jego && forma === 'lista';
  const powody: Ocena['powody'] = [];
  const dodaj = (x: number, tak: string, nie: string): number => { if (Math.abs(x) > 0.04) powody.push({ tekst: x > 0 ? tak : nie, za: x > 0 }); return x; };
  const wynik = dodaj(1.6 * (wspolnie - samodzielnie), 'Razem łatwiej przekroczyć próg', 'Samodzielnie szansa na próg jest większa')
    + dodaj(moje > 0 ? 0.6 * Math.min(0.5, jego / Math.max(moje, 0.01)) - 0.05 : 0, 'Partner wnosi sporo głosów', 'Partner wnosi za mało głosów')
    + dodaj(0.35 - 0.38 * roznica, 'Programy są podobne', 'Programy za bardzo się różnią')
    + dodaj(relacja / 120, 'Dobre relacje', 'Złe relacje')
    + dodaj((p - 55) / 200, 'Przekonujący rozmówca', 'Słaby rozmówca')
    + (gosc ? dodaj(-0.12, '', 'Utrata własnego szyldu') : 0);
  return { zgoda: wynik > 0.25, wynik, powody };
}

export function przeszkodaPorozumienia(w: Swiat, s: StanGry, a: string, b: string): string | null {
  const [x, y] = [partia(s, a), partia(s, b)];
  if (faza(s) === 'po') return 'Wybory już się odbyły.';
  if (a === b || y.wycofana !== undefined || b === w.t.kraj.zbiorcza) return 'Z tym ugrupowaniem nie da się rozmawiać.';
  if (!x.zarejestrowana || !y.zarejestrowana) return `${!x.zarejestrowana ? x.nazwa : y.nazwa} nie jest jeszcze zarejestrowaną partią.`;
  if (s.porozumienia.some((k) => k.czlonkowie.includes(a) && k.czlonkowie.includes(b))) return 'Macie już wspólną listę.';
  const [ka, kb] = [a, b].map((id) => s.porozumienia.find((k) => k.czlonkowie.includes(id)));
  if (ka && kb) return 'Partia może być tylko w jednym komitecie, a obie strony mają już swój.';
  if ((ka ?? kb)?.czlonkowie.length === 4) return 'Ta wspólna lista ma już czterech partnerów i więcej nie przyjmie.';
  if (tydzienKoncaListy(w, s) <= 0) return 'Minął termin zgłaszania komitetów.';
  return null;
}

export function podpisz(w: Swiat, s: StanGry, a: string, b: string, forma: 'koalicja' | 'lista'): void {
  const sr = srednia(w, s);
  const stare = s.porozumienia.find((k) => k.czlonkowie.includes(a) || k.czlonkowie.includes(b));
  const czlonkowie = [...new Set([...(stare?.czlonkowie ?? []), a, b])].sort((x, y) => (sr[y] ?? 0) - (sr[x] ?? 0) || (x < y ? -1 : 1));
  s.porozumienia = [...s.porozumienia.filter((k) => k !== stare), { forma, czlonkowie, gospodarz: czlonkowie[0]!, nazwa: forma === 'lista' ? partia(s, czlonkowie[0]!).nazwa : czlonkowie.map((x) => partia(s, x).skrot).join(' + ') }];
  s.oferty = s.oferty.filter((o) => !czlonkowie.includes(o.od));
  zapisz(s, 'partie', `${partia(s, a).nazwa} i ${partia(s, b).nazwa} ${forma === 'lista' ? 'wystartują z jednej listy partyjnej' : 'zawiązują koalicję wyborczą'}.`, a, true);
}

export function zaproponujListe(w: Swiat, s: StanGry, id: string, partner: string, forma: 'koalicja' | 'lista'): Odpowiedz & { powody?: Ocena['powody'] } {
  const nie = przeszkodaPorozumienia(w, s, id, partner);
  if (nie) return { ok: false, powod: nie };
  const p = partia(s, id);
  if (p.dni < 1) return { ok: false, powod: 'Negocjacje wymagają jednego dnia lidera.' };
  const klucz = `negocjacje/${partner}`;
  if (s.tydzien - (p.ostatnio[klucz] ?? -99) < 3) return { ok: false, powod: 'Odmówili niedawno. Wróć do rozmów za kilka tygodni.' };
  p.dni -= 1;
  const o = ocenPropozycje(w, s, id, partner, forma, partner);
  if (!o.zgoda) { p.ostatnio[klucz] = s.tydzien; return { ok: false, powod: `${partia(s, partner).nazwa} odmawia.`, powody: o.powody }; }
  podpisz(w, s, id, partner, forma);
  return { ok: true, opis: `${partia(s, partner).nazwa} się zgadza.`, powody: o.powody };
}
/** Odpowiedź gracza na propozycję innej partii. */
export function odpowiedzNaOferte(w: Swiat, s: StanGry, od: string, przyjmij: boolean): Odpowiedz {
  const o = s.oferty.find((x) => x.od === od);
  if (!o) return { ok: false, powod: 'Ta propozycja jest już nieaktualna.' };
  if (!przyjmij) {
    s.oferty = s.oferty.filter((x) => x !== o);
    const q = partia(s, od);
    q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - 5, -100, 100);
    return { ok: true, opis: `${q.nazwa} szuka partnera gdzie indziej.` };
  }
  const nie = przeszkodaPorozumienia(w, s, s.gracz, od);
  if (nie) return { ok: false, powod: nie };
  podpisz(w, s, s.gracz, od, o.forma);
  return { ok: true, opis: `Umowa podpisana: ${partia(s, od).nazwa}.` };
}
/** Zgoda gracza na wspólnych kandydatów w okręgach jednomandatowych. */
export function ustawPakt(s: StanGry, zgoda: boolean): Odpowiedz {
  if (s.wybory.komitety.length) return { ok: false, powod: 'Kandydaci są już zgłoszeni.' };
  s.wybory.pakt = zgoda;
  return { ok: true, opis: zgoda ? 'Partia jest gotowa na wspólnych kandydatów.' : 'Partia wystawi własnych kandydatów wszędzie, gdzie zdoła.' };
}
/** Wyjście ze wspólnej listy przed terminem zgłoszenia komitetów. */
export function zerwij(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const k = s.porozumienia.find((x) => x.czlonkowie.includes(id));
  if (!k) return { ok: false, powod: 'Nie macie wspólnej listy.' };
  if (tydzienKoncaListy(w, s) <= 0) return { ok: false, powod: 'Komitet jest już zgłoszony.' };
  const reszta = k.czlonkowie.filter((x) => x !== id);
  s.porozumienia = s.porozumienia.filter((x) => x !== k);
  if (reszta.length > 1) s.porozumienia.push({ ...k, czlonkowie: reszta, gospodarz: reszta[0]!, nazwa: k.forma === 'lista' ? partia(s, reszta[0]!).nazwa : reszta.map((x) => partia(s, x).skrot).join(' + ') });
  for (const x of reszta) { const q = partia(s, x); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) - 40, -100, 100); }
  const o = s.nastroje.oceny[id]!;
  s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [id]: { ...o, wiarygodnosc: o.wiarygodnosc - 5 } } };
  zapisz(s, 'partie', `${partia(s, id).nazwa} zrywa umowę o wspólnej liście.`, id, true);
  return { ok: true, opis: 'Umowa zerwana. Dotychczasowi partnerzy tego nie zapomną.' };
}

export const komitety = (w: Swiat, s: StanGry): KomitetWyborczy[] => {
  const zajete = new Set(s.porozumienia.flatMap((k) => k.czlonkowie));
  return [
    ...s.porozumienia.map((k): KomitetWyborczy => ({ id: k.forma === 'lista' ? k.gospodarz : `koalicja-${k.gospodarz}`, nazwa: k.nazwa, rodzaj: k.forma === 'lista' ? 'komitet' : 'koalicja', czlonkowie: k.czlonkowie, kolor: partia(s, k.gospodarz).kolor })),
    ...s.partie.filter((p) => !zajete.has(p.id) && p.wycofana === undefined).map((p): KomitetWyborczy => ({ id: p.id, nazwa: p.nazwa, rodzaj: 'komitet', czlonkowie: [p.id], kolor: p.kolor })),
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
  const razem = (a: string, b: string): boolean => s.porozumienia.some((k) => k.czlonkowie.includes(a) && k.czlonkowie.includes(b));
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
    // Mandaty i subwencję wspólnej listy dzieli umowa: proporcjonalnie do głosów, które wniosła każda partia
    const podzial = hareNiemeyer(glosyCzlonkow, x.mandaty, { los: strumien(s.ziarno, `wybory/umowa/${s.wybory.data}/${k.id}`), protokol: [] });
    const razem = glosyCzlonkow.reduce((a, g) => a + g.glosy, 0);
    const subwencja = subwencjaRoczna(w, s, x.glosy, wynik.glosyWazne, k.rodzaj);
    for (const g of glosyCzlonkow) partie[g.id] = {
      mandaty: podzial.get(g.id) ?? 0, drugaIzba: jednomandatowe.filter((j) => j.zwyciezca === g.id).length,
      subwencja: Math.round((subwencja * g.glosy) / razem), zwrot: 0, procentSzacowany: (100 * g.glosy) / wynik.glosyWazne,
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
  const nazwaCiala = (typ: string): string => ordynacja(w.reguly(s).wybory, typ, s.data).nazwa;
  const pierwszy = [...wynik.komitety].sort((a, b) => b.glosy - a.glosy)[0]!;
  zapisz(s, 'wybory', `Wyniki wyborów (${nazwaCiala(w.t.kraj.listy)}): wygrywa ${listy.find((k) => k.id === pierwszy.id)!.nazwa}, ${pierwszy.procent.toFixed(1).replace('.', ',')}% głosów i ${pierwszy.mandaty} mandatów.`, undefined, true);
}
