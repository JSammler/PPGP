/** Roczniki: co tydzień dopisuje się do nich głosowania, pieniądze i wydarzenia. Z nich, a nie z domysłów, powstają raporty. */
import { bilansTygodnia } from './partieGry.ts';
import { mandaty, osoba } from './osoby.ts';
import { srednia } from './sondazeGry.ts';
import { nazwaOsoby, partia, type Druk, type Glosowanie, type StanGry, type Swiat } from './stan.ts';
import type { MigawkaRoku, Rocznik, UstawaRoku } from './stanOpowiesci.ts';

const MAKS_LAT = 14;
const zaokr = (x: number, n = 1): number => Math.round(x * 10 ** n) / 10 ** n;
const mapa = (x: Readonly<Record<string, number>>, f: (v: number) => number): Record<string, number> => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, f(v)]));

function migawka(w: Swiat, s: StanGry): MigawkaRoku {
  const p = partia(s, s.gracz);
  const premier = osoba(s, s.rzad.premier);
  return {
    data: s.data, tydzien: s.tydzien, sondaze: mapa(srednia(w, s), (v) => zaokr(100 * v)), problemy: Object.fromEntries(Object.entries(s.spoleczenstwo.problemy).map(([k, v]) => [k, zaokr(v.poziom)])),
    makro: mapa(s.spoleczenstwo.makro, zaokr), grupy: mapa(s.spoleczenstwo.grupy, zaokr), ocenaRzadu: zaokr(50 + s.nastroje.ocenaRzadu), antysystem: zaokr(s.spoleczenstwo.antysystem), polaryzacja: zaokr(s.spoleczenstwo.polaryzacja),
    kasa: Math.round(p.kasa), kredyt: Math.round(p.kredyt), czlonkowie: p.czlonkowie, struktury: mapa(p.struktury, zaokr), znajomosc: zaokr(p.znajomosc), lider: zaokr(50 + s.nastroje.oceny[p.id]!.lider), wiarygodnosc: zaokr(50 + s.nastroje.oceny[p.id]!.wiarygodnosc),
    miasta: Object.values(s.samorzad.jednostki).filter((j) => j.szef?.partia === p.id).length, mandaty: mandaty(s, 0), premier: premier ? nazwaOsoby(premier.o) : '', rzad: Object.keys(s.rzad.udzial), liderPartii: nazwaOsoby(p.lider),
  };
}
const pusty = (w: Swiat, s: StanGry): Rocznik => {
  const m = migawka(w, s);
  return {
    rok: Number(s.data.slice(0, 4)), od: m, do: m, zamkniety: false, ostatnieGlosowanie: Math.max(0, ...wszystkieGlosowania(s).map((g) => g.id)), ostatniDruk: s.parlament.numerDruku,
    izba: { posiedzen: 0, glosowan: 0, przyjetych: 0, uchwalone: [], odrzucone: [], weta: [], zlozone: {}, dyscyplina: {}, najblizsze: [], buntownicy: {}, wspolnie: {} }, kasa: {}, wydarzenia: [], decyzje: [], decyzji: 0,
  };
};
const wszystkieGlosowania = (s: StanGry): Glosowanie[] => [...s.parlament.glosowania, ...s.parlament.druki.flatMap((d) => d.glosowania)];
const ustawa = (d: Druk, data: string, powod?: string): UstawaRoku => { const g = d.glosowania.filter((x) => x.izba === 0 && !x.komisja).at(-1) ?? d.glosowania.at(-1); return { nr: d.id, nazwa: d.nazwa, kto: d.kto, tryb: d.tryb, data, za: g?.za ?? 0, przeciw: g?.przeciw ?? 0, ...(powod ? { powod } : {}) }; };

function policzGlosowania(s: StanGry, r: Rocznik): void {
  const z = r.izba;
  const nowe = wszystkieGlosowania(s).filter((g) => g.id > r.ostatnieGlosowanie).sort((a, b) => a.id - b.id);
  if (!nowe.length) return;
  r.ostatnieGlosowanie = nowe.at(-1)!.id;
  if (nowe.some((g) => !g.komisja)) z.posiedzen++;
  for (const g of nowe) {
    if (g.komisja) continue;
    z.glosowan++; if (g.przyjete) z.przyjetych++;
    const mojeStanowisko = g.kluby[s.gracz]?.stanowisko;
    for (const [id, k] of Object.entries(g.kluby)) {
      const d = (z.dyscyplina[id] ??= [0, 0, 0]);
      const oddane = k.za + k.przeciw + k.wstrzymalo;
      d[2] += k.nieobecni;
      if (k.stanowisko !== 'wolne') { d[0] += k.stanowisko === 'za' ? k.za : k.stanowisko === 'przeciw' ? k.przeciw : k.wstrzymalo; d[1] += oddane; }
      if (id !== s.gracz && mojeStanowisko && mojeStanowisko !== 'wolne' && k.stanowisko !== 'wolne') { const x = (z.wspolnie[id] ??= [0, 0]); x[1]++; if (k.stanowisko === mojeStanowisko) x[0]++; }
    }
    for (const x of g.wylamani) { const m = /^(.*) \((.*)\)$/.exec(x); if (m) { const b = (z.buntownicy[x] ??= [m[1]!, s.partie.find((p) => p.skrot === m[2])?.id ?? '', 0]); b[2]++; } }
    if (g.izba === 0 && !g.kandydaci) z.najblizsze.push({ sprawa: g.sprawa, data: g.data, za: g.za, przeciw: g.przeciw, przyjete: g.przyjete });
  }
  z.najblizsze = z.najblizsze.sort((a, b) => Math.abs(a.za - a.przeciw) - Math.abs(b.za - b.przeciw)).slice(0, 8);
  if (Object.keys(z.buntownicy).length > 60) z.buntownicy = Object.fromEntries(Object.entries(z.buntownicy).sort((a, b) => b[1][2] - a[1][2]).slice(0, 30));
}
function policzDruki(s: StanGry, r: Rocznik): void {
  const z = r.izba;
  const [od, znane] = [r.od.data, (l: UstawaRoku[], nr: number): boolean => l.some((x) => x.nr === nr)];
  for (const d of s.parlament.druki) {
    if (d.id > r.ostatniDruk) z.zlozone[d.kto] = (z.zlozone[d.kto] ?? 0) + 1;
    const koniec = d.przebieg.at(-1)?.data ?? s.data;
    if (koniec < od || koniec.slice(0, 4) !== String(r.rok)) continue;
    if (d.etap === 'obowiazuje' && !znane(z.uchwalone, d.id)) z.uchwalone.push(ustawa(d, koniec));
    if (['odrzucony', 'niekonstytucyjny', 'zawetowany'].includes(d.etap) && !znane(z.odrzucone, d.id)) z.odrzucone.push(ustawa(d, koniec, d.etap));
    if (d.decyzja && d.decyzja.co !== 'podpis' && d.decyzja.data >= od && !znane(z.weta, d.id)) z.weta.push(ustawa(d, d.decyzja.data, d.decyzja.co));
  }
  r.ostatniDruk = s.parlament.numerDruku;
}
export function tydzienRocznika(w: Swiat, s: StanGry): void {
  const l = (s.roczniki ??= []);
  let r = l.at(-1);
  const rok = Number(s.data.slice(0, 4));
  if (!r || r.zamkniety) l.push((r = pusty(w, s)));
  const p = partia(s, s.gracz);
  const kasaPrzed = r.do.kasa;
  const b = bilansTygodnia(w, s, p);
  let razem = 0;
  for (const [k, v] of Object.entries(b)) if (k !== 'razem' && typeof v === 'number') { r.kasa[k] = (r.kasa[k] ?? 0) + v; razem += v; }
  // Reszta zmiany kasy to działania, kampanie, kredyty i decyzje z kart
  const reszta = Math.round(p.kasa) - kasaPrzed - razem;
  if (r.do.tydzien !== s.tydzien && Math.abs(reszta) > 100) { const k = reszta > 0 ? 'inneWplywy' : s.wybory.data || Object.keys(s.kampanie).length ? 'kampanie' : 'dzialania'; r.kasa[k] = (r.kasa[k] ?? 0) + reszta; }
  policzGlosowania(s, r);
  policzDruki(s, r);
  const granica = r.do.tydzien;
  for (const k of s.kronika.slice(-140)) {
    if (k.tydzien <= granica && !(r.do === r.od)) continue;
    if (k.rodzaj === 'decyzja') { r.decyzji++; if (k.wazne) r.decyzje.push({ data: k.data, tekst: k.tekst }); } else if (k.wazne && (!k.partia || k.partia === s.gracz || k.rodzaj === 'wybory' || k.rodzaj === 'rzad')) r.wydarzenia.push({ data: k.data, tekst: k.tekst, rodzaj: k.rodzaj, ...(k.partia ? { partia: k.partia } : {}) });
  }
  if (r.wydarzenia.length > 70) r.wydarzenia = r.wydarzenia.filter((_, i) => i % 7 !== 3);
  if (r.decyzje.length > 40) r.decyzje = r.decyzje.filter((_, i) => i % 5 !== 2);
  r.do = migawka(w, s);
  if (rok > r.rok) {
    r.zamkniety = true;
    s.roczniki = [...l, pusty(w, s)].slice(-MAKS_LAT);
  }
}
