/** Media wybierają temat tygodnia i bohaterów. Każda redakcja ma własną widownię i linię, a reguła jest wspólna dla wszystkich partii. */
import { strumien } from '../losowosc.ts';
import { dodajWplyw } from './skutki.ts';
import { pchnij } from './rozped.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, type Naglowek, type StanGry, type Swiat } from './stan.ts';

export function tydzienMediow(w: Swiat, s: StanGry, poziomyPrzed: Readonly<Record<string, number>>): void {
  const sp = s.spoleczenstwo;
  const sr = srednia(w, s);
  const partie = grajace(w, s);
  const naglowki: Naglowek[] = [];
  const licznik = new Map<string, number>();
  for (const m of w.t.media) {
    const los = strumien(s.ziarno, `media/${s.tydzien}/${m.id}`);
    // Temat: to, czym żyją ludzie, z przypadkiem i zainteresowaniami redakcji
    let [naj, temat] = [-1, w.t.problemy[0]!];
    for (const p of w.t.problemy) {
      const v = sp.problemy[p.id]!.uwaga * (0.6 + 0.8 * los.ulamek());
      if (v > naj) [naj, temat] = [v, p];
    }
    licznik.set(temat.id, (licznik.get(temat.id) ?? 0) + m.zasieg);
    const x = sp.problemy[temat.id]!;
    x.uwaga = ogranicz(x.uwaga + 3 * m.zasieg * (1 - x.uwaga / 100), 0, 100);
    const zmiana = x.poziom - (poziomyPrzed[temat.id] ?? x.poziom);
    const szablony = w.t.naglowki[zmiana > 0.6 ? 'problemGorzej' : zmiana < -0.6 ? 'problemLepiej' : 'problemStoi'];
    naglowki.push({ medium: m.id, tekst: szablony[los.calkowita(szablony.length)]!.replaceAll('{problem}', temat.nazwa), ton: zmiana > 0.6 ? -1 : zmiana < -0.6 ? 1 : 0, problem: temat.id });

    // Bohater: im większa partia i im głośniejszy tydzień, tym częściej się o niej pisze
    const wagi = partie.map((p) => Math.sqrt((sr[p.id] ?? 0) + 0.002) + 0.35 * Math.abs(s.rozglos[p.id] ?? 0));
    let r = los.ulamek() * wagi.reduce((a, b) => a + b, 0);
    const p = partie[Math.max(0, wagi.findIndex((v) => (r -= v) < 0))]!;
    const poz = s.nastroje.pozycje[p.id]!;
    const bliskosc = m.pozycje ? 0.9 - poz.reduce((a, v, o) => a + Math.abs(v - m.pozycje![o]!), 0) / poz.length / 1.6 : 0;
    const wieczor = 1.4 * (los.ulamek() - 0.5);
    const ton = ogranicz(0.55 * bliskosc + 0.55 * (s.rozglos[p.id] ?? 0) + wieczor, -1.5, 1.5);
    const znak = ton > 0.45 ? 1 : ton < -0.45 ? -1 : 0;
    const zdania = w.t.naglowki[znak > 0 ? 'partiaDobrze' : znak < 0 ? 'partiaZle' : 'partiaNeutralnie'];
    naglowki.push({ medium: m.id, ton: znak, partia: p.id, tekst: zdania[los.calkowita(zdania.length)]!.replaceAll('{partia}', p.nazwa).replaceAll('{lider}', nazwaOsoby(p.lider)) });
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Media: ${m.nazwa}`, partia: p.id, sila: w.t.parametry.mediaSila * m.zasieg * ton }, m.wiek);
    pchnij(s, p.id, 7 * m.zasieg * ton, `Media: ${m.nazwa}`);
    p.znajomosc = ogranicz(p.znajomosc + 3 * m.zasieg * (1 - p.znajomosc / 100), 0, 100);
  }
  const temat = [...licznik].sort((a, b) => b[1] - a[1])[0]![0];
  s.media = { temat, naglowki };
  s.rozglos = {};
}
