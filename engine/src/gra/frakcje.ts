/** Życie wewnątrz partii: frakcje ze swoimi liderami i postulatami oraz zaplecze (młodzieżówka, biuro prasowe, eksperci). Te same reguły obowiązują wszystkie partie. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { dodajWplyw, faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, mld, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Frakcja, type Osoba, type Partia, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import { obsadzZarzad } from './zarzad.ts';
import { losujPolityka, wszyscy } from './osoby.ts';

export const RODZAJE_ZAPLECZA = ['mlodziez', 'prasa', 'eksperci'] as const;
export type RodzajZaplecza = (typeof RODZAJE_ZAPLECZA)[number];
const MIN_LUDZI = 4;

// ---------- Skład frakcji ----------

const ludzie = (s: StanGry, p: string): Osoba[] => s.osoby.filter((o) => o.partia === p);
/** Do której frakcji ktoś należy: stałe dla osoby, dopóki frakcje nie zmienią siły. */
export function frakcjaOsoby(p: Partia, id: string): Frakcja | undefined {
  const u = strumien(id, `frakcja/${p.id}`).ulamek();
  let r = u * p.frakcje.reduce((a, f) => a + f.sila, 0);
  return p.frakcje.find((f) => (r -= f.sila) < 0) ?? p.frakcje.at(-1);
}
const poglad = (w: Swiat, s: StanGry, p: Partia, os: string): number => s.nastroje.pozycje[p.id]![w.t.model.osie.indexOf(os)]!;
function nowyPostulat(w: Swiat, s: StanGry, p: Partia, f: Frakcja, proba = 0): string | null {
  const wolne = w.t.programy.filter((x) => !x.ue && !s.rzad.programy.some((y) => y.id === x.id) && !p.obietnice.some((y) => y.program === x.id));
  const os = f.os ?? p.id;
  const pasuje = wolne.filter((x) => (f.os ? x.os === os && Math.abs(x.kierunek - f.kierunek!) < 1.6 : Math.abs(x.kierunek - poglad(w, s, p, x.os)) < 0.9 && x.kosztMld < 12));
  const lista = pasuje.length ? pasuje : wolne;
  return lista[strumien(s.ziarno, `postulat/${p.id}/${f.id}/${s.tydzien}/${proba}`).calkowita(Math.max(1, lista.length))]?.id ?? null;
}
/** Tworzy frakcje i pilnuje, żeby każda miała lidera z partii. */
export function obsadzFrakcje(w: Swiat, s: StanGry, p: Partia): void {
  const moi = ludzie(s, p.id);
  if (moi.length < MIN_LUDZI || p.id === w.t.kraj.zbiorcza) { p.frakcje = []; return; }
  if (!p.frakcje.length) {
    const los = strumien(s.ziarno, `frakcje/${p.id}`);
    const kand = w.t.frakcje.map((f) => {
      const linia = f.os === 'linia';
      const os = linia ? w.linia(p.linia).stanowcze[0] ?? w.t.model.osie[0]! : f.os;
      const moj = os ? poglad(w, s, p, os) : 4;
      const kierunek = linia ? ogranicz(moj + (moj >= 4 ? 1.3 : -1.3), 1, 7) : f.kierunek;
      // Skrzydło może się różnić od partii, ale nie może być jej przeciwieństwem
      const pasuje = os && kierunek !== null ? Math.abs(kierunek - moj) < 2.7 : true;
      return { f, os, kierunek, x: pasuje ? f.waga * (0.5 + los.ulamek()) : -1 };
    }).filter((y) => y.x > 0).sort((a, b) => b.x - a.x || (a.f.id < b.f.id ? -1 : 1));
    const ile = moi.length > 60 ? 4 : moi.length > 14 ? 3 : 2;
    const wybrane: typeof kand = [];
    for (const y of kand) if (wybrane.length < ile && !wybrane.some((z) => z.os !== null && z.os === y.os)) wybrane.push(y);
    const sily = wybrane.map(() => 0.5 + los.ulamek());
    const razem = sily.reduce((a, b) => a + b, 0);
    p.frakcje = wybrane.map((y, i) => ({ id: y.f.id, os: y.os, kierunek: y.kierunek, sila: sily[i]! / razem, zadowolenie: 48 + Math.round(18 * los.ulamek()), lider: '', postulat: null }));
  }
  const zajeci = new Set<string>();
  for (const f of p.frakcje) {
    const o = moi.find((x) => x.id === f.lider);
    if (!o) f.lider = [...moi].filter((x) => !zajeci.has(x.id)).sort((a, b) => (frakcjaOsoby(p, b.id) === f ? 40 : 0) + b.ambicja + b.cechy.charyzma - (frakcjaOsoby(p, a.id) === f ? 40 : 0) - a.ambicja - a.cechy.charyzma || (a.id < b.id ? -1 : 1))[0]?.id ?? '';
    zajeci.add(f.lider);
    if (!f.postulat || s.rzad.programy.some((x) => x.id === f.postulat)) {
      if (f.postulat) { f.zadowolenie = ogranicz(f.zadowolenie + 12, 0, 100); if (p.id === s.gracz) zapisz(s, 'partie', `${znajdz(w.t.frakcje, f.id, 'frakcja').nazwa}: postulat spełniony, działa „${znajdz(w.t.programy, f.postulat, 'program').nazwa}”.`, p.id); }
      f.postulat = nowyPostulat(w, s, p, f);
    }
  }
}

/** Do jakiego poziomu dąży zadowolenie i dlaczego. */
export function powodyFrakcji(w: Swiat, s: StanGry, p: Partia, f: Frakcja): { tekst: string; ile: number }[] {
  const x: { tekst: string; ile: number }[] = [];
  const dodaj = (tak: string, nie: string, ile: number): void => { if (Math.abs(ile) >= 1) x.push({ tekst: ile > 0 ? tak : nie, ile: Math.round(ile) }); };
  const zarzad = Object.values(p.zarzad);
  const naszych = zarzad.filter((id) => frakcjaOsoby(p, id) === f || id === f.lider).length;
  dodaj('Ma swoich ludzi w zarządzie', 'Za mało miejsc w zarządzie', ogranicz(26 * (naszych / Math.max(1, zarzad.length) - f.sila), -16, 14));
  if (f.os && f.kierunek !== null) dodaj('Partia mówi ich językiem', 'Partia oddala się od ich poglądów', ogranicz(13 - 9 * Math.abs(f.kierunek - poglad(w, s, p, f.os)), -16, 13));
  dodaj('Postulat jest w programie', 'Postulat czeka', f.postulat && p.obietnice.some((o) => o.program === f.postulat) ? 15 : -6);
  const dawno = s.historia[Math.max(0, s.historia.length - 27)]?.sondaze[p.id];
  if (dawno) dodaj('Sondaże rosną', 'Sondaże spadają', ogranicz(40 * ((srednia(w, s)[p.id] ?? 0) / dawno - 1), -14, 12));
  if (s.rzad.udzial[p.id]) dodaj('Partia rządzi', '', 5);
  return x;
}

export function tydzienFrakcji(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  for (const p of grajace(w, s)) {
    obsadzFrakcje(w, s, p);
    for (const f of p.frakcje) {
      const cel = ogranicz(46 + powodyFrakcji(w, s, p, f).reduce((a, x) => a + x.ile, 0), 0, 100);
      f.zadowolenie = ogranicz(f.zadowolenie + 0.05 * (cel - f.zadowolenie) + 2.6 * (strumien(s.ziarno, `humor/${s.tydzien}/${p.id}/${f.id}`).ulamek() - 0.5), 0, 100);
      // Zadowolona frakcja przyciąga ludzi, a zapomniana słabnie
      f.sila *= 1 + (f.zadowolenie - 50) / 9000;
    }
    const razem = p.frakcje.reduce((a, f) => a + f.sila, 0) || 1;
    for (const f of p.frakcje) f.sila /= razem;
    if (s.tydzien % 2 === 0) for (const o of s.osoby) if (o.partia === p.id) { const f = frakcjaOsoby(p, o.id); if (f) o.lojalnosc = ogranicz(o.lojalnosc + (f.zadowolenie < 30 ? -0.5 : f.zadowolenie > 65 && o.lojalnosc < 80 ? 0.25 : 0), 0, 100); }
    const srednie = p.frakcje.reduce((a, f) => a + f.sila * f.zadowolenie, 0);
    if (p.frakcje.length && s.tydzien % 4 === 1) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: srednie >= 50 ? 'Zgoda w partii' : 'Spory w partii', partia: p.id, sila: (srednie - 52) / 9000 });
    const zla = p.frakcje.filter((f) => f.zadowolenie < 34 && f.sila > 0.12).sort((a, b) => a.zadowolenie - b.zadowolenie)[0];
    if (zla) p.id === s.gracz ? bunt(w, s, p, zla, dodaj) : uspokoj(s, p, zla);
    tydzienZaplecza(w, s, p);
  }
}
/** Partia prowadzona przez komputer gasi spór tak, jak zrobiłby to rozsądny lider. */
function uspokoj(s: StanGry, p: Partia, f: Frakcja): void {
  const los = strumien(s.ziarno, `uspokoj/${s.tydzien}/${p.id}`);
  if (los.ulamek() > 0.12) return;
  if (f.postulat && p.obietnice.length < 6 && los.ulamek() < 0.5) p.obietnice.push({ program: f.postulat, tydzien: s.tydzien });
  f.zadowolenie = ogranicz(f.zadowolenie + 14 + p.lider.cechy.negocjacje / 8, 0, 100);
}
function bunt(w: Swiat, s: StanGry, p: Partia, f: Frakcja, dodaj: (x: Sprawa) => void): void {
  if (s.sprawy.length >= 4 || s.sprawy.some((x) => x.typ === 'frakcja') || s.tydzien - (p.ostatnio[`bunt/${f.id}`] ?? -99) < 12 || faza(s) === 'po') return;
  p.ostatnio[`bunt/${f.id}`] = s.tydzien;
  const d = znajdz(w.t.frakcje, f.id, 'frakcja');
  const o = s.osoby.find((x) => x.id === f.lider);
  const pr = f.postulat ? znajdz(w.t.programy, f.postulat, 'program') : null;
  dodaj({
    klucz: `frakcja/${f.id}/${s.tydzien}`, typ: 'frakcja', tytul: `${d.nazwa}: ultimatum`, termin: s.tydzien + 2, domyslna: 'rozmowa', dane: { frakcja: f.id },
    tekst: `To ok. ${Math.round(100 * f.sila)}% partii i mówi dziś jednym głosem${o ? `. W ich imieniu występuje ${nazwaOsoby(o)}` : ''}. Zarzut: partia o nich zapomniała.${pr ? ` Żądają punktu programu: ${pr.nazwa}.` : ''}`,
    opcje: [
      ...(pr ? [{ id: 'postulat', tekst: `Bierzemy to do programu: ${pr.nazwa}`, opis: `Uspokaja frakcję. Pozostałe patrzą zazdrośnie.${pr.kosztMld > 0 ? ` Koszt obietnicy: ${mld(pr.kosztMld)} mld zł rocznie.` : ''}` }] : []),
      { id: 'zarzad', tekst: 'Miejsce w zarządzie', opis: 'Lider frakcji zastępuje najmniej lojalną osobę w zarządzie.' }, { id: 'rozmowa', tekst: 'Długa rozmowa', opis: 'Zależy od umiejętności negocjacji lidera.' }, { id: 'twardo', tekst: 'Kto nie chce, może wyjść', opis: 'Porządek albo rozłam. Szanse zależą od siły frakcji i jej złości.' },
    ],
  });
}
/** Zwraca listę odchodzących, gdy twarda odpowiedź kończy się rozłamem. */
export function rozstrzygnijFrakcje(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz & { rozlam?: string[] } {
  const p = partia(s, s.gracz);
  const f = p.frakcje.find((y) => y.id === x.dane['frakcja']);
  if (!f) return { ok: true, opis: 'Ta frakcja już się rozeszła.' };
  const los = strumien(s.ziarno, `ultimatum/${x.klucz}/${opcja}`);
  if (opcja === 'postulat') return przyjmijPostulat(w, s, f.id);
  if (opcja === 'zarzad') {
    const [funkcja, slaby] = Object.entries(p.zarzad).filter(([, id]) => id !== f.lider).map(([k, id]) => [k, s.osoby.find((o) => o.id === id)] as const).sort((a, b) => (a[1]?.lojalnosc ?? 0) - (b[1]?.lojalnosc ?? 0))[0] ?? [];
    if (!funkcja || Object.values(p.zarzad).includes(f.lider)) { f.zadowolenie = ogranicz(f.zadowolenie + 8, 0, 100); return { ok: true, opis: 'Lider frakcji zasiada już w zarządzie. Dostaje tylko większy gabinet.' }; }
    p.zarzad[funkcja] = f.lider;
    if (slaby) slaby.lojalnosc = ogranicz(slaby.lojalnosc - 14, 0, 100);
    f.zadowolenie = ogranicz(f.zadowolenie + 24, 0, 100);
    obsadzZarzad(s, p);
    return { ok: true, opis: 'Zmiana w zarządzie. Frakcja mówi o nowym otwarciu.' };
  }
  if (opcja === 'rozmowa') {
    const dobrze = los.ulamek() < 0.35 + (p.lider.cechy.negocjacje - 45) / 80;
    f.zadowolenie = ogranicz(f.zadowolenie + (dobrze ? 20 : 4), 0, 100);
    return { ok: true, opis: dobrze ? 'Po czterech godzinach wychodzicie razem do dziennikarzy.' : 'Rozmowa niczego nie zmieniła, ale na razie nikt nie wychodzi.' };
  }
  const odchodza = los.ulamek() < 0.2 + 0.5 * f.sila + (30 - f.zadowolenie) / 90;
  if (!odchodza) { f.zadowolenie = ogranicz(f.zadowolenie + 12, 0, 100); f.sila *= 0.8; zmienOcene(s, p.id, 'lider', 1); return { ok: true, opis: 'Nikt nie wyszedł. Lider pokazał, kto tu rządzi.' }; }
  return { ok: true, opis: 'Frakcja wychodzi z partii i zakłada własną.', rozlam: ludzie(s, p.id).filter((o) => frakcjaOsoby(p, o.id) === f && !Object.values(s.rzad.ministrowie).includes(o.id)).map((o) => o.id) };
}
/** Rozmowa z frakcją z własnej inicjatywy: tania, ale działa tylko raz na jakiś czas. */
export function rozmowaZFrakcja(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const p = partia(s, s.gracz);
  const f = p.frakcje.find((x) => x.id === id);
  if (!f) return { ok: false, powod: 'Nie ma takiej frakcji.' };
  if (s.tydzien - (p.ostatnio[`frakcja/${id}`] ?? -99) < 6) return { ok: false, powod: 'Niedawno rozmawialiście. Daj im czas.' };
  if (p.dni < 1) return { ok: false, powod: 'Lider nie ma w tym tygodniu czasu.' };
  p.dni -= 1; p.ostatnio[`frakcja/${id}`] = s.tydzien;
  const ile = 5 + p.lider.cechy.negocjacje / 9;
  f.zadowolenie = ogranicz(f.zadowolenie + ile, 0, 100);
  return { ok: true, opis: `${znajdz(w.t.frakcje, id, 'frakcja').nazwa}: rozmowa pomogła. Zadowolenie rośnie.` };
}
export function przyjmijPostulat(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const p = partia(s, s.gracz);
  const f = p.frakcje.find((x) => x.id === id);
  if (!f?.postulat) return { ok: false, powod: 'Ta frakcja niczego teraz nie żąda.' };
  const pr = znajdz(w.t.programy, f.postulat, 'program');
  if (p.obietnice.some((x) => x.program === pr.id)) return { ok: false, powod: 'To już jest w programie partii.' };
  p.obietnice.push({ program: pr.id, tydzien: s.tydzien });
  f.zadowolenie = ogranicz(f.zadowolenie + 20, 0, 100);
  for (const g of p.frakcje) if (g !== f) g.zadowolenie = ogranicz(g.zadowolenie - (g.os === pr.os && g.kierunek !== null && Math.abs(g.kierunek - pr.kierunek) > 2.2 ? 10 : 3), 0, 100);
  zapisz(s, 'partie', `${p.nazwa} przyjmuje do programu postulat frakcji (${znajdz(w.t.frakcje, id, 'frakcja').nazwa}): ${pr.nazwa}.`, p.id);
  return { ok: true, opis: `„${pr.nazwa}” trafia do programu partii.` };
}

// ---------- Zaplecze ----------

/** Zaplecze na starcie wynika z wielkości partii, tak samo dla wszystkich. */
export const zapleczeStartowe = (poparcie: number): Partia['zaplecze'] => { const x = poparcie > 0.2 ? 2 : poparcie > 0.05 ? 1 : 0; return { mlodziez: poparcie > 0.09 ? Math.max(1, x) : x, prasa: x, eksperci: x > 1 ? 1 : 0 }; };
export const kosztZaplecza = (w: Swiat, p: Partia): number => w.t.zaplecze.reduce((a, z) => a + (p.zaplecze[z.id] ? z.tydzien[p.zaplecze[z.id] - 1]! : 0), 0);
export function zmienZaplecze(w: Swiat, s: StanGry, kto: string, id: RodzajZaplecza, o: 1 | -1): Odpowiedz {
  const p = partia(s, kto);
  const z = znajdz(w.t.zaplecze, id, 'zaplecze');
  const teraz = p.zaplecze[id];
  const nowy = teraz + o;
  if (nowy < 0 || nowy > z.wejscie.length) return { ok: false, powod: 'Dalej się nie da.' };
  if (o > 0) {
    if (s.tydzien - (p.ostatnio[`zaplecze/${id}`] ?? -99) < 8) return { ok: false, powod: 'Ostatnia rozbudowa jeszcze trwa. Kolejna za kilka tygodni.' };
    if (p.kasa < z.wejscie[teraz]!) return { ok: false, powod: 'Nie stać was na rozbudowę.' };
    p.kasa -= z.wejscie[teraz]!; p.ostatnio[`zaplecze/${id}`] = s.tydzien;
  }
  p.zaplecze[id] = nowy;
  if (kto === s.gracz) zapisz(s, 'partie', `${z.nazwa}: ${z.poziomy[nowy]!.toLowerCase()}.`, kto);
  return { ok: true, opis: `${z.nazwa}: ${z.poziomy[nowy]!.toLowerCase()}.` };
}
function tydzienZaplecza(w: Swiat, s: StanGry, p: Partia): void {
  const { mlodziez, prasa } = p.zaplecze;
  if (mlodziez) {
    p.czlonkowie = Math.round(p.czlonkowie * (1 + 0.0006 * mlodziez) + mlodziez);
    if (s.tydzien % 4 === 2) dodajWplyw(w, s, { przyczyna: 'kampania', opis: 'Praca młodzieżówki', partia: p.id, sila: 0.004 * mlodziez }, [1, 0.4, 0, 0]);
    const los = strumien(s.ziarno, `talent/${s.tydzien}/${p.id}`);
    if (los.ulamek() < 0.004 * mlodziez) {
      const o = losujPolityka(w, s.ziarno, `talent/${s.tydzien}/${p.id}`, new Set(wszyscy(s).map((x) => `${x.o.imie} ${x.o.nazwisko}`)));
      o.wiek = 23 + los.calkowita(7); o.ambicja = 60 + los.calkowita(30); o.lojalnosc = 60 + los.calkowita(25);
      for (const c of Object.keys(o.cechy) as (keyof typeof o.cechy)[]) o.cechy[c] = ogranicz(o.cechy[c] + 6 + 3 * mlodziez, 25, 92);
      s.osoby.push({ ...o, partia: p.id });
      if (p.id === s.gracz) zapisz(s, 'partie', `Młodzieżówka wychowała kogoś, o kim będzie głośno: ${nazwaOsoby(o)}, lat ${o.wiek}.`, p.id, true);
    }
  }
  if (prasa) { const r = s.rozglos[p.id] ?? 0; s.rozglos[p.id] = r < 0 ? r * (1 - 0.13 * prasa) + 0.05 * prasa : r + 0.09 * prasa; }
  if (p.id === s.gracz || s.tydzien % 13 !== 5) return;
  // Komputer rozbudowuje zaplecze, gdy go na to stać, a tnie, gdy brakuje pieniędzy
  const los = strumien(s.ziarno, `zaplecze/${s.tydzien}/${p.id}`);
  const id = RODZAJE_ZAPLECZA[los.calkowita(3)]!;
  const z = znajdz(w.t.zaplecze, id, 'zaplecze');
  const n = p.zaplecze[id];
  if (p.kasa < 0 && n > 0) zmienZaplecze(w, s, p.id, id, -1); else if (n < z.wejscie.length && p.kasa > 8 * z.wejscie[n]! && los.ulamek() < 0.5) zmienZaplecze(w, s, p.id, id, 1);
}
/** O ile lepiej przygotowane są obietnice i tematy. */
export const wplywEkspertow = (p: Partia): number => 1 + 0.07 * p.zaplecze.eksperci;

export function widokFrakcji(w: Swiat, s: StanGry) {
  const p = partia(s, s.gracz);
  const klub = s.osoby.filter((o) => o.partia === p.id && o.izba !== null);
  return {
    frakcje: p.frakcje.map((f) => { const d = znajdz(w.t.frakcje, f.id, 'frakcja'); const o = s.osoby.find((x) => x.id === f.lider); return { id: f.id, nazwa: d.nazwa, opis: d.opis, sila: Math.round(100 * f.sila), zadowolenie: Math.round(f.zadowolenie), lider: o ? { id: o.id, nazwa: nazwaOsoby(o), partia: p.id } : null, wKlubie: klub.filter((x) => frakcjaOsoby(p, x.id) === f).length, postulat: f.postulat ? { id: f.postulat, nazwa: znajdz(w.t.programy, f.postulat, 'program').nazwa, przyjety: p.obietnice.some((x) => x.program === f.postulat) } : null, powody: powodyFrakcji(w, s, p, f), rozmowaZa: Math.max(0, 6 - (s.tydzien - (p.ostatnio[`frakcja/${f.id}`] ?? -99))) }; }),
    zaplecze: w.t.zaplecze.map((z) => ({ id: z.id, nazwa: z.nazwa, opis: z.opis, skutek: z.skutek, poziom: p.zaplecze[z.id], maks: z.wejscie.length, stan: z.poziomy[p.zaplecze[z.id]]!, nastepny: z.poziomy[p.zaplecze[z.id] + 1] ?? null, koszt: z.wejscie[p.zaplecze[z.id]] ?? null, tydzien: p.zaplecze[z.id] ? z.tydzien[p.zaplecze[z.id] - 1]! : 0, tydzienPo: z.tydzien[p.zaplecze[z.id]] ?? null })),
  };
}
