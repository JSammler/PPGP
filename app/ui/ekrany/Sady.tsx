import { Audiencja } from './Audiencja.tsx';
import { useState } from 'react';
import type { WidokSadow } from '../../../engine/src/index.ts';
import { Info, Karta, Kropka, Liczba, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { dataDluga, dataKrotka, ETAP, ile, liczba, odmien, TYGODNIE, zl } from '../format.ts';

type Sedzia = WidokSadow['sedziowie'][number];
type Wyrok = WidokSadow['wyroki'][number];
type Sprawa = WidokSadow['sady']['archiwum'][number];
const WYNIK = { zgodna: ['✓', 'zgodna z Konstytucją', 'dobrze'], czesciowo: ['±', 'częściowo niezgodna', 'uwaga'], niezgodna: ['✕', 'niezgodna z Konstytucją', 'zle'] } as const;
const inicjaly = (n: string): string => n.split(' ').map((x) => x[0]).join('');
const RODZAJ = { wyborcza: 'tryb wyborczy', dobra: 'dobra osobiste', karna: 'proces karny', finanse: 'finanse partii', administracyjna: 'spór z nadzorem', protest: 'ważność wyborów' } as const;

/** Stół sędziowski: prezes pośrodku, reszta według stażu. Kolor obwódki wskazuje partię, która zgłosiła kandydaturę. */
function Stol({ sedziowie, wakaty, wyrok }: { sedziowie: readonly Sedzia[]; wakaty: number; wyrok?: Wyrok | undefined }) {
  const partia = uzyjPartii();
  const prezes = sedziowie.find((x) => x.prezes);
  const reszta = sedziowie.filter((x) => !x.prezes);
  const srodek = Math.ceil(reszta.length / 2);
  const kolej = prezes ? [...reszta.slice(0, srodek), prezes, ...reszta.slice(srodek)] : reszta;
  const n = kolej.length + wakaty;
  const miejsce = (i: number): { x: number; y: number } => { const t = n > 1 ? i / (n - 1) : 0.5; const [x, y] = [32 + 656 * t, 2 * t - 1]; return { x, y: 44 + 150 * y * y }; };
  const glos = (id: string): boolean | undefined => wyrok?.glosy.find((g) => g.id === id)?.zgodna;
  return <svg className="stol-tk" viewBox="0 0 720 250" role="img" aria-label={wyrok ? `Głosy sędziów w sprawie ${wyrok.nazwa}` : `Skład: ${kolej.length} sędziów, wolnych miejsc ${wakaty}`}>
    <path d="M 60 232 Q 360 -62 660 232" className="blat" />
    {kolej.map((x, i) => { const { x: cx, y: cy } = miejsce(i); const g = glos(x.id); const r = x.prezes ? 24 : 20; return <g key={x.id} opacity={wyrok && g === undefined ? 0.35 : x.czeka ? 0.5 : 1}><title>{`${x.nazwa}, zgłoszenie: ${partia(x.kto)?.nazwa ?? x.kto}${x.prezes ? ', prezes' : ''}${x.czeka ? ', czeka na ślubowanie' : ''}${g === undefined ? '' : g ? ': zgodna' : ': niezgodna'}`}</title>
      <circle cx={cx} cy={cy} r={r} className="toga" style={{ stroke: partia(x.kto)?.kolor ?? '#888' }} /><text x={cx} y={cy + 5} textAnchor="middle">{inicjaly(x.nazwa)}</text>
      {g !== undefined && <><circle cx={cx + 16} cy={cy - 16} r={9} className={g ? 'glos za' : 'glos przeciw'} /><text x={cx + 16} y={cy - 12} textAnchor="middle" className="znak">{g ? '✓' : '✕'}</text></>}
      {x.prezes && <text x={cx} y={cy + 42} textAnchor="middle" className="funkcja">prezes</text>}</g>; })}
    {Array.from({ length: wakaty }, (_, i) => { const { x, y } = miejsce(kolej.length + i); return <g key={i}><circle cx={x} cy={y} r={20} className="wolne" /><text x={x} y={y + 5} textAnchor="middle">?</text></g>; })}
    {wyrok && <text x={360} y={196} textAnchor="middle" className="wynik">{wyrok.glosy.filter((g) => g.zgodna).length} za zgodnością, {wyrok.glosy.filter((g) => !g.zgodna).length} przeciw</text>}
  </svg>;
}
/** Trwa zgłaszanie kandydatów: kandydata może mieć i koalicja, i opozycja. */
function Kandydaci() {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const k = uzyjDanych('kandydatTK');
  if (!k) return null;
  return <div className="pudlo"><p><b>Wolne miejsce w Trybunale.</b> Głosowanie za {ile(Math.max(1, k.tygodni), TYGODNIE)}. {k.kandydaci.length ? <>Zgłoszenia: {k.kandydaci.map((x) => <span key={x.kto} className="etykieta"><Kropka kolor={partia(x.kto)?.kolor ?? '#888'} />{partia(x.kto)?.skrot}: {x.profil.toLocaleLowerCase('pl')}</span>)}</> : 'Nikt nie zgłosił jeszcze kandydata.'}</p>
    {k.przeszkoda ? <p className="drobne">{k.przeszkoda}</p> : <div className="opcje">{k.profile.map((p) => <button key={p.id} type="button" disabled={zajete} onClick={() => void rob('zglosTK', { profil: p.id })}><b>Zgłoś: {p.nazwa.toLocaleLowerCase('pl')}</b><span>{p.opis}</span></button>)}</div>}</div>;
}
function Trybunal({ d }: { d: WidokSadow }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [wybrany, ustaw] = useState<number | null>(null);
  const wyrok = d.wyroki.find((x) => x.id === wybrany);
  const licz = new Map<string, number>();
  for (const x of d.sedziowie) licz.set(x.kto, (licz.get(x.kto) ?? 0) + 1);
  const kto = (id: string): string => (id === 'glowa' ? 'prezydent' : partia(id)?.skrot ?? id);
  return <>
    <Karta tytul={wyrok ? `Wyrok: ${wyrok.nazwa}` : 'Skład'} dodatek={wyrok ? <button type="button" className="cichy" onClick={() => ustaw(null)}>Wróć do składu</button> : <Info>Sędziów wybiera Sejm na dziewięć lat. Niezależni sędziowie patrzą głównie na ustawę, a bliscy partiom także na to, co o ustawie sądzi partia, która ich zgłosiła. Wzór jest taki sam dla wszystkich.</Info>}>
      <Stol sedziowie={d.sedziowie} wakaty={d.wakaty} wyrok={wyrok} />
      {!wyrok && <Kandydaci />}
      <p className="legenda">{[...licz].sort((a, b) => b[1] - a[1]).map(([p, n]) => <span key={p}><Kropka kolor={partia(p)?.kolor ?? '#888'} />{partia(p)?.skrot ?? p}: {n}</span>)}</p>
      <details><summary>Lista sędziów</summary><div className="przewijana"><table><thead><tr><th scope="col">Sędzia</th><th scope="col">Zgłoszenie</th><th scope="col">Kadencja</th><th scope="col">Opinia prawników</th><th scope="col">Uwagi</th></tr></thead><tbody>{d.sedziowie.map((x) => <tr key={x.id}><th scope="row">{x.nazwa}{x.prezes ? ' (prezes)' : ''}</th><td><Kropka kolor={partia(x.kto)?.kolor ?? '#888'} />{partia(x.kto)?.skrot}</td><td>{dataKrotka(x.od)} {x.od.slice(0, 4)} – {dataKrotka(x.do)} {x.do.slice(0, 4)}</td><td>{x.opinia}</td><td className="drobne">{x.spor ?? ''}</td></tr>)}</tbody></table></div></details>
    </Karta>
    <div className="dwie">
      <Karta tytul="Czekają na wyrok">{d.sprawy.length ? <ul className="programy">{d.sprawy.map((x) => <li key={x.id}><b>{x.nazwa}</b><small>{x.tryb === 'skarga' ? `skarga: ${kto(x.kto)}` : 'pytanie prezydenta przed podpisem'} · {x.czeka ? 'brakuje sędziów do pełnego składu' : x.tygodni ? `ok. ${x.tygodni} tyg.` : 'lada dzień'}</small></li>)}</ul> : <p>Żadna ustawa nie czeka na wyrok.</p>}
        {d.odroczone.length > 0 && <><h3>Przepisy tracą moc</h3><ul className="programy">{d.odroczone.map((x) => <li key={x.program}><b>{x.nazwa}</b><small>za {ile(x.tygodni, TYGODNIE)}</small></li>)}</ul></>}
      </Karta>
      <Karta tytul="Wyroki">{d.wyroki.length ? <ul className="programy">{d.wyroki.slice(0, 12).map((x) => { const [z, t, k] = WYNIK[x.wynik]; return <li key={x.id}><button type="button" className="lacze" onClick={() => ustaw(x.id)}>{x.nazwa}</button><small><span className={k}>{z} {t}</span> · {dataKrotka(x.data)} {x.data.slice(0, 4)}{x.ogloszony ? '' : ' · rząd nie ogłosił wyroku'}</small></li>; })}</ul> : <p>Pierwsze wyroki pojawią się, gdy prezydent lub posłowie skierują tu ustawę.</p>}</Karta>
    </div>
    <div className="dwie">
      <Karta tytul="Audiencja u prezydenta"><Audiencja /></Karta>
      <Karta tytul="Zanim prezydent podpisze" dodatek={<Info>Prezydent sam decyduje: podpis, weto albo pytanie do Trybunału. Prośba kosztuje dzień lidera i pomaga tym bardziej, im lepsze są Wasze relacje z jego obozem. Budżetu zawetować nie może.</Info>}>{d.pytania.length ? <ul className="programy">{d.pytania.map((x) => <li key={x.druk}><b>{x.nazwa}</b><small>{ETAP[x.etap]} · wątpliwości prawników: {x.watpliwosci}</small>{x.poproszono ? <small>Prośba złożona.</small> : <button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('prosbaTK', { druk: x.druk })}>Poproś o pytanie do Trybunału</button>}</li>)}</ul> : <p>Żadna ustawa nie jest tak blisko podpisu.</p>}</Karta>
      <Karta tytul="Zaskarż ustawę" dodatek={<Info>Wniosek podpisuje 50 posłów albo 30 senatorów. Liczymy Wasz klub i kluby, którym ustawa wyraźnie się nie podoba.</Info>}>{d.skargi.length ? <ul className="programy">{d.skargi.slice(0, 10).map((x) => <li key={x.program}><b>{x.nazwa}</b><small>wątpliwości prawników: {x.watpliwosci} · podpisy: {x.pierwsza} posłów, {x.druga} senatorów</small>{x.przeszkoda ? <small className="powod">{x.przeszkoda}</small> : <button type="button" disabled={zajete} onClick={() => void rob('skargaTK', { program: x.program })}>Złóż wniosek</button>}</li>)}</ul> : <p>Rząd nie wprowadził jeszcze żadnego programu.</p>}</Karta>
    </div></>;
}
function Lista({ lista }: { lista: readonly (Sprawa & { tygodni?: number })[] }) {
  const partia = uzyjPartii();
  return <ul className="programy">{lista.map((x) => { const p = x.pozwany ?? x.powod; return <li key={x.id}><b>{p && <Kropka kolor={partia(p)?.kolor ?? '#888'} />}{x.tytul}</b><small>{RODZAJ[x.rodzaj]} · {x.sad}{x.instancja === 2 && x.rodzaj !== 'finanse' ? ', druga instancja' : ''}{x.stan === 'toczy' ? ` · ${x.tygodni ? `za ok. ${x.tygodni} tyg.` : 'lada dzień'}` : ''}</small>
    <details><summary>Przebieg</summary><p>{x.opis}</p><ol className="historia-rozmow">{x.historia.map((h, i) => <li key={i}><b>{dataKrotka(h.data)}</b> {h.tekst}</li>)}</ol></details></li>; })}</ul>;
}
function Procesy({ d }: { d: WidokSadow }) {
  const { v, rob, zajete } = uzyjGry();
  const moje = d.sady.sprawy.filter((x) => x.moja);
  const inne = d.sady.sprawy.filter((x) => !x.moja);
  const u = d.finanse.uchybienia;
  return <>
    <div className="dwie"><Karta tytul="Nasze sprawy">{moje.length ? <Lista lista={moje} /> : <p>Nikt nas nie pozwał i my nikogo nie pozywamy.</p>}</Karta>
      <Karta tytul="Porządek w finansach" dodatek={<Info>Co roku we wrześniu Państwowa Komisja Wyborcza ocenia sprawozdania. Odrzucenie oznacza utratę subwencji na trzy lata, chyba że Sąd Najwyższy uwzględni skargę.</Info>}><p>Nieporządek w dokumentach: {u} na 100 <Pasek ile={u} znacznik={40} opis={`Nieporządek: ${u} na 100`} /></p><p>{u < 15 ? 'Sprawozdanie powinno przejść bez uwag.' : u < 40 ? 'Są błędy, które ktoś może wytknąć.' : 'Odrzucenie sprawozdania jest realne.'}</p>
        {d.finanse.bezSubwencji && <p className="powod">Bez subwencji do {dataDluga(d.finanse.bezSubwencji)}.</p>}
        <button type="button" disabled={zajete || u < 3 || v.moja.kasa < d.finanse.audyt} onClick={() => void rob('audyt')}>Zleć audyt ({zl(d.finanse.audyt)})</button></Karta></div>
    <Karta tytul="Inne sprawy w toku">{inne.length ? <Lista lista={inne} /> : <p>W sądach nie toczy się nic, co interesuje politykę.</p>}</Karta>
    <Karta tytul="Zakończone">{d.sady.archiwum.length ? <Lista lista={d.sady.archiwum.slice(0, 20)} /> : <p>Archiwum jest jeszcze puste.</p>}</Karta></>;
}
export function Sady() {
  const d = uzyjDanych('sady');
  const [z, ustaw] = useState('trybunal');
  if (!d) return <Stan tytul="Trybunał i sądy" />;
  const moje = d.sady.sprawy.filter((x) => x.moja).length;
  return <><h1>Trybunał i sądy</h1>
    <dl className="liczby">
      <Liczba nazwa="Sędziowie Trybunału" wartosc={`${d.sedziowie.length} z ${d.liczba}`} zmiana={`orzeka ${d.orzeka}, pełny skład ${d.pelny}`} zla={d.orzeka < d.pelny} info="Bez pełnego składu nie da się rozstrzygnąć pytań prezydenta. Takie ustawy czekają." />
      <Liczba nazwa="Z nadania koalicji" wartosc={d.sedziowie.filter((x) => x.rzadowy).length} zmiana={d.wiekszosc === 'kwalifikowana' ? 'wybór większością 2/3' : 'wybór bezwzględną większością'} />
      <Liczba nazwa="Ustawy w Trybunale" wartosc={d.sprawy.length} />
      <Liczba nazwa="Procesy" wartosc={d.sady.sprawy.length} zmiana={moje ? `${liczba(moje)} ${odmien(moje, ['nasza', 'nasze', 'naszych'])}` : 'żadna nasza'} />
    </dl>
    <Zakladki lista={[['trybunal', 'Trybunał Konstytucyjny'], ['sady', 'Sądy']]} wybrana={z} wybierz={ustaw} />
    {z === 'trybunal' ? <Trybunal d={d} /> : <Procesy d={d} />}</>;
}
