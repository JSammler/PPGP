/** Mównica: exposé, informacje, pytania, oświadczenia, orędzia i głosy w debatach. Te same zasady dla wszystkich partii. */
import { normalna, strumien } from '../losowosc.ts';
import { budzetRoku, korzysc } from './budzet.ts';
import type { Odpowiedz } from './akcje.ts';
import { mandaty, osoba, wIzbie, type Czlowiek } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { dodajWplyw, faza, zmienOcene } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Expose, type Mowa, type StanGry, type Swiat } from './stan.ts';
import { izbaPl, KONCOWE, ocenaDruku, szefRzadu } from './ustawy.ts';

type Okazja = Mowa['okazja'];
const okazjaId = (w: Swiat, id: string) => znajdz(w.t.wystapienia.okazje, id, 'wystąpienie');
export const tonId = (w: Swiat, id: string) => znajdz(w.t.wystapienia.tony, id, 'ton');
const los1 = <T>(l: readonly T[], u: number): T => l[Math.min(l.length - 1, Math.floor(u * l.length))]!;

/** null = można teraz wystąpić; tekst = dlaczego nie. */
export function przeszkodaMowy(w: Swiat, s: StanGry, id: string, okazja: Okazja, druk?: number): string | null {
  const x = okazjaId(w, okazja);
  const i0 = izbaPl(w, 0);
  const ile = mandaty(s, 0)[id] ?? 0;
  if (faza(s) === 'po') return 'Nowy parlament jeszcze się nie zebrał.';
  if (x.kto === 'glowa') return 'To przywilej głowy państwa.';
  if (x.kto === 'premier' && (szefRzadu(s) !== id || s.rzad.ustepuje)) return 'Tak przemawia tylko urzędujący szef rządu.';
  if (!ile) return `Nie macie nikogo w ${i0.ms}.`;
  if (x.kto === 'klub' && !s.parlament.grupy[`0/${id}`] && ile < 15) return 'To prawo klubów, kół i większych grup. Zostają oświadczenia.';
  if (okazja === 'informacja' && s.parlament.grupy[`0/${id}`] !== 'klub' && ile < 15) return 'Wniosek składa klub albo grupa 15 osób.';
  if (partia(s, id).dni < x.dni) return 'Lider nie ma już czasu w tym tygodniu.';
  if (okazja === 'debata') {
    const d = s.parlament.druki.find((y) => y.id === druk);
    if (!d || KONCOWE.has(d.etap)) return 'Nad tym projektem nie ma już debaty.';
    return s.parlament.wnioski[`mowa/debata/${d.id}/${d.etap}/${id}`] !== undefined ? 'Wasz klub zabrał już głos.' : null;
  }
  const ostatnio = s.parlament.wnioski[`mowa/${okazja}/${id}`];
  if (ostatnio !== undefined && s.tydzien - ostatnio < x.odstep) return `Następny raz za ${x.odstep - (s.tydzien - ostatnio)} tyg.`;
  return null;
}
/** Kto mógłby przemawiać: lider i najlepsi mówcy klubu. */
export const mowcy = (s: StanGry, id: string, cecha: keyof Czlowiek['o']['cechy'] = 'charyzma'): Czlowiek[] => wIzbie(s, 0).filter((x) => x.partia === id).sort((a, b) => b.o.cechy[cecha] + b.o.cechy.medialnosc - a.o.cechy[cecha] - a.o.cechy.medialnosc || (a.o.id < b.o.id ? -1 : 1));

export interface Wystapienie { okazja: Okazja; ton: string; temat?: string; druk?: number; osoba?: string }
export function wystap(w: Swiat, s: StanGry, id: string, x: Wystapienie): Odpowiedz & { mowa?: Mowa } {
  const nie = przeszkodaMowy(w, s, id, x.okazja, x.druk);
  if (nie) return { ok: false, powod: nie };
  const o = okazjaId(w, x.okazja);
  const t = tonId(w, x.ton);
  const d = x.okazja === 'debata' ? s.parlament.druki.find((y) => y.id === x.druk)! : undefined;
  if (o.temat && !w.t.problemy.some((p) => p.id === x.temat)) return { ok: false, powod: 'Wybierz temat.' };
  const lista = mowcy(s, id, t.cecha);
  const kto = x.okazja === 'premier' ? osoba(s, s.rzad.premier) : lista.find((y) => y.o.id === x.osoba) ?? lista[0];
  if (!kto) return { ok: false, powod: 'Nie ma kto wystąpić.' };
  const p = partia(s, id);
  p.dni -= o.dni;
  s.parlament.wnioski[d ? `mowa/debata/${d.id}/${d.etap}/${id}` : `mowa/${x.okazja}/${id}`] = s.tydzien;
  const problem = d ? (d.rodzaj === 'budzet' ? 'finanse' : d.rodzaj === 'program' || d.rodzaj === 'uchylenie' ? w.program(d.tresc[0]!).problem : null) : x.temat!;
  const mowa = przemowienie(w, s, id, kto, x, problem, d?.nazwa);
  // Niezdecydowany klub może po dobrym wystąpieniu zrezygnować z głosowania przeciw
  let extra = '';
  if (d && mowa.ocena > 0.25) {
    const chce = ocenaDruku(w, s, d, id).wynik > 0 ? 1 : -1;
    const waha = grajace(w, s).filter((q) => q.id !== id && q.id !== s.gracz && mandaty(s, 0)[q.id] && !d.umowy[q.id]).map((q) => [ocenaDruku(w, s, d, q.id).wynik * chce, q] as const).filter(([y]) => y < 0.12 && y > -0.12 - 0.5 * mowa.ocena).sort((a, b) => b[0] - a[0])[0];
    if (waha) { d.umowy[waha[1].id] = waha[0] > -0.15 ? (chce > 0 ? 'za' : 'przeciw') : 'wstrzymuje'; extra = ` ${waha[1].skrot} zmienia stanowisko.`; }
  }
  return { ok: true, opis: `${mowa.opis}${extra}`, mowa };
}
/** Wspólny rachunek: umiejętności mówcy, waga tematu i los dnia. Ocena mniej więcej od -1 do 1. */
function przemowienie(w: Swiat, s: StanGry, id: string, kto: Czlowiek, x: Wystapienie, problem: string | null, tytul?: string): Mowa {
  const o = okazjaId(w, x.okazja);
  const t = tonId(w, x.ton);
  const los = strumien(s.ziarno, `mowa/${s.data}/${id}/${x.okazja}/${x.druk ?? x.temat ?? ''}`);
  const temat = problem ? s.spoleczenstwo.problemy[problem]! : null;
  const nazwaTematu = tytul?.replace(/\.$/, '') ?? (problem ? znajdz(w.t.problemy, problem, 'problem').nazwa : '');
  const nasz = problem ? ogranicz(korzysc(w, id, problem), -0.3, 0.5) : 0;
  const ocena = ogranicz((kto.o.cechy[t.cecha] + 0.5 * kto.o.cechy.medialnosc - 82) / 60 + 0.35 * nasz + 0.3 * normalna(los), -1, 1);
  // Kto przemawia bez przerwy, tego przestaje się słuchać
  const niedawne = s.mowy.filter((m) => m.partia === id && s.tydzien - m.tydzien < 5).length;
  const sila = (o.sila * (1 + 0.6 * ocena)) / (1 + 0.45 * niedawne);
  const wRzadzie = !!s.rzad.udzial[id];
  zmienOcene(s, id, 'wiarygodnosc', t.wiarygodnosc * sila * (ocena > -0.35 ? 1 : -0.6));
  if (kto.lider) zmienOcene(s, id, 'lider', t.lider * sila * (ocena > -0.35 ? 1 : -0.8)); else zmienOcene(s, id, 'lider', 0.3 * t.lider * ocena);
  s.rozglos[id] = (s.rozglos[id] ?? 0) + 0.6 * sila * (ocena > -0.35 ? 1 : -1);
  pchnij(s, id, 2.6 * sila * (ocena > -0.35 ? 1 : -1), `Mównica: ${nazwaTematu}`);
  const p = partia(s, id);
  p.znajomosc = ogranicz(p.znajomosc + 0.8 * sila * (1 - p.znajomosc / 100), 0, 100);
  if (temat) {
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Wystąpienie: ${nazwaTematu}`, partia: id, sila: 0.022 * sila * Math.min(1.6, temat.uwaga / 25) * (ocena > -0.35 ? 1 : -0.7) });
    temat.uwaga = ogranicz(temat.uwaga + o.uwaga * (1 - temat.uwaga / 120), 0, 100);
    // Rozliczanie rządu boli tym bardziej, im gorzej naprawdę jest w danej dziedzinie; szef rządu może się obronić
    const start = znajdz(w.t.problemy, problem!, 'problem').start;
    if (!wRzadzie && x.okazja !== 'debata') s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 0.35 * t.rzad * sila * ogranicz(1 + (temat.poziom - start) / 10, 0.2, 2), -50, 50) };
    if (x.okazja === 'premier') s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 1.6 * ocena + 0.5, -50, 50) };
  }
  if (t.mobilizacja) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: `Wystąpienie: ${nazwaTematu}`, partia: id, sila: t.mobilizacja * o.sila });
  s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.4 * t.polaryzacja * o.sila, 0, 100);
  if (t.relacje) for (const q of wRzadzie ? grajace(w, s).filter((y) => !s.rzad.udzial[y.id]) : Object.keys(s.rzad.udzial).map((y) => partia(s, y))) q.relacje[id] = ogranicz((q.relacje[id] ?? 0) + 0.5 * t.relacje * o.sila, -100, 100);
  const T = w.t.wystapienia;
  const opis = `${los1(T.zdania[t.id]!, los.ulamek()).replaceAll('{mowca}', nazwaOsoby(kto.o)).replaceAll('{minuty}', String(o.minuty)).replaceAll('{temat}', nazwaTematu.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()))} ${los1(ocena > 0.25 ? T.oceny.dobre : ocena > -0.35 ? T.oceny.srednie : T.oceny.slabe, los.ulamek())}`;
  return zapiszMowe(s, { data: s.data, tydzien: s.tydzien, okazja: x.okazja, ton: t.id, osoba: kto.o.id, nazwa: nazwaOsoby(kto.o), partia: id, temat: nazwaTematu, ocena: Math.round(100 * ocena) / 100, opis }, `${o.nazwa} (${p.skrot}).`, id === s.gracz || o.sila > 1.5);
}
function zapiszMowe(s: StanGry, m: Mowa, tytul: string, kronika: boolean): Mowa {
  s.mowy = [...s.mowy, m].slice(-60);
  if (kronika) zapisz(s, 'parlament', `${tytul} ${m.opis}`, m.partia);
  return m;
}

// ---------- Exposé ----------

export const EXPOSE_TEMATY = 3;
/** Program działania rządu przed głosowaniem nad zaufaniem. */
export function wyglosExpose(w: Swiat, s: StanGry, priorytety: readonly string[], ton: string): Odpowiedz {
  const p = s.rzad.proces;
  if (!p?.kandydat) return { ok: false, powod: 'Teraz nikt nie tworzy rządu.' };
  if (p.expose) return { ok: false, powod: 'Exposé już się odbyło.' };
  const wybrane = [...new Set(priorytety)].filter((x) => w.t.problemy.some((y) => y.id === x)).slice(0, EXPOSE_TEMATY);
  if (!wybrane.length) return { ok: false, powod: 'Wskaż przynajmniej jeden priorytet.' };
  const t = tonId(w, ton);
  const id = p.kandydat;
  const l = partia(s, id).lider;
  const los = strumien(s.ziarno, `expose/${s.data}/${id}`);
  const ocena = ogranicz((l.cechy[t.cecha] + l.cechy.charyzma - 112) / 60 + 0.3 * normalna(los), -1, 1);
  zmienOcene(s, id, 'lider', 1.2 + 1.5 * ocena);
  zmienOcene(s, id, 'wiarygodnosc', t.wiarygodnosc);
  for (const x of wybrane) { const y = s.spoleczenstwo.problemy[x]!; y.uwaga = ogranicz(y.uwaga + 7, 0, 100); }
  if (t.relacje) for (const q of grajace(w, s)) if (q.id !== id) q.relacje[id] = ogranicz((q.relacje[id] ?? 0) + t.relacje, -100, 100);
  const T = w.t.wystapienia.oceny;
  const nazwy = wybrane.map((x) => znajdz(w.t.problemy, x, 'problem').nazwa.toLowerCase());
  const opis = `${nazwaOsoby(l)} przedstawia program rządu. Priorytety: ${nazwy.join(', ')}. ${los1(ocena > 0.25 ? T.dobre : ocena > -0.35 ? T.srednie : T.slabe, los.ulamek())}`;
  p.expose = { data: s.data, tydzien: s.tydzien, premier: nazwaOsoby(l), partia: id, priorytety: wybrane, ton, opis, poziomy: Object.fromEntries(wybrane.map((x) => [x, s.spoleczenstwo.problemy[x]!.poziom])) };
  zapiszMowe(s, { data: s.data, tydzien: s.tydzien, okazja: 'expose', ton, osoba: l.id, nazwa: nazwaOsoby(l), partia: id, temat: nazwy.join(', '), ocena: Math.round(100 * ocena) / 100, opis }, 'Exposé.', true);
  return { ok: true, opis };
}
/** Exposé kandydata prowadzonego przez komputer albo takiego, który nie przygotował własnego. */
export function exposeDomyslne(w: Swiat, s: StanGry): void {
  const id = s.rzad.proces?.kandydat;
  if (!id || s.rzad.proces!.expose) return;
  const c = partia(s, id).lider.cechy;
  const ton = [...w.t.wystapienia.tony].filter((t) => t.id !== 'atak').sort((a, b) => c[b.cecha] - c[a.cecha] || (a.id < b.id ? -1 : 1))[0]!;
  const naj = w.t.problemy.map((p) => { const x = s.spoleczenstwo.problemy[p.id]!; return [(x.poziom * x.uwaga) / 1500 + korzysc(w, id, p.id), p.id] as const; }).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1)).slice(0, EXPOSE_TEMATY).map(([, p]) => p);
  wyglosExpose(w, s, naj, ton.id);
}
/** Po roku opozycja i media sprawdzają, co zostało z zapowiedzi. */
function rozliczExpose(w: Swiat, s: StanGry): void {
  const e = s.rzad.expose;
  if (!e || e.rozliczone !== undefined || s.tydzien - e.tydzien < 52) return;
  if (!s.rzad.udzial[e.partia]) { s.rzad.expose = null; return; }
  const zmiany = e.priorytety.map((p) => [p, s.spoleczenstwo.problemy[p]!.poziom - e.poziomy[p]!] as const);
  e.rozliczone = zmiany.filter(([, x]) => x < -1.5).length;
  const gorzej = zmiany.filter(([, x]) => x > 1.5).length;
  zmienOcene(s, e.partia, 'wiarygodnosc', 1.8 * e.rozliczone - 1.8 * gorzej);
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 1.2 * (e.rozliczone - gorzej), -50, 50) };
  zapisz(s, 'rzad', `Rok po exposé. ${zmiany.map(([p, x]) => `${znajdz(w.t.problemy, p, 'problem').nazwa}: ${x < -1.5 ? 'lepiej' : x > 1.5 ? 'gorzej' : 'bez zmian'}`).join(', ')}.`, e.partia, true);
}
/** Ile zapowiedzi dotyczy dziedzin, na które budżet daje więcej pieniędzy. */
export const pokrycieExpose = (s: StanGry, e: Expose): string[] => e.priorytety.filter((p) => budzetRoku(s)?.b.wiecej.includes(p));

// ---------- Tydzień na mównicy ----------

/** Partie komputerowe zabierają głos w sprawach swoich wyborców, a głowa państwa od czasu do czasu wygłasza orędzie. */
export function tydzienMow(w: Swiat, s: StanGry): void {
  rozliczExpose(w, s);
  if (faza(s) === 'po') return;
  const temat = (id: string): string => w.t.problemy.map((p) => { const x = s.spoleczenstwo.problemy[p.id]!; return [(x.poziom * x.uwaga) / 1500 + 1.6 * korzysc(w, id, p.id) + 0.8 * strumien(s.ziarno, `temat/${s.tydzien}/${id}/${p.id}`).ulamek(), p.id] as const; }).sort((a, b) => b[0] - a[0])[0]![1];
  for (const p of grajace(w, s)) {
    const mojSztab = p.id === s.gracz;
    // Klub gracza przemawia sam tylko wtedy, gdy sztab ma stałe zlecenie, a gracz nic w tym tygodniu nie powiedział
    if (!mandaty(s, 0)[p.id] || (mojSztab && (s.plan.id === 'brak' || s.mowy.some((m) => m.partia === p.id && m.tydzien >= s.tydzien - 1)))) continue;
    const los = strumien(s.ziarno, `mownica/${s.tydzien}/${p.id}`);
    const wRzadzie = !!s.rzad.udzial[p.id];
    const okazja = szefRzadu(s) === p.id && los.ulamek() < 0.04 ? 'premier' : !wRzadzie && los.ulamek() < 0.14 ? 'informacja' : !wRzadzie && los.ulamek() < 0.2 ? 'pytania' : los.ulamek() < 0.12 ? 'oswiadczenie' : null;
    if (!okazja || okazjaId(w, okazja).dni > 0 && (p.dni < 1 || (mojSztab && !s.plan.lider))) continue;
    const tony = w.t.wystapienia.tony;
    const c = p.lider.cechy;
    const ton = [...tony].map((t) => [c[t.cecha] / 20 + los.ulamek() * 2 + (t.id === 'atak' ? (p.styl === 'ostry' ? 1.2 : -0.3) : 0), t.id] as const).sort((a, b) => b[0] - a[0])[0]![1];
    const dni = p.dni;
    const o = okazjaId(w, okazja);
    const x = wystap(w, s, p.id, { okazja, ton, temat: temat(p.id) });
    p.dni = Math.max(0, dni - o.dni);
    if (mojSztab && x.ok) s.raporty.at(-1)?.wpisy.push({ akcja: okazja, nazwa: `${izbaPl(w, 0).m}: ${o.nazwa.toLowerCase()}`, kto: 'sztab', dni: o.dni, koszt: 0, opis: x.opis });
  }
  oredzie(w, s);
}
function oredzie(w: Swiat, s: StanGry): void {
  const g = s.glowa;
  const o = okazjaId(w, 'oredzie');
  const nowaIzba = s.data > s.parlament.od && s.parlament.wnioski['oredzie'] === undefined && s.parlament.kadencja > w.t.kraj.kadencja;
  const los = strumien(s.ziarno, `oredzie/${s.tydzien}`);
  if (g.do <= s.data || (!nowaIzba && (los.ulamek() > 0.025 || s.tydzien - (s.parlament.wnioski['oredzie'] ?? -99) < o.odstep))) return;
  s.parlament.wnioski['oredzie'] = s.tydzien;
  const swoj = !!s.rzad.udzial[g.partia];
  const temat = w.t.problemy.map((p) => { const x = s.spoleczenstwo.problemy[p.id]!; return [(x.poziom * x.uwaga) / 1500 + los.ulamek(), p] as const; }).sort((a, b) => b[0] - a[0])[0]![1];
  const ton = swoj ? 'zgoda' : los.ulamek() < 0.5 ? 'atak' : 'historie';
  const ocena = ogranicz((g.cechy.charyzma + 0.5 * g.cechy.medialnosc - 82) / 60 + 0.3 * normalna(los), -1, 1);
  const x = s.spoleczenstwo.problemy[temat.id]!;
  x.uwaga = ogranicz(x.uwaga + o.uwaga, 0, 100);
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + (swoj ? 1 : -1.2) * (1 + 0.6 * ocena), -50, 50) };
  s.rozglos[g.partia] = (s.rozglos[g.partia] ?? 0) + 0.5 * (1 + ocena);
  const opis = `${nazwaOsoby(g)} przemawia do parlamentu i całego kraju. Temat: ${temat.nazwa.toLowerCase()}. ${swoj ? 'Rząd dostaje wsparcie.' : ton === 'atak' ? 'Rząd słyszy długą listę zarzutów.' : 'Rząd słyszy uprzejme, ale wyraźne „nie tak”.'}`;
  zapiszMowe(s, { data: s.data, tydzien: s.tydzien, okazja: 'oredzie', ton, osoba: g.id, nazwa: nazwaOsoby(g), partia: g.partia, temat: temat.nazwa, ocena: Math.round(100 * ocena) / 100, opis }, 'Orędzie.', true);
}
/** Druk, w którego debacie partie komputerowe już wystąpiły: krótkie stanowisko każdego klubu. */
export function glosyKlubow(w: Swiat, s: StanGry, kluby: readonly { partia: string; glos: string; powody: readonly { tekst: string }[] }[], klucz: string): { partia: string; glos: string; osoba: string; nazwa: string; tekst: string }[] {
  const K = w.t.wystapienia.klub;
  return kluby.map((k) => {
    const los = strumien(s.ziarno, `stanowisko/${klucz}/${k.partia}`);
    const lista = mowcy(s, k.partia, 'kompetencje');
    const kto = lista[Math.min(lista.length - 1, los.calkowita(4))]?.o ?? partia(s, k.partia).lider;
    const powod = k.powody[0]?.tekst ?? K.bezPowodu;
    return { partia: k.partia, glos: k.glos, osoba: kto.id, nazwa: nazwaOsoby(kto), tekst: los1(K[k.glos as keyof typeof K] as string[] ?? K.wolne, los.ulamek()).replaceAll('{powod}', powod) };
  });
}
