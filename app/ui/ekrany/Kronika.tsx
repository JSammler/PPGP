import { useState } from 'react';
import { Kropka, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga } from '../format.ts';

const RODZAJE = [['', 'Wszystko'], ['wazne', 'Najważniejsze'], ['decyzja', 'Moje decyzje'], ['partie', 'Partie'], ['wydarzenie', 'Wydarzenia'], ['spoleczenstwo', 'Społeczeństwo'], ['parlament', 'Parlament'], ['rzad', 'Rząd'], ['samorzad', 'Samorząd'], ['unia', 'Unia'], ['wybory', 'Wybory']] as const;
export function Kronika() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const [f, ustaw] = useState<string>('');
  const l = v.kronika.filter((k) => !f || (f === 'wazne' ? k.wazne : k.rodzaj === f)).reverse();
  const dni = [...new Set(l.map((k) => k.data))];
  return <><h1>Kronika</h1><div className="filtry" role="group" aria-label="Filtr">{RODZAJE.map(([id, n]) => <button type="button" key={id} aria-pressed={f === id} onClick={() => ustaw(id)}>{n}</button>)}</div>
    {!l.length && <p className="drobne">Brak wpisów tego rodzaju.</p>}
    <ol className="kronika">{dni.map((d) => <li key={d}><time dateTime={d}>{dataDluga(d)}</time><ul>{l.filter((k) => k.data === d).map((k, i) => <li key={i} className={k.wazne ? 'wazne' : ''}>{k.partia && partia(k.partia) && <Kropka kolor={partia(k.partia)!.kolor} />}{k.tekst}</li>)}</ul></li>)}</ol></>;
}
