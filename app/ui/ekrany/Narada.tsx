/** Sala narad: zarząd przy stole, stosunki między ludźmi i następca. */
import { useState } from 'react';
import { Info, Karta, Pasek, uzyjGry } from '../czesci.tsx';
import { Portret, Scena } from '../Sceny.tsx';
import { Postac, type Nastroj } from '../postac.tsx';
import { CECHA, zeZnakiem, liczba } from '../format.ts';

const nastroj = (lojalnosc: number): Nastroj => (lojalnosc < 35 ? 'smutek' : lojalnosc < 48 ? 'napiecie' : 'spokoj');
export function Narada() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const z = v.zarzad;
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const [n, ustaw] = useState(z.funkcje.findIndex((f) => f.osoba));
  const f = z.funkcje[n];
  const o = f?.osoba;
  const nazwa = (id: string): string => (id === z.lider ? 'lider' : z.funkcje.find((q) => q.osoba?.id === id)?.osoba?.nazwa ?? '');
  return <><h1>Sala narad</h1><p className="wstep">Wskaż osobę przy stole, żeby zobaczyć, co myśli i czego chce. Zarząd zbiera się co siedem tygodni, a sprawy do rozstrzygnięcia czekają wtedy w biurze.</p>
    <section className="sala-narad" aria-label="Zarząd przy stole"><Scena nazwa="narada" kolor={ja.kolor} />
      <div className="przy-stole">{[...z.funkcje.slice(0, 3).map((q, i) => ({ q, i })), null, ...z.funkcje.slice(3).map((q, i) => ({ q, i: i + 3 }))].map((x) => x === null
        ? <button key="lider" type="button" className="lider" onClick={() => osoba(z.lider)}><Postac o={{ nazwa: ja.lider, plec: ja.plecLidera, wiek: ja.wiekLidera }} kolor={ja.kolor} /><b>{ja.lider}</b><small>lider</small></button>
        : <button key={x.q.id} type="button" aria-pressed={n === x.i} onClick={() => ustaw(x.i)}>{x.q.osoba ? <Postac o={x.q.osoba} kolor={ja.kolor} nastroj={nastroj(x.q.osoba.lojalnosc)} /> : <span className="puste-krzeslo" aria-hidden />}<b>{x.q.osoba?.nazwa ?? 'wolne miejsce'}</b><small>{x.q.nazwa}</small></button>)}</div>
    </section>
    <div className="dwie">
      {f && <Karta tytul={f.nazwa} dodatek={<span className={f.wplyw > 2 ? 'dobrze' : f.wplyw < -2 ? 'zle' : 'drobne'}>{zeZnakiem(f.wplyw, liczba)}% do pracy partii</span>}>
        <p>{f.opis} Liczy się: {CECHA[f.cecha]![0].toLowerCase()}.</p>
        {o ? <div className="wizytowka"><Portret o={o} kolor={ja.kolor} nastroj={nastroj(o.lojalnosc)} /><div><p><button type="button" className="lacze" onClick={() => osoba(o.id)}><b>{o.nazwa}</b></button>, {o.wiek} l.<br /><span className="drobne">{o.usposobienie}. Chce: {o.cel.toLowerCase()}.</span></p>
          <dl className="miarki"><dt>{CECHA[f.cecha]![0]}</dt><dd><Pasek ile={o.ocena} opis={`${CECHA[f.cecha]![0]}: ${o.ocena}`} /> {o.ocena}</dd><dt>Lojalność</dt><dd><Pasek ile={o.lojalnosc} znacznik={45} opis={`Lojalność: ${o.lojalnosc}`} /> {o.lojalnosc}</dd><dt>Ambicja</dt><dd><Pasek ile={o.ambicja} opis={`Ambicja: ${o.ambicja}`} /> {o.ambicja}</dd></dl></div></div> : <p className="zle">Nikt nie pełni tej funkcji. Praca idzie wolniej.</p>}
        <label className="pole">Powierz komuś innemu<select value="" disabled={zajete || v.faza === 'po'} onChange={(e) => void rob('zarzad', { funkcja: f.id, kto: e.target.value })}><option value="">Wybierz osobę…</option>{[...z.kandydaci].filter((k) => k.id !== o?.id).sort((a, b) => b.cechy[f.cecha] - a.cechy[f.cecha]).slice(0, 40).map((k) => <option key={k.id} value={k.id}>{k.nazwa}: {Math.round(k.cechy[f.cecha])}, lojalność {k.lojalnosc}{z.funkcje.some((q) => q.osoba?.id === k.id) ? ' (w zarządzie)' : ''}</option>)}</select></label>
      </Karta>}
      <Karta tytul="Kto z kim" dodatek={<Info>Przyjaźnie i urazy rodzą się z awansów, dymisji i wspólnych spraw. Skłócony zarząd gorzej współpracuje, a obrażeni pierwsi odchodzą do konkurencji.</Info>}>
        {z.pary.length ? <ul className="pary">{[...z.pary].sort((a, b) => b.ile - a.ile).map((p) => <li key={p.a + p.b} className={p.ile > 0 ? 'plus' : 'minus'}><b>{nazwa(p.a)}</b> <span>{p.ile > 0 ? '♥' : '⚡'} {zeZnakiem(p.ile, liczba)}</span> <b>{nazwa(p.b)}</b><small>{p.powod}</small></li>)}</ul> : <p className="drobne">Przy tym stole nikt nikogo nie uwielbia i nikt nikogo nie nienawidzi. To się zmieni.</p>}
      </Karta>
      <Nastepca />
    </div></>;
}
function Nastepca() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const { nastepca: n, zadania } = v.nastepca;
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const [pewnosc, ustaw] = useState(false);
  const kandydaci = [...v.zarzad.kandydaci].sort((a, b) => b.cechy.charyzma + b.ambicja / 3 - a.cechy.charyzma - a.ambicja / 3).slice(0, 5);
  return <Karta tytul="Następca" klasa="szeroko" dodatek={<Info>Przygotowany następca przejmuje partię bez wstrząsu. Zbyt pewny siebie i niecierpliwy może poprosić o fotel wcześniej, niż planujesz.</Info>}>
    {!n ? <><p>Każdy lider kiedyś odchodzi. Wskaż osobę, która będzie się uczyć zawodu.</p><div className="kandydaci-nastepcy">{kandydaci.map((k) => <div key={k.id}><Portret o={k} kolor={ja.kolor} /><button type="button" className="lacze" onClick={() => osoba(k.id)}>{k.nazwa}</button><small>charyzma {Math.round(k.cechy.charyzma)}, ambicja {k.ambicja}, lojalność {k.lojalnosc}</small><button type="button" disabled={zajete} onClick={() => void rob('nastepca', { co: 'wybierz', id: k.id })}>Wskaż</button></div>)}</div></>
      : <div className="wizytowka"><Portret o={n} kolor={ja.kolor} duzy /><div><p><button type="button" className="lacze" onClick={() => osoba(n.id)}><b>{n.nazwa}</b></button>, {n.wiek} l.</p>
        <dl className="miarki"><dt>Przygotowanie</dt><dd><Pasek ile={n.przygotowanie} znacznik={60} opis={`Przygotowanie: ${n.przygotowanie} na 100`} /> {n.przygotowanie}</dd><dt>Ambicja</dt><dd><Pasek ile={n.ambicja} opis={`Ambicja: ${n.ambicja}`} /> {n.ambicja}</dd><dt>Lojalność</dt><dd><Pasek ile={n.lojalnosc} opis={`Lojalność: ${n.lojalnosc}`} /> {n.lojalnosc}</dd></dl>
        <div className="wybory-kart" role="group" aria-label="Zadanie następcy">{zadania.map((q) => <button key={q.id} type="button" aria-pressed={n.zadanie === q.id} disabled={zajete} onClick={() => void rob('nastepca', { co: 'zadanie', id: q.id })}><b>{q.nazwa}</b><small>{q.opis}</small></button>)}</div>
        <p className="wiersz"><button type="button" disabled={zajete} onClick={() => void rob('nastepca', { co: 'wybierz', id: null })}>Zrezygnuj z następcy</button>{pewnosc ? <button type="button" className="zly" disabled={zajete} onClick={() => { ustaw(false); void rob('nastepca', { co: 'oddaj' }); }}>Na pewno oddaj partię: {n.nazwa}</button> : <button type="button" disabled={zajete || v.faza === 'kampania'} onClick={() => ustaw(true)}>Oddaj przywództwo</button>}<span className="drobne">Po oddaniu grasz dalej tą samą partią, z nowym liderem.</span></p></div></div>}
  </Karta>;
}
