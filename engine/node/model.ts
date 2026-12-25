/** npm run model -- [polecenie]. Pokazuje model wyborcy na stanie startowym. */
import { readFileSync } from 'node:fs';
import {
  bladBranzy, DaneModelu, nastepnyTydzien, nastrojeStartowe, ordynacjaTypu, Parametry, polePrzestrzenne, policzPoparcie, Pracownia, prognozuj,
  przeprowadzSondaz, skutkiLacznie, sredniaSondazy, udzialy, wyjasnijZmiane, zbudujModel, type Komitet, type Model, type NowaPartia, type Sondaz, type Wplyw,
} from '../src/index.ts';
import { csv, paczkaKraju } from './dane.ts';

const json = (s: string): unknown => JSON.parse(readFileSync(new URL(`../../${s}`, import.meta.url), 'utf8'));

export function wczytajModel(id = 'pl', nowe: readonly NowaPartia[] = []): { model: Model; pracownie: Pracownia[]; rzad: Record<string, number>; start: string } {
  const kraj = json(`content/${id}/country.json`) as { parametry: string; pracownie: string; rzad: Record<string, number>; start: string };
  return {
    model: zbudujModel(DaneModelu.parse(json('data/processed/model/model.json')), Parametry.parse(json(`content/${id}/${kraj.parametry}`)), nowe),
    pracownie: Pracownia.array().parse((json(`content/${id}/${kraj.pracownie}`) as { pracownie: unknown }).pracownie), rzad: kraj.rzad, start: kraj.start,
  };
}

export const ZBIORCZA = 'inne';
/** Mandaty okręgów krajowych według ostatnich wyborów. */
export const okregiKrajowe = (wybory = 'sejm2023'): Map<string, number> => new Map(csv('wybory/okregi').filter((o) => o['wybory'] === wybory).map((o) => [o['okreg']!, Number(o['mandaty'])]));

if (import.meta.main) {
  const argumenty = process.argv.slice(2);
  const wez = (nazwa: string): string | undefined => { const i = argumenty.indexOf(nazwa); return i < 0 ? undefined : argumenty.splice(i, 2)[1]; };
  const ziarno = wez('--ziarno') ?? '1';
  const partia = wez('--partia') ?? 'pis';
  const tygodnie = Number(wez('--tygodnie') ?? 8);
  const polecenie = argumenty[0] ?? 'poparcie';
  const { model: m, pracownie, rzad, start } = wczytajModel();
  const pkt = (x: number): string => (x * 100).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const zmiana = (x: number): string => (x * 100).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
  const branza = bladBranzy(m, ziarno, 'start');
  const n0 = nastrojeStartowe(m, rzad, branza);
  const p0 = policzPoparcie(m, skutkiLacznie(m, n0), 'sejm');
  const zbadaj = (): Sondaz[] => pracownie.map((p) => przeprowadzSondaz(m, p0, p, { ziarno, tydzien: 0, branza }));

  if (polecenie === 'poparcie') {
    const u = udzialy(m, p0.glosy);
    console.log(`Prawdziwe poparcie na starcie (${start}, ziarno ${ziarno}): sondaże z końca 2026 r. poprawione o ich losowy, nieznany graczowi błąd`);
    const powiaty = csv('jednostki/powiaty');
    console.table(m.partie.map((p, i) => {
      const kol = m.dane.jednostki.slice(0, -1).map((_, d) => ({ d, u: p0.glosy[d * m.P + i]! / m.partie.reduce((s, _x, q) => s + p0.glosy[d * m.P + q]!, 0) })).sort((a, b) => b.u - a.u);
      const opis = (x: { d: number; u: number }): string => `${powiaty[x.d]!['nazwa']} ${pkt(x.u)}%`;
      return { partia: p, kraj: `${pkt(u[i]!)}%`, najwiecej: opis(kol[0]!), najmniej: opis(kol.at(-1)!) };
    }));
  } else if (polecenie === 'sondaze') {
    const s = zbadaj();
    const sr = sredniaSondazy(m, s, 0)!;
    const u = udzialy(m, p0.glosy);
    console.table(m.partie.map((p, i) => ({ partia: p, ...Object.fromEntries(s.map((x) => [pracownie.find((q) => q.id === x.pracownia)!.nazwa, pkt(x.wyniki[p]!)])), srednia: pkt(sr[p]!), prawda: pkt(u[i]!) })));
    console.log('Gracz widzi sondaże i średnią. Kolumna „prawda” jest tylko tutaj, do sprawdzania modelu.');
  } else if (polecenie === 'dzis') {
    const o = ordynacjaTypu(paczkaKraju('pl').reguly, 'sejm', start, 'listy-w-okregach');
    const komitety: Komitet[] = m.partie.filter((p) => p !== ZBIORCZA).map((id) => ({ id, rodzaj: 'komitet' }));
    const pr = prognozuj(m, sredniaSondazy(m, zbadaj(), 0)!, { ordynacja: o, okregi: okregiKrajowe(), komitety, rodzaj: 'sejm', pole: polePrzestrzenne(m), ziarno });
    console.log(`Gdyby wybory do Sejmu były dziś (${pr.losowania} losowań, przedziały 90%, każda partia osobno)`);
    console.table(pr.partie.map((p) => ({ partia: p.id, 'głosy %': p.glosy.map((x) => pkt(x / 100)).join(' / '), 'mandaty (środek / dół / góra)': p.mandaty.join(' / '), 'szansa na próg': `${Math.round(p.szansaNaProg * 100)}%` })));
    const wiekszosc = Math.floor([...okregiKrajowe().values()].reduce((a, b) => a + b, 0) / 2) + 1;
    for (const k of [['ko', 'lewica'], ['ko', 'lewica', 'razem', 'psl', 'pl2050'], ['pis', 'konfederacja'], ['pis', 'konfederacja', 'kkp', 'rozwoj_plus']]) console.log(`Większość ${wiekszosc} mandatów, ${k.join(' + ')}: ${Math.round(pr.szansaWiekszosci(k, wiekszosc) * 100)}%`);
  } else if (polecenie === 'dlaczego') {
    if (!m.indeks.has(partia)) throw new Error(`Nieznana partia: ${partia}. Do wyboru: ${m.partie.join(', ')}`);
    // Przykład: kampania co tydzień, jedno złe wydarzenie w połowie, gorsza gospodarka i zniechęceni zwolennicy
    let n = n0;
    const w = (x: Pick<Wplyw, 'przyczyna' | 'opis' | 'sila'>): Wplyw => ({ ...x, partia, zasieg: {}, tydzien: n.tydzien });
    for (let t = 1; t <= tygodnie; t++) {
      n = nastepnyTydzien(m, n, ziarno);
      const nowe = [w({ przyczyna: 'kampania', opis: 'Kampania w kraju', sila: m.par.typowaAkcja })];
      if (t === Math.ceil(tygodnie / 2)) nowe.push(w({ przyczyna: 'wydarzenie', opis: 'Kryzys wizerunkowy', sila: -0.08 }), w({ przyczyna: 'mobilizacja', opis: 'Zniechęceni zwolennicy', sila: -0.15 }));
      n = { ...n, wplywy: [...n.wplywy, ...nowe], gospodarka: -t / 2 };
    }
    const wy = wyjasnijZmiane(m, n0, n, 'sejm');
    const i = m.indeks.get(partia)!;
    console.log(`${partia} po ${tygodnie} tygodniach przykładowego scenariusza: ${pkt(wy.przed[i]!)}% -> ${pkt(wy.po[i]!)}%`);
    console.table([...wy.wklady].map(([k, v]) => ({ przyczyna: k, 'punkty proc.': zmiana(v[i]!) })));
    console.log(`Razem ${zmiana(wy.po[i]! - wy.przed[i]!)} pkt`);
  } else {
    console.error(`Nieznane polecenie: ${polecenie}\nUżycie: npm run model -- [poparcie | sondaze | dzis | dlaczego] [--ziarno tekst] [--partia id] [--tygodnie n]`);
    process.exit(1);
  }
}
