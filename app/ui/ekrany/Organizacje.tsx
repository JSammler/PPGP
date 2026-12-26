/** Związki, Kościoły, biznes i organizacje: kto nas lubi, czego chce i czym grozi. */
import { useState } from 'react';
import { Info, Kropka, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { ile, koszt, TYGODNIE } from '../format.ts';

const wobec = (x: number): [string, string] => (x > 40 ? ['sojusznik', 'dobrze'] : x > 12 ? ['życzliwość', 'dobrze'] : x > -12 ? ['obojętność', ''] : x > -40 ? ['niechęć', 'zle'] : ['otwarty konflikt', 'zle']);
const RODZAJE: Record<string, string> = { zwiazek: 'związek zawodowy', biznes: 'biznes', kosciol: 'Kościoły i wierni', spoleczna: 'organizacja społeczna', samorzad: 'samorząd', rolnicy: 'rolnicy' };
export function Organizacje() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [rodzaj, ustaw] = useState('');
  const d = uzyjDanych('organizacje');
  if (!d) return <Stan tytul="Organizacje" />;
  const rodzaje = [...new Set(d.lista.map((x) => x.rodzaj))];
  const lista = d.lista.filter((x) => !rodzaj || (rodzaj === 'zadania' ? x.zadanie || x.protest !== null : x.rodzaj === rodzaj)).sort((a, b) => Number(b.protest !== null) - Number(a.protest !== null) || b.napiecie * b.sila - a.napiecie * a.sila);
  return <><h1>Organizacje</h1><p className="wstep">Związki, pracodawcy, Kościoły, samorządy zawodowe i ruchy społeczne pamiętają, co kto zrobił. Gdy rząd je lekceważy, wychodzą na ulicę, a przed wyborami wskazują, na kogo głosować.</p>
    <div className="filtry"><label>Pokaż<select value={rodzaj} onChange={(e) => ustaw(e.target.value)}><option value="">wszystkie</option><option value="zadania">z żądaniem albo protestem</option>{rodzaje.map((x) => <option key={x} value={x}>{RODZAJE[x] ?? x}</option>)}</select></label></div>
    <ul className="programy siatka">{lista.map((x) => { const [t, k] = wobec(x.wobec[v.gracz] ?? 0); const inni = Object.entries(x.wobec).filter(([p]) => p !== v.gracz && partia(p) && !partia(p)!.zbiorcza && partia(p)!.wycofana === null).sort((a, b) => b[1] - a[1]); return <li key={x.id}>
      <b>{x.nazwa}</b><small>{RODZAJE[x.rodzaj] ?? x.rodzaj} · słuchają: {x.grupy.join(', ').toLocaleLowerCase('pl')}</small>
      {x.protest !== null && <p className="wyroznione">! Trwa protest: {x.metoda.toLocaleLowerCase('pl')}, jeszcze {ile(Math.max(1, x.protest), TYGODNIE)}</p>}
      <small>Stosunek do nas: <b className={k}>{t}</b> ({x.wobec[v.gracz] ?? 0}). Najbliżej: {inni.slice(0, 2).map(([p]) => partia(p)!.skrot).join(', ')}, najdalej: {partia(inni.at(-1)?.[0] ?? '')?.skrot}.</small>
      <small>Napięcie <Info>Rośnie, gdy rząd odkłada żądanie. Przy pełnym pasku zaczyna się protest: {x.metoda.toLocaleLowerCase('pl')}.</Info> <Pasek ile={x.napiecie} znacznik={70} opis={`Napięcie: ${x.napiecie} na 100`} /></small>
      {x.zadanie && <p><b>Żądanie:</b> {x.zadanie.nazwa}. {x.zadanie.opis} <span className="drobne">{koszt(x.zadanie.koszt)}{x.zadanie.zostalo > 0 ? `, czekają jeszcze ${ile(x.zadanie.zostalo, TYGODNIE)}` : ''}</span></p>}
      {x.poparcie && partia(x.poparcie) && <small><Kropka kolor={partia(x.poparcie)!.kolor} />Popiera: {partia(x.poparcie)!.skrot}</small>}
      <span className="wiersz"><button type="button" className="maly" disabled={zajete || !x.spotkanie || v.moja.dni < 1} onClick={() => void rob('spotkanieOrg', { id: x.id, sposob: 'rozmowa' })}>Spotkanie</button>{x.zadanie && !x.zadanie.obiecane && <button type="button" className="maly" disabled={zajete || !x.spotkanie || v.moja.dni < 1} onClick={() => void rob('spotkanieOrg', { id: x.id, sposob: 'obietnica' })}>Obiecaj spełnić żądanie</button>}{!x.spotkanie && <span className="drobne">Niedawno rozmawialiście.</span>}{x.zadanie?.obiecane && <span className="drobne">Już to obiecaliście.</span>}</span></li>; })}</ul>
    <p className="drobne">Nazwy organizacji są opisowe i zmyślone. Spotkanie zajmuje dzień lidera.</p></>;
}
