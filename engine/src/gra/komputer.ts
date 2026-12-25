/** Partie prowadzone przez komputer. Znają tylko sondaże, własną kasę i jawne informacje, tak jak gracz. */
import { strumien } from '../losowosc.ts';
import { progPodpisow, przeszkoda, wykonaj } from './akcje.ts';
import { ocenPropozycje, podpisz, przeszkodaPorozumienia, tydzienKoncaListy } from './kampania.ts';
import { dniDoWyborow, faza, najblizszyRywal } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, znajdz, type Partia, type StanGry, type Swiat } from './stan.ts';
import { programyRzadu, uruchomProgram } from './rzad.ts';

/** Skłonności stylu: mnożniki zainteresowania działaniem. */
const STYLE: Record<string, Record<string, number>> = {
  wyrachowany: { spot: 1.3, temat: 1.2, obietnica: 1.2, atak: 0.7 },
  ofensywny: { atak: 1.8, objazd: 1.2, wywiad: 1.1 },
  internetowy: { internet: 2.2, wywiad: 1.2, spot: 0.5 },
  terenowy: { objazd: 1.8, struktury: 1.5, plakaty: 1.3, atak: 0.4 },
  radykalny: { internet: 1.6, atak: 1.5, objazd: 1.2 },
};

export function ruchKomputera(w: Swiat, s: StanGry, p: Partia): void {
  const los = strumien(s.ziarno, `komputer/${s.tydzien}/${p.id}`);
  const kampania = faza(s) === 'kampania';
  const dni = dniDoWyborow(s);
  // Oszczędza na kampanię, a w kampanii rozkłada pieniądze na pozostałe tygodnie
  const doWydania = kampania ? p.kasa / Math.max(1, dni / 7) * 1.4 : Math.max(0, p.kasa - 1_200_000) * 0.035 + 130_000;
  let zostalo = Math.min(p.kasa, doWydania);
  const wagaWoj = w.t.swiat.wojewodztwa.map((v) => {
    const ludzie = w.jednostkiWoj.get(v.id)!.reduce((a, d) => a + s.ludnosc.uprawnieni[d]!, 0);
    return ludzie * (20 + p.struktury[v.id]!);
  });
  const losujWoj = (): string => {
    let r = los.ulamek() * wagaWoj.reduce((a, b) => a + b, 0);
    return w.t.swiat.wojewodztwa[Math.max(0, wagaWoj.findIndex((x) => (r -= x) < 0))]!.id;
  };
  const poz = s.nastroje.pozycje[p.id]!;
  const cele = {
    wojewodztwo: losujWoj, kraj: () => 'kraj',
    medium: () => [...w.t.media].map((m) => [m.zasieg * (1.2 + 0.6 * los.ulamek()) * Math.exp(-(m.pozycje ? poz.reduce((a, x, o) => a + Math.abs(x - m.pozycje![o]!), 0) / poz.length : 1.2) / 2), m.id] as const).sort((a, b) => b[0] - a[0])[0]![1],
    partia: () => najblizszyRywal(w, s, p.id) ?? '',
    problem: () => w.t.problemy.map((x) => [(s.rzad.udzial[p.id] ? -1 : 1) * s.spoleczenstwo.problemy[x.id]!.poziom * x.winaRzadu + 40 * los.ulamek(), x.id] as const).sort((a, b) => b[0] - a[0])[0]![1],
    program: () => w.t.programy.filter((x) => !p.obietnice.some((o) => o.program === x.id)).map((x) => [s.spoleczenstwo.problemy[x.problem]!.uwaga / 20 - Math.abs(x.kierunek - poz[w.t.model.osie.indexOf(x.os)]!) - Math.max(0, x.kosztMld) / 15 + los.ulamek(), x.id] as const).sort((a, b) => b[0] - a[0])[0]?.[1] ?? '',
  };
  const chec = (id: string): number => {
    const struktury = Object.values(p.struktury).reduce((a, b) => a + b, 0) / w.t.swiat.wojewodztwa.length;
    switch (id) {
      case 'podpisy': return !p.zarejestrowana ? (p.wniosek === null ? 99 : 0) : brakPodpisow(w, s, p) ? 50 : 0;
      case 'objazd': return 1.2;
      case 'konwencja': return kampania ? 2 : p.kasa > 6_000_000 ? 0.5 : 0.1;
      case 'spot': return kampania ? 1.4 : 0.15;
      case 'internet': return kampania ? 1.3 : 0.5;
      case 'plakaty': return kampania ? 0.8 : 0.15;
      case 'wywiad': return 1;
      case 'atak': return kampania ? 0.9 : 0.3;
      case 'mobilizacja': return kampania && dni < 35 ? 2.2 : 0;
      case 'struktury': return struktury < 45 ? 1.3 : 0.4;
      case 'werbunek': return kampania ? 0.2 : 0.7;
      case 'darowizny': return p.kasa < 1_500_000 ? 2.4 : 0.6;
      case 'temat': return 0.7;
      case 'obietnica': return p.obietnice.length < 4 ? 0.9 : 0.05;
      default: return 0;
    }
  };
  const styl = STYLE[p.styl] ?? {};
  for (let krok = 0; krok < 8; krok++) {
    const mozliwe = w.t.akcje.filter((a) => a.koszt <= Math.max(zostalo, a.id === 'podpisy' ? p.kasa : 0) && przeszkoda(w, s, p, a) === null)
      .map((a) => [chec(a.id) * (styl[a.id] ?? 1) * (0.4 + 1.2 * los.ulamek()), a] as const).filter(([v]) => v > 0.15).sort((a, b) => b[0] - a[0]);
    const a = mozliwe[0]?.[1];
    if (!a) break;
    const cel = a.cel && a.cel in cele ? cele[a.cel as keyof typeof cele]() : undefined;
    const o = wykonaj(w, s, p.id, a.id, cel);
    if (!o.ok) break;
    zostalo -= a.koszt;
  }
  if (p.id !== s.gracz) szukajPartnera(w, s, p, los.ulamek());
}
export function brakPodpisow(w: Swiat, s: StanGry, p: Partia): boolean {
  const mam = [...w.okregi.keys()].filter((o) => (p.podpisy[o] ?? 0) >= progPodpisow(w, s)).length;
  return mam < w.okregi.size;
}

/** Partie zagrożone progiem szukają wspólnej listy, zanim minie termin zawiadomienia o komitecie. */
function szukajPartnera(w: Swiat, s: StanGry, p: Partia, u: number): void {
  if (faza(s) !== 'kampania' || !p.zarejestrowana || tydzienKoncaListy(w, s) <= 0 || u > 0.4 || s.porozumienia.some((k) => k.czlonkowie.includes(p.id))) return;
  const sr = srednia(w, s);
  if ((sr[p.id] ?? 0) > 0.06) return;
  const kandydaci = grajace(w, s).filter((q) => q.id !== p.id && przeszkodaPorozumienia(w, s, p.id, q.id) === null && roznicaPogladow(w, s, p.id, q.id) < 1.4).sort((a, b) => roznicaPogladow(w, s, p.id, a.id) - roznicaPogladow(w, s, p.id, b.id));
  for (const q of kandydaci) for (const forma of ['lista', 'koalicja'] as const) {
    if (!ocenPropozycje(w, s, p.id, q.id, forma, p.id).zgoda) continue;
    if (q.id === s.gracz) {
      if (!s.oferty.some((o) => o.od === p.id)) { s.oferty.push({ od: p.id, forma, termin: s.tydzien + 2 }); return; }
      continue;
    }
    if (ocenPropozycje(w, s, p.id, q.id, forma, q.id).zgoda) { podpisz(w, s, p.id, q.id, forma); return; }
  }
}

/** Rząd prowadzony przez komputer co kilka tygodni uruchamia program odpowiadający na najgłośniejszy problem. */
export function ruchRzadu(w: Swiat, s: StanGry, premier: string): void {
  if (s.tydzien % 6 !== 3) return;
  const los = strumien(s.ziarno, `rzad/${s.tydzien}`);
  const wybor = programyRzadu(w, s, premier).filter((x) => x.przeszkoda === null)
    .map((x) => {
      const d = znajdz(w.t.programy, x.id, 'program');
      const pr = s.spoleczenstwo.problemy[d.problem]!;
      const roznica = Math.abs(d.kierunek - s.nastroje.pozycje[premier]![w.t.model.osie.indexOf(d.os)]!);
      return [(pr.uwaga * pr.poziom) / 900 - 0.8 * roznica - Math.max(0, d.kosztMld) / 9 + 1.5 * los.ulamek(), x.id] as const;
    }).sort((a, b) => b[0] - a[0])[0];
  if (wybor && wybor[0] > 0) uruchomProgram(w, s, premier, wybor[1]);
}
