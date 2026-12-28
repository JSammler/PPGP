/**
 * Komisja jako gra na punkty: partia zbiera wpływy w komisjach i wydaje je na ruchy, które zmieniają tempo prac i nastawienie posłów.
 * Kto układa porządek obrad, ma ruchy, których inni nie mają. Mała partia też ma co robić: jedno miejsce w komisji wystarczy na pytania i ekspertyzę.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { mandaty, osoba } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { zmienOcene } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Druk, type StanGry, type Swiat } from './stan.ts';
import { drukId, komisjaDruku, KONCOWE, krokDruku, naPosiedzenie, partiaMarszalka, prognozaDruku, silaSprawozdawcy, skladKomisji } from './ustawy.ts';
import { dodajSlawe, zapamietajOsobie } from './wiezi.ts';

const MAKS_WPLYWOW = 8;
export const RUCHY_KOMISJI: readonly { id: string; nazwa: string; opis: string; koszt: number; szef: boolean }[] = [
  { id: 'pierwszy', nazwa: 'Pierwszy punkt obrad', opis: 'Projekt wchodzi na najbliższe posiedzenie komisji. O pięć tygodni szybciej.', koszt: 2, szef: true },
  { id: 'przerwa', nazwa: 'Przerwa bez terminu', opis: 'Projekt czeka dziewięć tygodni dłużej. Wnioskodawcy powiedzą o zamrażarce.', koszt: 3, szef: true },
  { id: 'ekspertyza', nazwa: 'Zamówić ekspertyzę', opis: 'Trzy tygodnie dłużej. Dobry projekt zyska, zły straci.', koszt: 1, szef: false },
  { id: 'wysluchanie', nazwa: 'Wysłuchanie publiczne', opis: 'Mikrofon dostają ludzie. Sprawa robi się głośna, a posłowie słuchają, co mówi ulica.', koszt: 2, szef: false },
  { id: 'pytania', nazwa: 'Sto pytań do wnioskodawcy', opis: 'Komisja traci dwa tygodnie, a projekt część poparcia. Działa na cudze projekty.', koszt: 2, szef: false },
  { id: 'kuluary', nazwa: 'Rozmowy na korytarzu', opis: 'Bez kamer i protokołu. Niezdecydowane kluby patrzą na projekt łaskawiej.', koszt: 2, szef: false },
];
const wplywyTygodnia = (w: Swiat, s: StanGry): number => {
  const [m, wszystkie] = [mandaty(s, 0)[s.gracz] ?? 0, Math.max(1, s.parlament.pelnySklad[0])];
  if (!m) return 0;
  const komisji = w.t.komisje.filter((k) => k.izba === 0 && s.parlament.komisje[k.id] === s.gracz).length;
  return 0.35 + 0.9 * (m / wszystkie) + 0.05 * Math.min(8, komisji) + (partiaMarszalka(s, 0) === s.gracz ? 0.25 : 0);
};
const ukladaPorzadek = (w: Swiat, s: StanGry, d: Druk): boolean => partiaMarszalka(s, 0) === s.gracz || s.parlament.komisje[komisjaDruku(w, d)] === s.gracz;
export function przeszkodaRuchu(w: Swiat, s: StanGry, d: Druk, id: string): string | null {
  const r = znajdz(RUCHY_KOMISJI, id, 'ruch');
  if (d.etap !== 'komisja') return 'Projekt nie jest już w komisji.';
  if (d.rodzaj === 'konstytucja') return 'Terminy przy zmianie konstytucji wyznacza sama konstytucja.';
  if (r.szef && !ukladaPorzadek(w, s, d)) return 'O porządku obrad decyduje marszałek albo przewodniczący tej komisji.';
  if (!r.szef && !skladKomisji(s, komisjaDruku(w, d), 0).some((x) => x.partia === s.gracz)) return 'W tej komisji nie ma nikogo od Was.';
  if (id === 'pytania' && d.kto === s.gracz) return 'To Wasz projekt.';
  if ((s.parlament.ruchy ?? []).some((x) => x.druk === d.id && x.ruch === id)) return 'Ten ruch już był.';
  return (s.parlament.wplywy ?? 2) < r.koszt ? 'Za mało wpływów w komisjach.' : null;
}
export function ruchWKomisji(w: Swiat, s: StanGry, dane: { druk: number; ruch: string }): Odpowiedz {
  const d = drukId(s, dane.druk);
  const powod = przeszkodaRuchu(w, s, d, dane.ruch);
  if (powod) return { ok: false, powod };
  const r = znajdz(RUCHY_KOMISJI, dane.ruch, 'ruch');
  const los = strumien(s.ziarno, `komisja/${d.id}/${r.id}`);
  const autor = d.kto === s.gracz ? null : partia(s, d.kto);
  const relacja = (ile: number): void => { if (autor) autor.relacje[s.gracz] = ogranicz((autor.relacje[s.gracz] ?? 0) + ile, -100, 100); };
  const grunt = (ile: number): void => { d.grunt = ogranicz(Math.round(100 * ((d.grunt ?? 0) + ile)) / 100, -0.8, 0.8); };
  const przesun = (ile: number): void => { d.termin = ile < 0 ? Math.max(s.tydzien + 1, d.termin + ile) : naPosiedzenie(s, d.termin + ile); };
  let tekst: string;
  switch (r.id) {
    case 'pierwszy': przesun(-5); relacja(5); tekst = 'Komisja bierze projekt jako pierwszy punkt. Nikt nie zdążył przeczytać uzasadnienia, więc nikt się nie kłóci.'; break;
    case 'przerwa': przesun(9); relacja(-10); zmienOcene(s, s.gracz, 'wiarygodnosc', -0.4); tekst = 'Przewodniczący ogłasza przerwę i nie mówi, do kiedy. Wnioskodawcy czekają na sali jeszcze godzinę.'; break;
    case 'ekspertyza': {
      przesun(3);
      const p = d.rodzaj === 'program' ? w.program(d.tresc[0]!) : null;
      const jakosc = (p ? -p.efekt / 12 - p.kosztMld / 80 : 0) + 0.35 * (los.ulamek() - 0.4);
      grunt(ogranicz(jakosc, -0.35, 0.35));
      tekst = jakosc > 0 ? 'Biuro ekspertyz pisze: rozwiązanie jest wykonalne. Trzy strony zalet, pół strony uwag.' : 'Biuro ekspertyz pisze: skutki są trudne do oszacowania. Wszyscy wiedzą, co to znaczy.';
      break;
    }
    case 'wysluchanie': {
      przesun(3);
      const p = d.rodzaj === 'program' || d.rodzaj === 'uchylenie' ? w.program(d.tresc[0]!) : null;
      const lubia = p ? (d.rodzaj === 'uchylenie' ? -1 : 1) * p.skutki.reduce((a, x) => a + (x.co === 'grupa' ? x.delta : 0), 0) : 0;
      if (p) { const x = s.spoleczenstwo.problemy[p.problem]!; x.uwaga = ogranicz(x.uwaga + 5, 0, 100); }
      grunt(ogranicz(lubia / 14 + 0.3 * (los.ulamek() - 0.45), -0.4, 0.4)); pchnij(s, s.gracz, 1.2, 'Wysłuchanie publiczne');
      tekst = lubia >= 0 ? 'Mówi trzydzieści osób. Pielęgniarka z Radomia przekonuje tych, których nie przekonał minister.' : 'Mówi trzydzieści osób i dwadzieścia osiem jest przeciw. Posłowie notują, choć nikt im nie kazał.';
      break;
    }
    case 'pytania': przesun(3); grunt(-0.25); relacja(-6); tekst = 'Pytanie sześćdziesiąte drugie dotyczy przecinka. Przecinek okazuje się ważny.'; break;
    default: grunt(0.22); relacja(3); tekst = 'Dwie kawy, jeden papieros i trzy obietnice, których nikt nie zapisał.';
  }
  s.parlament.wplywy = (s.parlament.wplywy ?? 2) - r.koszt;
  s.parlament.ruchy = [...(s.parlament.ruchy ?? []), { druk: d.id, ruch: r.id, data: s.data, tekst }].slice(-80);
  krokDruku(s, d, 'komisja', `${r.nazwa} (${partia(s, s.gracz).skrot})`);
  return { ok: true, opis: tekst };
}
export function wybierzSprawozdawce(s: StanGry, d: { druk: number; osoba: string }): Odpowiedz {
  const x = drukId(s, d.druk);
  const o = osoba(s, d.osoba);
  if (x.kto !== s.gracz || KONCOWE.has(x.etap)) return { ok: false, powod: 'Sprawozdawcę wybieracie tylko dla własnego projektu w toku.' };
  if (x.sprawozdawca) return { ok: false, powod: 'Projekt ma już sprawozdawcę.' };
  if (!o || o.partia !== s.gracz || !(o.o.izba === 0 || o.lider)) return { ok: false, powod: 'Projekt może prowadzić tylko osoba z Waszego klubu.' };
  if (s.parlament.druki.some((q) => q.sprawozdawca === d.osoba && !KONCOWE.has(q.etap))) return { ok: false, powod: 'Ta osoba prowadzi już inny projekt.' };
  x.sprawozdawca = d.osoba;
  krokDruku(s, x, 'sprawozdawca', `Projekt prowadzi ${nazwaOsoby(o.o)}`);
  return { ok: true, opis: `${nazwaOsoby(o.o)} bierze projekt pod pachę. Jeśli się uda, wszyscy zapamiętają to nazwisko.` };
}
/** Tydzień w komisjach: nowe punkty wpływu i rozliczenie sprawozdawców, gdy ich ustawa ma już finał. */
export function tydzienKomisji(w: Swiat, s: StanGry): void {
  const p = s.parlament;
  p.wplywy = ogranicz((p.wplywy ?? 2) + wplywyTygodnia(w, s), 0, MAKS_WPLYWOW);
  for (const d of p.druki) {
    if (!d.sprawozdawca || !KONCOWE.has(d.etap) || p.wnioski[`final/${d.id}`] !== undefined) continue;
    p.wnioski[`final/${d.id}`] = s.tydzien;
    const o = osoba(s, d.sprawozdawca)?.o;
    if (!o) continue;
    const udana = d.etap === 'obowiazuje';
    dodajSlawe(s, o.id, udana ? 11 : 2); o.lojalnosc = ogranicz(o.lojalnosc + (udana ? 6 : -3), 0, 100);
    zapamietajOsobie(s, o.id, udana ? `Ustawa „${d.nazwa}” weszła w życie. Mówi się o niej nazwiskiem sprawozdawcy.` : `Projekt „${d.nazwa}” przepadł na oczach całej sali.`, udana ? 1 : -1);
    if (udana) { o.cechy.kompetencje = Math.min(100, o.cechy.kompetencje + 2); zapisz(s, 'partie', `Ustawa „${d.nazwa}” ma twarz: ${nazwaOsoby(o)}.`, s.gracz); }
  }
}
/** Ruchy w komisji dla jednego projektu: co można, ile kosztuje i kto mógłby go prowadzić. */
export function widokKomisji(w: Swiat, s: StanGry, druk: number) {
  const d = s.parlament.druki.find((x) => x.id === druk);
  if (!d) return null;
  const id = komisjaDruku(w, d);
  const sklad: Record<string, number> = {};
  for (const x of skladKomisji(s, id, 0)) sklad[x.partia] = (sklad[x.partia] ?? 0) + 1;
  const ja = partia(s, s.gracz);
  const zajeci = new Set(s.parlament.druki.filter((q) => q.sprawozdawca && !KONCOWE.has(q.etap)).map((q) => q.sprawozdawca!));
  const chetni = [...(mandaty(s, 0)[ja.id] ? [ja.lider] : []), ...s.osoby.filter((o) => o.partia === ja.id && o.izba === 0)].filter((o) => !zajeci.has(o.id)).map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), sila: Math.round(100 * silaSprawozdawcy(s, o.id)) })).sort((a, b) => b.sila - a.sila).slice(0, 8);
  const sp = d.sprawozdawca ? osoba(s, d.sprawozdawca)?.o : null;
  return {
    druk: d.id, nazwa: d.nazwa, komisja: znajdz(w.t.komisje, id, 'komisja').nazwa, przewodniczy: s.parlament.komisje[id] ?? null, sklad: Object.entries(sklad).sort((a, b) => b[1] - a[1]).map(([partiaId, ile]) => ({ partia: partiaId, ile })),
    tygodni: d.termin - s.tydzien, wKomisji: d.etap === 'komisja', punkty: Math.floor(10 * (s.parlament.wplywy ?? 2)) / 10, maks: MAKS_WPLYWOW, przyrost: Math.round(100 * wplywyTygodnia(w, s)) / 100, grunt: Math.round(100 * (d.grunt ?? 0)),
    prognoza: KONCOWE.has(d.etap) ? null : prognozaDruku(w, s, d, 0), ruchy: RUCHY_KOMISJI.map((r) => ({ ...r, przeszkoda: przeszkodaRuchu(w, s, d, r.id) })), dziennik: (s.parlament.ruchy ?? []).filter((x) => x.druk === d.id),
    sprawozdawca: sp ? { id: sp.id, nazwa: nazwaOsoby(sp), sila: Math.round(100 * silaSprawozdawcy(s, sp.id)) } : null, chetni: d.kto === s.gracz && !d.sprawozdawca && !KONCOWE.has(d.etap) ? chetni : [],
  };
}
