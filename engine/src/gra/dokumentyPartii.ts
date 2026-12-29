/** Dokumenty, które podpisuje lider: deklaracja programowa, umowa koalicyjna i porozumienie o wspólnej liście. Do tego same podpisy, także pod raportami. */
import { dataSlownie, dodajDni } from '../kalendarz.ts';
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import type { Raport20 } from './raporty.ts';
import { nazwaOsoby, partia, znajdz, type StanGry, type Swiat } from './stan.ts';
import { izbaPl } from './ustawy.ts';

/** Pole podpisu ma 600 na 180 jednostek, a kreski to liczby całkowite, żeby podpis nie rozdymał zapisu gry. */

const KRESKI = /^(M\d{1,3} \d{1,3}(L\d{1,3} \d{1,3})*)+$/;
interface Podpis { kreski: string; data: string; kto: string }
export interface Strona { kto: string; rola: string; podpis: Podpis | null; /** To miejsce na podpis gracza. */ nasza: boolean }
type RodzajPartyjny = 'program' | 'umowa' | 'lista';

const nasza = (s: StanGry) => s.porozumienia.parlament.find((x) => x.czlonkowie.includes(s.gracz) && x.czlonkowie.length > 1);
const koalicjanci = (s: StanGry): string[] => (s.rzad.udzial[s.gracz] && !s.rzad.ustepuje ? Object.keys(s.rzad.udzial).filter((p) => s.rzad.udzial[p] && s.partie.some((q) => q.id === p && q.wycofana === undefined)) : []);

export function dokumentyPartii(s: StanGry): { rodzaj: RodzajPartyjny; numer: number; tytul: string; opis: string }[] {
  const l = nasza(s);
  const skrot = (id: string): string => partia(s, id).skrot;
  return [
    { rodzaj: 'program', numer: Number(s.data.slice(0, 4)), tytul: 'Deklaracja programowa', opis: 'Poglądy i obietnice, pod którymi podpisuje się lider' },
    ...(koalicjanci(s).length > 1 ? [{ rodzaj: 'umowa' as const, numer: s.rzad.od, tytul: 'Umowa koalicyjna', opis: koalicjanci(s).map(skrot).join(', ') }] : []),
    ...(l ? [{ rodzaj: 'lista' as const, numer: s.parlament.kadencja, tytul: 'Porozumienie wyborcze', opis: l.nazwa }] : []),
  ];
}

/** Podpis z nazwiska: dla innych liderów i dla graczy, którzy nie mogą rysować. Ta sama osoba podpisuje się zawsze tak samo. */
function podpisZNazwiska(ziarno: string | number, nazwa: string): string {
  const los = strumien(ziarno, `podpis/${nazwa}`);
  // Każdy ma swoją rękę: pochylenie, szerokość pętli i to, jak szybko podpis przechodzi w kreskę
  const [pochyl, luz, niechluj, fala] = [0.05 + 0.6 * los.ulamek(), 0.35 + 0.9 * los.ulamek(), 0.3 + 0.65 * los.ulamek(), los.ulamek() < 0.45];
  const litery = Math.min(15, Math.max(5, Math.round(nazwa.length * (0.45 + 0.45 * los.ulamek()))));
  const krok = Math.min(32, 500 / litery);
  const [x0, wys] = [40, 26 + 20 * los.ulamek()];
  let d = '';
  const punkt = (x: number, y: number): void => { d += `${d ? 'L' : 'M'}${Math.round(Math.min(599, Math.max(0, x)))} ${Math.round(Math.min(179, Math.max(0, y)))}`; };
  for (let i = 0; i < litery; i++) {
    // Pierwsze litery imienia i nazwiska są wielkie, reszta to coraz bardziej niedbałe pętle
    const duza = i === 0 || i === Math.round((litery * nazwa.indexOf(' ')) / nazwa.length);
    const h = (duza ? 2.1 : 0.45 + 0.7 * los.ulamek()) * wys * (1 - (niechluj * i) / litery);
    const s = duza ? 1.3 : fala ? 0.1 : luz * (0.7 + 0.5 * los.ulamek());
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * Math.PI; const y = (h / 2) * (1 - Math.cos(a)); punkt(x0 + krok * (i + k / 12) + 0.42 * krok * s * Math.sin(a) + pochyl * y, 112 - y + 2 * los.ulamek()); }
  }
  const kon = x0 + krok * litery;
  return `${d}M${Math.round(x0 + 20)} ${Math.round(134 + 8 * los.ulamek())}L${Math.round(kon / 2)} ${Math.round(126 + 8 * los.ulamek())}L${Math.round(Math.min(590, kon + 20))} ${Math.round(120 + 10 * los.ulamek())}`;
}
export function podpiszDokument(s: StanGry, d: { id: string; kreski: string | null; /** Podpis z nazwiska zamiast rysunku. */ sam?: boolean }): Odpowiedz {
  if (!/^[a-z]+-[\w+-]{1,120}$/.test(d.id)) return { ok: false, powod: 'Nie ma takiego dokumentu.' };
  const l = (s.podpisy ??= {});
  if (d.kreski === null && !d.sam) { delete l[d.id]; return { ok: true, opis: 'Podpis usunięty. Dokument czeka na nowy.' }; }
  const kto = nazwaOsoby(partia(s, s.gracz).lider);
  const kreski = d.sam ? podpisZNazwiska(s.ziarno, kto) : d.kreski!;
  if (kreski.length > 20_000 || !KRESKI.test(kreski)) return { ok: false, powod: 'Tego podpisu nie da się zapisać. Spróbuj prościej.' };
  l[d.id] = { kreski, data: s.data, kto };
  return { ok: true, opis: 'Dokument podpisany.' };
}
export const stronaGracza = (s: StanGry, id: string, rola: string): Strona => ({ kto: s.podpisy?.[id]?.kto ?? nazwaOsoby(partia(s, s.gracz).lider), rola, podpis: s.podpisy?.[id] ?? null, nasza: true });

export function dokumentPartii(w: Swiat, s: StanGry, rodzaj: RodzajPartyjny): Raport20 | null {
  const p = partia(s, s.gracz);
  const spis = dokumentyPartii(s).find((x) => x.rodzaj === rodzaj);
  if (!spis) return null;
  const program = (id: string): string => znajdz(w.t.programy, id, 'program').nazwa;
  const wspolne = {
    rodzaj, sygnatura: `${rodzaj === 'program' ? 'D' : rodzaj === 'umowa' ? 'U' : 'W'}/${s.data.slice(0, 4)}/${p.skrot.toUpperCase()}`, data: s.data, trwa: false, tytul: spis.tytul,
    partie: Object.fromEntries(s.partie.map((q) => [q.id, { nazwa: q.nazwa, skrot: q.skrot, kolor: q.kolor }])),
  };
  const rola = (q: string): string => `w imieniu partii ${partia(s, q).nazwa}`;
  // Druga strona podpisuje od razu: dokument leży przed graczem jako ostatnim
  const strony = (id: string, l: readonly string[], data: string): Strona[] => [stronaGracza(s, id, rola(s.gracz)), ...l.filter((q) => q !== s.gracz).map((q) => { const kto = nazwaOsoby(partia(s, q).lider); return { kto, rola: rola(q), podpis: { kreski: podpisZNazwiska(s.ziarno, kto), data, kto }, nasza: false }; })];
  if (rodzaj === 'program') {
    const id = `program-${spis.numer}`;
    const poz = s.nastroje.pozycje[p.id] ?? [];
    const osie = w.t.osie.map((o) => ({ o, x: poz[w.t.model.osie.indexOf(o.id)] ?? 4 }));
    const mocne = [...osie].sort((a, b) => Math.abs(b.x - 4) - Math.abs(a.x - 4)).slice(0, 3);
    const linia = w.linia(p.linia);
    return {
      ...wspolne, id, nadtytul: `${p.nazwa} · ${spis.numer} r.`, okres: `${spis.numer} r.`, wydawca: `Zarząd partii ${p.nazwa}`, haslo: linia.nazwa,
      glowne: [{ nazwa: 'Obietnice', wartosc: String(p.obietnice.length) }, { nazwa: 'Członkowie', wartosc: p.czlonkowie.toLocaleString('pl-PL') }],
      skrot: [linia.opis, ...mocne.map(({ o, x }) => `${o.nazwa}: ${(x < 4 ? o.lewy : o.prawy).toLowerCase()}.`)],
      sekcje: [
        { id: 'poglady', tytul: 'W co wierzymy', bloki: [{ typ: 'tabela', tytul: 'Nasze stanowisko', kolumny: [{ nazwa: 'Sprawa' }, { nazwa: 'Kierunek' }, { nazwa: 'Siła' }], pusta: '', wiersze: osie.map(({ o, x }) => { const d = Math.abs(x - 4); return [o.nazwa, d < 0.4 ? 'Pośrodku' : x < 4 ? o.lewy : o.prawy, d < 0.4 ? '–' : d < 1.2 ? 'umiarkowanie' : d < 2.1 ? 'wyraźnie' : 'zdecydowanie']; }) }] },
        { id: 'obietnice', tytul: 'Co obiecujemy', bloki: [{ typ: 'tabela', tytul: 'Obietnice programowe', kolumny: [{ nazwa: 'Obietnica' }, { nazwa: 'Od' }, { nazwa: 'Dotyczy' }], pusta: 'Na razie nie składamy obietnic. Dodasz je na ekranie „Moja partia”.', wiersze: p.obietnice.map((x) => { const q = znajdz(w.t.programy, x.program, 'program'); return [q.nazwa, dataSlownie(dodajDni(s.data, 7 * (x.tydzien - s.tydzien))), znajdz(w.t.problemy, q.problem, 'problem').nazwa]; }) }] },
        { id: 'slowo', tytul: 'Słowo lidera', bloki: [{ typ: 'wniosek', tekst: 'Podpisuję ten program i wiem, że wyborcy mają dobrą pamięć, a redakcje jeszcze lepszą.' }] },
      ],
      strony: strony(id, [], s.data),
    };
  }
  if (rodzaj === 'umowa') {
    const l = koalicjanci(s);
    const id = `umowa-${spis.numer}-${[...l].sort().join('+')}`;
    const od = dodajDni(s.data, 7 * (s.rzad.od - s.tydzien));
    const premier = [...l].sort((a, b) => s.rzad.udzial[b]! - s.rzad.udzial[a]!)[0]!;
    const ministrowie = (q: string): string[] => w.t.resorty.filter((r) => s.osoby.find((o) => o.id === s.rzad.ministrowie[r.id])?.partia === q).map((r) => r.nazwa);
    const zasady = l.flatMap((q) => { const x = s.rzad.umowa[q]; return x ? [...(x.marszalek ? [[partia(s, q).skrot, `Fotel marszałka ${izbaPl(w, 0).d}`]] : []), ...(x.sumienie ? [[partia(s, q).skrot, 'Wolne głosowania w sprawach światopoglądowych']] : []), ...(x.rezygnacje ?? []).map((r) => [partia(s, q).skrot, `Rząd nie rusza: ${program(r)}`])] : []; });
    return {
      ...wspolne, id, nadtytul: 'Umowa o wspólnym rządzie', okres: `od ${dataSlownie(od)}`, wydawca: 'Strony umowy', haslo: l.map((q) => partia(s, q).nazwa).join(' · '),
      glowne: [{ nazwa: 'Strony', wartosc: String(l.length) }, { nazwa: 'Wspólne projekty', wartosc: String(s.rzad.postulaty.length) }, { nazwa: 'Już spełnione', wartosc: String(s.rzad.postulaty.filter((x) => x.spelniony).length) }],
      skrot: [`Na czele rządu staje osoba wskazana przez partię ${partia(s, premier).nazwa}.`, 'Strony głosują wspólnie nad budżetem i wotum zaufania.', 'Złamanie umowy zwalnia pozostałe strony z lojalności.'],
      sekcje: [
        { id: 'teki', tytul: 'Podział ministerstw', bloki: [{ typ: 'tabela', tytul: 'Kto za co odpowiada', kolumny: [{ nazwa: 'Partia' }, { nazwa: 'Ministerstwa' }], pusta: '', wiersze: l.map((q) => [partia(s, q).nazwa, ministrowie(q).join(', ') || 'bez teki']) }] },
        { id: 'postulaty', tytul: 'Wspólne projekty', bloki: [{ typ: 'tabela', tytul: 'Postulaty stron', kolumny: [{ nazwa: 'Projekt' }, { nazwa: 'Na życzenie' }, { nazwa: 'Stan' }], pusta: 'Strony nie wpisały żadnych projektów.', wiersze: s.rzad.postulaty.map((x) => [program(x.program), partia(s, x.partia).skrot, x.spelniony ? 'spełniony' : 'czeka']) }] },
        { id: 'zasady', tytul: 'Zasady i czerwone linie', bloki: [{ typ: 'tabela', tytul: 'Ustalenia dodatkowe', kolumny: [{ nazwa: 'Dla' }, { nazwa: 'Ustalenie' }], pusta: 'Bez dodatkowych ustaleń.', wiersze: zasady }] },
      ],
      strony: strony(id, l, od),
    };
  }
  const k = nasza(s)!;
  const id = `lista-${spis.numer}-${[...k.czlonkowie].sort().join('+')}`;
  const pr = (x: number | undefined): string => `${Math.round(100 * (x ?? 0))}%`;
  return {
    ...wspolne, id, nadtytul: k.forma === 'koalicja' ? 'Koalicyjny komitet wyborczy' : 'Wspólna lista', okres: `${spis.numer}. kadencja`, wydawca: 'Strony porozumienia', haslo: k.nazwa,
    glowne: [{ nazwa: 'Strony', wartosc: String(k.czlonkowie.length) }],
    skrot: [`Listy zgłasza partia ${partia(s, k.gospodarz).nazwa}.`, 'Strony nie wystawiają przeciw sobie kandydatów.', 'Zerwanie porozumienia przed wyborami obciąża tego, kto odchodzi.'],
    sekcje: [{ id: 'podzial', tytul: 'Podział miejsc', bloki: [{ typ: 'tabela', tytul: 'Miejsca, pierwsze miejsca i pieniądze', kolumny: [{ nazwa: 'Partia' }, { nazwa: 'Miejsca', liczba: true }, { nazwa: 'Jedynki', liczba: true }, { nazwa: 'Subwencja', liczba: true }], pusta: '', wiersze: k.czlonkowie.map((q) => [partia(s, q).nazwa, pr(k.udzialy[q]), pr(k.jedynki[q]), pr(k.subwencja[q])]) }] }],
    strony: strony(id, k.czlonkowie, s.data),
  };
}
