/** Ślad decyzji: co zmieniło się od razu po poleceniu gracza. Liczy to porównanie dwóch stanów, a nie zapowiedź z karty. */
import { udzialyPrawdziwe } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { partia, wielkoscStruktur, type SladDecyzji, type StanGry, type Swiat, type ZmianaSladu } from './stan.ts';

const MAKS = 40;
const zaokr = (x: number, n: number): number => Math.round(x * 10 ** n) / 10 ** n;

/** Podaje różnice, nigdy samo prawdziwe poparcie. */
export function zmianyPoDecyzji(w: Swiat, przed: StanGry, po: StanGry): ZmianaSladu[] {
  const id = po.gracz;
  const [a, b] = [partia(przed, id), partia(po, id)];
  const l: ZmianaSladu[] = [];
  const dodaj = (co: string, ile: number, n: number, jedn: string, dobrze: 1 | -1 | 0 = 1, prog = 0.5 * 10 ** -n): void => { if (Math.abs(ile) >= prog) l.push({ co, ile: zaokr(ile, n), jedn, dobrze: dobrze === 0 ? 0 : (Math.sign(ile) * dobrze as 1 | -1) }); };
  if (przed.nastroje !== po.nastroje || przed.rozped !== po.rozped) {
    const [x, y] = [udzialyPrawdziwe(w, przed), udzialyPrawdziwe(w, po)];
    dodaj('Poparcie', 100 * ((y[id] ?? 0) - (x[id] ?? 0)), 2, 'pkt');
  }
  dodaj('Rozpęd', (po.rozped[id]?.impet ?? 0) - (przed.rozped[id]?.impet ?? 0), 1, '');
  const [oa, ob] = [przed.nastroje.oceny[id]!, po.nastroje.oceny[id]!];
  dodaj('Ocena lidera', ob.lider - oa.lider, 1, 'pkt');
  dodaj('Wiarygodność', ob.wiarygodnosc - oa.wiarygodnosc, 1, 'pkt');
  dodaj('Rozpoznawalność', b.znajomosc - a.znajomosc, 1, 'pkt');
  dodaj('Zużyte zaufanie', (po.przeplywy.zuzycie[id] ?? 0) - (przed.przeplywy.zuzycie[id] ?? 0), 0, 'pkt', -1, 1);
  dodaj('Kasa', b.kasa - a.kasa, 0, 'zł', 1, 500);
  dodaj('Członkowie', b.czlonkowie - a.czlonkowie, 0, '');
  dodaj('Struktury', wielkoscStruktur(b) - wielkoscStruktur(a), 1, 'pkt');
  dodaj('Ocena rządu', po.nastroje.ocenaRzadu - przed.nastroje.ocenaRzadu, 1, 'pkt', po.rzad.udzial[id] ? 1 : -1);
  dodaj('Polaryzacja', po.spoleczenstwo.polaryzacja - przed.spoleczenstwo.polaryzacja, 1, 'pkt', 0);
  for (const g of w.t.grupy) dodaj(g.nazwa, po.spoleczenstwo.grupy[g.id]! - przed.spoleczenstwo.grupy[g.id]!, 1, 'pkt', po.rzad.udzial[id] ? 1 : 0, 0.15);
  for (const p of w.t.problemy) {
    dodaj(`Problem: ${p.nazwa}`, po.spoleczenstwo.problemy[p.id]!.poziom - przed.spoleczenstwo.problemy[p.id]!.poziom, 1, 'pkt', -1, 0.15);
    dodaj(`Uwaga mediów: ${p.nazwa}`, po.spoleczenstwo.problemy[p.id]!.uwaga - przed.spoleczenstwo.problemy[p.id]!.uwaga, 0, 'pkt', 0, 1);
  }
  for (const p of po.partie) if (p.id !== id && p.wycofana === undefined) dodaj(`Relacje: ${p.skrot}`, (b.relacje[p.id] ?? 0) - (a.relacje[p.id] ?? 0), 0, '', 1, 1);
  for (const f of b.frakcje) { const x = a.frakcje.find((y) => y.id === f.id); if (x) dodaj(`Frakcja: ${w.t.frakcje.find((y) => y.id === f.id)?.nazwa ?? f.id}`, f.zadowolenie - x.zadowolenie, 0, 'pkt', 1, 1); }
  // Briefing rusza wszystkie redakcje naraz: wtedy podajemy średnią, a nie kilkanaście pozycji
  const media = w.t.media.map((m) => ({ m, x: (po.relacjeMediow[m.id]?.[id] ?? 0) - (przed.relacjeMediow[m.id]?.[id] ?? 0) })).filter((q) => Math.abs(q.x) >= 0.5);
  if (media.length > 1 && media.every((q) => Math.sign(q.x) === Math.sign(media[0]!.x))) dodaj('Redakcje średnio', media.reduce((q, y) => q + y.x, 0) / w.t.media.length, 0, 'pkt');
  else for (const { m, x } of media.sort((q, y) => Math.abs(y.x) - Math.abs(q.x)).slice(0, 2)) dodaj(m.nazwa, x, 0, 'pkt', 1, 1);
  return l.slice(0, 12);
}
export function zapiszSlad(w: Swiat, s: StanGry, co: string, opis: string, zmiany: ZmianaSladu[]): void {
  if (!zmiany.length) return;
  const x: SladDecyzji = { tydzien: s.tydzien, data: s.data, co, opis, zmiany, sondaz: zaokr(100 * (srednia(w, s)[s.gracz] ?? 0), 1) };
  s.slady = [...s.slady, x].slice(-MAKS);
}
