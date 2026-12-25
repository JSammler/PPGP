/** Zarząd partii: skład, wpływ funkcji na codzienną pracę i posiedzenia, na których zapadają decyzje. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import type { Cecha } from './cechy.ts';
import { osoba, zacznij, zakoncz, type Czlowiek } from './osoby.ts';
import { faza, spelniony, zastosuj } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Partia, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import type { PunktZarzadu } from './tresc.ts';

export const FUNKCJE_ZARZADU: readonly { id: string; nazwa: string; funkcja: string; cecha: Cecha; opis: string }[] = [
  { id: 'zastepca', nazwa: 'Wiceprzewodniczenie', funkcja: 'wiceprzewodniczenie partii', cecha: 'negocjacje', opis: 'Pilnuje zgody w partii. Od tej osoby zależy lojalność ludzi.' },
  { id: 'sekretarz', nazwa: 'Sekretariat generalny', funkcja: 'sekretariat generalny partii', cecha: 'kompetencje', opis: 'Prowadzi biura i koła. Od tej osoby zależy wzrost struktur.' },
  { id: 'skarbnik', nazwa: 'Skarb partii', funkcja: 'skarb partii', cecha: 'uczciwosc', opis: 'Pilnuje pieniędzy. Od tej osoby zależą darowizny.' },
  { id: 'sztab', nazwa: 'Szefostwo sztabu', funkcja: 'szefostwo sztabu', cecha: 'kompetencje', opis: 'Prowadzi kampanie. Od tej osoby zależy skuteczność działań sztabu.' },
  { id: 'rzecznik', nazwa: 'Biuro prasowe', funkcja: 'biuro prasowe partii', cecha: 'medialnosc', opis: 'Odpowiada dziennikarzom. Od tej osoby zależy ton tekstów o partii.' },
  { id: 'program', nazwa: 'Rada programowa', funkcja: 'rada programowa partii', cecha: 'kompetencje', opis: 'Pisze program. Od tej osoby zależy siła obietnic i tematów.' },
];
const ludziePartii = (s: StanGry, p: Partia): Czlowiek[] => s.osoby.filter((o) => o.partia === p.id).map((o) => ({ o, partia: p.id, lider: false, zaRzadem: false }));
/** Mnożnik pracy: 1 przy przeciętnej osobie, 0,8 przy pustym stanowisku, do ok. 1,3 przy bardzo dobrej. */
export function wplywZarzadu(s: StanGry, p: Partia, funkcja: string): number {
  const id = p.zarzad[funkcja];
  const o = id ? s.osoby.find((x) => x.id === id) : undefined;
  if (!o) return 0.8;
  return 1 + (o.cechy[FUNKCJE_ZARZADU.find((f) => f.id === funkcja)!.cecha] - 55) / 110;
}
/** Usuwa tych, którzy odeszli, i proponuje następców. */
export function obsadzZarzad(s: StanGry, p: Partia): void {
  const ludzie = ludziePartii(s, p);
  for (const f of FUNKCJE_ZARZADU) {
    const id = p.zarzad[f.id];
    if (id && ludzie.some((x) => x.o.id === id)) continue;
    const zajeci = new Set(Object.values(p.zarzad));
    const nowy = ludzie.filter((x) => !zajeci.has(x.o.id)).sort((a, b) => b.o.cechy[f.cecha] + 0.25 * b.o.lojalnosc + 0.15 * b.o.ambicja - a.o.cechy[f.cecha] - 0.25 * a.o.lojalnosc - 0.15 * a.o.ambicja)[0];
    if (!nowy) { delete p.zarzad[f.id]; continue; }
    p.zarzad[f.id] = nowy.o.id;
    zacznij(nowy.o, f.funkcja, s.data);
    if (id && p.id === s.gracz) zapisz(s, 'partie', `Zarząd uzupełnia skład. ${f.nazwa}: ${nazwaOsoby(nowy.o)}.`, p.id);
  }
}
export function powolajDoZarzadu(s: StanGry, id: string, funkcja: string, kto: string): Odpowiedz {
  const p = partia(s, id);
  const f = FUNKCJE_ZARZADU.find((x) => x.id === funkcja);
  const x = osoba(s, kto);
  if (!f) return { ok: false, powod: 'Nie ma takiej funkcji.' };
  if (!x || x.partia !== id || x.lider) return { ok: false, powod: 'Wybierz osobę ze swojej partii, inną niż lider.' };
  if (p.zarzad[funkcja] === kto) return { ok: false, powod: 'Ta osoba już pełni tę funkcję.' };
  const dawna = FUNKCJE_ZARZADU.find((y) => p.zarzad[y.id] === kto);
  const stary = osoba(s, p.zarzad[funkcja] ?? null);
  if (stary) { zakoncz(stary.o, f.funkcja, s.data); if (!dawna) stary.o.lojalnosc = ogranicz(stary.o.lojalnosc - 9 - stary.o.ambicja / 12, 0, 100); }
  p.zarzad[funkcja] = kto;
  if (dawna) {
    // Zamiana miejscami zamiast wyrzucania kogokolwiek
    zakoncz(x.o, dawna.funkcja, s.data);
    if (stary) { p.zarzad[dawna.id] = stary.o.id; zacznij(stary.o, dawna.funkcja, s.data); } else delete p.zarzad[dawna.id];
  } else x.o.lojalnosc = ogranicz(x.o.lojalnosc + 9, 0, 100);
  zacznij(x.o, f.funkcja, s.data);
  zapisz(s, 'partie', `Zmiana w zarządzie partii ${p.skrot}. ${f.nazwa}: ${nazwaOsoby(x.o)}.`, id);
  return { ok: true, opis: `${f.nazwa}: ${nazwaOsoby(x.o)}.${stary && !dawna ? ` ${nazwaOsoby(stary.o)} odchodzi z zarządu w złym humorze.` : ''}` };
}

const CO_ILE = 7;
/** Jak głosują członkowie zarządu nad punktem obrad: każdy patrzy przez swoją funkcję i ambicję. */
export function glosyZarzadu(s: StanGry, p: Partia, punkt: PunktZarzadu): { id: string; nazwa: string; opcja: number }[] {
  return FUNKCJE_ZARZADU.flatMap((f) => {
    const x = s.osoby.find((o) => o.id === p.zarzad[f.id]);
    if (!x) return [];
    const los = strumien(s.ziarno, `zarzad/${s.tydzien}/${punkt.id}/${x.id}`);
    const oceny = punkt.opcje.map((o, i) => [((o.kto as readonly string[]).includes(f.id) ? 1 : 0) + (o.odwazna ? (x.ambicja - 50) / 50 : (50 - x.ambicja) / 90) + 0.9 * los.ulamek(), i] as const).sort((a, b) => b[0] - a[0]);
    return [{ id: x.id, nazwa: nazwaOsoby(x), opcja: oceny[0]![1] }];
  });
}
/** Posiedzenie co kilka tygodni. Partie komputera przyjmują zdanie większości zarządu. */
export function posiedzeniaZarzadow(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  if (faza(s) === 'po') return;
  grajace(w, s).forEach((p) => {
    // Stały dzień posiedzeń każdej partii, niezależny od kolejności w danych
    if ((s.tydzien + strumien(s.ziarno, `posiedzenia/${p.id}`).calkowita(CO_ILE)) % CO_ILE !== 2) return;
    const los = strumien(s.ziarno, `obrady/${s.tydzien}/${p.id}`);
    const dawno = (x: PunktZarzadu): boolean => s.tydzien - (s.ostatnieWydarzenia[`zarzad/${p.id}/${x.id}`] ?? -999) > 40;
    const punkty = w.t.zarzad.filter((x) => dawno(x) && x.warunki.every((q) => spelniony(w, s, q, p.id)));
    const punkt = punkty[los.calkowita(Math.max(1, punkty.length))];
    if (!punkt) return;
    s.ostatnieWydarzenia[`zarzad/${p.id}/${punkt.id}`] = s.tydzien;
    const glosy = glosyZarzadu(s, p, punkt);
    const ile = punkt.opcje.map((_, n) => glosy.filter((g) => g.opcja === n));
    const naj = ile.map((x, n) => [x.length, -n] as const).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]![1] * -1;
    if (p.id !== s.gracz) { zastosuj(w, s, punkt.opcje[naj]!.skutki, p.id, punkt.tytul, 1, 0.3); return; }
    if (s.sprawy.length >= 5) return;
    dodaj({
      klucz: `zarzad/${s.tydzien}`, typ: 'zarzad', tytul: `Posiedzenie zarządu: ${punkt.tytul}`, tekst: punkt.tekst, termin: s.tydzien + 2, domyslna: String(naj), dane: { punkt: punkt.id, wiekszosc: naj, przeciw: glosy.map((g) => `${g.id}|${g.opcja}`) },
      opcje: punkt.opcje.map((o, n) => ({ id: String(n), tekst: o.tekst, opis: `${o.opis} ${ile[n]!.length ? `Za: ${ile[n]!.map((g) => g.nazwa).join(', ')}.` : 'Nikt w zarządzie tego nie popiera.'}` })),
    });
  });
}
export function rozstrzygnijZarzad(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const punkt = znajdz(w.t.zarzad, x.dane['punkt'] as string, 'punkt obrad');
  const n = Number(opcja);
  const o = punkt.opcje[n];
  if (!o) return { ok: false, powod: 'Nie ma takiego wyboru.' };
  zastosuj(w, s, o.skutki, s.gracz, punkt.tytul, 1, 0.3);
  const przegrani = (x.dane['przeciw'] as string[]).map((y) => y.split('|') as [string, string]).filter(([, y]) => Number(y) !== n).map(([id]) => id);
  const wbrew = n !== x.dane['wiekszosc'];
  for (const y of s.osoby) if (przegrani.includes(y.id)) y.lojalnosc = ogranicz(y.lojalnosc - (wbrew ? 4 : 1), 0, 100);
  zapisz(s, 'decyzja', `Zarząd, ${punkt.tytul.toLowerCase()}: ${o.tekst.toLowerCase()}.${wbrew ? ' Decyzja wbrew większości zarządu.' : ''}`, s.gracz);
  return { ok: true, opis: `${o.wynik}${wbrew ? ' Większość zarządu była innego zdania i to zapamięta.' : ''}` };
}
