/** Ustawa budżetowa: na co państwo wyda więcej, na co mniej i ile pożyczy. */
import type { Powod } from './glosowania.ts';
import { znajdz, ogranicz, type Budzet, type Druk, type StanGry, type Swiat } from './stan.ts';

const MARTWY = new Set<Druk['etap']>(['odrzucony', 'wycofany', 'wygasl', 'niekonstytucyjny', 'zawetowany']);
export const rokGry = (s: Pick<StanGry, 'data'>): number => Number(s.data.slice(0, 4));
export const drukBudzetu = (s: StanGry, rok: number): (Druk & { budzet: Budzet }) | undefined => s.parlament.druki.findLast((d): d is Druk & { budzet: Budzet } => d.budzet?.rok === rok && !MARTWY.has(d.etap));
/** Ile projektów budżetu na dany rok odrzuciła już pierwsza izba tej kadencji. */
export const straconeProby = (s: StanGry, rok: number): number => s.parlament.druki.filter((d) => d.budzet?.rok === rok && d.etap === 'odrzucony' && d.data >= s.parlament.od).length;
/** Budżet, według którego państwo działa dzisiaj: uchwalony albo sam projekt, gdy ustawa jeszcze nie weszła w życie. */
export function budzetRoku(s: StanGry): { b: Budzet; ustawa: boolean } | null {
  const rok = rokGry(s);
  const d = drukBudzetu(s, rok) ?? s.parlament.druki.findLast((x): x is Druk & { budzet: Budzet } => x.budzet?.rok === rok);
  return d ? { b: d.budzet, ustawa: d.etap === 'obowiazuje' } : null;
}
export const NAZWA_DEFICYTU: Readonly<Record<string, string>> = { '-1': 'oszczędny', 0: 'zrównoważony', 1: 'rozwojowy, na większy kredyt' };

/** Czy dodatkowe pieniądze na daną dziedzinę trafią do wyborców partii. Ponad zero: częściej niż do przeciętnego wyborcy. */
export function korzysc(w: Swiat, id: string, problem: string): number {
  const n = w.sklonnosci(id);
  const g = Object.entries(znajdz(w.t.problemy, problem, 'problem').grupy);
  return g.reduce((a, [k, v]) => a + v * ((n[k] ?? 1) - 1), 0) / Math.max(1, g.reduce((a, [, v]) => a + v, 0));
}
/** Powody, dla których klub lubi albo nie lubi projektu budżetu; wspólna ocena autora i relacji dochodzi w ustawy.ts. */
export function powodyBudzetu(w: Swiat, s: StanGry, b: Budzet, id: string, sondaz: number): Powod[] {
  const wydatki = s.nastroje.pozycje[id]![0]!;
  const r: Powod[] = [{ tekst: b.deficyt * (4 - wydatki) > 0 ? 'Odpowiada nam skala wydatków' : b.deficyt > 0 ? 'Za duży deficyt' : 'Cięcia uderzą w ludzi', sila: ogranicz(b.deficyt * (4 - wydatki) * 0.3, -1, 0.7) }];
  const plus = ogranicz(b.wiecej.reduce((a, p) => a + korzysc(w, id, p), 0) * 0.8, -0.5, 0.7);
  const minus = ogranicz(b.mniej.reduce((a, p) => a + 0.2 + korzysc(w, id, p), 0) * 1.1, -0.3, 0.9);
  r.push({ tekst: plus > 0 ? 'Pieniądze na sprawy naszych wyborców' : 'Pieniądze nie dla naszych wyborców', sila: plus }, { tekst: minus > 0 ? `Cięcia: ${b.mniej.map((p) => znajdz(w.t.problemy, p, 'problem').nazwa.toLowerCase()).join(', ')}` : 'Rozsądne oszczędności', sila: -minus });
  if (sondaz < 0.05) r.push({ tekst: 'Upadek budżetu grozi wcześniejszymi wyborami', sila: 0.35 });
  return r.filter((x) => Math.abs(x.sila) >= 0.05).map((x) => ({ ...x, sila: Math.round(100 * x.sila) / 100 }));
}
/** Projekt, który przygotowałby minister finansów: priorytety każdej partii rządzącej i deficyt według programu szefa rządu. */
export function propozycjaBudzetu(w: Swiat, s: StanGry, rok: number, sklad: readonly string[], deficyt?: -1 | 0 | 1): Omit<Budzet, 'przedlozony'> {
  const szef = sklad[0]!;
  const waga = (id: string, p: string): number => { const x = s.spoleczenstwo.problemy[p]!; return (x.poziom * x.uwaga) / 2000 + 1.4 * korzysc(w, id, p); };
  const dostepne = w.t.problemy.filter((p) => p.id !== 'finanse').map((p) => p.id);
  const wiecej: string[] = [];
  for (const id of [...sklad, szef, szef]) { if (wiecej.length >= 3) break; const naj = dostepne.filter((p) => !wiecej.includes(p)).sort((a, b) => waga(id, b) - waga(id, a) || (a < b ? -1 : 1))[0]; if (naj) wiecej.push(naj); }
  const wydatki = s.nastroje.pozycje[szef]?.[0] ?? 4;
  const dlug = s.spoleczenstwo.makro['dlug']! - w.t.swiat.makro['dlug']!.start;
  const d = deficyt ?? (dlug > 9 ? -1 : wydatki < 3.6 || Number(s.parlament.koniec.slice(0, 4)) === rok ? 1 : wydatki > 5.2 ? -1 : 0);
  const mniej = [...dostepne].filter((p) => !wiecej.includes(p)).sort((a, b) => sklad.reduce((q, id) => q + waga(id, a) - waga(id, b), 0) || (a < b ? -1 : 1)).slice(0, d < 0 ? 2 : d === 0 ? 1 : 0);
  return { rok, deficyt: d, wiecej: d < 0 ? wiecej.slice(0, 1) : d === 0 ? wiecej.slice(0, 2) : wiecej, mniej };
}
export const LIMIT_BUDZETU: Readonly<Record<string, readonly [number, number]>> = { '-1': [1, 2], 0: [2, 1], 1: [3, 0] };
/** Ile najwięcej dziedzin można dofinansować i ile trzeba przyciąć przy danym deficycie. null = budżet się spina. */
export function bladBudzetu(w: Swiat, b: Pick<Budzet, 'deficyt' | 'wiecej' | 'mniej'>): string | null {
  const l = LIMIT_BUDZETU[b.deficyt];
  if (!l) return 'Nie ma takiego deficytu.';
  const wszystkie = [...b.wiecej, ...b.mniej];
  if (new Set(wszystkie).size !== wszystkie.length) return 'Ta sama dziedzina nie może jednocześnie zyskać i stracić.';
  if (wszystkie.some((p) => !w.t.problemy.some((q) => q.id === p))) return 'Nie ma takiej dziedziny.';
  // Każde dodatkowe cięcie pozwala dofinansować jedną dziedzinę więcej
  if (b.wiecej.length > l[0] + Math.max(0, b.mniej.length - l[1])) return `Przy takim deficycie pieniędzy starczy na mniej dziedzin: ${l[0]}. Dodaj cięcie albo zwiększ deficyt.`;
  if (b.mniej.length < l[1]) return `Przy takim deficycie trzeba przyciąć co najmniej tyle dziedzin: ${l[1]}.`;
  if (b.wiecej.length > 4 || b.mniej.length > 4) return 'Budżet to wybór priorytetów. Najwyżej cztery dziedziny z każdej strony.';
  return null;
}
/** Tygodniowy skutek budżetu: niewielki, ale trwa cały rok. */
export function skutekBudzetu(s: StanGry, problem: string): number {
  const x = budzetRoku(s);
  return x ? (x.b.wiecej.includes(problem) ? -0.045 : 0) + (x.b.mniej.includes(problem) ? 0.05 : 0) : 0;
}
