/** Związki, Kościół, biznes, organizacje społeczne i samorządowe: mają żądania, pamięć i sposoby nacisku. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { pozycjaPartii } from './opinia.ts';
import { dniDoWyborow, dodajWplyw, faza, zastosuj, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, mld, ogranicz, partia, zapisz, znajdz, type OrganizacjaGry, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import { przeszkodaProjektu, szefRzadu, wniesProjekt } from './ustawy.ts';

type Dane = Swiat['t']['organizacje']['lista'][number];
type Dodaj = (x: Sprawa) => void;
const dane = (w: Swiat, id: string): Dane => znajdz(w.t.organizacje.lista, id, 'organizacja');
const metoda = (w: Swiat, id: string) => znajdz(w.t.organizacje.metody, id, 'metoda');
const program = (w: Swiat, id: string) => znajdz(w.t.programy, id, 'program');
/** Do czego dąży stosunek do partii, gdy nic się nie dzieje: do podobieństwa poglądów. */
const zPogladow = (w: Swiat, s: StanGry, d: Dane, p: string): number => ogranicz(34 - 15 * Math.abs(d.kierunek - pozycjaPartii(w, s, p, d.os)), -45, 40);

export function organizacjeNaStart(w: Swiat, s: StanGry): void {
  s.organizacje = Object.fromEntries(w.t.organizacje.lista.map((d) => {
    const los = strumien(s.ziarno, `organizacja/${d.id}`);
    return [d.id, { wobec: Object.fromEntries(grajace(w, s).map((p) => [p.id, Math.round(zPogladow(w, s, d, p.id) + 16 * (los.ulamek() - 0.5))])), napiecie: Math.round(20 + 30 * los.ulamek()), zadanie: null, protest: null, spotkanie: -99, poparcie: null } satisfies OrganizacjaGry];
  }));
}
/** Czego chce: ustawy, która najbardziej pomaga jej ludziom i leży blisko jej poglądów. */
function noweZadanie(w: Swiat, s: StanGry, d: Dane): string | null {
  const los = strumien(s.ziarno, `zadanie/${d.id}/${s.tydzien}`);
  const zajete = new Set([...s.rzad.programy.map((p) => p.id), ...Object.values(s.organizacje).flatMap((o) => (o.zadanie ? [o.zadanie.program] : []))]);
  const x = w.t.programy.filter((p) => !p.ue && !zajete.has(p.id)).map((p) => {
    const grupy = p.skutki.reduce((a, q) => a + (q.co === 'grupa' && d.grupy.includes(q.id) ? q.delta : 0), 0);
    return [grupy / 4 + (d.problemy.includes(p.problem) ? 1.2 : 0) + (p.os === d.os ? 1 - 0.5 * Math.abs(p.kierunek - d.kierunek) : 0) + 1.3 * los.ulamek(), p.id] as const;
  }).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))[0];
  return x && x[0] > 1.2 ? x[1] : null;
}
export const zmienStosunek = (o: OrganizacjaGry, p: string, d: number): void => { o.wobec[p] = ogranicz((o.wobec[p] ?? 0) + d, -100, 100); };

export function tydzienOrganizacji(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const szef = szefRzadu(s);
  const partie = grajace(w, s);
  for (const d of w.t.organizacje.lista) {
    const o = s.organizacje[d.id]!;
    const los = strumien(s.ziarno, `org/${d.id}/${s.tydzien}`);
    if (s.tydzien % 4 === d.id.length % 4) for (const p of partie) zmienStosunek(o, p.id, 0.08 * (zPogladow(w, s, d, p.id) - (o.wobec[p.id] ?? 0)));
    const problem = d.problemy.reduce((a, q) => a + s.spoleczenstwo.problemy[q]!.poziom, 0) / d.problemy.length;
    const grupy = d.grupy.reduce((a, q) => a + s.spoleczenstwo.grupy[q]!, 0) / d.grupy.length;
    const cel = 12 + 0.55 * Math.max(0, problem - 35) + 0.5 * (50 - grupy) - 0.12 * (szef ? o.wobec[szef] ?? 0 : 0) + 22 * d.nerwowosc + (o.zadanie && o.zadanie.termin < s.tydzien ? 18 : 0);
    o.napiecie = ogranicz(o.napiecie + 0.06 * (cel - o.napiecie) + 2.4 * (los.ulamek() - 0.5), 0, 100);
    // Spełnione żądanie zapamiętują rządzącym na długo
    if (o.zadanie && s.rzad.programy.some((p) => p.id === o.zadanie!.program)) {
      for (const p of Object.keys(s.rzad.udzial)) zmienStosunek(o, p, p === szef ? 24 : 14);
      const kto = s.rzad.programy.find((p) => p.id === o.zadanie!.program)!.kto;
      if (!s.rzad.udzial[kto]) zmienStosunek(o, kto, 20);
      zapisz(s, 'spoleczenstwo', `${d.nazwa}: „To nasz postulat”. Organizacja dziękuje za ustawę „${program(w, o.zadanie.program).nazwa}”.`);
      o.zadanie = null; o.napiecie *= 0.5; o.protest = null;
    }
    if (o.protest !== null) {
      zastosuj(w, s, metoda(w, d.metoda).skutki, szef || s.gracz, `${d.nazwa}: ${metoda(w, d.metoda).nazwa}`, 0.5 + 0.6 * d.sila);
      o.napiecie -= 5;
      if (s.tydzien >= o.protest) { o.protest = null; zapisz(s, 'spoleczenstwo', `${d.nazwa} kończy protest bez porozumienia.`); if (szef) zmienStosunek(o, szef, -6); }
      continue;
    }
    if (!o.zadanie) { if (o.napiecie > 42 && los.ulamek() < 0.1) { const x = noweZadanie(w, s, d); if (x) { o.zadanie = { program: x, termin: s.tydzien + 26 }; if (d.sila >= 0.5) zapisz(s, 'spoleczenstwo', `${d.nazwa} żąda od rządu: ${program(w, x).nazwa}.`); if (szef === s.gracz && d.sila >= 0.6) karta(w, s, d, x, dodaj); } } } else if (o.zadanie.termin < s.tydzien - 26) o.zadanie = null;
    const trwa = Object.values(s.organizacje).filter((x) => x.protest !== null).length;
    if (o.zadanie && o.napiecie > 66 && trwa < 3 && los.ulamek() < 0.09 * (0.5 + d.nerwowosc)) {
      o.protest = s.tydzien + 2 + los.calkowita(5);
      const m = metoda(w, d.metoda);
      zapisz(s, 'spoleczenstwo', `${d.nazwa}: zaczyna się ${m.nazwa}. ${m.opis} Żądanie: ${program(w, o.zadanie.program).nazwa}.`, undefined, d.sila >= 0.6);
      if (szef === s.gracz && !s.sprawy.some((x) => x.typ === 'protest')) kartaProtestu(w, s, d, o, dodaj);
      else if (szef && szef !== s.gracz && los.ulamek() < 0.35 + (partia(s, szef).lider.cechy.negocjacje - 50) / 120) { o.protest = s.tydzien + 1; o.napiecie *= 0.7; zmienStosunek(o, szef, 8); }
    }
  }
  if (faza(s) === 'kampania' && dniDoWyborow(s) <= 24) poparcia(w, s); else if (faza(s) === 'przed' && s.tydzien % 13 === 0) for (const o of Object.values(s.organizacje)) o.poparcie = null;
}
function karta(w: Swiat, s: StanGry, d: Dane, x: string, dodaj: Dodaj): void {
  if (s.sprawy.length >= 4 || s.sprawy.some((y) => y.typ === 'zadanie-org') || s.tydzien - (s.parlament.wnioski['zadanieOrg'] ?? -99) < 9) return;
  s.parlament.wnioski['zadanieOrg'] = s.tydzien;
  const p = program(w, x);
  dodaj({
    klucz: `zadanie-org/${d.id}/${s.tydzien}`, typ: 'zadanie-org', tytul: `${d.nazwa} stawia warunek`, termin: s.tydzien + 3, domyslna: 'rozmowy', dane: { organizacja: d.id },
    tekst: `Chcą ustawy: ${p.nazwa}. ${p.opis}${p.kosztMld > 0 ? ` Koszt: ${mld(p.kosztMld)} mld zł rocznie.` : ''} Mają pół roku cierpliwości, a potem: ${metoda(w, d.metoda).nazwa}.`,
    opcje: [{ id: 'projekt', tekst: 'Wnosimy projekt', opis: 'Rządowy projekt trafia do prac. Organizacja będzie pamiętać.' }, { id: 'rozmowy', tekst: 'Zapraszamy do stołu', opis: 'Kupujecie czas. Jak długo, zależy od negocjacji.' }, { id: 'nie', tekst: 'Mówimy „nie”', opis: 'Jasno i bez obietnic. Inne organizacje patrzą, wyborcy cenią stanowczość.' }],
  });
}
function kartaProtestu(w: Swiat, s: StanGry, d: Dane, o: OrganizacjaGry, dodaj: Dodaj): void {
  const p = program(w, o.zadanie!.program);
  dodaj({
    klucz: `protest/${d.id}/${s.tydzien}`, typ: 'protest', tytul: `${d.nazwa}: ${metoda(w, d.metoda).nazwa}`, termin: s.tydzien + 1, domyslna: 'przeczekaj', dane: { organizacja: d.id }, tekst: `${metoda(w, d.metoda).opis} Domagają się: ${p.nazwa}.`,
    opcje: [{ id: 'jedz', tekst: 'Lider jedzie rozmawiać', opis: 'Liczą się negocjacje i dotychczasowe stosunki.' }, { id: 'ustap', tekst: 'Ustępujemy: będzie projekt', opis: 'Protest się kończy, a inni widzą, że to działa.' }, { id: 'przeczekaj', tekst: 'Czekamy, aż się zmęczą', opis: 'Zwykle kończą po kilku tygodniach. Notowania rządu spadają co tydzień.' }],
  });
}
function wnies(w: Swiat, s: StanGry, x: string): string {
  const n = { rodzaj: 'program' as const, tresc: [x], tryb: s.rzad.udzial[s.gracz] ? 'rzadowy' as const : 'poselski' as const };
  if (przeszkodaProjektu(w, s, s.gracz, n)) { const p = partia(s, s.gracz); if (!p.obietnice.some((y) => y.program === x)) p.obietnice.push({ program: x, tydzien: s.tydzien }); return 'Projektu nie da się dziś wnieść, więc trafia do programu partii.'; }
  return wniesProjekt(w, s, s.gracz, n).ok ? 'Projekt rządowy trafia do prac.' : 'Projekt trafia do programu partii.';
}
export function rozstrzygnijOrganizacje(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const id = String(x.dane['organizacja']);
  const o = s.organizacje[id];
  const d = dane(w, id);
  const ja = partia(s, s.gracz);
  if (!o?.zadanie) return { ok: true, opis: 'Sprawa jest już nieaktualna.' };
  const z = (0.6 * ja.lider.cechy.negocjacje + 0.4 * ja.lider.cechy.charyzma - 50) / 60 + (o.wobec[ja.id] ?? 0) / 160;
  const los = strumien(s.ziarno, x.klucz).ulamek();
  if (opcja === 'projekt' || opcja === 'ustap') {
    zmienStosunek(o, ja.id, 10); o.napiecie *= 0.45; o.protest = null;
    // Ustępstwo pod naciskiem zachęca innych
    if (opcja === 'ustap') { zmienOcene(s, ja.id, 'lider', -1); for (const [k, q] of Object.entries(s.organizacje)) if (k !== id) q.napiecie = ogranicz(q.napiecie + 4, 0, 100); }
    return { ok: true, opis: wnies(w, s, o.zadanie.program) };
  }
  if (opcja === 'rozmowy') { const dobrze = los < 0.55 + z; o.napiecie = ogranicz(o.napiecie - (dobrze ? 22 : 5), 0, 100); if (dobrze) o.zadanie.termin += 13; zmienStosunek(o, ja.id, dobrze ? 5 : -2); return { ok: true, opis: dobrze ? 'Powstaje zespół roboczy. Macie kwartał spokoju.' : 'Rozmowy kończą się na wymianie stanowisk.' }; }
  if (opcja === 'nie') { zmienStosunek(o, ja.id, -14); o.napiecie = ogranicz(o.napiecie + 14, 0, 100); zmienOcene(s, ja.id, 'lider', 0.4); return { ok: true, opis: `${d.nazwa} zapowiada: ${metoda(w, d.metoda).nazwa}.` }; }
  if (opcja === 'jedz') { ja.dni = Math.max(0, ja.dni - 1); if (los < 0.42 + z) { o.protest = null; o.napiecie *= 0.55; zmienStosunek(o, ja.id, 9); zmienOcene(s, ja.id, 'lider', 1); return { ok: true, opis: 'Porozumienie podpisane nad ranem. Protest się kończy.' }; } zmienOcene(s, ja.id, 'lider', -0.5); return { ok: true, opis: 'Gwizdy zagłuszyły połowę rozmowy. Protest trwa.' }; }
  return { ok: true, opis: 'Rząd czeka. Oni też.' };
}
/** Dwa tygodnie przed wyborami organizacje mówią, na kogo głosować. */
function poparcia(w: Swiat, s: StanGry): void {
  const sr = srednia(w, s);
  for (const d of w.t.organizacje.lista) {
    const o = s.organizacje[d.id]!;
    if (o.poparcie !== null) continue;
    const naj = grajace(w, s).filter((p) => (sr[p.id] ?? 0) > 0.03).map((p) => [(o.wobec[p.id] ?? 0) + 20 * Math.min(0.3, sr[p.id]!), p.id] as const).sort((a, b) => b[0] - a[0])[0];
    if (!naj || naj[0] < 30) { o.poparcie = ''; continue; }
    o.poparcie = naj[1];
    dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: `Poparcie: ${d.nazwa}`, partia: naj[1], sila: 0.03 * d.sila });
    zapisz(s, 'wybory', `${d.nazwa} popiera partię ${partia(s, naj[1]).skrot}.`, naj[1], naj[1] === s.gracz);
  }
}
/** Rozmowa z inicjatywy gracza. `obietnica`: żądanie trafia do programu partii. */
export function spotkanieZOrganizacja(w: Swiat, s: StanGry, id: string, sposob: 'rozmowa' | 'obietnica'): Odpowiedz {
  const o = s.organizacje[id];
  const ja = partia(s, s.gracz);
  if (!o) return { ok: false, powod: 'Nie ma takiej organizacji.' };
  if (s.tydzien - o.spotkanie < 8) return { ok: false, powod: 'Niedawno rozmawialiście. Daj im czas.' };
  if (sposob === 'obietnica' && !o.zadanie) return { ok: false, powod: 'Ta organizacja niczego teraz nie żąda.' };
  if (sposob === 'obietnica' && ja.obietnice.some((x) => x.program === o.zadanie!.program)) return { ok: false, powod: 'To już jest w programie partii.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tym tygodniu czasu.' };
  ja.dni -= 1; o.spotkanie = s.tydzien;
  const d = dane(w, id);
  const ile = sposob === 'obietnica' ? 16 : 4 + (0.6 * ja.lider.cechy.negocjacje + 0.4 * ja.lider.cechy.charyzma) / 12;
  zmienStosunek(o, ja.id, ile);
  if (s.rzad.udzial[ja.id]) o.napiecie = ogranicz(o.napiecie - (sposob === 'obietnica' ? 14 : 8), 0, 100);
  if (sposob === 'obietnica') { ja.obietnice.push({ program: o.zadanie!.program, tydzien: s.tydzien }); zapisz(s, 'decyzja', `${ja.nazwa} obiecuje (${d.nazwa}): ${program(w, o.zadanie!.program).nazwa}.`, ja.id); }
  for (const g of d.grupy) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: `Rozmowy: ${d.nazwa}`, partia: ja.id, sila: 0.004 * d.sila * (w.sklonnosci(ja.id)[g] ?? 1) });
  return { ok: true, opis: sposob === 'obietnica' ? `„${program(w, o.zadanie!.program).nazwa}” trafia do programu partii. ${d.nazwa} to zapamięta.` : `${d.nazwa}: dobra rozmowa. Stosunki się poprawiają.` };
}
export function widokOrganizacji(w: Swiat, s: StanGry) {
  const szef = szefRzadu(s);
  return {
    rzadzimy: szef === s.gracz,
    lista: w.t.organizacje.lista.map((d) => {
      const o = s.organizacje[d.id]!;
      const m = metoda(w, d.metoda);
      const p = o.zadanie ? program(w, o.zadanie.program) : null;
      return { id: d.id, nazwa: d.nazwa, rodzaj: d.rodzaj, sila: d.sila, grupy: d.grupy.map((g) => znajdz(w.t.grupy, g, 'grupa').nazwa), metoda: m.nazwa, napiecie: Math.round(o.napiecie), wobec: Object.fromEntries(Object.entries(o.wobec).map(([k, v]) => [k, Math.round(v)])), protest: o.protest !== null ? o.protest - s.tydzien : null, poparcie: o.poparcie || null, spotkanie: s.tydzien - o.spotkanie >= 8,
        zadanie: p ? { nazwa: p.nazwa, opis: p.opis, koszt: p.kosztMld, zostalo: o.zadanie!.termin - s.tydzien, obiecane: partia(s, s.gracz).obietnice.some((x) => x.program === p.id) } : null };
    }),
  };
}
