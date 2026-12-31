/** Audiencja u głowy państwa: lider prosi o podpis albo o weto, zanim zapadnie decyzja. Zajmuje dzień, a w jednej sprawie da się przyjść tylko raz. */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { faza } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, type Druk, type StanGry, type Swiat } from './stan.ts';
import { watpliwosci } from './trybunal.ts';
import { duza, ocenaDruku, wToku } from './ustawy.ts';
import { stosunek, zmienWiez } from './wiezi.ts';

export type CelAudiencji = 'podpis' | 'weto';
const ETAPY = ['druga', 'ponownie', 'glowa'];
const doRozmowy = (s: StanGry): Druk[] => wToku(s).filter((d) => ETAPY.includes(d.etap) && d.rodzaj !== 'konstytucja' && d.rodzaj !== 'budzet').sort((a, b) => a.termin - b.termin);
/** Własne zdanie głowy państwa o ustawie, bez losu. Tak samo liczy je chwila podpisu. */
const zdanie = (w: Swiat, s: StanGry, d: Druk): number => ocenaDruku(w, s, { ...d, umowy: {} }, s.glowa.partia).wynik + 0.35;
function przeszkoda(s: StanGry): string | null {
  if (faza(s) === 'po') return 'Kalendarz audiencji jest zamknięty.';
  return partia(s, s.gracz).dni < 1 ? 'Lider nie ma w tej turze czasu.' : null;
}
/** Gracz widzi te same powody, z których liczy się wynik. */
function wplywy(w: Swiat, s: StanGry, d: Druk, cel: CelAudiencji): { tekst: string; ile: number }[] {
  const ja = partia(s, s.gracz);
  const l: { tekst: string; ile: number }[] = [];
  const dodaj = (ile: number, tak: string, nie: string): void => { if (Math.abs(ile) >= 0.06) l.push({ ile, tekst: ile > 0 ? tak : nie }); };
  if (s.glowa.partia === ja.id) dodaj(0.6, 'To Wasz obóz', '');
  else dodaj((s.partie.find((p) => p.id === s.glowa.partia)?.relacje[ja.id] ?? 0) / 110, 'Dobre stosunki z jego obozem', 'Złe stosunki z jego obozem');
  dodaj(stosunek(s, s.glowa.id, ja.lider.id) / 110, 'Znacie się i lubicie', 'Jest między Wami uraza');
  dodaj(ogranicz(zdanie(w, s, d) * (cel === 'podpis' ? 0.35 : -0.35), -0.8, 0.8), cel === 'podpis' ? 'Ustawa mu odpowiada' : 'Ustawa go drażni', cel === 'podpis' ? 'Ustawa go drażni' : 'Ustawa mu odpowiada');
  dodaj((ja.lider.cechy.negocjacje - 50) / 90, 'Umiesz negocjować', 'Słabo negocjujesz');
  if (cel === 'weto') dodaj((watpliwosci(w, s, d) - 0.35) * 0.8, 'Prawnicy mają wątpliwości', 'Ustawa jest czysta prawnie');
  return l;
}
const suma = (l: readonly { ile: number }[]): number => l.reduce((a, x) => a + x.ile, 0);

export function audiencja(w: Swiat, s: StanGry, druk: number, cel: CelAudiencji): Odpowiedz {
  const d = doRozmowy(s).find((x) => x.id === druk);
  if (!d) return { ok: false, powod: 'W tej sprawie jest za wcześnie albo za późno.' };
  if (d.audiencja) return { ok: false, powod: 'O tej ustawie już rozmawialiście.' };
  const nie = przeszkoda(s);
  if (nie) return { ok: false, powod: nie };
  const ja = partia(s, s.gracz);
  const wynik = suma(wplywy(w, s, d, cel)) + 0.35 * normalna(strumien(s.ziarno, `audiencja/${d.id}`));
  ja.dni -= 1;
  const kto = nazwaOsoby(s.glowa);
  if (wynik <= 0) { d.audiencja = { cel, sila: 0 }; return { ok: true, opis: `${kto} słucha, kiwa głową i odprowadza Was do drzwi. W sprawie ustawy „${d.nazwa}” nie pada żadna obietnica.` }; }
  const sila = ogranicz(0.3 + wynik * 0.4, 0.3, 0.8);
  d.audiencja = { cel, sila: cel === 'podpis' ? sila : -sila };
  zmienWiez(s, ja.lider.id, s.glowa.id, 3, 'rzeczowa audiencja');
  return { ok: true, opis: `${kto}: ${cel === 'podpis' ? '„Przekonali mnie Państwo, że warto”. Szansa na podpis rośnie' : '„Mam z tą ustawą coraz większy kłopot”. Szansa na podpis maleje'}: „${d.nazwa}”.` };
}
export function widokAudiencji(w: Swiat, s: StanGry) {
  return {
    tytul: duza(w.t.kraj.ustroj.glowa), przeszkoda: przeszkoda(s),
    druki: doRozmowy(s).map((d) => {
      const x = zdanie(w, s, d) + (d.audiencja?.sila ?? 0);
      return {
        id: d.id, nazwa: d.nazwa, kto: d.kto, etap: d.etap, tygodni: d.termin - s.tydzien, odbyta: d.audiencja ? { cel: d.audiencja.cel, udana: d.audiencja.sila !== 0 } : null,
        nastawienie: x > 0.15 ? 'podpisze' as const : x < -0.85 ? 'odmowi' as const : 'waha' as const,
        cele: (['podpis', 'weto'] as const).map((id) => { const l = wplywy(w, s, d, id); const q = suma(l); return { id, szansa: q > 0.35 ? 'dobra' as const : q > -0.1 ? 'niepewna' as const : 'slaba' as const, powody: l.sort((a, b) => Math.abs(b.ile) - Math.abs(a.ile)).slice(0, 3).map((y) => ({ tekst: y.tekst, za: y.ile > 0 })) }; }),
      };
    }),
  };
}
export type WidokAudiencji = ReturnType<typeof widokAudiencji>;
