import { useState } from 'react';
import { Info, Karta, Pasek, uzyjGry, uzyjPartii, Znak, type PartiaWidok } from '../czesci.tsx';
import { dataDluga, dziesiate, procent } from '../format.ts';
import { OsiePartii } from './MojaPartia.tsx';

const relacja = (x: number): string => (x > 40 ? 'bardzo dobre' : x > 10 ? 'dobre' : x > -10 ? 'obojętne' : x > -40 ? 'złe' : 'bardzo złe');
const roznica = (x: number): string => (x < 0.7 ? 'bardzo podobny' : x < 1.2 ? 'podobny' : x < 1.8 ? 'inny' : 'skrajnie inny');
function Rozmowa({ p }: { p: PartiaWidok }) {
  const { v, rob, zajete } = uzyjGry();
  const [forma, ustaw] = useState<'lista' | 'koalicja'>('lista');
  const r = p.rozmowa!;
  if (r.przeszkoda) return <p className="powod">{r.przeszkoda}</p>;
  const o = r[forma];
  return <div className="rozmowa"><h3>Wspólny start</h3>
    <fieldset className="wybor"><legend className="ukryte">Forma</legend><label><input type="radio" checked={forma === 'lista'} onChange={() => ustaw('lista')} />Wspólna lista jednej partii (próg {v.prog.komitet}%)</label><label><input type="radio" checked={forma === 'koalicja'} onChange={() => ustaw('koalicja')} />Koalicja wyborcza (próg {v.prog.koalicja}%)</label></fieldset>
    <p className="drobne">Z naszej strony wygląda to tak. Partner liczy po swojemu.</p>
    <ul className="powody">{o.powody.map((x) => <li key={x.tekst} className={x.za ? 'dobrze' : 'zle'}><span aria-hidden>{x.za ? '＋' : '−'}</span> {x.tekst}</li>)}</ul>
    <button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('lista', { partner: p.id, forma })}>Zaproponuj (1 dzień lidera)</button></div>;
}
export function Partie() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const inne = v.partie.filter((p) => !p.zbiorcza && p.id !== v.gracz).sort((a, b) => b.sondaz - a.sondaz);
  const [id, ustaw] = useState(inne[0]!.id);
  const p = partia(id)!;
  const umowa = v.porozumienia.find((k) => k.czlonkowie.includes(v.gracz));
  const moje = v.wybory.bloki.find((b) => b.includes(v.gracz));
  return <><h1>Partie i rozmowy</h1>
    <div className="z-boku odwrotnie">
      <ul className="lista-partii">{inne.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === id} onClick={() => ustaw(x.id)}><Znak p={x} duzy /><span><b>{x.nazwa}</b><small>{x.liniaNazwa}{x.rzadzi ? ' · w rządzie' : ''}{x.nowa ? ' · nowa' : ''}{x.wycofana !== null ? ' · już nie działa' : ''}</small></span><em>{procent(x.sondaz)}</em></button></li>)}</ul>
      <Karta tytul={p.nazwa} dodatek={<span className="drobne">{p.lider}, {p.wiekLidera} l.</span>}>
        <p>{sl.linie.find((l) => l.id === p.linia)?.opis}.</p>
        <table><tbody><tr><th scope="row">Sondaże</th><td>{procent(p.sondaz)} <span className="drobne">w cztery tygodnie {p.zmiana > 0 ? '+' : ''}{dziesiate(p.zmiana)}</span></td></tr>
          <tr><th scope="row">Relacje z nami</th><td><Pasek ile={p.relacja + 100} max={200} znacznik={100} opis={`Relacje: ${p.relacja}`} /> {relacja(p.relacja)} ({p.relacja})</td></tr>
          <tr><th scope="row">Program wobec naszego</th><td>{roznica(p.roznica)} <Info>Średnia różnica stanowisk: {dziesiate(p.roznica)}. Powyżej 1,4 wspólna lista jest mało prawdopodobna.</Info></td></tr>
          {p.obietnice.length > 0 && <tr><th scope="row">Obiecuje</th><td>{p.obietnice.map((o) => sl.programy.find((x) => x.id === o)?.nazwa).join(', ')}</td></tr>}</tbody></table>
        <OsiePartii pozycje={p.pozycje} srednia={partia(v.gracz)!.pozycje} kolor={p.kolor} /><p className="drobne">Pełny punkt: {p.skrot}. Pusty: Twoja partia.</p>
        {v.inicjatywy[p.id] && <div className="rozmowa"><h3>Wasza inicjatywa</h3><p className="drobne">Każdy gest zajmuje dzień lidera. Druga strona odpowie zgodnie z relacjami i swoim stylem.</p><ul className="inicjatywy">{v.inicjatywy[p.id]!.map((d) => <li key={d.id}><button type="button" disabled={zajete || d.przeszkoda !== null} onClick={() => void rob('inicjatywa', { id: d.id, partner: p.id })}>{d.nazwa}</button>{d.przeszkoda && <span className="powod">{d.przeszkoda}</span>}</li>)}</ul></div>}
        {p.wycofana === null && p.rozmowa && <Rozmowa p={p} />}
      </Karta>
    </div>
    <div className="dwie">
      <Karta tytul="Nasza umowa">{umowa ? <><p>{umowa.forma === 'lista' ? 'Wspólna lista' : 'Koalicja wyborcza'}: {umowa.czlonkowie.map((x) => partia(x)?.nazwa).join(', ')}. {umowa.forma === 'lista' ? `Listę zgłasza ${partia(umowa.gospodarz)?.nazwa}.` : ''} Mandaty i subwencję podzielicie według wniesionych głosów.</p>{v.wybory.otwarteNegocjacje && <button type="button" className="zly" disabled={zajete} onClick={() => void rob('zerwij')}>Zerwij umowę</button>}</> : <p>Startujemy samodzielnie.{v.wybory.terminKomitetu && v.wybory.otwarteNegocjacje ? ` Na wspólną listę mamy czas do ${dataDluga(v.wybory.terminKomitetu)}.` : ''}</p>}
        {v.porozumienia.filter((k) => k !== umowa).map((k) => <p key={k.gospodarz} className="drobne">Inni: {k.czlonkowie.map((x) => partia(x)?.skrot).join(' + ')} ({k.forma === 'lista' ? 'wspólna lista' : 'koalicja'})</p>)}</Karta>
      <Karta tytul="Wspólni kandydaci do Senatu" dodatek={<Info>W każdym ze stu okręgów wygrywa jedna osoba. Partie bliskie programowo mogą nie wystawiać kandydatów przeciw sobie.</Info>}>
        <label className="tak"><input type="checkbox" checked={v.wybory.pakt} disabled={zajete || v.wybory.komitety.length > 0} onChange={(e) => void rob('pakt', { zgoda: e.target.checked })} />Zgadzamy się na wspólnych kandydatów</label>
        <p>{moje && moje.length > 1 ? `Chętni do porozumienia z nami: ${moje.filter((x) => x !== v.gracz).map((x) => partia(x)?.nazwa).join(', ')}.` : 'Nikt nie jest dziś gotów wystawić z nami wspólnych kandydatów.'}</p>
        {v.wybory.bloki.filter((b) => b.length > 1 && b !== moje).map((b) => <p key={b.join()} className="drobne">Inny blok: {b.map((x) => partia(x)?.skrot).join(', ')}</p>)}</Karta>
    </div></>;
}
