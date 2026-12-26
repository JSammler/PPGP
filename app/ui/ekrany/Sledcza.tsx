/** Komisja śledcza na żywo: świadek, pytania posłów, obrona i dowody. */
import { useState } from 'react';
import { Czlowiek, Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataKrotka, ile, TYGODNIE } from '../format.ts';

export function Sledcza() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [kto, ustawKto] = useState('');
  const k = uzyjDanych('komisjaSledcza');
  if (k === undefined) return <p aria-busy>Wczytuję akta…</p>;
  if (!k) return <Karta tytul="Nie pracuje żadna komisja śledcza"><p>Wniosek o jej powołanie złożysz w zakładce „Izby, marszałkowie, komisje”. Potrzebna jest bezwzględna większość.</p></Karta>;
  const x = k.trwa && k.przesluchania.find((p) => p.nr === k.trwa!.nr);
  const pyta = k.moi.find((o) => o.id === kto) ?? k.moi[0];
  return <div className="posiedzenie-siatka"><div>
    {x ? <Karta tytul={`Zeznaje: ${x.nazwa}`} klasa="wydarzenie" dodatek={<span className="termin">{x.odpornosc}</span>}>
      <p>{x.rola}{x.partia && <> · <Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot}</>}</p>
      {k.trwa!.mozeszBronic && <><p>To człowiek z waszej partii. Ustalcie, jak ma odpowiadać.</p><div className="opcje">{k.obrona.map((o) => <button key={o.id} type="button" aria-pressed={x.obrona === o.id} disabled={zajete} onClick={() => void rob('obrona', { obrona: o.id })}><b>{o.nazwa}</b><span>{o.opis}</span></button>)}</div></>}
      <ol className="zeznania">{x.rozmowa.map((r, i) => <li key={i} className={r.partia === v.gracz ? 'my' : ''}><b><Kropka kolor={partia(r.partia)?.kolor ?? '#888'} />{r.kto}</b><p>{r.pytanie}</p><p><q>{r.odpowiedz}</q></p><small>{r.dowody >= 1 ? `Dowody +${Math.round(r.dowody)}` : r.dowody <= -1 ? `Dowody −${Math.round(-r.dowody)}` : 'Bez nowych dowodów'}</small></li>)}</ol>
      {k.trwa!.mozeszPytac && pyta && <><label className="wiersz odstep">Pyta <select value={pyta.id} onChange={(e) => ustawKto(e.target.value)}>{k.moi.map((o) => <option key={o.id} value={o.id}>{o.nazwa}</option>)}</select></label>
        <div className="opcje">{k.pytania.map((p) => <button key={p.id} type="button" disabled={zajete} onClick={() => void rob('zadajPytanie', { rodzaj: p.id, kto: pyta.id })}><b>{p.nazwa} ({pyta.cechy[p.id]})</b><span>{p.opis}</span></button>)}</div></>}
      <p className="przyciski"><button type="button" className={k.trwa!.mozeszPytac ? '' : 'glowny'} disabled={zajete} onClick={() => void rob('dokonczPrzesluchanie')}>Zakończ przesłuchanie</button></p></Karta>
      : <Karta tytul="Następny świadek w drodze"><p>Komisja wzywa kolejne osoby co kilka tygodni. Gdy przyjdzie następny świadek, wasi posłowie będą mogli pytać tutaj.</p></Karta>}
    {k.przesluchania.filter((p) => p !== x).length > 0 && <Karta tytul="Wcześniejsze przesłuchania"><ul className="programy">{k.przesluchania.filter((p) => p !== x).map((p) => <li key={p.nr}><b>{p.nazwa} <small>{dataKrotka(p.data)}</small></b><small>{p.rola}</small><details><summary>Stenogram</summary><ol className="zeznania">{p.rozmowa.map((r, i) => <li key={i}><b><Kropka kolor={partia(r.partia)?.kolor ?? '#888'} />{r.kto}</b><p>{r.pytanie}</p><p><q>{r.odpowiedz}</q></p></li>)}</ol></details></li>)}</ul></Karta>}
  </div><div>
    <Karta tytul="Sprawa" dodatek={<Info>Mocne dowody dają surowy raport, słabe kompromitują komisję i tych, którzy ją powołali. Każde przesłuchanie trochę przesuwa pasek.</Info>}><p>{k.nazwaProblemu}. Badane są decyzje partii <Kropka kolor={partia(k.cel)?.kolor ?? '#888'} /><b>{partia(k.cel)?.skrot}</b>.</p>
      <p>Dowody: <b>{k.dowody}</b> na 100 <Pasek ile={k.dowody} znacznik={62} opis={`Dowody: ${k.dowody} na 100`} /></p><p className="drobne">Raport za {ile(Math.max(0, k.zostalo), TYGODNIE)}. Kreska: tyle trzeba na surowy raport.</p></Karta>
    <Karta tytul="Skład komisji"><ul className="bez-numerow">{k.sklad.map((o) => <li key={o.id}><Czlowiek id={o.id} nazwa={o.nazwa} partia={o.partia} />{o.szef && ' przewodniczy'}</li>)}</ul></Karta>
  </div></div>;
}
