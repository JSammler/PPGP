/** Kongres i prawybory: kto staje do walki, kto go popiera i co może zrobić lider. */
import { useState } from 'react';
import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii, Zmiana } from '../czesci.tsx';
import { ile, TYGODNIE } from '../format.ts';

export function Wyscig({ tylko }: { tylko?: 'glowa' }) {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [pewne, ustaw] = useState(false);
  const w = uzyjDanych('wyscig', {});
  if (!w || (tylko && w.trwa?.rodzaj !== tylko)) return null;
  const t = w.trwa;
  const inne = w.inne.length > 0 && <p className="drobne">Gdzie indziej: {w.inne.map((x) => <span key={x.partia} className="etykieta"><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot}: {x.rodzaj === 'lider' ? 'kongres' : 'prawybory'}, prowadzi {x.prowadzi}</span>)}</p>;
  if (!t) return <Karta tytul="Przywództwo" dodatek={<Info>Kadencja władz trwa cztery lata. Lider może zwołać kongres wcześniej, a po porażce zrobią to delegaci. Jeśli wygra ktoś inny, grasz dalej jako nowy lider.</Info>}>
    <p>Na czele stoi {w.lider}. Zadowolenie skrzydeł: <b>{w.zadowolenie}</b> na 100.</p><Pasek ile={w.zadowolenie} opis={`Zadowolenie skrzydeł: ${w.zadowolenie}`} />
    <p className="przyciski lewo"><button type="button" disabled={zajete} onClick={() => void rob('kongres', { odchodzi: false })}>Zwołaj kongres i startuj</button><button type="button" className="zly" disabled={zajete} onClick={() => { if (pewne) { ustaw(false); void rob('kongres', { odchodzi: true }); } else ustaw(true); }}>{pewne ? 'Na pewno? Partię poprowadzi ktoś inny' : 'Odejdź i oddaj partię następcy'}</button></p>{inne}</Karta>;
  return <Karta tytul={t.rodzaj === 'lider' ? 'Kongres: walka o przywództwo' : 'Prawybory: kto wystartuje na prezydenta'} klasa="wydarzenie szeroko" dodatek={<span className="termin">rozstrzygnięcie za {ile(Math.max(0, t.zostalo), TYGODNIE)}</span>}>
    {t.powod && <p>{t.powod}</p>}
    <div className="przewijana"><table className="ludzie"><thead><tr><th scope="col">Osoba</th><th scope="col">Poparcie delegatów</th><th scope="col">Za kim stoi</th><th scope="col" className="l">Charyzma</th><th scope="col" className="l">Medialność</th><th scope="col"><span className="ukryte">Działanie</span></th></tr></thead>
      <tbody>{t.kandydaci.map((k) => <tr key={k.id}><th scope="row"><button type="button" className="lacze" onClick={() => osoba(k.id)}>{k.nazwa}</button>{k.jestLiderem && <small> obecny lider</small>}{t.wskazany === k.id && <small> ✓ wasze poparcie</small>}</th><td><Pasek ile={k.poparcie} znacznik={50} opis={`${k.poparcie}%`} /> {k.poparcie}% {t.historia.length > 1 && <small><Zmiana x={k.poparcie - Math.round(t.historia.at(-2)?.poparcie[k.id] ?? k.poparcie)} f={(x) => `${x} pkt`} /></small>}</td><td>{k.frakcja}</td><td className="l">{k.charyzma}</td><td className="l">{k.medialnosc}</td>
        <td><span className="wiersz">{t.wskazany !== k.id ? <button type="button" className="maly" disabled={zajete} onClick={() => void rob('ruchWyscigu', { ruch: 'wskaz', id: k.id })}>Poprzyj</button> : <button type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('ruchWyscigu', { ruch: 'objazd', id: k.id })}>Objazd kół</button>}</span></td></tr>)}</tbody></table></div>
    <p className="przyciski lewo"><button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('ruchWyscigu', { ruch: 'debata', id: '' })}>Zorganizuj debatę kandydatów</button></p>
    <p className="drobne">Objazd i debata zajmują dzień lidera. Gdy nikt nie zdobędzie połowy, zdecyduje druga tura.</p>
    {inne}</Karta>;
}
