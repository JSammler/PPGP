/**
 * Archiwum wypowiedzi: redakcje pamiętają, co partia obiecała i z kim „nigdy”. Gdy czyny pójdą w inną stronę, ktoś puści stare nagranie.
 * Tu też żyją rozmowy w studiu w noc wyborczą, bo to w nich najłatwiej powiedzieć coś, do czego się wraca.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { najblizszyRywal, zastosuj, zmienOcene } from './skutki.ts';
import { pchnij } from './rozped.ts';
import { ogranicz, partia, zapisz, znajdz, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import type { Slowo } from './stanOpowiesci.ts';

type Dodaj = (x: Sprawa) => void;
const MAKS = 60;
const slowa = (s: StanGry): Slowo[] => (s.slowa ??= []);
export function powiedz(s: StanGry, x: Pick<Slowo, 'gdzie' | 'tekst' | 'rodzaj' | 'czego' | 'znak'>): void {
  const l = slowa(s);
  if (l.some((y) => y.rodzaj === x.rodzaj && y.czego === x.czego && y.znak === x.znak && !y.wypomniane)) return;
  s.slowa = [...l, { ...x, nr: (l.at(-1)?.nr ?? 0) + 1, tydzien: s.tydzien, data: s.data }].slice(-MAKS);
}
/** Szuka sprzeczności między słowami a czynami. Zwraca opis tego, co się nie zgadza. */
function sprzecznosc(s: StanGry, x: Slowo): string | null {
  const ja = s.gracz;
  if (x.rodzaj === 'koalicja') {
    if (x.znak > 0) return null;
    const razem = s.rzad.udzial[ja] && s.rzad.udzial[x.czego] ? 'rządzicie razem' : s.wybory.bloki.some((b) => b.includes(ja) && b.includes(x.czego)) ? 'idziecie na wspólnej liście' : s.wspolneKolo && s.wspolneKolo.czlonkowie.includes(ja) && s.wspolneKolo.czlonkowie.includes(x.czego) ? 'macie wspólne koło' : null;
    return razem ? `Dziś ${razem}.` : null;
  }
  for (const d of s.parlament.druki) {
    if (d.data < x.data || !d.tresc.includes(x.czego) || (d.rodzaj !== 'program' && d.rodzaj !== 'uchylenie')) continue;
    const g = d.glosowania.filter((y) => !y.komisja).findLast((y) => y.kluby[ja]);
    const st = g?.kluby[ja]?.stanowisko;
    if (!g || g.data <= x.data || !st || st === 'wolne' || st === 'wstrzymuje') continue;
    const za = (st === 'za') === (d.rodzaj === 'program');
    if (za !== x.znak > 0) return `W głosowaniu ${g.data} klub zagłosował odwrotnie.`;
  }
  return null;
}
export function tydzienSlow(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const p = partia(s, s.gracz);
  for (const o of p.obietnice) if (o.tydzien >= s.tydzien - 1) { const pr = w.program(o.program); powiedz(s, { gdzie: 'konferencja programowa', tekst: `Zrobimy to: ${pr.nazwa}.`, rodzaj: 'obietnica', czego: pr.id, znak: 1 }); }
  for (const q of s.samorzad.bezKoalicji) powiedz(s, { gdzie: 'uchwała zarządu', tekst: `Z partią ${partia(s, q).nazwa} nie wchodzimy w żadne koalicje.`, rodzaj: 'koalicja', czego: q, znak: -1 });
  if (s.tydzien - (s.ostatnieWydarzenia['slowa'] ?? -99) < 7) return;
  const los = strumien(s.ziarno, `slowa/${s.tydzien}`);
  for (const x of slowa(s)) {
    if (x.wypomniane || s.tydzien - x.tydzien < 2) continue;
    const co = sprzecznosc(s, x);
    if (!co || los.ulamek() > 0.5) continue;
    x.wypomniane = s.data; s.ostatnieWydarzenia['slowa'] = s.tydzien;
    const m = w.t.media[los.calkowita(w.t.media.length)]!;
    pchnij(s, p.id, -2.5, 'Stare nagranie');
    dodaj({
      klucz: `slowa/${x.nr}`, typ: 'slowa', tytul: `${m.nazwa} przypomina Wasze słowa`, termin: s.tydzien + 3, domyslna: 'milczenie', dane: { nr: x.nr, medium: m.nazwa }, obraz: 'studio', watek: 'Archiwum wypowiedzi',
      tekst: `Na ekranie stare nagranie, ${x.data}, ${x.gdzie}: „${x.tekst}”. ${co} Prowadzący pyta: kiedy mówiliście prawdę?`,
      opcje: [
        { id: 'przyznanie', tekst: 'Zmieniliśmy zdanie i powiemy dlaczego', opis: 'Boli chwilę. Uczciwość lidera decyduje, czy ludzie uwierzą.' },
        { id: 'okolicznosci', tekst: 'Zmieniły się okoliczności', opis: 'Klasyka. Rzecznik zna to na pamięć, dziennikarze też.' },
        { id: 'atak', tekst: 'Zaatakować: wycięte z kontekstu', opis: 'Nasi uwierzą. Redakcja puści całość.' },
        { id: 'milczenie', tekst: 'Nie komentować', opis: 'Nagranie pożyje kilka dni bez Was.' },
      ],
    });
    return;
  }
}
export function rozstrzygnijSlowa(s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const p = partia(s, s.gracz);
  const los = strumien(s.ziarno, `slowa/${x.klucz}/${opcja}`).ulamek();
  const c = p.lider.cechy;
  const wynik = (udane: boolean, wiar: number, rozp: number, lider: number, tak: string, nie: string): Odpowiedz => { zmienOcene(s, p.id, 'wiarygodnosc', wiar); zmienOcene(s, p.id, 'lider', lider); pchnij(s, p.id, rozp, 'Odpowiedź na stare nagranie'); const opis = udane ? tak : nie; zapisz(s, 'decyzja', `${x.tytul}: ${opis}`, p.id); return { ok: true, opis }; };
  if (opcja === 'przyznanie') { const u = los < 0.3 + c.uczciwosc / 130; return u ? wynik(true, 0.8, 1, 0.8, 'Trzy minuty bez uników. Prowadzący nie ma drugiego pytania.', '') : wynik(false, -1.6, -2, 0, '', 'Wyjaśnienie trwa dłużej niż nagranie i nikt go nie cytuje.'); }
  if (opcja === 'okolicznosci') { const u = los < 0.2 + c.medialnosc / 160; return u ? wynik(true, -0.7, 1, 0, 'Rozmowa skręca na bieżące sprawy. Ulga w sztabie.', '') : wynik(false, -1.8, -2, -0.5, '', '„Okoliczności” zostają hasłem tygodnia.'); }
  if (opcja === 'atak') { s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.5, 0, 100); const u = los < 0.2 + c.charyzma / 190; return u ? wynik(true, -0.9, 3, 0, 'Wasi klaszczą, a redakcja się tłumaczy.', '') : wynik(false, -2.6, -3, -1, '', 'Redakcja puszcza nagranie w całości. Kontekst niczego nie zmienia.'); }
  return wynik(true, -1.4, -1.5, 0, 'Nagranie krąży kilka dni. Nikt z Was go nie komentuje, a to też jest komentarz.', '');
}

// ---------- Rozmowa w studiu ----------
const kluczStudia = (s: StanGry): string | null => { const x = s.wyniki.at(-1); return x && x.data >= s.data.slice(0, 8) && x.data <= s.data ? `studio/${x.id}` : null; };
export function widokStudia(w: Swiat, s: StanGry) {
  const x = s.wyniki.at(-1);
  const klucz = kluczStudia(s);
  if (!x || !klucz || x.rodzaj === 'glowa' || s.ostatnieWydarzenia[klucz] !== undefined) return null;
  const i = x.listy.findIndex((l) => l.czlonkowie?.includes(s.gracz) || l.id === s.gracz);
  const moj = x.listy[i]?.procent ?? 0;
  const przed = s.wyniki.slice(0, -1).findLast((y) => y.rodzaj === x.rodzaj)?.listy.find((l) => l.czlonkowie?.includes(s.gracz) || l.id === s.gracz)?.procent ?? null;
  const kiedy = moj < 5 ? 'pod-progiem' : przed !== null && moj < przed - 1.5 ? 'porazka' : 'sukces';
  const los = strumien(s.ziarno, klucz);
  const pula = w.t.studio.filter((q) => q.kiedy === kiedy);
  const q = pula[los.calkowita(Math.max(1, pula.length))];
  const drugie = w.t.studio.filter((y) => y.kiedy === 'zawsze');
  const lista = [q, x.rodzaj === 'parlament' ? drugie[los.calkowita(drugie.length)] : undefined].filter((y) => y !== undefined);
  const rywal = najblizszyRywal(w, s, s.gracz);
  const nazwa = rywal ? partia(s, rywal).nazwa : '';
  return { pytania: lista.map((y) => ({ id: y.id, pytanie: y.pytanie.replaceAll('{rywal}', nazwa), odpowiedzi: y.odpowiedzi.map((o) => ({ id: o.id, tekst: o.tekst.replaceAll('{rywal}', nazwa) })) })) };
}
export function odpowiedzWStudiu(w: Swiat, s: StanGry, d: { pytanie: string; odpowiedz: string; ostatnie: boolean }): Odpowiedz {
  const klucz = kluczStudia(s);
  if (!klucz || s.ostatnieWydarzenia[klucz] !== undefined) return { ok: false, powod: 'Kamery już zgasły.' };
  const q = znajdz(w.t.studio, d.pytanie, 'pytanie');
  // Wyjście bez komentarza: kamery gasną, nikt nie ma czego cytować
  if (!d.odpowiedz) { s.ostatnieWydarzenia[klucz] = s.tydzien; return { ok: true, opis: 'Lider wychodzi bez komentarza. Prowadząca zostaje z pytaniem i pustym krzesłem.' }; }
  const o = znajdz(q.odpowiedzi, d.odpowiedz, 'odpowiedź');
  if (s.ostatnieWydarzenia[`${klucz}/${q.id}`] !== undefined) return { ok: false, powod: 'Na to pytanie już padła odpowiedź.' };
  s.ostatnieWydarzenia[`${klucz}/${q.id}`] = s.tydzien;
  if (d.ostatnie) s.ostatnieWydarzenia[klucz] = s.tydzien;
  zastosuj(w, s, o.skutki, s.gracz, 'Rozmowa w studiu wyborczym');
  const rywal = najblizszyRywal(w, s, s.gracz);
  const nazwa = rywal ? partia(s, rywal).nazwa : '';
  if (o.koalicja && rywal) {
    const [ja, on] = [partia(s, s.gracz), partia(s, rywal)];
    const ile = o.koalicja === 'otwarci' ? 14 : o.koalicja === 'nigdy' ? -26 : 0;
    if (ile) { on.relacje[ja.id] = ogranicz((on.relacje[ja.id] ?? 0) + ile, -100, 100); ja.relacje[rywal] = ogranicz((ja.relacje[rywal] ?? 0) + ile / 2, -100, 100); powiedz(s, { gdzie: 'studio wyborcze', tekst: o.tekst.replaceAll('{rywal}', nazwa), rodzaj: 'koalicja', czego: rywal, znak: ile > 0 ? 1 : -1 }); }
  }
  zapisz(s, 'decyzja', `Studio wyborcze: „${o.tekst.replaceAll('{rywal}', nazwa)}”`, s.gracz, true);
  return { ok: true, opis: o.komentarz.replaceAll('{rywal}', nazwa) };
}
export const widokSlow = (s: StanGry) => [...(s.slowa ?? [])].reverse().map((x) => ({ ...x, zagrozenie: x.wypomniane ? null : sprzecznosc(s, x) }));
