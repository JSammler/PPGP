/** Kto dziś kieruje państwem: jedna karta na pulpicie, w parlamencie i na ekranie ustroju. */
import { Czlowiek, Info, Karta, Kropka, uzyjGry, uzyjPartii } from './czesci.tsx';
import { dataDluga } from './format.ts';

export function KtoRzadzi() {
  const { v, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const { glowa: g, szef, marszalkowie, kancelaria, ustepuje } = v.panstwo;
  return <Karta tytul="Kto jest kim" dodatek={<Info>Prezydent podpisuje ustawy albo je wetuje, wskazuje kandydata na premiera i może skrócić kadencję. Ustawy budżetowej nie może zawetować. Wszystkie osoby są fikcyjne.</Info>}>
    <div className="glowa-panstwa"><span className="portret" style={{ borderColor: partia(g.partia)?.kolor ?? '#888' }} aria-hidden>★</span><div><small>{g.tytul}</small><button type="button" className="lacze" onClick={() => osoba(g.id)}><b>{g.nazwa}</b></button><small><Kropka kolor={partia(g.partia)?.kolor ?? '#888'} />{partia(g.partia)?.nazwa} · {g.od ? `od ${dataDluga(g.od)} ` : ''}do {dataDluga(g.do)}</small></div></div>
    <p className="drobne">{g.swoj ? 'Prezydent i rząd są z jednego obozu, więc weta będą rzadkie.' : 'Prezydent nie jest z obozu rządzącego. Ustawy rządu mogą trafić na weto albo do Trybunału.'}</p>
    <table><tbody><tr><th scope="row">szef rządu{ustepuje ? ' (rząd ustępuje)' : ''}</th><td>{szef ? <Czlowiek {...szef} /> : 'brak'}</td></tr>{marszalkowie.map((m) => <tr key={m.izba}><th scope="row">{m.izba}</th><td>{m.osoba ? <Czlowiek {...m.osoba} /> : 'stanowisko puste'}</td></tr>)}</tbody></table>
    <details><summary>Kancelaria Prezydenta ({kancelaria.length})</summary><table><tbody>{kancelaria.map((k) => <tr key={k.id}><th scope="row">{k.stanowisko}</th><td><button type="button" className="lacze" onClick={() => osoba(k.id)}>{k.nazwa}</button></td></tr>)}</tbody></table></details>
  </Karta>;
}
/** Co czeka na głosowanie przed końcem tygodnia. */
export function NaPosiedzeniu() {
  const { v, naSale } = uzyjGry();
  if (!v.posiedzenie.length) return null;
  return <Karta tytul="Głosowania na tym posiedzeniu" klasa="wydarzenie" dodatek={<button type="button" className={v.naObrady ? 'glowny' : ''} onClick={() => naSale()}>{v.naObrady ? 'Wejdź na salę obrad' : 'Obejrzyj obrady jako gość'}</button>}>
    <ul className="zadania">{v.posiedzenie.map((p) => <li key={p.klucz} className={p.wazny ? 'pilne' : ''}>{p.wazny && <span aria-label="Ważne">!</span>}{p.tytul} <span className="drobne">{p.komisja ?? (p.izba ? 'Senat' : 'Sejm')}, {p.faza}</span></li>)}</ul></Karta>;
}
