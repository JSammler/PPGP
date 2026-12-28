/** Rywale: liderzy innych partii i ich plany. Widać ślady, a po rozpracowaniu całość. */
import { Info, Karta, Pasek, uzyjGry, uzyjPartii, Znak } from '../czesci.tsx';
import { Portret } from '../Sceny.tsx';
import { dataDluga, ile, procent, TYGODNIE } from '../format.ts';

export function Rywale() {
  const { v, rob, zajete, idz } = uzyjGry();
  const partia = uzyjPartii();
  const l = v.rywale.map((r) => ({ r, p: partia(r.partia)! })).filter((x) => x.p).sort((a, b) => Number(!!b.r.plan) - Number(!!a.r.plan) || b.p.sondaz - a.p.sondaz);
  return <><h1>Plany rywali</h1><p className="wstep">Każdy lider coś knuje. Najpierw widać tylko ślady: dziwne podróże, nowe twarze, nerwowe telefony. Rozpracowanie kosztuje czas sztabu, ale tylko odkryty plan można skontrować, zanim się powiedzie.</p>
    <ul className="rywale">{l.map(({ r, p }) => <li key={r.partia} className={r.plan ? 'odkryty' : ''} style={{ ['--p' as string]: p.kolor }}>
      <Portret o={{ nazwa: p.lider, plec: p.plecLidera, wiek: p.wiekLidera }} kolor={p.kolor} duzy />
      <div><header><Znak p={p} /><h2>{p.lider}</h2><small>{p.nazwa}, {procent(p.sondaz)}</small></header>
        {r.plan ? <><p><b>{r.plan.nazwa}.</b> {r.plan.opis}{r.plan.cel && partia(r.plan.cel) ? ` Cel: ${r.plan.cel === v.gracz ? 'my' : partia(r.plan.cel)!.nazwa}.` : ''}</p><p><Pasek ile={r.plan.postep} kolor={p.kolor} opis={`Postęp planu: ${r.plan.postep}%`} /> <small>gotowe w {r.plan.postep}%, zostało {ile(Math.max(0, r.plan.tygodni), TYGODNIE)}</small></p>{r.plan.skontrowany ? <p className="dobrze">✓ Nasz sztab już pracuje nad kontrą.</p> : <button type="button" className="glowny" disabled={zajete} onClick={() => void rob('rywal', { partia: r.partia, co: 'skontruj' })}>Skontruj</button>}</>
          : r.slad ? <><p className="slad">{r.slad}</p><button type="button" disabled={zajete} onClick={() => void rob('rywal', { partia: r.partia, co: 'rozpracuj' })}>Rozpracuj plan</button></> : <p className="drobne">Na razie nic nie widać. Albo nic nie ma, albo dobrze to ukrywają.</p>}
        {r.przeszly.length > 0 && <p className="drobne">Wcześniej: {r.przeszly.map((q) => `${q.nazwa.toLowerCase()} (${q.udany ? 'udało się' : 'klapa'}, ${dataDluga(q.data)})`).join('; ')}.</p>}</div>
    </li>)}</ul>
    <Karta tytul="Wolisz rozmawiać?" dodatek={<Info>Dobre relacje nie zatrzymują planów, ale zmniejszają szansę, że celem będziesz Ty.</Info>}><p>Umowy, wspólne listy i gesty wobec innych partii znajdziesz obok.</p><button type="button" onClick={() => idz('partie')}>Partie i rozmowy</button></Karta></>;
}
