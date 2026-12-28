/**
 * Epoki: raz na wiele lat przychodzi coś, co na dwa, trzy lata zmienia cały kraj. Etapy, decyzje rządu i opozycji, rachunek na końcu.
 * Na początku ludzie zbierają się wokół władzy (efekt flagi), potem przychodzi zmęczenie. Ostateczny wynik zależy od tego, co kto wtedy wybrał.
 */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { pchnij } from './rozped.ts';
import { faza, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, partia, zapisz, znajdz, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import type { EpokiGry } from './stanOpowiesci.ts';
import { szefRzadu } from './ustawy.ts';

type Wzor = Swiat['t']['epoki'][number];
type Dodaj = (x: Sprawa) => void;
/** Najwcześniej po roku gry i nie częściej niż co mniej więcej cztery lata od końca poprzedniej. */
const PIERWSZA = 45;
const PRZERWA = 190;
const epokiGry = (s: StanGry): EpokiGry => (s.epoki ??= { trwa: null, minione: [], ostatnia: -PRZERWA });
const wzorEpoki = (w: Swiat, id: string): Wzor => znajdz(w.t.epoki, id, 'epoka');

export function tydzienEpok(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const e = epokiGry(s);
  const a = e.trwa;
  if (!a) {
    if (faza(s) !== 'przed' || s.tydzien < PIERWSZA || s.tydzien - e.ostatnia < PRZERWA) return;
    const los = strumien(s.ziarno, `epoka/${s.tydzien}`);
    if (los.ulamek() > w.t.parametry.epokiCzestosc) return;
    const wolne = w.t.epoki.filter((z) => !e.minione.some((m) => m.id === z.id));
    let r = los.ulamek() * wolne.reduce((q, z) => q + z.waga, 0);
    const z = wolne.find((q) => (r -= q.waga) < 0);
    if (z) zacznijEpoke(w, s, z.id, dodaj);
    return;
  }
  const z = wzorEpoki(w, a.id);
  const et = z.etapy[a.etap]!;
  zastosuj(w, s, et.tydzien, szefRzadu(s), z.nazwa);
  // Jedność wokół rządu albo zmęczenie władzą. Dzieli się na partie rządzące według ich udziału
  const razem = Object.values(s.rzad.udzial).reduce((q, v) => q + v, 0) || 1;
  for (const [p, u] of Object.entries(s.rzad.udzial)) if (partia(s, p).wycofana === undefined) pchnij(s, p, (0.16 * et.rzad * u) / razem, z.nazwa);
  s.nastroje = { ...s.nastroje, ocenaRzadu: Math.max(-50, Math.min(50, s.nastroje.ocenaRzadu + 0.12 * et.rzad)) };
  if (s.tydzien < a.doEtapu) return;
  if (a.etap + 1 < z.etapy.length) { a.etap += 1; zacznijEtap(w, s, z, dodaj); return; }
  zakoncz(w, s, z);
}
export function zacznijEpoke(w: Swiat, s: StanGry, id: string, dodaj: Dodaj): void {
  const z = wzorEpoki(w, id);
  epokiGry(s).trwa = { id, od: s.tydzien, data: s.data, etap: 0, doEtapu: 0, wybory: [] };
  zapisz(s, 'wydarzenie', `${z.nazwa}. ${z.opis}`, undefined, true);
  zacznijEtap(w, s, z, dodaj);
}
function zacznijEtap(w: Swiat, s: StanGry, z: Wzor, dodaj: Dodaj): void {
  const a = epokiGry(s).trwa!;
  const et = z.etapy[a.etap]!;
  a.doEtapu = s.tydzien + et.tygodnie[0] + strumien(s.ziarno, `etap/${z.id}/${a.etap}`).calkowita(et.tygodnie[1] - et.tygodnie[0] + 1);
  zastosuj(w, s, et.start, szefRzadu(s), z.nazwa);
  zapisz(s, 'wydarzenie', `${z.nazwa}: ${et.tytul.toLowerCase()}. ${et.tekst}`, undefined, true);
  const sr = srednia(w, s);
  for (const p of grajace(w, s)) if (p.id !== s.gracz && (p.id === szefRzadu(s) || (!s.rzad.udzial[p.id] && (sr[p.id] ?? 0) > 0.03))) {
    const lista = s.rzad.udzial[p.id] ? et.karta.rzad : et.karta.opozycja;
    const los = strumien(s.ziarno, `etap/${z.id}/${a.etap}/${p.id}`);
    const o = [...lista].map((q) => [q.dobra * (p.lider.cechy.kompetencje / 55) + 2.2 * los.ulamek() + (p.styl === 'radykalny' && q.dobra === 0 ? 1 : 0), q] as const).sort((x, y) => y[0] - x[0])[0]![1];
    wybierz(w, s, z, p.id, o);
    if ((sr[p.id] ?? 0) > 0.07 || p.id === szefRzadu(s)) zapisz(s, 'partie', `${p.nazwa} wobec kryzysu: ${o.tekst.toLowerCase()}. ${o.wynik.replaceAll('{partia}', p.nazwa)}`, p.id);
  }
  const rzadzimy = szefRzadu(s) === s.gracz;
  const lista = rzadzimy ? et.karta.rzad : et.karta.opozycja;
  dodaj({
    klucz: `epoka/${z.id}/${a.etap}`, typ: 'epoka', tytul: `${z.nazwa}: ${et.tytul.toLowerCase()}`, tekst: `${et.tekst} ${et.karta.tekst}`, termin: s.tydzien + 4, domyslna: lista[2]!.id, dane: { epoka: z.id, etap: a.etap, rzad: rzadzimy ? 1 : 0 },
    obraz: z.obraz, watek: `Epoka · etap ${a.etap + 1} z ${z.etapy.length}`, opcje: lista.map((o) => ({ id: o.id, tekst: o.tekst, opis: o.opis })),
  });
}
type Opcja = Wzor['etapy'][number]['karta']['rzad'][number];
function wybierz(w: Swiat, s: StanGry, z: Wzor, kto: string, o: Opcja): void {
  // Drobne kwoty w odpowiedziach opozycji nie mogą zabić małej partii
  const mala = Math.min(1, 0.12 + 3.4 * (srednia(w, s)[kto] ?? 0));
  zastosuj(w, s, o.skutki.map((q) => (q.co === 'kasa' ? { ...q, zl: Math.round(q.zl * mala) } : q)), kto, z.nazwa, 1, kto === szefRzadu(s) ? 1 : 0.4);
  const b = (s.ostatnieWydarzenia[`epoka/${z.id}/${kto}`] ?? 0) + o.dobra - 0.9;
  s.ostatnieWydarzenia[`epoka/${z.id}/${kto}`] = Math.round(10 * b) / 10;
}
export function rozstrzygnijEpoke(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const z = wzorEpoki(w, String(x.dane['epoka']));
  const et = z.etapy[Number(x.dane['etap'])]!;
  const o = znajdz(x.dane['rzad'] ? et.karta.rzad : et.karta.opozycja, opcja, 'odpowiedź');
  wybierz(w, s, z, s.gracz, o);
  const opis = o.wynik.replaceAll('{partia}', partia(s, s.gracz).nazwa);
  epokiGry(s).trwa?.wybory.push(o.tekst);
  zapisz(s, 'decyzja', `${z.nazwa}: ${opis}`, s.gracz, true);
  return { ok: true, opis };
}
function zakoncz(w: Swiat, s: StanGry, z: Wzor): void {
  const e = epokiGry(s);
  const bilans = (p: string): number => s.ostatnieWydarzenia[`epoka/${z.id}/${p}`] ?? 0;
  const oceniani = grajace(w, s).filter((p) => s.ostatnieWydarzenia[`epoka/${z.id}/${p.id}`] !== undefined);
  for (const p of oceniani) { zastosuj(w, s, bilans(p.id) >= 0 ? z.koniec.dobrze : z.koniec.zle, p.id, `${z.nazwa}: bilans`, s.rzad.udzial[p.id] ? 1 : 0.6, 0.3); delete s.ostatnieWydarzenia[`epoka/${z.id}/${p.id}`]; }
  const moj = bilans(s.gracz) >= 0;
  const naj = [...oceniani].sort((a, b) => bilans(b.id) - bilans(a.id))[0];
  const tekst = `${z.koniec.tekst} ${oceniani.some((p) => p.id === s.gracz) ? (moj ? 'Ludzie zapamiętali, że w tym czasie zachowaliście się jak trzeba.' : 'Ludzie zapamiętali, że w tym czasie Was zabrakło.') : naj ? `Najlepiej wspominają partię: ${naj.nazwa}.` : ''}`;
  zapisz(s, 'wydarzenie', `Koniec epoki. ${z.nazwa}. ${tekst}`, undefined, true);
  e.minione.push({ id: z.id, nazwa: z.nazwa, od: e.trwa!.data, do: s.data, tekst });
  e.trwa = null; e.ostatnia = s.tydzien;
}
export function widokEpok(w: Swiat, s: StanGry) {
  const a = s.epoki?.trwa;
  const z = a && wzorEpoki(w, a.id);
  return {
    trwa: a && z ? { id: a.id, nazwa: z.nazwa, opis: z.opis, obraz: z.obraz, od: a.data, tygodni: s.tydzien - a.od, etap: a.etap, etapy: z.etapy.map((x) => x.tytul), tekst: z.etapy[a.etap]!.tekst, wybory: a.wybory, nastroj: z.etapy[a.etap]!.rzad } : null,
    minione: [...(s.epoki?.minione ?? [])].reverse(),
  };
}
