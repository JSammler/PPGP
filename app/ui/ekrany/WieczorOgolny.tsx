import { zagraj } from '../dzwiek.ts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { WieczorOgolny as Dane } from '../../../engine/src/index.ts';
import { wolaj } from '../klient.ts';
import { Karta, Kropka, Tabela, uzyjGry, uzyjPartii, uzyjStron } from '../czesci.tsx';
import { uzyjWspolnych } from './MenuGry.tsx';
import { PasekLiderow, StudioWyborcze, type Startujacy } from './StudioWyborcze.tsx';
import { Mapa } from '../Mapa.tsx';
import { Sala, Slupki } from '../wykresy.tsx';
import { dataDluga, dziesiate, ile, MANDATY, procent, setne } from '../format.ts';

const zegar = (k: number, n: number): string => { const min = 21 * 60 + Math.round((k / n) * 600); return `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; };
const URZAD = { glowa: 'Wyścig o urząd prezydenta', samorzad: 'Sejmiki i rady', unia: 'Parlament Europejski', parlament: 'Sejm' } as const;

/** Wieczór wyborczy każdych wyborów poza sejmowymi, także odtwarzany z archiwum. */
export function WieczorOgolny({ id, zamknij }: { id: string; zamknij: () => void }) {
  useEffect(() => zagraj('dzingiel'), []);
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const [d, ustawD] = useState<Dane | null>(null);
  const [k, ustawK] = useState(0);
  const [program, ustawProgram] = useState(uzyjWspolnych()[0].noc !== 'bez');
  const [gra, ustawGre] = useState(false);
  useEffect(() => { void wolaj('wieczorOgolny', { id }).then(ustawD); }, [id]);
  const n = d ? d.klatki.length - 1 : 1;
  useEffect(() => {
    if (!gra) return;
    if (k >= n) { ustawGre(false); return; }
    const t = setTimeout(() => ustawK(k + 1), 750);
    return () => clearTimeout(t);
  }, [gra, k, n]);
  const x = d?.wynik;
  const strona = uzyjStron();
  const klatka = d?.klatki[k];
  const znane = useMemo(() => new Set(klatka && x ? x.kolejnosc.slice(0, klatka.jednostek) : []), [klatka, x]);
  const glosy = useCallback((i: number): number => (x?.jednostki?.[i] ?? []).reduce((a, b) => a + b, 0), [x]);
  const kolor = useCallback((i: number): string => (x && d.zwyciezcy && znane.has(i) && glosy(i) ? x.listy[d.zwyciezcy[i]!]!.kolor : 'var(--tlo-2)'), [x, d, znane, glosy]);
  const opis = useCallback((i: number) => ({ tytul: sl.jednostki[i]!.nazwa, wiersze: !x || !znane.has(i) ? [['jeszcze liczą', '…'] as [string, string]] : !glosy(i) ? [['tu nie głosowano', '·'] as [string, string]] : x.listy.map((l, j) => [l.skrot, x.jednostki![i]![j]!] as const).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, g]) => [s, procent((100 * g) / glosy(i))] as [string, string]) }), [sl, x, znane, glosy]);
  if (!d || !x || !klatka) return <main className="srodek-ekranu" aria-busy><p>Zamykają się lokale wyborcze…</p></main>;
  const koniec = k === n;
  const druga = x.rodzaj === 'glowa' && x.listy.length === 2;
  const startujacy = x.listy.map((l, i): Startujacy => { const p = partia(l.czlonkowie[0]!); return { id: l.id, nazwa: l.nazwa, skrot: l.skrot, kolor: l.kolor, exit: 100 * x.exit[i]!, osoba: l.osoba ?? (x.rodzaj === 'glowa' ? { nazwa: l.nazwa.replace(/ \(.*$/, ''), plec: /^\S+a /.test(l.nazwa) ? 'k' : 'm', wiek: 52 } : p && !p.zbiorcza ? { nazwa: p.lider, plec: p.plecLidera, wiek: p.wiekLidera } : null), moj: l.czlonkowie[0] === v.gracz || (x.rodzaj !== 'glowa' && l.czlonkowie.includes(v.gracz)) }; });
  if (program) return <StudioWyborcze tytul={x.tytul} data={x.data} lista={startujacy} glowa={x.rodzaj === 'glowa'} druga={druga} zamknij={() => ustawProgram(false)} />;
  const ranking = x.listy.map((l, i) => ({ l, procent: klatka.procent[i]!, mandaty: klatka.mandaty?.[i] ?? null, exit: 100 * x.exit[i]! })).sort((a, b) => b.procent - a.procent);
  const nasza = ranking.find((r) => r.l.czlonkowie.includes(v.gracz));
  const razem = klatka.mandaty?.reduce((a, b) => a + b, 0) ?? 0;
  const zwyciezca = x.zwyciezca ? x.listy.find((l) => l.id === x.zwyciezca) : null;
  return <main className="wieczor">
    <header><div><p className="nadtytul">{x.tytul} · {dataDluga(x.data)}, {zegar(k, n)}</p><h1>{k === 0 ? 'Exit poll' : koniec ? (zwyciezca && x.rodzaj === 'glowa' ? `Wygrywa ${zwyciezca.nazwa}` : 'Oficjalne wyniki') : `Policzono ${Math.round(100 * klatka.policzono)}% głosów`}</h1></div>
      <div className="wiersz">{!koniec && <><button type="button" className="glowny" onClick={() => ustawGre(!gra)}>{gra ? 'Zatrzymaj' : k ? 'Licz dalej' : 'Zacznij liczenie'}</button><button type="button" onClick={() => { ustawGre(false); ustawK(Math.min(n, k + 1)); }}>Krok</button><button type="button" onClick={() => { ustawGre(false); ustawK(n); }}>Do końca</button></>}
        {koniec && <button type="button" onClick={() => ustawK(0)}>Od początku</button>}<button type="button" onClick={() => { ustawGre(false); ustawProgram(true); }}>Program jeszcze raz</button><button type="button" className={koniec ? 'glowny' : ''} onClick={zamknij}>Wróć do gry</button></div>
      <progress max={n} value={k} aria-label="Postęp liczenia" /></header>
    <PasekLiderow lista={ranking.flatMap((r) => { const q = startujacy.find((y) => y.id === r.l.id); return q && r.procent >= 0.5 ? [{ ...q, teraz: r.procent }] : []; })} />
    <div className="z-boku">
      <Karta tytul={URZAD[x.rodzaj]} dodatek={<span className="drobne">{koniec ? `frekwencja ${dziesiate(x.frekwencja)}%` : k ? 'wyniki cząstkowe' : 'badanie przed lokalami'}</span>}>
        {x.rodzaj === 'unia' && klatka.mandaty && <Sala razem={razem} kluby={ranking.filter((r) => r.mandaty).map((r) => ({ id: r.l.id, nazwa: r.l.skrot, kolor: r.l.kolor, ile: r.mandaty!, strona: strona(r.l.czlonkowie) }))} />}
        <Slupki opis="Wynik procentowy" {...(x.rodzaj === 'glowa' ? { linia: { ile: 50, tekst: 'połowa głosów' }, max: Math.max(55, ranking[0]!.procent) } : {})} dane={ranking.filter((r) => r.procent > 0.3).map((r) => ({ id: r.l.id, nazwa: r.l.skrot, kolor: r.l.kolor, ile: r.procent, tekst: `${dziesiate(r.procent)}%${r.mandaty === null ? '' : ` · ${r.mandaty}`}`, mocny: r === nasza, dymek: `${r.l.nazwa}${r.mandaty === null ? '' : `: ${ile(r.mandaty, MANDATY)}`}` }))} />
        {koniec && x.opis && <p>{x.opis}</p>}
        {koniec && nasza && <div className="podsumowanie"><h3>Twoja partia</h3><p className="wielka-liczba">{setne(nasza.procent)}%{nasza.mandaty === null ? '' : `, ${ile(nasza.l.podzial[v.gracz] ?? nasza.mandaty, MANDATY)}`}</p><p className="drobne">{nasza.l.nazwa}. Exit poll dawał {dziesiate(nasza.exit)}%.</p></div>}
      </Karta>
      <Karta tytul="Kto prowadzi na mapie">{d.zwyciezcy ? <><Mapa nazwa="Prowadzący w powiatach, w których policzono głosy" jednostki={sl.jednostki} kolor={kolor} opis={opis} /><ul className="legenda">{ranking.slice(0, 7).map((r) => <li key={r.l.id}><Kropka kolor={r.l.kolor} />{r.l.skrot}</li>)}</ul></> : <p className="drobne">Z tak dawnych wyborów zostały tylko sumy z województw.</p>}</Karta>
    </div>
    {koniec && <Karta tytul="Pełne wyniki"><Tabela opis="Wyniki list" glowka={['Lista', '%', 'Exit poll', ...(ranking[0]!.mandaty === null ? [] : ['Mandaty', 'Podział'])]} wiersze={ranking.map((r) => [<><Kropka kolor={r.l.kolor} />{r.l.nazwa}</>, setne(r.procent), dziesiate(r.exit), ...(r.mandaty === null ? [] : [r.mandaty, Object.keys(r.l.podzial).length > 1 ? Object.entries(r.l.podzial).map(([p, m]) => `${partia(p)?.skrot ?? p} ${m}`).join(', ') : '·'])])} />
      {x.dodatkowe.map((q) => <p key={q.nazwa}><b>{q.nazwa}:</b> {Object.entries(q.ile).sort((a, b) => b[1] - a[1]).map(([p, m]) => `${x.listy.find((l) => l.id === p)?.skrot ?? partia(p)?.skrot ?? p} ${m}`).join(', ')}</p>)}</Karta>}
  </main>;
}
