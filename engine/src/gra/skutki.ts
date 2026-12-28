/** Wprowadza skutki decyzji i wydarzeń do stanu gry. Jedyne miejsce, w którym treść zmienia świat. */
import { grajace, ogranicz, partia, type StanGry, type Swiat } from './stan.ts';
import { udzialy } from '../elektorat.ts';
import { prawdziwePoparcie, srednia } from './sondazeGry.ts';
import { niezdecydowani, pozyskajNiezdecydowanych } from './przeplywy.ts';
import { pchnij } from './rozped.ts';
import type { Skutek, Warunek } from './tresc.ts';
import type { Wplyw } from '../nastroje.ts';

/** Najsilniejszy konkurent o podobnych wyborców, według sondaży. */
export function najblizszyRywal(w: Swiat, s: StanGry, id: string): string | null {
  const sr = srednia(w, s);
  const [ja, osie] = [s.nastroje.pozycje[id]!, w.t.model.odchylenieOsi];
  let [naj, kto] = [-1, null as string | null];
  for (const p of grajace(w, s)) {
    if (p.id === id) continue;
    const d = s.nastroje.pozycje[p.id]!.reduce((a, x, o) => a + ((x - ja[o]!) / osie[o]!) ** 2, 0) / ja.length;
    const waga = Math.sqrt(sr[p.id] ?? 0) * Math.exp(-0.6 * d);
    if (waga > naj) [naj, kto] = [waga, p.id];
  }
  return kto;
}

export function dodajWplyw(w: Swiat, s: StanGry, x: Pick<Wplyw, 'przyczyna' | 'opis' | 'partia' | 'sila'> & { jednostki?: readonly string[] }, wiek?: readonly number[]): void {
  if (wiek && wiek.length !== w.wieki.length) throw new Error(`${x.opis}: ${wiek.length} wag zamiast ${w.wieki.length} grup wieku`);
  const wspolne = { przyczyna: x.przyczyna, opis: x.opis, partia: x.partia, tydzien: s.nastroje.tydzien };
  const nowe: Wplyw[] = wiek
    ? w.wieki.map((g, i) => ({ ...wspolne, sila: x.sila * wiek[i]!, zasieg: { komorki: w.t.model.komorki.filter((k) => k.startsWith(`${g}|`)) } }))
    : [{ ...wspolne, sila: x.sila, zasieg: x.jednostki ? { jednostki: x.jednostki } : {} }];
  s.nastroje = { ...s.nastroje, wplywy: [...s.nastroje.wplywy, ...nowe] };
}

export function zmienOcene(s: StanGry, id: string, co: 'lider' | 'wiarygodnosc', delta: number): void {
  const o = s.nastroje.oceny[id]!;
  if (delta < 0) s.przeplywy.wpadki[id] = (s.przeplywy.wpadki[id] ?? 0) - delta;
  // Im dalej od środka, tym trudniej pójść jeszcze dalej: kolejna pochwała niewiele dodaje, a kolejna wpadka niewiele odejmuje
  const hamulec = delta * o[co] > 0 ? 1 - Math.abs(o[co]) / 50 : 1;
  s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [id]: { ...o, [co]: ogranicz(o[co] + delta * hamulec, -50, 50) } } };
}
export function zmienOpinie(w: Swiat, s: StanGry, os: string, delta: number, typ?: string): void {
  const o = w.t.model.osie.indexOf(os);
  w.t.model.typy.forEach((t, i) => {
    if (typ && t !== typ) return;
    const bylo = w.t.model.poglady[i]![o]!;
    const jest = s.spoleczenstwo.opinie[i]![o]!;
    // Im dalej społeczeństwo odeszło od dawnych poglądów, tym trudniej przesunąć je jeszcze dalej
    const opor = delta * jest > 0 ? Math.max(0, 1 - Math.abs(jest) / 1.4) : 1;
    s.spoleczenstwo.opinie[i]![o] = ogranicz(bylo + jest + delta * opor, 1, 7) - bylo;
  });
}

const NA_CALY_KRAJ = new Set<Skutek['co']>(['rzad', 'antysystem', 'polaryzacja', 'uwaga', 'problem', 'grupa', 'typ', 'opinia']);
/** Jak mocno słowa partii zmieniają cały kraj: duża partia ma większy głos niż mała. Suma po wszystkich partiach to ok. 2. */
export const wagaGlosu = (w: Swiat, s: StanGry, id: string): number => 0.05 + 1.5 * (srednia(w, s)[id] ?? 0);

/** `skala` zmniejsza skutki stopniowe, np. tygodniową część wielomiesięcznej fali; `naKraj` osobno skaluje skutki dla całego społeczeństwa. */
export function zastosuj(w: Swiat, s: StanGry, skutki: readonly Skutek[], kto: string, opis: string, skala = 1, naKraj = 1): void {
  const sp = s.spoleczenstwo;
  const ja = partia(s, kto);
  const adresaci = (x: 'gracz' | 'rzad' | 'najblizszy_rywal'): string[] => {
    if (x === 'gracz') return [kto];
    if (x === 'rzad') return Object.keys(s.rzad.udzial).filter((p) => partia(s, p).wycofana === undefined);
    const r = najblizszyRywal(w, s, kto);
    return r ? [r] : [];
  };
  for (const x of skutki) {
    const mnoznik = skala * (NA_CALY_KRAJ.has(x.co) ? naKraj : 1);
    if ('opoznienie' in x && x.opoznienie) {
      const { opoznienie, ...reszta } = x;
      s.opoznione.push({ skutek: { ...reszta, delta: reszta.delta * mnoznik }, tydzien: s.tydzien + opoznienie, partia: kto });
      continue;
    }
    switch (x.co) {
      case 'poparcie': for (const p of adresaci(x.kto)) {
        dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis, partia: p, sila: x.sila * w.t.parametry.skalaWydarzen * mnoznik }, x.wiek);
        s.rozglos[p] = (s.rozglos[p] ?? 0) + x.sila * 40 * mnoznik;
        pchnij(s, p, x.sila * 130 * mnoznik, opis);
      } break;
      case 'mobilizacja': for (const p of adresaci(x.kto)) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis, partia: p, sila: x.sila * w.t.parametry.skalaWydarzen * mnoznik }); break;
      case 'lider': case 'wiarygodnosc': for (const p of adresaci(x.kto)) { zmienOcene(s, p, x.co, x.delta * mnoznik); pchnij(s, p, 0.5 * x.delta * mnoznik, opis); s.rozglos[p] = (s.rozglos[p] ?? 0) + (x.delta * mnoznik) / 4; } break;
      case 'rozped': for (const p of adresaci(x.kto)) pchnij(s, p, x.delta * mnoznik, opis); break;
      case 'niezdecydowani': pozyskajNiezdecydowanych(w, s, kto, (x.delta * mnoznik) / 100); break;
      case 'znajomosc': ja.znajomosc = ogranicz(ja.znajomosc + x.delta * mnoznik * (1 - ja.znajomosc / 100), 0, 100); break;
      case 'struktury': for (const v of Object.keys(ja.struktury)) ja.struktury[v] = ogranicz(ja.struktury[v]! + x.delta * mnoznik, 0, 100); break;
      case 'kasa': ja.kasa += x.zl * mnoznik; break;
      case 'frakcje': for (const f of ja.frakcje) if (!x.id || x.id === f.id) f.zadowolenie = ogranicz(f.zadowolenie + x.delta * mnoznik, 0, 100); break;
      case 'uchybienia': s.sady.uchybienia[kto] = ogranicz((s.sady.uchybienia[kto] ?? 0) + x.delta * mnoznik, 0, 100); break;
      case 'czlonkowie': ja.czlonkowie = Math.max(0, Math.round(ja.czlonkowie * (1 + (x.procent * mnoznik) / 100))); break;
      case 'rzad': s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + x.delta * mnoznik, -50, 50) }; break;
      case 'antysystem': case 'polaryzacja': sp[x.co] = ogranicz(sp[x.co] + x.delta * mnoznik, 0, 100); break;
      case 'dni': ja.dni += x.delta; break;
      case 'uwaga': case 'problem': {
        const p = sp.problemy[x.id]!;
        if (x.co === 'uwaga') p.uwaga = ogranicz(p.uwaga + x.delta * mnoznik * (x.delta > 0 ? 1 - p.uwaga / 120 : 1), 0, 100);
        else p.poziom = ogranicz(p.poziom + x.delta * mnoznik, 0, 100);
      } break;
      case 'grupa': sp.grupy[x.id] = ogranicz(sp.grupy[x.id]! + x.delta * mnoznik, 0, 100); break;
      case 'typ': sp.typy[w.t.model.typy.indexOf(x.id)]! += x.delta * mnoznik; break;
      case 'opinia': zmienOpinie(w, s, x.os, x.delta * mnoznik, x.typ); break;
      case 'wydarzenie': s.kolejka.push({ id: x.id, partia: kto, tydzien: s.tydzien + x.zaTygodni, szansa: x.szansa }); break;
    }
  }
}

export function dniDoWyborow(s: StanGry): number {
  return s.wybory.data ? Math.round((Date.parse(s.wybory.data) - Date.parse(s.data)) / 86_400_000) : 9999;
}
/** Prawdziwe poparcie: wolno go używać tylko silnikowi wyborów, nigdy widokowi ani komputerowi. */
export const udzialyPrawdziwe = (w: Swiat, s: StanGry): Record<string, number> => { const m = w.model(s); const u = udzialy(m, prawdziwePoparcie(w, s).glosy); return Object.fromEntries(m.partie.map((p, i) => [p, u[i]!])); };
/**
 * Zmienia stan tak, żeby prawdziwe poparcie nie skoczyło: różnicę przejmuje stały elektorat partii.
 * `cel` pozwala podać inny układ poparcia po zmianie.
 */
export function zachowajPoparcie(w: Swiat, s: StanGry, zmien: () => void, cel?: (przed: Record<string, number>) => Record<string, number>): void {
  const licz = (): Record<string, number> => udzialyPrawdziwe(w, s);
  const przed = licz();
  const chce = cel?.(przed) ?? przed;
  zmien();
  for (let i = 0; i < 12; i++) {
    const teraz = licz();
    const roznice = Object.keys(chce).filter((p) => teraz[p]! > 1e-6 && chce[p]! > 1e-6).map((p) => [p, Math.log(chce[p]! / teraz[p]!)] as const);
    if (Math.max(0, ...roznice.map(([, r]) => Math.abs(r))) < 1e-4) break;
    s.nastroje = { ...s.nastroje, ukryte: { ...s.nastroje.ukryte, ...Object.fromEntries(roznice.map(([p, r]) => [p, (s.nastroje.ukryte[p] ?? 0) + r])) } };
  }
}
type Faza = 'przed' | 'kampania' | 'po';
export const faza = (s: StanGry): Faza => (s.wybory.wynik ? 'po' : s.wybory.data ? 'kampania' : 'przed');

export function spelniony(w: Swiat, s: StanGry, x: Warunek, kto: string): boolean {
  const [a, b] = x.pole.split('.') as [string, string?];
  const p = partia(s, kto);
  const wartosc = (): number | string => {
    switch (a) {
      case 'problem': return s.spoleczenstwo.problemy[b!]!.poziom;
      case 'grupa': return s.spoleczenstwo.grupy[b!]!;
      case 'polaryzacja': case 'antysystem': return s.spoleczenstwo[a];
      case 'faza': return faza(s);
      case 'niezdecydowani': return 100 * niezdecydowani(s);
      case 'rywal': return s.przeplywy.zuzycie[najblizszyRywal(w, s, kto) ?? ''] ?? 0;
      case 'dniDoWyborow': return dniDoWyborow(s);
      case 'miesiac': return Number(s.data.slice(5, 7));
      case 'partia':
        if (b === 'struktury') return Object.values(p.struktury).reduce((q, v) => q + v, 0) / w.t.swiat.wojewodztwa.length;
        if (b === 'czlonkowie') return p.czlonkowie;
        if (b === 'lider') return 50 + s.nastroje.oceny[kto]!.lider;
        if (b === 'rozped') return s.rozped[kto]?.impet ?? 0;
        if (b === 'zuzycie') return s.przeplywy.zuzycie[kto] ?? 0;
        if (b === 'boom') return s.boomy.find((q) => q.partia === kto)?.znak ?? 0;
        if (b === 'forma') return s.forma?.[kto] ?? 60;
        if (b === 'kasa') return p.kasa;
        if (b === 'europoslowie') return Object.values(s.unia.nasi[kto] ?? {}).reduce((q, v) => q + v, 0);
        if (b === 'miasta') return Object.values(s.samorzad.jednostki).filter((j) => j.szef?.partia === kto).length;
        if (b === 'rzadzi') return s.rzad.udzial[kto] ? 1 : 0;
        if (b === 'premier') return s.rzad.udzial[kto] === 1 && !s.rzad.ustepuje ? 1 : 0;
        if (b === 'mandaty') return s.osoby.filter((o) => o.partia === kto && o.izba === 0).length + (p.lider.izba === 0 ? 1 : 0);
        if (b === 'sondaz') return 100 * (srednia(w, s)[kto] ?? 0);
        if (b === 'dniRzadu') return s.rzad.udzial[kto] ? 7 * (s.tydzien - s.rzad.od) : 0;
        break;
      case 'glowa': return s.rzad.udzial[s.glowa.partia] ? 0 : 1; // głowa państwa spoza rządzącej koalicji
      case 'rzad':
        if (b === 'ocena') return 50 + s.nastroje.ocenaRzadu;
        if (b === 'partii') return Object.keys(s.rzad.udzial).length;
        if (b === 'klotnie') return Object.values(s.rzad.zadowolenie).some((x) => x < 40) ? 1 : 0;
        break;
      case 'kadencja': return s.parlament.kadencja - w.t.kraj.kadencja + 1;
      case 'zaplecze': return p.zaplecze[b as 'prasa'];
      case 'frakcje': return b === 'najnizsze' ? Math.min(100, ...p.frakcje.map((f) => f.zadowolenie)) : p.frakcje.some((f) => f.id === b) ? 1 : 0;
      case 'uchybienia': return s.sady.uchybienia[kto] ?? 0;
      case 'trybunal': return w.ustroj<number>(s, 'trybunal.liczba') - s.trybunal.sedziowie.length;
      case 'wybory': return b === 'glowa' ? (s.glowa.wybory ? 1 : 0) : b === 'samorzad' ? (s.samorzad.data ? 1 : 0) : s.unia.dataWyborow ? 1 : 0;
      case 'programy': return s.rzad.programy.some((x) => x.id === b) ? 1 : 0;
    }
    throw new Error(`Nieznany warunek: ${x.pole}`);
  };
  const v = wartosc();
  return x.op === '=' ? v === x.wartosc : x.op === '>=' ? v >= x.wartosc : v <= x.wartosc;
}
