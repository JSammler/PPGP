/** Odprawa klubu: szef klubu radzi, jak głosować, a lider przyjmuje rady albo decyduje po swojemu. */
import { Czlowiek, Info, Karta, Kropka, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { GLOS, koszt } from '../format.ts';
import { Glosy } from './Parlament.tsx';

const ZNAK_RADY = { za: '✓', przeciw: '✕', wstrzymuje: '–', wolne: '?' } as const;
export function Odprawa({ dalej }: { dalej: () => void }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const o = uzyjDanych('odprawa');
  if (!o) return <p aria-busy>Klub zbiera się w sali…</p>;
  const zmienione = o.punkty.filter((p) => p.moje !== null && !p.nasz).length;
  const waza = o.punkty.filter((p) => p.wazymy).length;
  return <div className="odprawa">
    <Karta tytul="Odprawa klubu" dodatek={<Info>Rady wynikają z programu, interesu wyborców, umów i relacji. Im lepszym negocjatorem jest szef klubu, tym celniejszy jego rachunek głosów. Zmienisz go na ekranie „Sejm i Senat”, w zakładce „Kluby i koła”.</Info>}>
      <p><Czlowiek id={o.szef.id} nazwa={o.szef.nazwa} partia={v.gracz} /> prowadzi odprawę przed głosowaniami. {o.punkty.length === 1 ? 'Dziś jest jedna sprawa.' : `Spraw na dziś: ${o.punkty.length}.`} {waza ? <b>{waza === 1 ? 'W jednej z nich o wyniku decydują wasze głosy.' : `W ${waza} sprawach o wyniku decydują wasze głosy.`}</b> : 'W żadnej wasze głosy nie przesądzą o wyniku.'}</p>
      <p className="przyciski lewo"><button type="button" className="glowny" disabled={zajete} onClick={() => { if (zmienione) void rob('przyjmijRady').then(dalej); else dalej(); }}>Głosujemy według rad i idziemy na salę</button>{zmienione > 0 && <button type="button" onClick={dalej}>Idziemy na salę z moimi decyzjami ({zmienione})</button>}</p>
    </Karta>
    <ul className="rady">{o.punkty.map((p) => <li key={p.klucz} className={p.wazymy ? 'wazne' : ''}>
      <header><h3>{p.tytul}</h3><span className="termin">{p.komisjaNazwa ?? (p.izba ? 'Senat' : 'Sejm')} · {p.faza} · <Kropka kolor={partia(p.kto ?? '')?.kolor ?? '#888'} />{partia(p.kto ?? '')?.skrot ?? 'rząd'}</span></header>
      {p.opis && <p>{p.opis} {p.koszt !== null && <span className="drobne">{koszt(p.koszt)}</span>}</p>}
      <p className={`rada ${p.rada}`}><b aria-hidden>{ZNAK_RADY[p.rada]}</b><q>{p.zdanie}</q></p>
      <Glosy nazwa={`Rachunek głosów, ${p.tytul}`} g={p.prognoza} />
      <p className={p.wazymy ? 'wyroznione' : 'drobne'}>{p.rachunek}</p>
      <ul className="bez-numerow">{p.powody.slice(0, 3).map((x) => <li key={x.tekst}>{x.za ? '+' : '−'} {x.tekst}</li>)}
        {p.zyskuja.length > 0 && <li>Zyskują: {p.zyskuja.join(', ').toLocaleLowerCase('pl')}</li>}{p.traca.length > 0 && <li>Tracą: {p.traca.join(', ').toLocaleLowerCase('pl')}</li>}
        {p.frakcje.length > 0 && <li>Niezadowolone frakcje: {p.frakcje.join(', ')}</li>}{p.ostrzezenia.map((x) => <li key={x} className="uwaga">! {x}</li>)}</ul>
      {p.nasz ? <p className="drobne">To nasz projekt, więc klub głosuje za.</p> : <div className="wiersz" role="group" aria-label={`Decyzja: ${p.tytul}`}>{([[null, `Zgoda na radę (${GLOS[p.rada]})`], ['za', 'Za'], ['przeciw', 'Przeciw'], ['wstrzymuje', 'Wstrzymać się'], ['wolne', 'Każdy po swojemu']] as const).map(([g, n]) => <button key={n} type="button" aria-pressed={p.moje === g} disabled={zajete} onClick={() => void rob('stanowiskoSali', { klucz: p.stanowiskoKlucz, glos: g })}>{n}</button>)}</div>}
    </li>)}</ul>
  </div>;
}
