/** Referenda ogólnokrajowe: trzy drogi do pytania, kilkutygodniowa kampania i wynik, który wiąże dopiero przy frekwencji ponad połowę. */
import { dodajDni, niedziela } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { regula } from '../reguly.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, glosZWyniku, prognozaGlosowania, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { mandaty } from './osoby.ts';
import { opiniaKraju, pozycjaPartii, udzialySondazowe } from './opinia.ts';
import { dodajWplyw, zastosuj, zmienOcene, zmienOpinie, faza } from './skutki.ts';
import { grajace, ogranicz, partia, wielkoscStruktur, zapisz, znajdz, type Referendum, type StanGry, type Swiat, type Wiekszosc, type ZdanieReferendum } from './stan.ts';
import { izbaPl, NEUTRALNE, przeszkodaProjektu, szefRzadu, wniesProjekt, zdanieRzadu } from './ustawy.ts';

export const KAMPANIA_REFERENDUM = [{ nazwa: 'Bez kampanii', zl: 0, sila: 0 }, { nazwa: 'Skromna', zl: 60_000, sila: 0.35 }, { nazwa: 'Zwykła', zl: 180_000, sila: 0.7 }, { nazwa: 'Duża', zl: 450_000, sila: 1.15 }] as const;
const PRZERWA = 40;
const pytanie = (w: Swiat, id: string) => znajdz(w.t.referenda, id, 'pytanie');
/** Czy partii bliżej do odpowiedzi „tak”: dodatnie tak, ujemne nie. */
export function wobecPytania(w: Swiat, s: StanGry, id: string, q: string): number {
  const p = pytanie(w, q);
  const poz = pozycjaPartii(w, s, id, p.os);
  return ogranicz(1.15 - 0.62 * Math.abs(poz - p.kierunek), -1.6, 1.2) + (p.program && partia(s, id).obietnice.some((x) => x.program === p.program) ? 0.8 : 0);
}
const potrzebnePodpisy = (w: Swiat, s: StanGry): number => regula(w.reguly(s).wybory, 'referendum-krajowe.podpisyLiczba', s.data).wartosc as number;
const klubWobec = (w: Swiat, s: StanGry, q: string, kto: string) => (p: string): Stanowisko => {
  if (p === kto) return { glos: 'za', wynik: 2, powody: [{ tekst: 'Nasz wniosek', sila: 2 }] };
  const mysli = wobecPytania(w, s, p, q);
  // Kto liczy na korzystny wynik, chętnie zapyta; rząd woli decydować sam
  const szansa = (procentTak(w, s, q, {}, {}) - 50) / 22;
  const x = 0.75 * mysli * (0.4 + Math.abs(szansa)) * Math.sign(szansa || 1) + 0.35 * (partia(s, p).relacje[kto] ?? 0) / 60 + (s.rzad.udzial[p] && !s.rzad.udzial[kto] ? -0.5 : 0) + (s.rzad.udzial[p] && s.rzad.udzial[kto] ? 0.6 : 0) - 0.1;
  return { glos: glosZWyniku(x), wynik: x, powody: [{ tekst: x > 0 ? 'Wynik byłby po naszej myśli' : 'To pytanie służy innym', sila: x }] };
};
const wniosek = (w: Swiat, s: StanGry, q: string, kto: string, izba: 0 | 1) => { const klub = klubWobec(w, s, q, kto); return { izba, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.referendumKraju'), klub, rzad: szefRzadu(s) ? zdanieRzadu(s, klub) : NEUTRALNE, wazne: true }; };
export const prognozaWniosku = (w: Swiat, s: StanGry, q: string, kto: string, izba: 0 | 1) => prognozaGlosowania(w, s, wniosek(w, s, q, kto, izba));

export function przeszkodaReferendum(w: Swiat, s: StanGry, kto: string, q: string, droga: Referendum['droga']): string | null {
  const r = s.referenda;
  const p = pytanie(w, q);
  if (r.trwa) return 'Trwa już procedura innego referendum.';
  if (faza(s) === 'po') return 'Poczekajcie na nowy parlament.';
  if (r.archiwum.some((x) => x.pytanie === q && s.data < dodajDni(x.data, 1460))) return 'Kraj niedawno odpowiedział na to pytanie.';
  if (s.tydzien - r.ostatnie < PRZERWA) return 'Ostatnie referendum było niedawno.';
  if (p.program && s.rzad.programy.some((x) => x.id === p.program)) return 'To już obowiązuje.';
  if (droga === 'izba') { const n = w.ustroj<number>(s, 'progi.referendum'); const m = mandaty(s, 0); const razem = (m[kto] ?? 0) + (s.rzad.udzial[kto] ? Object.keys(s.rzad.udzial).filter((x) => x !== kto).reduce((a, x) => a + (m[x] ?? 0), 0) : 0); if (razem < n) return `Wniosek musi podpisać ${n} ${izbaPl(w, 0).dCzlonkow}. Macie ${razem}.`; }
  if (droga === 'glowa' && s.glowa.partia !== kto) return `Tą drogą może pójść tylko ${w.t.kraj.ustroj.glowa}.`;
  if (droga === 'obywatele' && !p.obywatele) return 'Wniosek obywateli nie może dotyczyć podatków, wydatków państwa, obronności ani amnestii.';
  if (droga === 'obywatele' && wielkoscStruktur(partia(s, kto)) < 6) return 'Bez struktur w terenie nie zbierzecie tylu podpisów.';
  return null;
}
export function wniesReferendum(w: Swiat, s: StanGry, kto: string, q: string, droga: Referendum['droga']): Odpowiedz {
  const nie = przeszkodaReferendum(w, s, kto, q, droga);
  if (nie) return { ok: false, powod: nie };
  const p = partia(s, kto);
  if (kto === s.gracz) { if (p.dni < 1) return { ok: false, powod: 'Lider nie ma w tym tygodniu czasu.' }; p.dni -= 1; }
  s.referenda.ostatnie = s.tydzien;
  s.referenda.trwa = { pytanie: q, kto, droga, etap: droga === 'obywatele' ? 'podpisy' : 'wniosek', od: s.tydzien, termin: s.tydzien + (droga === 'obywatele' ? 14 : 2), podpisy: 0, stanowiska: {}, sila: {}, poziom: 1, sondaze: [] };
  zapisz(s, 'parlament', `${droga === 'glowa' ? `${w.t.kraj.ustroj.glowa} chce referendum` : `${p.nazwa} ${droga === 'obywatele' ? 'zbiera podpisy pod wnioskiem o referendum' : 'składa wniosek o referendum'}`}: ${pytanie(w, q).nazwa.toLowerCase()}.`, kto, true);
  return { ok: true, opis: droga === 'obywatele' ? `Zbiórka ruszyła. Potrzeba ${potrzebnePodpisy(w, s).toLocaleString('pl-PL')} podpisów w trzy miesiące.` : `Głosowanie za dwa tygodnie. ${izbaPl(w, droga === 'glowa' ? 1 : 0).m} decyduje bezwzględną większością.` };
}

/** Odsetek odpowiedzi „tak” przy danych stanowiskach partii. Nie zależy od losu. */
export function procentTak(w: Swiat, s: StanGry, q: string, stanowiska: Readonly<Record<string, ZdanieReferendum>>, sila: Readonly<Record<string, number>>): number {
  const p = pytanie(w, q);
  const kraj = 0.9 + (1.6 * (opiniaKraju(w, s, p.os) - 4) * (p.kierunek - 4)) / 3;
  const u = udzialySondazowe(w, s);
  let partie = 0;
  let kampania = 0;
  for (const [id, x] of Object.entries(u)) { const z = stanowiska[id]; const n = z === 'tak' ? 1 : z === 'nie' ? -1 : 0; partie += x * n; kampania += n * (sila[id] ?? 0) * (0.4 + x); }
  const uwaga = (s.spoleczenstwo.problemy[p.problem]!.uwaga - 40) / 90;
  return 100 / (1 + Math.exp(-(kraj + 1.5 * partie + 0.05 * kampania + uwaga)));
}
export function frekwencjaReferendum(w: Swiat, s: StanGry, r: Referendum): number {
  const u = udzialySondazowe(w, s);
  const p = pytanie(w, r.pytanie);
  let glos = 0, bojkot = 0, moc = 0;
  for (const [id, x] of Object.entries(u)) { const z = r.stanowiska[id]; if (z === 'bojkot') bojkot += x; else if (z === 'tak' || z === 'nie') { glos += x; moc += (r.sila[id] ?? 0) * (0.3 + x); } }
  const samo = 6 + 0.3 * s.spoleczenstwo.problemy[p.problem]!.uwaga + 24 * glos + 2.2 * Math.min(8, moc) - 14 * bojkot;
  // Przy urnie w dniu wyborów większość bierze i drugą kartę
  return ogranicz(r.razem ? 0.45 * samo + 48 - 24 * bojkot : samo, 5, 82);
}
function ustawStanowiska(w: Swiat, s: StanGry, r: Referendum): void {
  const przewaga = procentTak(w, s, r.pytanie, Object.fromEntries(grajace(w, s).map((p) => [p.id, wobecPytania(w, s, p.id, r.pytanie) > 0 ? 'tak' : 'nie'])), {}) - 50;
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz && r.stanowiska[p.id]) continue;
    const x = wobecPytania(w, s, p.id, r.pytanie);
    const strona: ZdanieReferendum = x > 0.15 ? 'tak' : x < -0.15 ? 'nie' : 'milczy';
    // Kto spodziewa się przegranej, woli obniżyć frekwencję
    const przegra = strona !== 'milczy' && (strona === 'tak' ? -przewaga : przewaga) > 9;
    r.stanowiska[p.id] = przegra && p.id !== r.kto && strumien(s.ziarno, `bojkot/${r.od}/${p.id}`).ulamek() < 0.55 ? 'bojkot' : strona;
  }
}
function dataReferendum(w: Swiat, s: StanGry): { data: string; razem?: string } {
  const max = dodajDni(s.data, w.ustroj<number>(s, 'terminy.referendum'));
  const inne: [string | null | undefined, string][] = [[s.wybory.data, 'wybory do parlamentu'], [s.glowa.wybory?.data, `wybory głowy państwa`], [s.unia.dataWyborow, 'wybory europejskie'], [s.samorzad.data, 'wybory samorządowe']];
  const x = inne.find(([d]) => d && d <= max && d > dodajDni(s.data, 28));
  if (x) return { data: x[0]!, razem: x[1] };
  let d = dodajDni(s.data, 77);
  while (!niedziela(d)) d = dodajDni(d, 1);
  return { data: d };
}

export function tydzienReferendum(w: Swiat, s: StanGry): void {
  const r = s.referenda.trwa;
  if (!r) { pomysl(w, s); return; }
  const p = pytanie(w, r.pytanie);
  if (r.etap === 'podpisy') {
    r.podpisy += Math.round((9000 + 1500 * wielkoscStruktur(partia(s, r.kto))) * (0.7 + 0.6 * strumien(s.ziarno, `podpisy-ref/${s.tydzien}`).ulamek()) * (0.6 + s.spoleczenstwo.problemy[p.problem]!.uwaga / 90));
    if (r.podpisy >= potrzebnePodpisy(w, s)) { r.etap = 'wniosek'; r.termin = s.tydzien + 3; zapisz(s, 'parlament', `Jest komplet podpisów pod wnioskiem o referendum. Zdecyduje ${izbaPl(w, 0).m}.`, r.kto, true); }
    else if (s.tydzien >= r.termin) { zapisz(s, 'parlament', `Zabrakło podpisów pod wnioskiem o referendum: zebrano ${r.podpisy.toLocaleString('pl-PL')}.`, r.kto); zmienOcene(s, r.kto, 'lider', -0.6); s.referenda.trwa = null; }
    return;
  }
  if (r.etap === 'wniosek') {
    if (s.tydzien < r.termin) return;
    const izba = r.droga === 'glowa' ? 1 : 0;
    const g = zapiszGlosowanie(s, glosuj(w, s, { ...wniosek(w, s, r.pytanie, r.kto, izba), sprawa: `${izba ? 'Zgoda na referendum' : 'Uchwała o referendum'}: ${p.nazwa.toLowerCase()}` }));
    if (!g.przyjete) { zapisz(s, 'parlament', `Referendum nie będzie: ${wynikTekst(g)}.`, r.kto, true); if (r.droga === 'obywatele') for (const x of Object.keys(s.rzad.udzial)) zmienOcene(s, x, 'wiarygodnosc', -0.8); s.referenda.trwa = null; return; }
    r.etap = 'kampania';
    Object.assign(r, dataReferendum(w, s));
    ustawStanowiska(w, s, r);
    zapisz(s, 'parlament', `Referendum odbędzie się ${r.data}${r.razem ? `, razem z: ${r.razem}` : ''}. Pytanie: ${p.pytanie}`, r.kto, true);
    return;
  }
  // Kampania
  if (s.data >= r.data!) { rozstrzygnij(w, s, r); return; }
  s.spoleczenstwo.problemy[p.problem]!.uwaga = ogranicz(s.spoleczenstwo.problemy[p.problem]!.uwaga + 0.8, 0, 100);
  if ((s.tydzien - r.termin) % 4 === 0) ustawStanowiska(w, s, r);
  for (const q of grajace(w, s)) {
    const z = r.stanowiska[q.id];
    if (z !== 'tak' && z !== 'nie') continue;
    let sila = 0.35 + (q.lider.cechy.charyzma - 50) / 160;
    if (q.id === s.gracz) { const k = KAMPANIA_REFERENDUM[r.poziom]!; if (q.kasa >= k.zl) { q.kasa -= k.zl; sila += k.sila; } } else { const zl = Math.min(300_000, Math.max(0, q.kasa * 0.01)); q.kasa -= zl; sila += Math.min(1.1, zl / 260_000); }
    r.sila[q.id] = (r.sila[q.id] ?? 0) * 0.9 + Math.max(0, sila) * 0.6;
  }
  const los = strumien(s.ziarno, `sondaz-ref/${s.tydzien}`);
  r.sondaze.push({ tydzien: s.tydzien, tak: Math.round(ogranicz(procentTak(w, s, r.pytanie, r.stanowiska, r.sila) + 2.2 * normalna(los), 1, 99)), frekwencja: Math.round(ogranicz(frekwencjaReferendum(w, s, r) + 9 + 3 * normalna(los), 5, 95)) });
}
/** Rozstrzygnięcie. Prognozy frekwencji zawyżają wynik: ludzie chętniej deklarują udział, niż idą do urn. */
function rozstrzygnij(w: Swiat, s: StanGry, r: Referendum): void {
  const p = pytanie(w, r.pytanie);
  const los = strumien(s.ziarno, `referendum/${r.data}`);
  const bojkot = Object.entries(udzialySondazowe(w, s)).reduce((a, [id, x]) => { const z = r.stanowiska[id]; return z === 'bojkot' ? a + x * (wobecPytania(w, s, id, r.pytanie) > 0 ? -1 : 1) : a; }, 0);
  const tak = Math.round(10 * ogranicz(procentTak(w, s, r.pytanie, r.stanowiska, r.sila) + 38 * bojkot + 3 * normalna(los), 2, 98)) / 10;
  const frekwencja = Math.round(10 * ogranicz(frekwencjaReferendum(w, s, r) + 3.5 * normalna(los), 4, 85)) / 10;
  const wiazace = frekwencja > 50;
  const wygralo: ZdanieReferendum = tak > 50 ? 'tak' : 'nie';
  const n: StanGry['referenda']['archiwum'][number] = { pytanie: r.pytanie, data: r.data!, kto: r.kto, tak, frekwencja, wiazace, stanowiska: { ...r.stanowiska }, sondaz: r.sondaze.at(-1)?.tak ?? null };
  s.referenda.trwa = null;
  s.referenda.ostatnie = s.tydzien;
  s.referenda.archiwum.push(n);
  zapisz(s, 'wybory', `Referendum: ${p.nazwa.toLowerCase()}. Za ${tak.toFixed(1).replace('.', ',')}%, frekwencja ${frekwencja.toFixed(1).replace('.', ',')}%. Wynik ${wiazace ? 'jest wiążący' : 'nie wiąże, bo głosowała mniej niż połowa uprawnionych'}.`, r.kto, true);
  for (const q of grajace(w, s)) {
    const z = r.stanowiska[q.id];
    const x = z === wygralo ? (wiazace ? 2.2 : 0.7) : z === 'bojkot' ? (wiazace ? -1.8 : 0.9) : z === 'milczy' || !z ? 0 : wiazace ? -1.8 : -0.5;
    if (x) zmienOcene(s, q.id, 'lider', x);
    if (x > 0.5) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: 'Wynik referendum', partia: q.id, sila: 0.012 * x });
  }
  if (frekwencja < 20) zmienOcene(s, r.kto, 'lider', -1.6);
  zmienOpinie(w, s, p.os, (tak > 50 ? 1 : -1) * Math.sign(p.kierunek - 4) * (wiazace ? 0.08 : 0.03));
  if (wiazace) zastosuj(w, s, [{ co: 'antysystem', delta: -0.8 }], r.kto, 'Wynik referendum');
  if (!wiazace || wygralo !== 'tak' || !p.program) return;
  // Wiążące „tak”: właściwe organy mają obowiązek wykonać wynik, więc projekt idzie do izby z poparciem klubów
  const kto = szefRzadu(s) || r.kto;
  const projekt = { rodzaj: 'program' as const, tresc: [p.program], tryb: s.rzad.udzial[kto] && !s.rzad.ustepuje ? 'rzadowy' as const : 'poselski' as const };
  if (przeszkodaProjektu(w, s, kto, projekt)) return;
  if (wniesProjekt(w, s, kto, projekt).ok) {
    const d = s.parlament.druki.at(-1)!;
    for (const q of Object.keys(mandaty(s, 0))) if (q !== kto && q !== w.t.kraj.zbiorcza) d.umowy[q] = wobecPytania(w, s, q, r.pytanie) < -1 ? 'wstrzymuje' : 'za';
    n.ustawa = 'wniesiona';
    zapisz(s, 'parlament', `Wynik referendum wchodzi w życie: druk nr ${d.id} trafia do prac z poparciem niemal wszystkich klubów.`, kto, true);
  }
}
/** Partie komputera sięgają po referendum rzadko: gdy temat grzeje, a wynik wydaje się pewny. */
function pomysl(w: Swiat, s: StanGry): void {
  if (s.tydzien % 6 !== 5 || s.tydzien - s.referenda.ostatnie < 70 || faza(s) !== 'przed') return;
  const los = strumien(s.ziarno, `pomysl-ref/${s.tydzien}`);
  if (los.ulamek() > 0.2) return;
  const opcje = grajace(w, s).filter((p) => p.id !== s.gracz && mandaty(s, 0)[p.id]).flatMap((p) => w.t.referenda.map((q) => {
    const droga: Referendum['droga'] = s.glowa.partia === p.id ? 'glowa' : s.rzad.udzial[p.id] ? 'izba' : 'obywatele';
    const x = wobecPytania(w, s, p.id, q.id);
    const tak = procentTak(w, s, q.id, {}, {});
    return { p: p.id, q: q.id, droga, wynik: (x > 0.4 ? (tak - 55) / 12 : -1) + s.spoleczenstwo.problemy[q.problem]!.uwaga / 40 + 1.2 * los.ulamek() };
  })).filter((x) => x.wynik > 1.6 && !przeszkodaReferendum(w, s, x.p, x.q, x.droga)).sort((a, b) => b.wynik - a.wynik);
  const x = opcje[0];
  if (x) wniesReferendum(w, s, x.p, x.q, x.droga);
}
export function stanowiskoReferendum(w: Swiat, s: StanGry, z: ZdanieReferendum): Odpowiedz {
  const r = s.referenda.trwa;
  if (r?.etap !== 'kampania') return { ok: false, powod: 'Kampania referendalna nie trwa.' };
  if (r.stanowiska[s.gracz] === z) return { ok: true, opis: 'Nic się nie zmienia.' };
  const x = wobecPytania(w, s, s.gracz, r.pytanie);
  if (r.sondaze.length > 2) zmienOcene(s, s.gracz, 'wiarygodnosc', -1.5);
  if ((z === 'tak' && x < -0.5) || (z === 'nie' && x > 0.5)) zmienOcene(s, s.gracz, 'wiarygodnosc', -1.5);
  r.stanowiska[s.gracz] = z;
  zapisz(s, 'decyzja', `${partia(s, s.gracz).nazwa} w sprawie referendum: ${{ tak: 'głosujcie „tak”', nie: 'głosujcie „nie”', bojkot: 'zostańcie w domach', milczy: 'nie zajmuje stanowiska' }[z]}.`, s.gracz);
  return { ok: true, opis: 'Partia ogłasza stanowisko.' };
}
export function kampaniaReferendum(s: StanGry, poziom: number): Odpowiedz {
  const r = s.referenda.trwa;
  const k = KAMPANIA_REFERENDUM[poziom];
  if (r?.etap !== 'kampania' || !k) return { ok: false, powod: 'Kampania referendalna nie trwa.' };
  r.poziom = poziom;
  return { ok: true, opis: k.zl ? `Kampania: ${k.nazwa.toLowerCase()}, ${k.zl.toLocaleString('pl-PL')} zł tygodniowo.` : 'Partia nie wydaje pieniędzy na tę kampanię.' };
}
export function widokReferendow(w: Swiat, s: StanGry) {
  const r = s.referenda.trwa;
  const drogi: Referendum['droga'][] = ['izba', 'glowa', 'obywatele'];
  return {
    trwa: r ? { ...r, ...pytanieKrotko(w, r.pytanie), potrzeba: potrzebnePodpisy(w, s), dni: r.data ? Math.round((Date.parse(r.data) - Date.parse(s.data)) / 86_400_000) : null, moje: r.stanowiska[s.gracz] ?? 'milczy', izba: izbaPl(w, r.droga === 'glowa' ? 1 : 0).m, prognoza: r.etap === 'wniosek' ? prognozaWniosku(w, s, r.pytanie, r.kto, r.droga === 'glowa' ? 1 : 0) : null } : null,
    poziomy: KAMPANIA_REFERENDUM.map((k, i) => ({ id: i, ...k })),
    pytania: w.t.referenda.map((q) => ({ id: q.id, nazwa: q.nazwa, pytanie: q.pytanie, problem: q.problem, uwaga: Math.round(s.spoleczenstwo.problemy[q.problem]!.uwaga), nasze: Math.round(10 * wobecPytania(w, s, s.gracz, q.id)) / 10, badanie: Math.round(procentTak(w, s, q.id, {}, {}) / 5) * 5, program: q.program ? znajdz(w.t.programy, q.program, 'program').nazwa : null, drogi: drogi.map((d) => ({ id: d, przeszkoda: przeszkodaReferendum(w, s, s.gracz, q.id, d) })) })),
    archiwum: [...s.referenda.archiwum].reverse().map((x) => ({ ...x, ...pytanieKrotko(w, x.pytanie) })),
  };
}
const pytanieKrotko = (w: Swiat, id: string) => { const q = pytanie(w, id); return { nazwa: q.nazwa, tresc: q.pytanie, program: q.program ? znajdz(w.t.programy, q.program, 'program').nazwa : null }; };
