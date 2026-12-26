/**
 * Partie, którym się nie udało. Kto nie wszedł do pierwszej izby i długo sobie nie radzi, ten się rozwiązuje albo dołącza do większej partii o podobnych poglądach.
 * Partia gracza nie znika sama. Gracz może za to dostać propozycję przejęcia słabszej.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { usunZListy } from './listy.ts';
import { mandaty, przenies } from './osoby.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { faza, zachowajPoparcie, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, ogranicz, partia, zapisz, type Partia, type Sprawa, type StanGry, type Swiat } from './stan.ts';

/** Po ilu złych miesiącach zarząd zaczyna myśleć o końcu i jaka jest wtedy miesięczna szansa. ZAŁOŻENIE. */
const [ZLE_MIESIACE, SZANSA] = [5, 0.3];
/** Ile wyborców idzie za partią do nowego domu. ZAŁOŻENIE. */
const WIERNI = 0.6;
const zlote = (zl: number): string => `${(Math.round(zl / 100_000) / 10).toLocaleString('pl-PL')} mln zł`;

/** Poparcie w okolicach zera, długi bez szans na próg albo druga z rzędu porażka bez nadziei na trzecie podejście. */
function nieRadziSobie(w: Swiat, s: StanGry, p: Partia): boolean {
  const u = srednia(w, s)[p.id] ?? 0;
  const porazki = s.archiwum.slice(-2).filter((x) => x.partie[p.id] && !x.partie[p.id]!.mandaty).length;
  return u < 0.015 || (p.kasa < 0 && u < 0.03) || (porazki === 2 && u < 0.04);
}
/** Większa partia z izby, do której najbliżej. null: nikt pasujący nie chce ich wziąć. */
function nowyDomPartii(w: Swiat, s: StanGry, p: Partia, bez: readonly string[] = []): Partia | null {
  const sr = srednia(w, s);
  const m = mandaty(s, 0);
  return grajace(w, s).filter((q) => q.id !== p.id && !bez.includes(q.id) && m[q.id] && (sr[q.id] ?? 0) > 2 * (sr[p.id] ?? 0))
    .map((q) => [roznicaPogladow(w, s, p.id, q.id) - (p.relacje[q.id] ?? 0) / 100, q] as const).filter(([x]) => x < 1.3).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}

export function tydzienUpadkow(w: Swiat, s: StanGry): void {
  if (s.tydzien % 4 !== 1 || faza(s) !== 'przed' || Object.keys(s.kampanie).length || s.glowa.wybory) return;
  const m = mandaty(s, 0);
  const ostatnie = s.archiwum.at(-1)?.partie;
  for (const p of grajace(w, s)) {
    // Liczy się tylko ten, kto już próbował i nie wszedł; pojedynczy mandat w drugiej izbie partii nie uratuje
    if (p.id === s.gracz || m[p.id] || !ostatnie?.[p.id] || s.rzad.udzial[p.id] || s.glowa.partia === p.id || s.wyscigi[p.id] || s.sprawy.some((x) => x.typ === 'przejecie' && x.dane['partia'] === p.id)) continue;
    p.zleMiesiace = Math.max(0, (p.zleMiesiace ?? 0) + (nieRadziSobie(w, s, p) ? 1 : -1));
    if (p.zleMiesiace < ZLE_MIESIACE || strumien(s.ziarno, `upadek/${s.tydzien}/${p.id}`).ulamek() >= SZANSA) continue;
    koniecPartii(w, s, p);
    return;
  }
}
/** Zarząd szuka większego partnera, a gdy go nie znajdzie, zamyka partię. */
export function koniecPartii(w: Swiat, s: StanGry, p: Partia, bez: readonly string[] = []): void {
  const dom = nowyDomPartii(w, s, p, bez);
  if (dom?.id !== s.gracz || !dom) { zamknij(w, s, p, dom, 1); return; }
  const dlugi = p.kredyt + Math.max(0, -p.kasa);
  s.sprawy.push({
    klucz: `przejecie/${p.id}`, typ: 'przejecie', tytul: `${p.nazwa} chce do was dołączyć`, termin: s.tydzien + 3, domyslna: 'calosc', dane: { partia: p.id },
    tekst: `Partia nie weszła do parlamentu i nie widzi dla siebie przyszłości. Ma ${p.czlonkowie.toLocaleString('pl-PL')} członków, biura w terenie i ${dlugi > 50_000 ? `${zlote(dlugi)} długów` : 'prawie żadnych długów'}.`,
    opcje: [
      { id: 'calosc', tekst: 'Przyjmujemy całą partię', opis: 'Ludzie, biura i radni przechodzą do was. Długi też.' },
      { id: 'ludzie', tekst: 'Tylko ludzie, bez długów', opis: 'Przejdzie mniej osób i biur, ale nie spłacacie cudzych rachunków.' },
      { id: 'odmowa', tekst: 'Odmawiamy', opis: 'Poszukają innej partii albo się rozwiążą.' },
    ],
  });
}
export function rozstrzygnijPrzejecie(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const p = s.partie.find((q) => q.id === x.dane['partia'] && q.wycofana === undefined);
  if (!p) return { ok: true, opis: 'Ta partia już nie działa.' };
  if (opcja === 'odmowa') { koniecPartii(w, s, p, [s.gracz]); return { ok: true, opis: `${p.nazwa}: ${p.wycofana}.` }; }
  zamknij(w, s, p, partia(s, s.gracz), opcja === 'calosc' ? 1 : 0.5);
  zmienOcene(s, s.gracz, 'lider', 1);
  return { ok: true, opis: `${p.nazwa} dołącza do was${opcja === 'calosc' ? '' : ', ale część ludzi rezygnuje z polityki'}.` };
}

/** `czesc`: ile ludzi i biur przechodzi; przy pełnym przejęciu także pieniądze i długi. */
function zamknij(w: Swiat, s: StanGry, p: Partia, dom: Partia | null, czesc: number): void {
  const dokad = dom?.id ?? w.t.kraj.zbiorcza;
  const wierni = dom ? WIERNI * (0.5 + czesc / 2) : 0;
  for (const arena of ['parlament', 'samorzad', 'unia'] as const) usunZListy(s, arena, p.id);
  zachowajPoparcie(w, s, () => {
    p.wycofana = dom ? `dołączyła do: ${dom.nazwa}` : 'rozwiązana';
    if (dom) {
      for (const v of Object.keys(dom.struktury)) dom.struktury[v] = ogranicz(dom.struktury[v]! + 0.35 * czesc * (p.struktury[v] ?? 0) * (1 - dom.struktury[v]! / 100), 0, 100);
      dom.czlonkowie += Math.round(0.6 * czesc * p.czlonkowie);
      if (czesc === 1) { dom.kasa += p.kasa; dom.kredyt += p.kredyt; }
    }
    p.kasa = 0; p.kredyt = 0; p.subwencja = 0; p.czlonkowie = 0;
  }, (przed) => {
    // Wierni idą za partią, reszta rozchodzi się po scenie w miarę dotychczasowego poparcia
    const u = przed[p.id] ?? 0;
    const reszta = 1 - u;
    return Object.fromEntries(Object.entries(przed).map(([q, x]) => [q, q === p.id ? 0 : x + (q === dom?.id ? wierni * u : 0) + ((1 - wierni) * u * x) / reszta]));
  });
  for (const o of s.osoby.filter((y) => y.partia === p.id)) przenies(w, s, o, dokad);
  if (p.lider.id) {
    s.osoby.push({ ...(JSON.parse(JSON.stringify(p.lider)) as Partia['lider']), partia: p.id });
    przenies(w, s, s.osoby.at(-1)!, dokad);
    p.lider = { ...p.lider, id: '' };
  }
  przejmijUrzedy(s, p.id, dokad);
  zapisz(s, 'partie', dom ? `${p.nazwa} kończy samodzielną działalność i dołącza do partii ${dom.nazwa}. Przechodzą ludzie, biura i radni.` : `${p.nazwa} rozwiązuje się. Radni zostają bez partii.`, dom?.id ?? p.id, true);
}
/** Radni, włodarze, europosłowie i spółki zmieniają barwy razem z partią. */
function przejmijUrzedy(s: StanGry, z: string, dokad: string): void {
  for (const j of Object.values(s.samorzad.jednostki)) {
    if (j.sklad[z]) { j.sklad[dokad] = (j.sklad[dokad] ?? 0) + j.sklad[z]; delete j.sklad[z]; }
    if (j.zarzad.includes(z)) j.zarzad = [...new Set(j.zarzad.map((q) => (q === z ? dokad : q)))];
    if (j.szef?.partia === z) j.szef.partia = dokad;
  }
  for (const n of Object.values(s.samorzad.namiestnicy)) if (n.partia === z) n.partia = dokad;
  for (const x of Object.values(s.spolki.lista)) if (x.partia === z) x.partia = dokad;
  for (const x of s.unia.stanowiska) if (x.partia === z) x.partia = dokad;
  if (s.unia.komisarz.partia === z) s.unia.komisarz.partia = dokad;
  const nasi = s.unia.nasi[z];
  if (nasi) { const cel = (s.unia.nasi[dokad] ??= {}); for (const [g, n] of Object.entries(nasi)) cel[g] = (cel[g] ?? 0) + n; delete s.unia.nasi[z]; }
}
