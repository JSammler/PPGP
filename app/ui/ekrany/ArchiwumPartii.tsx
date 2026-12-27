import { Karta, Kropka, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, dziesiate } from '../format.ts';

/** Partie, których już nie ma. */
export function ArchiwumPartii() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  if (!v.archiwumPartii.length) return <p>Na razie nikt nie zniknął ze sceny. Partie, które się rozwiążą, połączą albo upadną, trafią tutaj.</p>;
  return <div className="dwie">{v.archiwumPartii.map((x) => { const p = partia(x.id); return <Karta key={x.id} klasa="nekrolog" tytul={<><Kropka kolor={p?.kolor ?? '#888'} />{p?.nazwa ?? x.id}</>} dodatek={<span className="drobne">{x.od && x.do ? `${x.od.slice(0, 4)}–${x.do.slice(0, 4)}` : ''}</span>}>
    <p>Koniec: {x.powod}{x.do ? `, ${dataDluga(x.do)}` : ''}.</p>
    {x.szczyt > 0 && <p>Najwyżej: <b>{dziesiate(x.szczyt)}%</b> ({dataDluga(x.dataSzczytu)}).{p ? ` Ostatnia osoba na czele: ${p.lider}.` : ''}</p>}
    {x.wpisy.length > 0 && <ul className="wiesci stale">{x.wpisy.map((k, i) => <li key={i}><time>{`${k.data.slice(5, 7)}.${k.data.slice(0, 4)}`}</time><span>{k.tekst}</span></li>)}</ul>}</Karta>; })}</div>;
}
