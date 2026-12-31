/** Prośba do głowy państwa o podpis albo weto. Ta sama lista jest w Pałacu Prezydenckim i w zwykłym menu, w zakładce o Trybunale. */
import { Info, Kropka, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { ETAP, ile, TYGODNIE } from '../format.ts';

const SZANSA = { dobra: ['dobrze', 'duża szansa'], niepewna: ['', 'może się udać'], slaba: ['zle', 'mała szansa'] } as const;
const ZDANIE = { podpisze: ['dobrze', 'raczej podpisze'], waha: ['', 'waha się'], odmowi: ['zle', 'raczej nie podpisze'] } as const;
export function Audiencja() {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const a = uzyjDanych('audiencje');
  if (!a) return <p aria-busy>Adiutant sprawdza kalendarz…</p>;
  if (!a.druki.length) return <p>Żadna ustawa nie zbliża się teraz do podpisu. Wróć, gdy projekt trafi do Senatu.</p>;
  return <><p className="drobne">Audiencja zajmuje dzień lidera. O każdej ustawie porozmawiasz tylko raz. <Info>Udana rozmowa zmienia nastawienie, ale decyzji nie przesądza. Budżetu i zmian konstytucji nie można tak załatwić.</Info></p>
    {a.przeszkoda && <p className="powod">{a.przeszkoda}</p>}
    <ul className="programy">{a.druki.map((d) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b>
      <small>druk {d.id}, {ETAP[d.etap]}{d.tygodni > 0 && `, jeszcze ${ile(d.tygodni, TYGODNIE)}`}. {a.tytul}: <span className={ZDANIE[d.nastawienie][0]}>{ZDANIE[d.nastawienie][1]}</span>.</small>
      {d.odbyta ? <small>Prosiliście o {d.odbyta.cel}. {d.odbyta.udana ? 'Rozmowa zrobiła wrażenie.' : 'Nie padła żadna obietnica.'}</small>
        : <ul className="wybor-miejsc">{d.cele.map((c) => <li key={c.id}><button type="button" disabled={zajete || a.przeszkoda !== null} onClick={() => void rob('audiencja', { druk: d.id, cel: c.id })}><b>{c.id === 'podpis' ? 'Poproś o podpis' : 'Poproś o weto'}</b><small className={SZANSA[c.szansa][0]}>{SZANSA[c.szansa][1]}</small><small>{c.powody.map((q) => `${q.za ? '+' : '−'} ${q.tekst}`).join(' · ')}</small></button></li>)}</ul>}</li>)}</ul></>;
}
