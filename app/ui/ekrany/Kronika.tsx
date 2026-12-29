import { useState } from 'react';
import { Kropka, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { ArchiwumPartii } from './ArchiwumPartii.tsx';
import { Bilans } from './Bilans.tsx';
import { MinioneKryzysy } from './Kryzys.tsx';
import { dataDluga } from '../format.ts';

const RODZAJE = [['', 'Wszystko'], ['wazne', 'Najważniejsze'], ['decyzja', 'Moje decyzje'], ['partie', 'Partie'], ['wydarzenie', 'Wydarzenia'], ['spoleczenstwo', 'Społeczeństwo'], ['parlament', 'Parlament'], ['rzad', 'Rząd'], ['samorzad', 'Samorząd'], ['unia', 'Unia'], ['wybory', 'Wybory']] as const;
export function Kronika() {
  const { v, obejrzyjUroczystosc } = uzyjGry();
  const partia = uzyjPartii();
  const [f, ustaw] = useState<string>('');
  const [z, ustawZ] = useState('wpisy');
  const l = v.kronika.filter((k) => !f || (f === 'wazne' ? k.wazne : k.rodzaj === f)).reverse();
  const dni = [...new Set(l.map((k) => k.data))];
  const zakladki = <Zakladki lista={[['wpisy', 'Dzień po dniu'], ['bilans', 'Bilans kadencji'], ['uroczystosci', `Zaprzysiężenia (${v.uroczystosci.lista.length})`], ['partie', `Dawne partie (${v.archiwumPartii.length})`]]} wybrana={z} wybierz={ustawZ} />;
  if (z === 'partie') return <><h1>Kronika</h1>{zakladki}<ArchiwumPartii /></>;
  if (z === 'uroczystosci') return <><h1>Kronika</h1>{zakladki}{v.uroczystosci.lista.length ? <ul className="lista-uroczystosci">{[...v.uroczystosci.lista].reverse().map((u) => <li key={u.numer}><span><time dateTime={u.data}>{dataDluga(u.data)}</time><b><Kropka kolor={partia(u.partia)?.kolor ?? '#888'} />{u.rodzaj === 'glowa' ? `${u.kto} obejmuje urząd głowy państwa` : `Rząd, którym kieruje ${u.kto}`}</b></span><button type="button" onClick={() => obejrzyjUroczystosc(u.numer)}>Obejrzyj</button></li>)}</ul> : <p>Nikogo jeszcze nie zaprzysiężono w tej grze. Uroczystość otworzy się sama po powołaniu nowego rządu i po objęciu urzędu przez głowę państwa.</p>}</>;
  if (z === 'bilans') return <><h1>Kronika</h1>{zakladki}<Bilans /><MinioneKryzysy /></>;
  return <><h1>Kronika</h1>{zakladki}<div className="filtry" role="group" aria-label="Filtr">{RODZAJE.map(([id, n]) => <button type="button" key={id} aria-pressed={f === id} onClick={() => ustaw(id)}>{n}</button>)}</div>
    {!l.length && <p className="drobne">Brak wpisów tego rodzaju.</p>}
    <ol className="kronika">{dni.map((d) => <li key={d}><time dateTime={d}>{dataDluga(d)}</time><ul>{l.filter((k) => k.data === d).map((k, i) => <li key={i} className={k.wazne ? 'wazne' : ''}>{k.partia && partia(k.partia) && <Kropka kolor={partia(k.partia)!.kolor} />}{k.tekst}</li>)}</ul></li>)}</ol></>;
}
