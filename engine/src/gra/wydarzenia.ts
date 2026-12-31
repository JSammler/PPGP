/** Wydarzenia: dobór według warunków i szans, decyzje i ich skutki. Te same zasady dla gracza i komputera. */
import { strumien } from '../losowosc.ts';
import { spelniony, wagaGlosu, zastosuj, faza } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, szansaTygodniowa, zapisz, znajdz, type StanGry, type Swiat, type WydarzenieAktywne } from './stan.ts';
import { srednia } from './sondazeGry.ts';
import type { Skutek, Wydarzenie } from './tresc.ts';

export const wstawNazwy = (s: StanGry, tekst: string, id: string): string => {
  const p = partia(s, id);
  return tekst.replaceAll('{partia}', p.nazwa).replaceAll('{lider}', nazwaOsoby(p.lider));
};
const MAKS_NARAZ = 3;
/** Ta sama historia nie wraca przez całą kadencję, a potem też rzadziej niż coś nowego. */
const BEZ_POWTOREK = 208;

export function noweWydarzenia(w: Swiat, s: StanGry): void {
  if (faza(s) === 'po') return;
  const partie = grajace(w, s);
  const naLancuch = s.kolejka.filter((k) => k.tydzien <= s.tydzien);
  s.kolejka = s.kolejka.filter((k) => k.tydzien > s.tydzien);
  for (const k of naLancuch) {
    if (partia(s, k.partia).wycofana === undefined && strumien(s.ziarno, `lancuch/${s.tydzien}/${k.id}/${k.partia}`).ulamek() < k.szansa) uruchom(w, s, znajdz(w.t.wydarzenia, k.id, 'wydarzenie'), k.partia);
  }
  // Losowa kolejność, żeby limit jednoczesnych spraw nie faworyzował początku listy
  const kolejnosc = w.t.wydarzenia.map((d) => [strumien(s.ziarno, `wydarzenia/${s.tydzien}/${d.id}`).ulamek(), d] as const).sort((a, b) => a[0] - b[0]);
  let krajowe = 0;
  for (const [, d] of kolejnosc) {
    if (d.tylkoZLancucha) continue;
    const szansa = d.pewne ? 1 : (d.szansaTygodniowa ?? szansaTygodniowa(d.szansaRoczna * w.t.parametry.czestoscWydarzen));
    if (d.zasieg === 'kraj') {
      if (krajowe && !d.pewne) continue;
      if (dozwolone(w, s, d, s.gracz) && strumien(s.ziarno, `wydarzenie/${s.tydzien}/${d.id}`).ulamek() < szansa) { uruchom(w, s, d, s.gracz); krajowe++; }
    } else for (const p of partie) {
      if (dozwolone(w, s, d, p.id) && strumien(s.ziarno, `wydarzenie/${s.tydzien}/${d.id}/${p.id}`).ulamek() < szansa * (d.chroni ? 2 ** ((55 - p.lider.cechy[d.chroni]) / 20) : 1)) uruchom(w, s, d, p.id);
    }
  }
}
const klucz = (d: Wydarzenie, id: string): string => (d.zasieg === 'kraj' ? d.id : `${d.id}/${id}`);
function dozwolone(w: Swiat, s: StanGry, d: Wydarzenie, id: string): boolean {
  if (id === s.gracz && s.aktywne.length >= MAKS_NARAZ && !d.pewne) return false;
  const temu = s.tydzien - (s.ostatnieWydarzenia[klucz(d, id)] ?? -999);
  const odstep = d.pewne || d.kategoria === 'kampania' ? d.odstepTygodni : Math.max(d.odstepTygodni, BEZ_POWTOREK);
  return temu >= odstep && (temu > 900 || !!d.pewne || strumien(s.ziarno, `powtorka/${s.tydzien}/${d.id}/${id}`).ulamek() < 0.4) && d.warunki.every((x) => spelniony(w, s, x, id));
}

function uruchom(w: Swiat, s: StanGry, d: Wydarzenie, id: string): void {
  s.ostatnieWydarzenia[klucz(d, id)] = s.tydzien;
  zastosuj(w, s, d.skutkiNaStart, id, d.tytul);
  if (d.zasieg === 'kraj') zapisz(s, 'wydarzenie', `${d.tytul}.`);
  const adresaci = d.zasieg === 'kraj' ? grajace(w, s).map((p) => p.id) : [id];
  for (const p of adresaci) {
    if (p === s.gracz) s.aktywne.push({ klucz: `${d.id}/${s.tydzien}/${s.dzien}`, id: d.id, partia: p, tydzien: s.tydzien, termin: s.tydzien + d.terminTygodni });
    else rozstrzygnij(w, s, d, p, wybierzOpcje(w, s, d, p));
  }
}

function rozstrzygnij(w: Swiat, s: StanGry, d: Wydarzenie, id: string, opcja: number, sztab = false): string {
  const o = d.opcje[opcja];
  if (!o) throw new Error(`${d.id}: nie ma opcji ${opcja}`);
  const x = strumien(s.ziarno, `wynik/${s.tydzien}/${d.id}/${id}/${opcja}`).ulamek();
  let suma = 0;
  const wynik = o.wyniki.find((q) => x < (suma += q.szansa)) ?? o.wyniki.at(-1)!;
  zastosuj(w, s, wynik.skutki, id, d.tytul, 1, wagaGlosu(w, s, id));
  if (id === s.gracz) zapisz(s, 'decyzja', wstawNazwy(s, `${d.tytul}: ${o.tekst}. ${wynik.opis}`, id), id, !sztab);
  else if (d.zasieg === 'partia' && wynik.skutki.some((q) => q.co === 'poparcie' && Math.abs(q.sila) >= 0.02)) zapisz(s, 'partie', wstawNazwy(s, `${partia(s, id).skrot}. ${d.tytul}: ${wynik.opis}`, id), id);
  return wstawNazwy(s, wynik.opis || 'Decyzja podjęta.', id);
}

export function zdecyduj(w: Swiat, s: StanGry, kluczWydarzenia: string, opcja: number, /** Decyzję podjął sztab, a nie lider. */ sztab = false): string {
  const a = s.aktywne.find((x) => x.klucz === kluczWydarzenia);
  if (!a) throw new Error('Ta sprawa jest już zamknięta');
  s.aktywne = s.aktywne.filter((x) => x !== a);
  return rozstrzygnij(w, s, znajdz(w.t.wydarzenia, a.id, 'wydarzenie'), a.partia, opcja, sztab);
}

export function poTerminie(w: Swiat, s: StanGry): void {
  const spoznione = s.aktywne.filter((a: WydarzenieAktywne) => a.termin <= s.tydzien);
  s.aktywne = s.aktywne.filter((a) => a.termin > s.tydzien);
  for (const a of spoznione) {
    const d = znajdz(w.t.wydarzenia, a.id, 'wydarzenie');
    zastosuj(w, s, d.brakReakcji.skutki, a.partia, d.tytul);
    zapisz(s, 'decyzja', wstawNazwy(s, `${d.tytul}: ${d.brakReakcji.opis}`, a.partia), a.partia);
  }
}

/** Jak dobre są skutki dla partii według komputera. Nie zna prawdziwego poparcia, tylko opis możliwych skutków. */
function wartosc(w: Swiat, s: StanGry, id: string, skutki: readonly Skutek[]): number {
  const rzadzi = s.rzad.udzial[id] ?? 0;
  const p = partia(s, id);
  const poz = s.nastroje.pozycje[id]!;
  return skutki.reduce((a, x) => {
    switch (x.co) {
      case 'poparcie': return a + x.sila * (x.kto === 'gracz' ? 100 : -40);
      case 'mobilizacja': return a + x.sila * (x.kto === 'gracz' ? 45 : -20);
      case 'lider': return a + x.delta * 0.35;
      case 'wiarygodnosc': return a + x.delta * 0.32;
      case 'kasa': return a + (x.zl / Math.max(1_000_000, p.kasa)) * 2;
      case 'struktury': return a + x.delta * 0.3;
      case 'niezdecydowani': return a + 0.4 * x.delta;
      case 'rozped': return a + x.delta * (x.kto === 'gracz' ? 0.25 : -0.1);
      case 'znajomosc': return a + (p.nowa ? x.delta * 0.3 : 0);
      case 'czlonkowie': return a + x.procent * 0.1;
      case 'rzad': return a + x.delta * (rzadzi ? 0.6 * rzadzi : -0.25);
      case 'opinia': {
        const o = w.t.model.osie.indexOf(x.os);
        return a + Math.sign(x.delta) * Math.sign(poz[o]! - 4) * Math.abs(x.delta) * 25;
      }
      case 'polaryzacja': return a - x.delta * 0.1;
      case 'dni': return a + x.delta * 0.3;
      default: return a;
    }
  }, 0);
}
/** Jak bardzo partia komputera myli się w ocenie własnych decyzji: słaby lider, długie rządy i wysokie sondaże usypiają czujność. */
export function omylnosc(w: Swiat, s: StanGry, id: string): number {
  const p = partia(s, id);
  const pycha = Math.min(1.5, (s.przeplywy.wladza?.[id] ?? 0) / 260) + 3 * Math.max(0, (srednia(w, s)[id] ?? 0) - 0.3);
  return w.t.parametry.omylnosc * ogranicz(1 + (60 - p.lider.cechy.kompetencje) / 60 + pycha + Math.max(0, 45 - (s.forma?.[id] ?? 60)) / 60, 0.5, 3);
}
export function wybierzOpcje(w: Swiat, s: StanGry, d: Wydarzenie, id: string): number {
  const los = strumien(s.ziarno, `komputer/opcja/${s.tydzien}/${d.id}/${id}`);
  const p = partia(s, id);
  const rodzina = w.linia(p.linia).rodzina;
  const blad = 2 * omylnosc(w, s, id);
  let [naj, ktora] = [-Infinity, 0];
  d.opcje.forEach((o, i) => {
    const styl = o.styl === p.styl || (o.styl === 'rynkowy' && ['liberalna', 'wolnosciowa'].includes(rodzina)) || (o.styl === 'zielony' && rodzina === 'lewicowa') ? 1.5 : 0;
    const v = o.wyniki.reduce((a, q) => a + q.szansa * wartosc(w, s, id, q.skutki), 0) + styl + blad * (los.ulamek() - 0.5);
    if (v > naj) [naj, ktora] = [v, i];
  });
  return ktora;
}
