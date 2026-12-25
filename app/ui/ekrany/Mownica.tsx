/** Wystąpienia w Sejmie: okazje z regulaminu, mówca, temat i ton. */
import { useState } from 'react';
import type { WidokMownicy } from '../../../engine/src/index.ts';
import { Czlowiek, Karta, Stan, uzyjDanych, uzyjGry } from '../czesci.tsx';
import { CECHA, dataKrotka, DNI, ile, TYGODNIE } from '../format.ts';

function Formularz({ m, start }: { m: WidokMownicy; start: string }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const [okazja, ustawOkazje] = useState(start);
  const [ton, ustawTon] = useState('historie');
  const [temat, ustawTemat] = useState(() => [...v.spoleczenstwo.problemy].sort((a, b) => b.uwaga - a.uwaga)[0]!.id);
  const [kto, ustawKto] = useState('');
  const o = m.okazje.find((x) => x.id === okazja)!;
  const t = sl.wystapienia.tony.find((x) => x.id === ton)!;
  const naj = [...m.mowcy].sort((a, b) => b.cechy[t.cecha] - a.cechy[t.cecha]);
  const tematy = [...v.spoleczenstwo.problemy].sort((a, b) => b.uwaga - a.uwaga);
  return <><div className="opcje">{m.okazje.map((x) => <button key={x.id} type="button" aria-pressed={okazja === x.id} onClick={() => ustawOkazje(x.id)}><b>{x.nazwa}</b><span>{x.opis}</span><small className={x.przeszkoda ? 'zle' : ''}>{x.przeszkoda ?? (x.dni ? `Zajmuje liderowi ${ile(x.dni, DNI)}.` : 'Nie zajmuje czasu lidera.')}</small></button>)}</div>
    <form className="filtry odstep" onSubmit={(e) => { e.preventDefault(); void rob('wystap', { okazja, ton, temat, ...(kto ? { osoba: kto } : {}) }); }}>
      <label>Temat<select value={temat} onChange={(e) => ustawTemat(e.target.value)}>{tematy.map((p) => <option key={p.id} value={p.id}>{p.nazwa} (uwaga {p.uwaga})</option>)}</select></label>
      <label>Ton<select value={ton} onChange={(e) => ustawTon(e.target.value)}>{sl.wystapienia.tony.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
      {okazja !== 'premier' && <label>Kto wystąpi<select value={kto} onChange={(e) => ustawKto(e.target.value)}><option value="">najlepszy mówca do tego tonu</option>{naj.map((x) => <option key={x.id} value={x.id}>{x.nazwa}{x.lider ? ', lider' : ''} ({CECHA[t.cecha]?.[0].toLowerCase()} {Math.round(x.cechy[t.cecha])})</option>)}</select></label>}
      <button type="submit" className="glowny" disabled={zajete || o.przeszkoda !== null}>Na mównicę</button></form>
    <p className="drobne">{t.opis} Podstawa: {o.podstawa}. Im częściej klub przemawia, tym słabiej działa każde kolejne wystąpienie.</p></>;
}
export function Mownica() {
  const m = uzyjDanych('mownica');
  if (!m) return <Stan tytul="Mównica" />;
  const e = m.expose;
  return <div className="dwie"><div><Karta tytul="Zabierz głos"><Formularz m={m} start={(m.okazje.find((x) => x.przeszkoda === null) ?? m.okazje[0]!).id} /></Karta>
    {e && <Karta tytul="Exposé rządu"><p>{e.opis}</p><table><thead><tr><th scope="col">Priorytet</th><th scope="col" className="l">Wtedy</th><th scope="col" className="l">Teraz</th><th scope="col">W budżecie</th></tr></thead><tbody>{e.priorytety.map((p) => <tr key={p.id}><th scope="row">{p.nazwa}</th><td className="l">{p.wtedy}</td><td className={`l ${p.teraz < p.wtedy - 1 ? 'dobrze' : p.teraz > p.wtedy + 1 ? 'zle' : ''}`}>{p.teraz}</td><td>{p.wBudzecie ? '✓ więcej pieniędzy' : 'bez zmian'}</td></tr>)}</tbody></table><p className="drobne">Skala problemu od 0 do 100, mniej znaczy lepiej. {e.rozliczone === undefined ? `Rozliczenie za ${ile(e.rozliczenieZa, TYGODNIE)}.` : `Rozliczone: poprawiło się ${e.rozliczone} z ${e.priorytety.length}.`}</p></Karta>}</div>
    <Karta tytul="Z mównicy">{m.mowy.length ? <ul className="mowy">{m.mowy.map((x, i) => <li key={i}><small>{dataKrotka(x.data)} · {x.okazja} · {x.ton.toLowerCase()}</small><span><Czlowiek id={x.osoba} nazwa={x.nazwa} partia={x.partia} /></span><p>{x.opis}</p></li>)}</ul> : <p className="drobne">Jeszcze nikt nie przemawiał.</p>}</Karta></div>;
}
