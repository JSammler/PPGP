/** Spółki z udziałem państwa: kto nimi kieruje, jak im idzie i gdzie zbiera się na aferę. */
import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataKrotka, ile, TYGODNIE } from '../format.ts';
import { Ptaszek } from './Dyplomacja.tsx';

export function Spolki() {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const d = uzyjDanych('spolki');
  if (!d) return <p aria-busy>Wczytuję sprawozdania…</p>;
  return <><p>Nadzór ma {partia(d.nadzor)?.nazwa ?? 'rząd'}. {d.moje ? 'Wybierz zasadę obsady, a resztą zajmie się ministerstwo.' : 'W opozycji możecie kontrolować umowy i wydatki.'} <Info>Swoi dają partii ludzi i lojalność, ale spółka działa gorzej i rośnie ryzyko afery. Fachowcy pracują lepiej, a działacze się krzywią. Konkurs trwa najdłużej i daje najlepszą opinię.</Info></p>
    {d.moje && <><div className="opcje">{d.typy.map((t) => <button key={t.id} type="button" aria-pressed={d.polityka === t.id} disabled={zajete} onClick={() => void rob('politykaSpolek', { rodzaj: t.id })}><b>{t.nazwa}</b><span>{t.opis}</span></button>)}</div><Ptaszek co="spolki" tak={d.automat} opis="Ministerstwo samo wymienia zarządy według tej zasady" /></>}
    <Karta tytul="Spółki"><div><table className="ludzie"><thead><tr><th scope="col">Spółka</th><th scope="col">Zarząd</th><th scope="col">Obsada</th><th scope="col">Wyniki</th><th scope="col">Ryzyko</th><th scope="col"><span className="ukryte">Działanie</span></th></tr></thead>
      <tbody>{d.lista.map((x) => <tr key={x.id}><th scope="row">{x.nazwa}<small> {x.branza}</small></th><td>{x.konkurs !== null ? <span className="drobne">trwa konkurs, jeszcze {ile(x.konkurs, TYGODNIE)}</span> : x.prezes}</td><td><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{x.typNazwa}</td><td><Pasek ile={x.wynik} znacznik={56} opis={`Wyniki: ${x.wynik} na 100. Od 56 spółka poprawia swoją dziedzinę: ${x.problem}`} /></td><td className={x.ryzyko === 'duże' ? 'zle' : ''}>{x.ryzyko === 'duże' ? '! ' : ''}{x.ryzyko}</td>
        <td>{d.moje ? x.konkurs === null && <select value="" disabled={zajete} aria-label={`Zmień zarząd: ${x.nazwa}`} onChange={(e) => void rob('obsadzSpolke', { id: x.id, rodzaj: e.target.value as (typeof d.typy)[number]['id'] })}><option value="" disabled>Zmień…</option>{d.typy.map((t) => <option key={t.id} value={t.id}>{t.nazwa}</option>)}</select> : <button type="button" className="maly" disabled={zajete || !x.kontrola} onClick={() => void rob('kontrolaSpolki', { id: x.id })}>{x.kontrola ? 'Kontrola poselska' : 'Po kontroli'}</button>}</td></tr>)}</tbody></table></div>
      <p className="drobne">Nazwy spółek są zmyślone. Kreska na pasku: od tego poziomu spółka pomaga w swojej dziedzinie, poniżej szkodzi.</p></Karta>
    {d.afery.length > 0 && <Karta tytul="Afery"><ul className="programy">{d.afery.slice(0, 12).map((a, i) => <li key={i}><b><Kropka kolor={partia(a.partia)?.kolor ?? '#888'} />{a.tytul}</b><small>{a.nazwa}, {dataKrotka(a.data)}</small></li>)}</ul></Karta>}</>;
}
