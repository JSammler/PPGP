import { useState } from 'react';
import { Info, Karta, Kropka, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { dataDluga, dziesiate } from '../format.ts';

const TON = { 1: ['▲', 'przychylnie'], 0: ['●', 'neutralnie'], [-1]: ['▼', 'krytycznie'] } as const;
const TAKTYKA = { rzeczowa: 'fakty i liczby', ofensywna: 'atak', spokojna: 'spokój' };
function Debaty() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  if (!v.debaty.length) return <p>Debaty odbywają się w kampanii: jedna w prywatnej telewizji dla czołówki sondaży, jedna w telewizji publicznej dla komitetów z listami w całym kraju i na koniec starcie dwóch najsilniejszych partii.</p>;
  return <>{v.debaty.map((d) => { const ja = d.uczestnicy.find((u) => u.partia === v.gracz); return <Karta key={d.id} tytul={d.nazwa} dodatek={<span className="drobne">{dataDluga(d.data)}</span>}>
    <p>{d.opis}</p>
    {!d.odbyta && (d.uczestnicy.length ? <><p>Przy mównicach: {d.uczestnicy.map((u) => `${u.nazwa} (${partia(u.partia)?.skrot})${u.nieobecny ? ', puste miejsce' : ''}`).join(', ')}.</p>
      {ja && !ja.nieobecny && <p className="wiersz"><button type="button" disabled={zajete || ja.przygotowanie! >= 3} onClick={() => void rob('probaDebaty')}>Próba przed debatą</button><span className="drobne">Przygotowanie {ja.przygotowanie} z 3, plan: {TAKTYKA[ja.taktyka!]}. Próba zajmuje dzień lidera.</span></p>}</> : <p className="drobne">Zaproszenia przyjdą niecałe dwa tygodnie wcześniej.</p>)}
    {d.odbyta && <><div className="przewijana"><table><thead><tr><th scope="col">Kto</th>{d.rundy.map((r) => <th key={r.temat} scope="col" className="l">{r.temat}</th>)}<th scope="col" className="l">Nota</th></tr></thead>
      <tbody>{d.uczestnicy.map((u) => <tr key={u.partia} className={u.partia === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={partia(u.partia)?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(u.osoba)}>{u.nazwa}</button> <small>{partia(u.partia)?.skrot}</small></th>{d.rundy.map((r) => { const o = r.oceny[u.partia]; return <td key={r.temat} className="l">{o === undefined ? '·' : Object.values(r.oceny).every((q) => q <= o) ? <b>{dziesiate(o)} ★</b> : dziesiate(o)}</td>; })}<td className="l"><b>{u.nota === null ? 'nieobecność' : dziesiate(u.nota)}</b></td></tr>)}</tbody></table></div>
      <ol className="przebieg-debaty">{d.rundy.map((r) => <li key={r.temat}><b>{r.temat}.</b> {r.komentarz}</li>)}</ol><p className="drobne">Noty od 1 do 10. Gwiazdka: najlepszy głos w rundzie.</p></>}
  </Karta>; })}</>;
}
export function Media() {
  const [z, ustaw] = useState('prasa');
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const temat = v.spoleczenstwo.problemy.find((p) => p.id === v.media.temat);
  return <><h1>Media</h1><p className="wstep">Temat tygodnia: <b>{temat?.nazwa}</b>. Redakcje są fikcyjne. Każda ma własną widownię i linię, a to, o kim pisze, zależy od wielkości partii i od tego, co zrobiła w tym tygodniu.</p>
    <Zakladki lista={[['prasa', 'Prasa'], ['debaty', 'Debaty']]} wybrana={z} wybierz={ustaw} />
    {z === 'debaty' ? <Debaty /> : <div className="redakcje">{sl.media.map((m) => { const n = v.media.naglowki.filter((x) => x.medium === m.id); return <Karta key={m.id} tytul={m.nazwa} dodatek={<Info nazwa={`O redakcji ${m.nazwa}`}>{m.typ}. Zasięg {Math.round(100 * m.zasieg)}% wyborców, najwięcej w wieku: {sl.wiekiMediow[m.wiek.indexOf(Math.max(...m.wiek))]}. {m.styl}</Info>}>
      {n.map((x, i) => { const p = x.partia ? partia(x.partia) : undefined; const t = TON[x.ton]; return <p key={i} className={i ? 'tytul-maly' : 'tytul-duzy'}>{x.tekst}{p && <small><Kropka kolor={p.kolor} />{p.skrot} <span className={x.ton > 0 ? 'dobrze' : x.ton < 0 ? 'zle' : ''}>{t[0]} {t[1]}</span></small>}</p>; })}</Karta>; })}</div>}</>;
}
