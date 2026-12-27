/** To, co się rusza: nagłe zdarzenia w toku, zmiany od ostatniej tury i liczby, które dojeżdżają do nowej wartości. */
import { useEffect, useRef, useState } from 'react';
import { Karta, Kropka, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataKrotka, dziesiate, ile, TYGODNIE, zeZnakiem } from '../format.ts';

export const bezRuchu = (): boolean => document.documentElement.dataset['ruch'] === 'false' || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Liczba przechodzi płynnie od poprzedniej wartości do nowej. Czytnik ekranu dostaje od razu wynik. */
export function Licznik({ ile: cel, pisz }: { ile: number; pisz: (x: number) => string }) {
  const [x, ustaw] = useState(cel);
  const teraz = useRef(cel);
  useEffect(() => {
    const od = teraz.current;
    if (od === cel) return;
    if (bezRuchu()) { teraz.current = cel; ustaw(cel); return; }
    const start = performance.now();
    let klatka = 0;
    const krok = (t: number): void => {
      const u = Math.min(1, (t - start) / 900);
      teraz.current = u === 1 ? cel : od + (cel - od) * (1 - (1 - u) ** 3);
      ustaw(teraz.current);
      if (u < 1) klatka = requestAnimationFrame(krok);
    };
    klatka = requestAnimationFrame(krok);
    return () => cancelAnimationFrame(klatka);
  }, [cel]);
  return <><span aria-hidden>{pisz(x)}</span><span className="ukryte">{pisz(cel)}</span></>;
}
const OBSZAR = { partia: ['🚩', 'W partii'], rzad: ['💼', 'W rządzie'], izba: ['🏛️', 'W Sejmie'], zagranica: ['🌍', 'Za granicą'], samorzad: ['🏘️', 'W terenie'], unia: ['⭐', 'W Unii'] } as const;
/** Nieprzewidziane zdarzenia, które właśnie trwają i co tydzień działają. */
export function WToku() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  if (!v.wstrzasy.aktywne.length) return null;
  return <section className="w-toku" aria-label="Nagłe zdarzenia w toku">{v.wstrzasy.aktywne.map((x) => { const p = x.partia ? partia(x.partia) : undefined; return <details key={x.klucz} className={x.dobry ? 'dobry' : ''} style={{ ['--p' as string]: p?.kolor ?? '#777' }}>
    <summary><i aria-hidden>{OBSZAR[x.obszar][0]}</i><span><small>{OBSZAR[x.obszar][1]}{p ? `: ${p.skrot}` : ''} · {x.trwa ? `trwa ${ile(x.trwa, TYGODNIE)}` : 'nowe'}{x.mija ? ' · powoli mija' : ''}</small><b>{x.nazwa}</b></span></summary>
    <p>{x.tekst}</p>{x.reakcja && <p className="drobne">Odpowiedź: {x.reakcja}.</p>}</details>; })}</section>;
}
/** Co się zmieniło między poprzednią a tą turą. Słupki ruszają z miejsca, w którym stały. */
export function OdOstatniejTury() {
  const { v, poprzedni, idz } = uzyjGry();
  if (!poprzedni || poprzedni.tydzien >= v.tydzien) return null;
  const bylo = new Map(poprzedni.partie.map((p) => [p.id, p]));
  const l = v.partie.filter((p) => !p.zbiorcza && p.wycofana === null).map((p) => ({ p, od: bylo.get(p.id)?.sondaz ?? 0, nowa: !bylo.has(p.id) })).sort((a, b) => b.p.sondaz - a.p.sondaz);
  const lista = l.filter((x, i) => i < 7 || x.p.id === v.gracz);
  const maks = Math.max(1, ...lista.flatMap((x) => [x.od, x.p.sondaz]));
  const wiesci = v.kronika.filter((k) => k.data > poprzedni.data && k.wazne && k.rodzaj !== 'decyzja').slice(-5).reverse();
  return <Karta tytul="Od ostatniej tury" klasa="od-tury" dodatek={<button type="button" className="lacze" onClick={() => idz('sondaze')}>Sondaże</button>}>
    <ul className="wyscig" key={v.tydzien}>{lista.map(({ p, od, nowa }) => { const r = p.sondaz - od; return <li key={p.id} className={p.id === v.gracz ? 'moja' : ''}><span><Kropka kolor={p.kolor} />{p.skrot}</span>
      <span className="tor"><i className="slupek" style={{ ['--p' as string]: p.kolor, width: `${(100 * p.sondaz) / maks}%`, ['--od' as string]: `${(100 * od) / maks}%` }} /><i className="slad" style={{ left: `${(100 * od) / maks}%` }} aria-hidden /></span>
      <b>{dziesiate(p.sondaz)}%</b><em className={r > 0.04 ? 'dobrze' : r < -0.04 ? 'zle' : ''}>{nowa ? 'nowa' : Math.abs(r) < 0.05 ? '=' : `${r > 0 ? '▲' : '▼'} ${dziesiate(Math.abs(r))}`}</em></li>; })}</ul>
    {wiesci.length > 0 && <ul className="wiesci">{wiesci.map((k, i) => <li key={i} style={{ animationDelay: `${0.25 + 0.18 * i}s` }}><time>{dataKrotka(k.data)}</time>{k.tekst}</li>)}</ul>}
    <p className="drobne">Kreska pokazuje, gdzie partia była poprzednio. Zmiana w punktach procentowych{poprzedni.moja.kasa !== v.moja.kasa ? `. Kasa: ${zeZnakiem(Math.round((v.moja.kasa - poprzedni.moja.kasa) / 1000), (x) => x.toLocaleString('pl-PL'))} tys. zł` : ''}.</p>
  </Karta>;
}
