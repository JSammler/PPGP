import { zagraj } from '../dzwiek.ts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Wieczor as DaneWieczoru } from '../../../engine/src/index.ts';
import { wolaj } from '../klient.ts';
import { Karta, Kropka, Tabela, uzyjGry, uzyjPartii, uzyjStron } from '../czesci.tsx';
import { uzyjWspolnych } from './MenuGry.tsx';
import { PasekLiderow, StudioWyborcze } from './StudioWyborcze.tsx';
import { Mapa } from '../Mapa.tsx';
import { Sala, Slupki } from '../wykresy.tsx';
import { dataDluga, dziesiate, ile, liczba, MANDATY, procent, setne, zl } from '../format.ts';

const zegar = (k: number, n: number): string => { const min = 21 * 60 + Math.round((k / n) * 660); return `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; };

export function Wieczor({ zamknij, dalej, menu }: { zamknij: () => void; dalej: () => void; menu: () => void }) {
  useEffect(() => zagraj('dzingiel'), []);
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [d, ustawD] = useState<DaneWieczoru | null>(null);
  const [k, ustawK] = useState(0);
  const [program, ustawProgram] = useState(uzyjWspolnych()[0].noc !== 'bez');
  const [gra, ustawGre] = useState(false);
  const w = v.wybory.wynik!;
  useEffect(() => { void wolaj('wieczor').then(ustawD); }, []);
  const n = d ? d.klatki.length - 1 : 1;
  useEffect(() => {
    if (!gra) return;
    if (k >= n) { ustawGre(false); return; }
    const t = setTimeout(() => ustawK(k + 1), 900);
    return () => clearTimeout(t);
  }, [gra, k, n]);
  const komitet = useMemo(() => new Map(v.wybory.komitety.map((x) => [x.id, x])), [v]);
  const strona = uzyjStron();
  const klatka = d?.klatki[k];
  const znane = useMemo(() => new Set(klatka ? w.kolejnosc.slice(0, klatka.jednostek) : []), [klatka, w]);
  const zwyciezca = useCallback((i: number): string => v.wybory.komitety[w.glosy[i]!.indexOf(Math.max(...w.glosy[i]!))]!.id, [v, w]);
  const kolor = useCallback((i: number): string => (znane.has(i) ? komitet.get(zwyciezca(i))!.kolor : 'var(--tlo-2)'), [znane, komitet, zwyciezca]);
  const opis = useCallback((i: number) => {
    const g = w.glosy[i]!;
    const suma = g.reduce((a, b) => a + b, 0);
    return { tytul: sl.jednostki[i]!.nazwa, wiersze: znane.has(i) ? v.wybory.komitety.map((x, j) => [x.nazwa, g[j]!] as const).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([x, y]) => [x, procent((100 * y) / suma)] as [string, string]) : [['jeszcze liczą', '…'] as [string, string]] };
  }, [w, znane, sl, v]);
  if (!d || !klatka) return <main className="srodek-ekranu" aria-busy><p>Zamykają się lokale wyborcze…</p></main>;
  const koniec = k === n;
  const startujacy = v.wybory.komitety.map((x) => { const l = partia(x.czlonkowie[0]!); const exit = 100 * (w.exitPoll[x.id] ?? 0); return { id: x.id, nazwa: x.nazwa, skrot: x.skrot, kolor: x.kolor, exit, osoba: l && !l.zbiorcza ? { nazwa: l.lider, plec: l.plecLidera, wiek: l.wiekLidera } : null, sondaz: x.czlonkowie.reduce((a, id) => a + (partia(id)?.sondaz ?? 0), 0), moj: x.czlonkowie.includes(v.gracz), podProgiem: exit < (x.rodzaj === 'koalicja' ? v.prog.koalicja : v.prog.komitet) }; });
  if (program) return <StudioWyborcze tytul="Wybory parlamentarne" data={w.data} lista={startujacy} zamknij={() => ustawProgram(false)} />;
  const razem = Object.values(v.izby.listy).length ? v.izby.listy.mandaty : 0;
  const ranking = [...klatka.komitety].sort((a, b) => b.procent - a.procent);
  const nazwa = (id: string): string => komitet.get(id)!.skrot;
  const mojKomitet = v.wybory.komitety.find((x) => x.czlonkowie.includes(v.gracz));
  const moj = w.partie[v.gracz];
  const senat = new Map<string, number>();
  for (const j of w.jednomandatowe) if ((d.rozstrzygniete[j.okreg] ?? 999) <= k) senat.set(j.zwyciezca, (senat.get(j.zwyciezca) ?? 0) + 1);
  const senatorowie = [...senat].sort((a, b) => b[1] - a[1]);
  const polowa = Math.floor(w.jednomandatowe.length / 2) + 1;
  const wiekszosc = Math.floor(razem / 2) + 1;
  const kluby = ranking.filter((x) => x.mandaty > 0).sort((a, b) => b.mandaty - a.mandaty);
  const rzadzace = v.wybory.komitety.filter((x) => x.czlonkowie.some((id) => v.rzad.udzial[id])).map((x) => x.id);
  const mandatyRzadu = klatka.komitety.filter((x) => rzadzace.includes(x.id)).reduce((a, x) => a + x.mandaty, 0);
  return <main className="wieczor">
    <header><div><p className="nadtytul">{dataDluga(w.data)}, {zegar(k, n)}</p><h1>{k === 0 ? 'Exit poll' : koniec ? 'Oficjalne wyniki' : `Policzono ${Math.round(100 * klatka.policzono)}% głosów`}</h1></div>
      <div className="wiersz">{!koniec && <><button type="button" className="glowny" onClick={() => ustawGre(!gra)}>{gra ? 'Zatrzymaj' : k ? 'Licz dalej' : 'Zacznij liczenie'}</button><button type="button" onClick={() => { ustawGre(false); ustawK(Math.min(n, k + 1)); }}>Krok</button><button type="button" onClick={() => { ustawGre(false); ustawK(n); }}>Do końca</button></>}
        {koniec && <button type="button" onClick={() => ustawK(0)}>Od początku</button>}<button type="button" onClick={() => { ustawGre(false); ustawProgram(true); }}>Program jeszcze raz</button><button type="button" onClick={menu}>Menu</button><button type="button" onClick={zamknij}>Wróć do gry</button>{koniec && <button type="button" className="glowny" disabled={zajete} onClick={dalej}>Nowa kadencja</button>}</div>
      <progress max={n} value={k} aria-label="Postęp liczenia" /></header>
    <PasekLiderow lista={ranking.flatMap((x) => { const q = startujacy.find((y) => y.id === x.id); return q && x.procent >= 0.5 ? [{ ...q, teraz: x.procent }] : []; })} />
    <div className="trzy">
      <Karta tytul={v.izby.listy.nazwa} dodatek={<span className="drobne">{koniec ? `frekwencja ${dziesiate((100 * w.glosyWazne) / w.uprawnieni)}%` : k ? 'mandaty: prognoza ze spływających głosów' : 'mandaty: prognoza z exit poll'}</span>}>
        <Sala razem={razem} kluby={kluby.map((x) => ({ id: x.id, nazwa: nazwa(x.id), kolor: komitet.get(x.id)!.kolor, ile: x.mandaty, strona: strona(komitet.get(x.id)!.czlonkowie) }))} />
        <Slupki opis="Wynik procentowy" linia={{ ile: v.prog.komitet, tekst: `próg ${v.prog.komitet}% (koalicje ${v.prog.koalicja}%)` }} dane={ranking.filter((x) => x.procent > 0.3).map((x) => ({ id: x.id, nazwa: nazwa(x.id), kolor: komitet.get(x.id)!.kolor, ile: x.procent, tekst: `${dziesiate(x.procent)}% · ${x.mandaty}`, mocny: x.id === mojKomitet?.id, dymek: `${komitet.get(x.id)!.nazwa}: ${ile(x.mandaty, MANDATY)}` }))} />
        <p>Obecna koalicja: <b>{ile(mandatyRzadu, MANDATY)}</b>, większość to {wiekszosc}.</p>
      </Karta>
      <Karta tytul="Mapa zwycięzców"><Mapa nazwa="Zwycięzcy w powiatach, w których policzono głosy" jednostki={sl.jednostki} kolor={kolor} opis={opis} /><ul className="legenda">{[...new Set(w.glosy.map((_, i) => zwyciezca(i)))].map((id) => <li key={id}><Kropka kolor={komitet.get(id)!.kolor} />{nazwa(id)}</li>)}</ul></Karta>
      <Karta tytul={v.izby.jednomandatowe.nazwa} dodatek={<span className="drobne">rozstrzygnięte {klatka.jednomandatowe} ze {w.jednomandatowe.length}</span>}>
        {senatorowie.length ? <Slupki opis="Mandaty w Senacie" max={Math.max(polowa, senatorowie[0]![1])} linia={{ ile: polowa, tekst: `większość, ${polowa} mandatów` }} dane={senatorowie.map(([id, x]) => ({ id, nazwa: partia(id)!.skrot, kolor: partia(id)!.kolor, ile: x, tekst: String(x), mocny: id === v.gracz }))} /> : <p className="drobne">Okręgi rozstrzygają się dopiero po policzeniu wszystkich głosów. Exit poll nie obejmuje Senatu.</p>}
        {koniec && <div className="podsumowanie"><h3>Twoja partia</h3>
          {moj ? <><p className="wielka-liczba">{moj.mandaty + moj.drugaIzba > 0 ? `${ile(moj.mandaty, MANDATY)} w Sejmie, ${moj.drugaIzba} w Senacie` : 'Bez mandatów'}</p>
            <p>{mojKomitet!.czlonkowie.length > 1 ? `Wspólna lista: ${setne(w.komitety.find((x) => x.id === mojKomitet!.id)!.procent)}%. Wkład Twojej partii to ok. ${dziesiate(moj.procentSzacowany)}% głosów.` : `Wynik: ${setne(moj.procentSzacowany)}% głosów.`}</p>
            <table><tbody><tr><th scope="row">Subwencja co roku</th><td className="l">{zl(moj.subwencja)}</td></tr><tr><th scope="row">Zwrot kosztów kampanii</th><td className="l">{zl(moj.zwrot)}</td></tr></tbody></table></> : <p>Partia nie zarejestrowała list i nie brała udziału w wyborach.</p>}
          </div>}
      </Karta>
    </div>
    {koniec && <Karta tytul="Przemówienie w sztabie" klasa="wydarzenie">{v.przemowienie ? <p>{v.kronika.findLast((x) => x.tekst.startsWith('Noc wyborcza.'))?.tekst}</p> : <><p>Kamery czekają. Co powiesz zwolennikom i całemu krajowi?</p><div className="opcje">{sl.tony.map((t) => <button key={t.id} type="button" disabled={zajete} onClick={() => void rob('przemow', { ton: t.id })}><b>{t.nazwa}</b><span>{t.opis}</span></button>)}</div></>}</Karta>}
    {koniec && <Karta tytul="Pełne wyniki"><Tabela opis="Wyniki komitetów" glowka={['Komitet', 'Głosy', '%', 'Próg', 'Sejm', 'Senat', 'Exit poll']} wiersze={[...w.komitety].sort((a, b) => b.glosy - a.glosy).map((x) => [<span key="n"><Kropka kolor={komitet.get(x.id)!.kolor} />{komitet.get(x.id)!.nazwa}</span>, liczba(x.glosy), setne(x.procent), x.dopuszczony ? 'przekroczony' : 'pod progiem', x.mandaty, x.drugaIzba, dziesiate(100 * w.exitPoll[x.id]!)])} />
      <details><summary>Senat, okręg po okręgu</summary><Tabela opis="Zwycięzcy w okręgach senackich" glowka={['Okręg', 'Zwycięża', '% głosów']} wiersze={w.jednomandatowe.map((j) => [`Nr ${j.okreg}`, partia(j.zwyciezca)?.nazwa ?? j.zwyciezca, dziesiate(j.procent)])} /></details></Karta>}
  </main>;
}
