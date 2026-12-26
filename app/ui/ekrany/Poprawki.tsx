/** Poprawki w komisji: co leży na stole, kto poprze i co można jeszcze zgłosić. */
import { useState } from 'react';
import { Kropka, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { GLOS } from '../format.ts';
import { Glosy } from './Parlament.tsx';
import { Ptaszek } from './Dyplomacja.tsx';

const STAN = { zgloszona: '', przyjeta: '✓ przyjęta', odrzucona: '✕ odrzucona' } as const;
export function Poprawki({ druk }: { druk: number }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [wzor, ustaw] = useState('');
  const d = uzyjDanych('poprawki', { druk });
  if (!d) return <p aria-busy>Komisja liczy głosy…</p>;
  const m = d.mozliwe.find((x) => x.id === wzor);
  return <div className="poprawki">
    {d.zgloszone.length > 0 ? <ul className="programy">{d.zgloszone.map((x) => <li key={x.nr}><b><Kropka kolor={partia(x.kto)?.kolor ?? '#888'} />{x.nazwa} <small>{partia(x.kto)?.skrot} {STAN[x.stan]}{x.wynik && ` (${x.wynik.za} za, ${x.wynik.przeciw} przeciw)`}</small></b><p>{x.opis}</p>
      {x.prognoza && <Glosy nazwa={`Prognoza poprawki ${x.nazwa}`} g={x.prognoza} />}
      {x.nasza && x.kluby.length > 0 && <ul className="kluby">{x.kluby.map((k) => <li key={k.partia}><b><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.skrot}</b><span className={`glos ${k.glos}`}>{GLOS[k.glos]}{k.zgoda ? ' (umowa)' : ''}</span><span className="drobne">{k.powod}</span>
        {k.rozmowa && <span className="wiersz"><button type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('targujPoprawke', { druk, nr: x.nr, klub: k.partia, sposob: 'rozmowa' })}>Przekonaj</button>{k.autor && <button type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('targujPoprawke', { druk, nr: x.nr, klub: k.partia, sposob: 'glosy' })}>Nasze głosy za całą ustawą w zamian</button>}</span>}</li>)}</ul>}</li>)}</ul> : <p className="drobne">Nikt nie zgłosił jeszcze poprawek.</p>}
    {d.zamknieta ? <p className="drobne">{d.zamknieta}</p> : <><div className="wiersz"><label>Nasza poprawka <select value={wzor} onChange={(e) => ustaw(e.target.value)}><option value="" disabled>Wybierz…</option>{d.mozliwe.map((x) => <option key={x.id} value={x.id} disabled={x.przeszkoda !== null}>{x.nazwa}{x.przeszkoda ? '' : ` (${x.za} z ${x.potrzeba} głosów)`}</option>)}</select></label><button type="button" disabled={zajete || !m || m.przeszkoda !== null} onClick={() => { void rob('zglosPoprawke', { druk, wzor }).then((o) => { if (o.ok) ustaw(''); }); }}>Zgłoś w komisji</button></div>
      {m && <p className="drobne">{m.opis} {m.laczy > 0.3 ? 'Zjedna przeciwników ustawy. ' : m.laczy < 0 ? 'Odstraszy przeciwników ustawy. ' : ''}{m.drazni > 0.3 ? 'Zwolennicy będą niezadowoleni. ' : ''}{m.prawo > 0.02 ? 'Zwiększa ryzyko w Trybunale.' : m.prawo < -0.02 ? 'Zmniejsza ryzyko w Trybunale.' : ''}</p>}
      {d.mozliwe.every((x) => x.przeszkoda) && d.mozliwe[0] && <p className="powod">{d.mozliwe[0].przeszkoda}</p>}</>}
    <Ptaszek co="poprawki" tak={d.automat} opis="Klub sam zgłasza poprawki, gdy ja tego nie zrobię" />
  </div>;
}
