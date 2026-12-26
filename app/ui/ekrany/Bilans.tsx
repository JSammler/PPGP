/** Bilans kadencji: wykresy, obietnice i ocena. */
import { useState } from 'react';
import { Info, Karta, Liczba, Tabela, uzyjDanych } from '../czesci.tsx';
import { dataDluga, dataKrotka, dziesiate } from '../format.ts';
import { Linie } from '../wykresy.tsx';

const STAN = { otwarta: ['…', 'czeka', ''], spelniona: ['✓', 'spełniona', 'dobrze'], przepadla: ['✕', 'porzucona', 'zle'] } as const;
export function Bilans() {
  const l = uzyjDanych('bilans');
  const [i, ustaw] = useState(0);
  if (!l) return <p aria-busy>Historycy piszą…</p>;
  const b = l[i] ?? l[0]!;
  const zmiana = (x: number): string => (x === 0 ? 'bez zmian' : x > 0 ? `▼ mniejszy o ${x}` : `▲ większy o ${-x}`);
  return <>
    {l.length > 1 && <div className="filtry"><label>Kadencja<select value={i} onChange={(e) => ustaw(Number(e.target.value))}>{l.map((x, n) => <option key={n} value={n}>{x.kadencja}. {x.trwa ? '(trwa)' : `(${x.od.slice(0, 4)}–${x.do.slice(0, 4)})`}</option>)}</select></label></div>}
    <dl className="liczby"><Liczba nazwa={b.trwa ? 'Ocena na dziś' : 'Ocena historii'} wartosc={`${dziesiate(b.ocena)} z 6`} zmiana={b.slowo} info={b.rzadzilismy ? 'Rządzących rozlicza się ze spełnionych obietnic, stanu państwa i poparcia.' : 'Opozycję rozlicza się z tego, czy urosła i czy przeprowadziła własne ustawy.'} />
      <Liczba nazwa="Nasze ustawy" wartosc={b.ustawy.nasze} zmiana={`z ${b.ustawy.wszystkie} uchwalonych`} /><Liczba nazwa="Nasze projekty odrzucone" wartosc={b.ustawy.upadly} />
      <Liczba nazwa="Obietnice" wartosc={`${b.obietnice.filter((o) => o.stan === 'spelniona').length} z ${b.obietnice.length}`} zmiana="spełnione" />{b.wynik && <Liczba nazwa="Wynik wyborów" wartosc={`${dziesiate(b.wynik.po)}%`} zmiana={`poprzednio ${dziesiate(b.wynik.przed)}%`} />}</dl>
    <p>{dataDluga(b.od)} – {b.trwa ? 'dziś' : dataDluga(b.do)}. Partię prowadzi {b.lider}, {b.rzadzilismy ? 'w rządzie' : 'w opozycji'}.</p>
    <div className="dwie"><Karta tytul="Poparcie w sondażach">{b.punkty.length > 1 ? <Linie opis="Średnia sondaży naszej partii w tej kadencji" wysokosc={240} x={b.punkty.map((p) => p.data)} podpisX={dataKrotka} serie={[{ id: 's', nazwa: 'My', kolor: 'var(--akcent)', punkty: b.punkty.map((p) => p.sondaz), gruba: true }]} /> : <p className="drobne">Wykres pojawi się po pierwszym tygodniu.</p>}</Karta>
      <Karta tytul="Ocena rządu" dodatek={<Info>50 to ocena obojętna.</Info>}>{b.punkty.length > 1 ? <Linie opis="Ocena rządu w tej kadencji, 50 to ocena obojętna" wysokosc={240} jednostka="" x={b.punkty.map((p) => p.data)} podpisX={dataKrotka} prog={{ y: 50, tekst: 'obojętnie' }} serie={[{ id: 'r', nazwa: 'Rząd', kolor: 'var(--akcent)', punkty: b.punkty.map((p) => p.ocenaRzadu), gruba: true }]} /> : <p className="drobne">Wykres pojawi się po pierwszym tygodniu.</p>}</Karta>
      <Karta tytul="Obietnice">{b.obietnice.length ? <ul className="programy">{b.obietnice.map((o, n) => { const [z, t, k] = STAN[o.stan]; return <li key={n}><b>{o.nazwa}</b><small><span className={k}>{z} {t}</span> · złożona {dataDluga(o.od)}{o.data && `, rozliczona ${dataDluga(o.data)}`}</small></li>; })}</ul> : <p>W tej kadencji niczego nie obiecywaliśmy.</p>}</Karta>
      <Karta tytul="Co się zmieniło w kraju" dodatek={<Info>Skala problemu od 0 do 100, na początku i na końcu kadencji. Im mniej, tym lepiej.</Info>}><Tabela opis="Problemy kraju na początku i na końcu kadencji" glowka={['Problem', 'Początek', 'Koniec', 'Zmiana']} wiersze={b.problemy.map((p) => [p.nazwa, p.przed, p.po, <span key="z" className={p.przed > p.po ? 'dobrze' : p.przed < p.po ? 'zle' : ''}>{zmiana(p.przed - p.po)}</span>])} /></Karta></div>
    {b.wydarzenia.length > 0 && <Karta tytul="Co zapamiętamy"><ul className="kronika-krotka">{b.wydarzenia.map((x) => <li key={x}><time>{dataKrotka(x.slice(0, 10))}</time><span>{x.slice(12)}</span></li>)}</ul></Karta>}
  </>;
}
