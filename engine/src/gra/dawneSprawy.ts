/**
 * Pamięć afer. Głośna wpadka nie znika razem z nagłówkami: zostaje w archiwach redakcji i potrafi wrócić po latach, najchętniej w kampanii albo przy następnej wpadce.
 * Każda kolejna odsłona boli mniej, a przeprosiny zamykają sprawę naprawdę.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { dodajZuzycie } from './przeplywy.ts';
import { pchnij } from './rozped.ts';
import { faza, zmienOcene } from './skutki.ts';
import { ogranicz, partia, zapisz, type Partia, type Sprawa, type StanGry, type Swiat } from './stan.ts';

/** Tyle złych ocen naraz to już afera, a nie zwykły zły tydzień. */
const AFERA = 4;
const PORY = ['z zimy', 'z wiosny', 'z lata', 'z jesieni'] as const;
const kiedy = (d: string): string => `${PORY[Math.floor((Number(d.slice(5, 7)) % 12) / 3)]} ${d.slice(0, 4)} r.`;

/** Woła się przed policzeniem zużycia, gdy wpadki z tego tygodnia są jeszcze osobno. */
export function tydzienDawnychSpraw(w: Swiat, s: StanGry, partie: readonly Partia[], sprawa: (x: Sprawa) => void): void {
  const x = s.przeplywy;
  const l = (x.afery ??= []);
  for (const p of partie) {
    const dzis = x.wpadki[p.id] ?? 0;
    if (dzis >= AFERA && !l.some((a) => a.partia === p.id && s.tydzien - a.tydzien < 8)) l.push({ partia: p.id, tydzien: s.tydzien, data: s.data, sila: Math.min(12, dzis), odslona: s.tydzien });
    const dawne = l.filter((a) => a.partia === p.id && s.tydzien - a.odslona >= 26);
    if (!dawne.length) continue;
    // Pamięć słabnie z latami, ale nigdy do zera: połowa po trzech
    const wagi = dawne.map((a) => a.sila * 0.5 ** ((s.tydzien - a.tydzien) / 156));
    const razem = wagi.reduce((a, b) => a + b, 0);
    const los = strumien(s.ziarno, `dawna-sprawa/${s.tydzien}/${p.id}`);
    if (los.ulamek() >= w.t.parametry.aferyPamiec * razem * (faza(s) === 'kampania' ? 3 : 1) * (dzis > 1.5 ? 2 : 1)) continue;
    let r = los.ulamek() * razem;
    const a = dawne.find((_, i) => (r -= wagi[i]!) <= 0) ?? dawne[0]!;
    a.odslona = s.tydzien;
    if (p.id === s.gracz) sprawa(karta(s, a.data, a.tydzien));
    else { uderz(s, p.id, a.sila, 1); zapisz(s, 'partie', `Wraca sprawa ${kiedy(a.data)}: dziennikarze mają nowe dokumenty, a ${p.nazwa} stare odpowiedzi.`, p.id); a.sila *= 0.55; }
  }
  x.afery = l.filter((a) => a.sila > 1 && s.tydzien - a.tydzien < 416).slice(-80);
}
function uderz(s: StanGry, id: string, sila: number, ile: number): void {
  dodajZuzycie(s, id, 0.55 * sila * ile); zmienOcene(s, id, 'wiarygodnosc', -0.18 * sila * ile); pchnij(s, id, -0.9 * sila * ile, 'Wraca dawna sprawa');
}
const karta = (s: StanGry, data: string, tydzien: number): Sprawa => ({
  klucz: `dawna-sprawa/${s.tydzien}`, typ: 'dawna-sprawa', tytul: `Wraca sprawa ${kiedy(data)}`, termin: s.tydzien + 1, domyslna: 'milczenie', dane: { tydzien: String(tydzien) }, obraz: 'redakcja',
  tekst: 'Redakcja znalazła w archiwum teczkę, o której wszyscy woleli zapomnieć. Jutro publikuje ją z nowymi dokumentami i pyta, co się od tamtej pory zmieniło.',
  opcje: [
    { id: 'przeprosiny', tekst: 'Mówimy wszystko i przepraszamy', opis: 'Dziś zaboli najbardziej. Potem nie będzie już do czego wracać.' },
    { id: 'dokumenty', tekst: 'Pokazujemy własne dokumenty', opis: 'Działa, jeśli lider zna się na rzeczy. Inaczej dokumenty czytają prawnicy przeciwnika.' },
    { id: 'milczenie', tekst: 'Nie komentujemy', opis: 'Tydzień szumu. Teczka wraca na półkę i czeka.' },
  ],
});
export function rozstrzygnijDawnaSprawe(s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const a = (s.przeplywy.afery ?? []).find((y) => y.partia === s.gracz && y.tydzien === Number(x.dane['tydzien']));
  const sila = a?.sila ?? AFERA;
  let opis: string;
  if (opcja === 'przeprosiny') { uderz(s, s.gracz, sila, 1.2); zmienOcene(s, s.gracz, 'lider', 0.8); if (a) a.sila = 0; opis = 'Konferencja trwa godzinę i kończą się pytania. Sprawa jest zamknięta.'; }
  else if (opcja === 'dokumenty') {
    const udane = strumien(s.ziarno, `${x.klucz}/dokumenty`).ulamek() < ogranicz((partia(s, s.gracz).lider.cechy.kompetencje - 20) / 80, 0.1, 0.9);
    uderz(s, s.gracz, sila, udane ? 0.3 : 1.5); if (a) a.sila *= udane ? 0.3 : 0.8;
    opis = udane ? 'Dokumenty się zgadzają. Redakcja publikuje je na siódmej stronie.' : 'W dokumentach jest strona, której nikt wcześniej nie przeczytał.';
  } else { uderz(s, s.gracz, sila, 0.8); if (a) a.sila *= 0.7; opis = 'Przez tydzień wszyscy pytają, dlaczego nikt nie odpowiada.'; }
  zapisz(s, 'decyzja', `${x.tytul}: ${opis}`, s.gracz, true);
  return { ok: true, opis };
}
