/** Kto dziś kieruje państwem: jedna karta na pulpicie, w parlamencie i na ekranie ustroju. */
import type { WynikGlosowaniaKrotko } from '../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Okno, uzyjGry, uzyjPartii } from './czesci.tsx';
import { dataDluga, GLOS } from './format.ts';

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
type Waga = { waga: string | null };
const Znaczek = ({ waga }: Waga) => (waga ? <span className="waga wazne">Ważne<small>{waga}</small></span> : <span className="waga">zwykłe</span>);
const GDZIE = (x: { komisja: unknown; izba: number }): string => (x.komisja ? 'komisja' : x.izba ? 'Senat' : 'Sejm');
/** Porządek posiedzenia: najpierw ważne, przy każdym głosowaniu powód. */
export function ListaGlosowan() {
  const { v } = uzyjGry();
  return <ul className="porzadek-glosowan">{[...v.posiedzenie].sort((a, b) => Number(b.wazny) - Number(a.wazny)).map((p) => <li key={p.klucz}><Znaczek waga={p.wazny ? p.waga : null} /><span><b>{p.tytul}</b><small>{p.komisja ?? GDZIE(p)}, {p.faza}</small></span></li>)}</ul>;
}
/** Przed końcem tury: co będzie głosowane i czy gracz chce przy tym być. Gra sama nigdzie nie przenosi. */
export function PytanieOGlosowania({ zamknij, idz, naSale, zostan }: { zamknij: () => void; idz: () => void; naSale: () => void; zostan: () => void }) {
  const { v, zajete } = uzyjGry();
  const wazne = v.posiedzenie.filter((p) => p.wazny).length;
  return <Okno tytul="Głosowania na tym posiedzeniu" szerokie zamknij={zamknij}><p>{wazne ? `Ważne: ${wazne} z ${v.posiedzenie.length}.` : 'Same zwykłe głosowania.'} Chcesz iść do Sejmu, czy zostawiasz to klubowi?</p>
    <ListaGlosowan />
    <p className="przyciski lewo"><button type="button" className="glowny" onClick={idz}>Idę do Sejmu</button><button type="button" onClick={naSale}>Od razu na salę</button><button type="button" disabled={zajete} onClick={zostan}>Nie idę, kończę turę</button></p>
    <p className="drobne">Gdy zostajesz, klub głosuje według ustalonego stanowiska, a wyniki zobaczysz na liście.</p></Okno>;
}
/** Głosowania, które właśnie się odbyły. Każde można obejrzeć na sali, ale nic nie włącza się samo. */
export function WynikiGlosowan({ lista, zamknij, obejrzyj }: { lista: readonly WynikGlosowaniaKrotko[]; zamknij: () => void; obejrzyj: (id: number[]) => void }) {
  const wiersz = (g: WynikGlosowaniaKrotko) => <li key={g.id}><Znaczek waga={g.waga} /><span><b>{g.sprawa}</b><small>{GDZIE(g)} · <span className={g.przyjete ? 'dobrze' : 'zle'}>{g.wybor ? (g.przyjete ? '✓ wybór dokonany' : '✕ nikt nie ma większości') : `${g.przyjete ? '✓ przyjęte' : '✕ odrzucone'}, ${g.za} : ${g.przeciw}`}</span>{g.my && ` · nasz klub: ${GLOS[g.my]}`}</small></span><button type="button" aria-label={`Obejrzyj na sali: ${g.sprawa}`} onClick={() => obejrzyj([g.id])}>Obejrzyj</button></li>;
  const [wazne, reszta] = [lista.filter((g) => g.waga), lista.filter((g) => !g.waga)];
  return <Okno tytul="Głosowania się odbyły" szerokie zamknij={zamknij}><p>Możesz zobaczyć je na sali albo od razu wrócić do gry.</p>
    {wazne.length > 0 && <ul className="porzadek-glosowan">{wazne.map(wiersz)}</ul>}
    {reszta.length > 0 && <details open={!wazne.length}><summary>Pozostałe głosowania ({reszta.length})</summary><ul className="porzadek-glosowan">{reszta.map(wiersz)}</ul></details>}
    <p className="przyciski lewo"><button type="button" className="glowny" onClick={zamknij}>Wracam do gry</button>{wazne.length > 1 && <button type="button" onClick={() => obejrzyj(wazne.map((g) => g.id))}>Obejrzyj wszystkie ważne</button>}</p></Okno>;
}
/** Co czeka na głosowanie przed końcem tygodnia. */
export function NaPosiedzeniu() {
  const { v, naSale, doSejmu } = uzyjGry();
  if (!v.posiedzenie.length) return null;
  return <Karta tytul="Głosowania na tym posiedzeniu" klasa="wydarzenie"><ListaGlosowan />
    <p className="przyciski lewo"><button type="button" className={v.naObrady ? 'glowny' : ''} onClick={() => doSejmu()}>Idź do Sejmu</button><button type="button" onClick={() => naSale()}>{v.naObrady ? 'Od razu na salę' : 'Obejrzyj obrady jako gość'}</button></p></Karta>;
}
