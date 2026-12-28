/** Decyzje na lata: bastion, elektorat na celowniku, zmiana szyldu, wspólne koło małych partii i własny kanał. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { mandaty } from './osoby.ts';
import { odbuduj, pozyskajNiezdecydowanych } from './przeplywy.ts';
import { pchnij } from './rozped.ts';
import { dodajWplyw, faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, ogranicz, partia, zapisz, type StanGry, type Swiat } from './stan.ts';
import type { KanalGry, StrategiaGry } from './stanOpowiesci.ts';

export const strategiaGry = (s: StanGry): StrategiaGry => (s.strategia ??= { bastion: null, celownik: null, szyldy: [] });
const skalaKosztu = (w: Swiat, s: StanGry): number => ogranicz(0.12 + 3.4 * (srednia(w, s)[s.gracz] ?? 0), 0.12, 1.3);
const tys = (x: number): number => Math.round(x / 1000) * 1000;

// ---------- Bastion ----------
const kosztBastionu = (w: Swiat, s: StanGry): number => tys(26_000 * skalaKosztu(w, s));
export function ustawBastion(w: Swiat, s: StanGry, woj: string | null): Odpowiedz {
  const x = strategiaGry(s);
  if (woj === null) { if (!x.bastion) return { ok: false, powod: 'Partia nie ma bastionu.' }; x.bastion = null; return { ok: true, opis: 'Ludzie i pieniądze wracają do równego podziału.' }; }
  const v = w.t.swiat.wojewodztwa.find((q) => q.id === woj);
  if (!v) return { ok: false, powod: 'Nie ma takiego regionu.' };
  if (x.bastion?.woj === woj) return { ok: false, powod: 'To już jest Wasz bastion.' };
  x.bastion = { woj, od: s.tydzien, sila: 0 };
  zapisz(s, 'partie', `${partia(s, s.gracz).nazwa} stawia na jeden region: ${v.nazwa}.`, s.gracz);
  return { ok: true, opis: `Od dziś ${v.nazwa} to Wasz bastion. Pierwsze efekty za kilka miesięcy, pełne po roku.` };
}
// ---------- Elektorat na celowniku ----------
export function ustawCelownik(w: Swiat, s: StanGry, cel: string | null): Odpowiedz {
  const x = strategiaGry(s);
  if (cel === null) { if (!x.celownik) return { ok: false, powod: 'Nikt nie jest na celowniku.' }; x.celownik = null; return { ok: true, opis: 'Kampania znów mówi do wszystkich.' }; }
  if (cel === s.gracz || !grajace(w, s).some((p) => p.id === cel)) return { ok: false, powod: 'Wybierz inną partię.' };
  if (x.celownik?.partia === cel) return { ok: false, powod: 'Właśnie o tych wyborców walczycie.' };
  if (x.celownik && s.tydzien - x.celownik.od < 8) return { ok: false, powod: 'Zmiana celu co chwilę niczego nie daje. Poczekaj dwa miesiące.' };
  x.celownik = { partia: cel, od: s.tydzien, zabrane: 0 };
  const q = partia(s, cel);
  q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - 14, -100, 100);
  return { ok: true, opis: `Każdy przekaz mówi teraz do wyborców ${q.skrot}. Tamci to zauważą.` };
}
// ---------- Zmiana szyldu ----------
const ODSTEP_SZYLDU = 104;
const kosztSzyldu = (w: Swiat, s: StanGry): number => tys(900_000 * skalaKosztu(w, s));
/** Każda kolejna zmiana pomaga mniej: ludzie pamiętają, że to wciąż ci sami. */
const ulgaSzyldu = (s: StanGry): number => [0.42, 0.2, 0.08][(s.strategia?.szyldy.length ?? 0)] ?? 0.03;
export function zmienSzyld(w: Swiat, s: StanGry, d: { nazwa: string; skrot: string; kolor: string }): Odpowiedz {
  const p = partia(s, s.gracz);
  const x = strategiaGry(s);
  const [nazwa, skrot] = [d.nazwa.trim(), d.skrot.trim()];
  if (nazwa.length < 3 || nazwa.length > 40 || skrot.length < 2 || skrot.length > 8 || !/^#[0-9a-f]{6}$/i.test(d.kolor)) return { ok: false, powod: 'Nazwa musi mieć od 3 do 40 znaków, a skrót od 2 do 8.' };
  if (s.partie.some((q) => q !== p && q.wycofana === undefined && (q.nazwa.toLowerCase() === nazwa.toLowerCase() || q.skrot.toLowerCase() === skrot.toLowerCase()))) return { ok: false, powod: 'Taka partia już istnieje.' };
  if (faza(s) !== 'przed') return { ok: false, powod: 'W kampanii nie zmienia się nazwy: komitet jest już zgłoszony.' };
  const ost = x.szyldy.at(-1);
  if (ost && s.tydzien - ost.tydzien < ODSTEP_SZYLDU) return { ok: false, powod: `Następna zmiana dopiero za ${ODSTEP_SZYLDU - (s.tydzien - ost.tydzien)} tyg. Drukarnia jeszcze nie skończyła poprzedniej.` };
  const koszt = kosztSzyldu(w, s);
  if (p.kasa < koszt) return { ok: false, powod: 'Partii na to nie stać.' };
  const ulga = ulgaSzyldu(s);
  x.szyldy.push({ data: s.data, tydzien: s.tydzien, nazwa: p.nazwa, skrot: p.skrot, kolor: p.kolor });
  const stara = p.nazwa;
  p.kasa -= koszt;
  odbuduj(s, p.id, 1 - ulga);
  p.znajomosc *= x.szyldy.length > 1 ? 0.9 : 0.86;
  zmienOcene(s, p.id, 'wiarygodnosc', x.szyldy.length > 1 ? -3 : -1);
  pchnij(s, p.id, 14 * ulga, 'Nowy szyld');
  for (const f of p.frakcje) f.zadowolenie = ogranicz(f.zadowolenie - 5, 0, 100);
  Object.assign(p, { nazwa, skrot, kolor: d.kolor });
  zapisz(s, 'partie', `${stara} zmienia nazwę. Od dziś to ${nazwa} (${skrot}).`, p.id, true);
  return { ok: true, opis: x.szyldy.length > 1 ? 'Nowe logo, te same twarze. Tym razem mało kto daje się nabrać.' : 'Nowa nazwa na drzwiach. Część starych win zostaje na dawnym szyldzie.' };
}
// ---------- Wspólne koło ----------
const ZMIANA_WARTY = 26;
export function zalozKolo(w: Swiat, s: StanGry, z: string): Odpowiedz {
  if (s.wspolneKolo) return { ok: false, powod: 'Macie już wspólne koło.' };
  const [ja, on] = [partia(s, s.gracz), partia(s, z)];
  const sr = srednia(w, s);
  if (z === ja.id || !grajace(w, s).some((p) => p.id === z)) return { ok: false, powod: 'Wybierz inną partię.' };
  if ((sr[ja.id] ?? 0) > 0.12 || (sr[z] ?? 0) > 0.12) return { ok: false, powod: 'Wspólne koło ma sens tylko wtedy, gdy obie partie są małe.' };
  if (!!s.rzad.udzial[ja.id] !== !!s.rzad.udzial[z]) return { ok: false, powod: 'Jedna z partii rządzi, a druga nie. To się nie sklei.' };
  if ((on.relacje[ja.id] ?? 0) < 12) return { ok: false, powod: `${on.skrot} jeszcze Wam nie ufa. Najpierw popracujcie nad relacjami.` };
  polacz(s, z);
  return { ok: true, opis: `Powstaje wspólne koło. Przewodnictwo zmienia się co pół roku, zaczyna ${s.wspolneKolo!.przewodniczy === ja.id ? 'Wasza partia' : on.skrot}.` };
}
export function polacz(s: StanGry, z: string): void {
  if (s.wspolneKolo) return;
  const [ja, on] = [partia(s, s.gracz), partia(s, z)];
  s.wspolneKolo = { czlonkowie: [ja.id, z], przewodniczy: strumien(s.ziarno, `kolo/${s.tydzien}`).ulamek() < 0.5 ? ja.id : z, od: s.tydzien, zmiana: s.tydzien + ZMIANA_WARTY };
  ja.relacje[z] = ogranicz((ja.relacje[z] ?? 0) + 15, -100, 100); on.relacje[ja.id] = ogranicz((on.relacje[ja.id] ?? 0) + 15, -100, 100);
  zapisz(s, 'parlament', `${ja.skrot} i ${on.skrot} zakładają wspólne koło.`, ja.id, true);
}
export function rozwiazKolo(s: StanGry, powod = 'Wspólne koło się rozpada.'): Odpowiedz {
  const k = s.wspolneKolo;
  if (!k) return { ok: false, powod: 'Nie macie wspólnego koła.' };
  const z = k.czlonkowie.find((x) => x !== s.gracz)!;
  const q = partia(s, z);
  q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - 20, -100, 100);
  s.wspolneKolo = null;
  zapisz(s, 'parlament', `${powod} ${partia(s, s.gracz).skrot} i ${q.skrot} idą osobno.`, s.gracz, true);
  return { ok: true, opis: `Od dziś osobno. ${q.skrot} nie kryje żalu.` };
}
// ---------- Własny kanał ----------
export const TONY_KANALU: readonly { id: string; nazwa: string; opis: string; zasieg: number; ryzyko: number }[] = [
  { id: 'kulisy', nazwa: 'Kulisy', opis: 'Kamera w biurze, w pociągu, na kawie. Ludzie poznają ludzi.', zasieg: 1, ryzyko: 0.5 },
  { id: 'riposty', nazwa: 'Riposty', opis: 'Szybko, ostro, na każdy temat. Największe zasięgi i najwięcej wpadek.', zasieg: 1.5, ryzyko: 1.8 },
  { id: 'poradnik', nazwa: 'Poradnik', opis: 'Jak złożyć wniosek, gdzie jest lekarz, co się zmienia w prawie. Nudne i lubiane.', zasieg: 0.75, ryzyko: 0.15 },
  { id: 'transmisje', nazwa: 'Transmisje z terenu', opis: 'Na żywo z powiatów. Buduje struktury, nie zasięgi.', zasieg: 0.85, ryzyko: 0.7 },
];
const POZIOMY = [{ nazwa: 'Kanał wyłączony', koszt: 0, sufit: 0 }, { nazwa: 'Telefon i statyw', koszt: 4_000, sufit: 45 }, { nazwa: 'Mała redakcja', koszt: 22_000, sufit: 260 }, { nazwa: 'Własna telewizja', koszt: 85_000, sufit: 1100 }] as const;
const kanalGry = (s: StanGry): KanalGry => (s.kanal ??= { poziom: 0, ton: 'kulisy', widzowie: 0, wpadki: 0, historia: [] });
export function ustawKanal(s: StanGry, d: { poziom?: number; ton?: string }): Odpowiedz {
  const k = kanalGry(s);
  if (d.poziom !== undefined) { if (!POZIOMY[d.poziom]) return { ok: false, powod: 'Nie ma takiego poziomu.' }; k.poziom = d.poziom as KanalGry['poziom']; }
  if (d.ton !== undefined) { if (!TONY_KANALU.some((t) => t.id === d.ton)) return { ok: false, powod: 'Nie ma takiego tonu.' }; k.ton = d.ton; }
  return { ok: true, opis: `${POZIOMY[k.poziom].nazwa}. ${k.poziom ? `Ton: ${TONY_KANALU.find((t) => t.id === k.ton)!.nazwa.toLowerCase()}.` : 'Widzowie szybko o Was zapomną.'}` };
}
const WPADKI = ['Mikrofon był włączony. Bardzo.', 'W tle transmisji widać tablicę z planem kampanii.', 'Riposta trafia w kogoś, kto miał rację.', 'Ktoś z ekipy czyta na głos komentarz, którego nie powinien.', 'Transmisja z pustej sali trwa godzinę.'];
function tydzienKanalu(w: Swiat, s: StanGry): void {
  const k = s.kanal;
  if (!k) return;
  const p = partia(s, s.gracz);
  const los = strumien(s.ziarno, `kanal/${s.tydzien}`);
  const [po, t] = [POZIOMY[k.poziom], TONY_KANALU.find((x) => x.id === k.ton)!];
  if (k.poziom && p.kasa < po.koszt) { k.poziom = 0; zapisz(s, 'partie', 'Kanał partii milknie: zabrakło pieniędzy na ekipę.', p.id, true); return; }
  p.kasa -= po.koszt;
  // Widzów w tysiącach. Rosną powoli, bo na zaufanie do kanału pracuje się miesiącami; znikają szybciej
  const cel = po.sufit * t.zasieg * (0.4 + p.lider.cechy.medialnosc / 90) * ogranicz(1 + (s.rozped[p.id]?.impet ?? 0) / 70, 0.5, 1.7);
  k.widzowie = Math.max(0, k.widzowie + (cel > k.widzowie ? 0.045 : 0.09) * (cel - k.widzowie));
  if (s.tydzien % 4 === 0) k.historia = [...k.historia, Math.round(k.widzowie)].slice(-40);
  if (!k.poziom || k.widzowie < 1) return;
  const sila = Math.log10(1 + k.widzowie) / 3;
  p.znajomosc = ogranicz(p.znajomosc + 0.55 * sila * (1 - p.znajomosc / 100), 0, 100);
  pchnij(s, p.id, 0.55 * sila * (k.ton === 'riposty' ? 1.3 : 1), 'Własny kanał');
  if (k.ton === 'kulisy') zmienOcene(s, p.id, 'lider', 0.05 * sila);
  if (k.ton === 'poradnik') { zmienOcene(s, p.id, 'wiarygodnosc', 0.05 * sila); pozyskajNiezdecydowanych(w, s, p.id, 0.0012 * sila); }
  if (k.ton === 'transmisje') for (const v of Object.keys(p.struktury)) p.struktury[v] = ogranicz(p.struktury[v]! + 0.05 * sila * (1 - p.struktury[v]! / 100), 0, 100);
  if (k.ton === 'riposty') s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.02 * sila, 0, 100);
  if (los.ulamek() < 0.022 * t.ryzyko) {
    k.wpadki++;
    const co = WPADKI[los.calkowita(WPADKI.length)]!;
    pchnij(s, p.id, -5 * sila - 1.5, 'Wpadka na własnym kanale'); zmienOcene(s, p.id, 'wiarygodnosc', -0.7); k.widzowie *= 1.08;
    zapisz(s, 'partie', `Wpadka na kanale partii. ${co} Ogląda to więcej osób niż zwykle.`, p.id);
  }
}
export function tydzienStrategii(w: Swiat, s: StanGry): void {
  tydzienKanalu(w, s);
  const p = partia(s, s.gracz);
  const x = s.strategia;
  if (x?.bastion) {
    const b = x.bastion;
    const koszt = kosztBastionu(w, s);
    const oplacony = p.kasa >= koszt;
    if (oplacony) p.kasa -= koszt;
    b.sila = ogranicz(b.sila + (oplacony ? 1.7 * (1 - b.sila / 115) : -1), 0, 100);
    if (oplacony) p.struktury[b.woj] = ogranicz(p.struktury[b.woj]! + 0.45 * (1 - p.struktury[b.woj]! / 100), 0, 100);
    // Ludzie są ci sami: gdzie indziej jest ich mniej
    for (const v of Object.keys(p.struktury)) if (v !== b.woj) p.struktury[v] = Math.max(0, p.struktury[v]! - 0.012);
    const polowa = w.model(s).par.polowaZaniku['wydarzenie']!;
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Bastion', partia: p.id, sila: 0.0055 * b.sila * (1 - 2 ** (-1 / polowa)), jednostki: w.jednostkiWoj.get(b.woj)!.map((j) => w.t.model.jednostki[j]!.id) });
  }
  if (x?.celownik && partia(s, x.celownik.partia).wycofana !== undefined) x.celownik = null;
  const k = s.wspolneKolo;
  if (k) {
    const z = k.czlonkowie.find((q) => q !== s.gracz)!;
    const [on, sr] = [partia(s, z), srednia(w, s)];
    if (on.wycofana !== undefined) { s.wspolneKolo = null; return; }
    if ((on.relacje[s.gracz] ?? 0) < -15 || !!s.rzad.udzial[s.gracz] !== !!s.rzad.udzial[z]) { rozwiazKolo(s, 'Wspólne koło nie wytrzymało.'); return; }
    if (Math.max(sr[s.gracz] ?? 0, sr[z] ?? 0) > 0.15) { rozwiazKolo(s, 'Wspólne koło spełniło swoją rolę.'); return; }
    if (s.tydzien >= k.zmiana) { k.przewodniczy = k.przewodniczy === s.gracz ? z : s.gracz; k.zmiana = s.tydzien + ZMIANA_WARTY; zapisz(s, 'parlament', `Zmiana warty we wspólnym kole: przewodniczy ${partia(s, k.przewodniczy).skrot}.`, s.gracz); }
    // Razem mają jeden mikrofon, ale słychać głównie tego, kto przewodniczy
    for (const id of k.czlonkowie) { const q = partia(s, id); q.znajomosc = ogranicz(q.znajomosc + (id === k.przewodniczy ? 0.35 : 0.15) * (1 - q.znajomosc / 100), 0, 100); pchnij(s, id, id === k.przewodniczy ? 0.7 : 0.3, 'Wspólne koło'); }
  }
}
export function widokStrategii(w: Swiat, s: StanGry) {
  const x: StrategiaGry = s.strategia ?? { bastion: null, celownik: null, szyldy: [] };
  const [sr, p, k] = [srednia(w, s), partia(s, s.gracz), s.kanal ?? { poziom: 0, ton: 'kulisy', widzowie: 0, wpadki: 0, historia: [] }];
  const m = mandaty(s, 0);
  return {
    bastion: x.bastion ? { ...x.bastion, sila: Math.round(x.bastion.sila), nazwa: w.t.swiat.wojewodztwa.find((v) => v.id === x.bastion!.woj)!.nazwa } : null, kosztBastionu: kosztBastionu(w, s),
    regiony: w.t.swiat.wojewodztwa.map((v) => ({ id: v.id, nazwa: v.nazwa, struktury: Math.round(p.struktury[v.id] ?? 0) })),
    celownik: x.celownik ? { ...x.celownik, zabrane: Math.round(100 * 100 * x.celownik.zabrane) / 100 } : null, cele: grajace(w, s).filter((q) => q.id !== s.gracz).map((q) => ({ id: q.id, podobni: Math.round(100 * Math.exp(-0.35 * s.nastroje.pozycje[q.id]!.reduce((a, v, o) => a + Math.abs(v - s.nastroje.pozycje[s.gracz]![o]!), 0) / 2)), sondaz: Math.round(1000 * (sr[q.id] ?? 0)) / 10 })),
    szyldy: x.szyldy, kosztSzyldu: kosztSzyldu(w, s), ulgaSzyldu: Math.round(100 * ulgaSzyldu(s)),
    kolo: s.wspolneKolo ?? null, doKola: grajace(w, s).filter((q) => q.id !== s.gracz && (sr[q.id] ?? 0) <= 0.12 && !!s.rzad.udzial[q.id] === !!s.rzad.udzial[s.gracz]).map((q) => ({ id: q.id, relacja: Math.round(q.relacje[s.gracz] ?? 0), mandaty: m[q.id] ?? 0 })), malaPartia: (sr[s.gracz] ?? 0) <= 0.12,
    kanal: { ...k, widzowie: Math.round(k.widzowie), tony: TONY_KANALU.map(({ id, nazwa, opis }) => ({ id, nazwa, opis })), poziomy: POZIOMY.map((q) => ({ nazwa: q.nazwa, koszt: q.koszt })) },
  };
}
