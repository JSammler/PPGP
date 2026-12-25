import { useMemo, useState } from 'react';
import type { Glos, WidokParlamentu } from '../../../engine/src/index.ts';
import { Czlowiek, Info, Karta, Kropka, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { dataDluga, dziesiate, ETAP, GLOS, ile, koszt, MANDATY, TYGODNIE } from '../format.ts';
import { Sala } from '../wykresy.tsx';

type Druk = WidokParlamentu['druki'][number];
type Glosowanie = Druk['glosowania'][number];

export function Glosy({ g, nazwa }: { g: { za: number; przeciw: number; wstrzymuje: number; potrzeba: number }; nazwa: string }) {
  const razem = Math.max(1, g.za + g.przeciw + g.wstrzymuje);
  return <div className="glosy" role="img" aria-label={`${nazwa}: ${g.za} za, ${g.przeciw} przeciw, ${g.wstrzymuje} wstrzymuje się, potrzeba ${g.potrzeba}`}>
    <span className="tor"><i className="za" style={{ width: `${(100 * g.za) / razem}%` }} /><i className="wstrzymuje" style={{ width: `${(100 * g.wstrzymuje) / razem}%` }} /><i className="przeciw" style={{ width: `${(100 * g.przeciw) / razem}%` }} /><b style={{ left: `${Math.min(100, (100 * g.potrzeba) / razem)}%` }} /></span>
    <small><b className={g.za >= g.potrzeba ? 'dobrze' : 'zle'}>{g.za} za</b>, {g.wstrzymuje} wstrzyma się, {g.przeciw} przeciw. Potrzeba {g.potrzeba}.</small></div>;
}
function WynikGlosowania({ g }: { g: Glosowanie }) {
  const partia = uzyjPartii();
  return <details className="glosowanie"><summary>{g.sprawa}: <b className={g.przyjete ? 'dobrze' : 'zle'}>{g.przyjete ? 'przyjęte' : 'odrzucone'}</b> <span className="drobne">{g.za} za, {g.przeciw} przeciw, {g.wstrzymalo} wstrzymało się ({g.wymog}: potrzeba {g.potrzeba})</span></summary>
    <div className="przewijana"><table><thead><tr><th scope="col">Klub</th><th scope="col">Stanowisko</th><th className="l" scope="col">Za</th><th className="l" scope="col">Przeciw</th><th className="l" scope="col">Wstrz.</th><th className="l" scope="col">Nieob.</th></tr></thead>
      <tbody>{Object.entries(g.kluby).sort((a, b) => b[1].za + b[1].przeciw + b[1].wstrzymalo - a[1].za - a[1].przeciw - a[1].wstrzymalo).map(([id, k]) => <tr key={id}><th scope="row"><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.skrot ?? id}</th><td>{GLOS[k.stanowisko]}</td><td className="l">{k.za}</td><td className="l">{k.przeciw}</td><td className="l">{k.wstrzymalo}</td><td className="l">{k.nieobecni}</td></tr>)}</tbody></table></div>
    {g.wylamani.length > 0 && <p className="drobne">Wbrew klubowi: {g.wylamani.join(', ')}{g.wylamani.length >= 12 ? ' i inni' : ''}.</p>}</details>;
}
const SPOSOBY = [['rozmowa', 'Przekonaj'], ['przysluga', 'Przysługa za przysługę'], ['lagodniej', 'Złagodź projekt']] as const;

function Projekt({ d }: { d: Druk }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const program = d.rodzaj === 'program' || d.rodzaj === 'uchylenie' ? sl.programy.find((p) => p.id === d.tresc[0]) : undefined;
  const moj = d.stanowiska.find((x) => x.partia === v.gracz);
  const glosujemy = ['podpisy', 'komisja', 'czytanie', 'druga', 'ponownie', 'weto'].includes(d.etap);
  return <Karta poziom={3} tytul={<><span className="nr">Druk {d.id}</span> {d.nazwa}</>} klasa={d.moj ? 'wydarzenie' : ''} dodatek={<span className="termin">{ETAP[d.etap]}{d.tygodni > 0 ? `, jeszcze ${ile(d.tygodni, TYGODNIE)}` : ''}</span>}>
    <p className="drobne"><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.tryb} · {d.komisja.nazwa}{d.komisja.partia ? ` (przewodniczy ${partia(d.komisja.partia)?.skrot})` : ''}{d.skala < 1 ? ' · wersja złagodzona' : ''}</p>
    {program && <p>{program.opis} <span className="drobne">{d.rodzaj === 'program' ? koszt(program.kosztMld) : 'Ustawa przestanie działać.'}</span></p>}
    {d.rodzaj !== 'program' && d.rodzaj !== 'uchylenie' && <ul className="punkty">{d.tresc.map((t) => { const z = sl.ustroj.find((x) => x.id === t)!; return <li key={t}><b>{z.nazwa}.</b> {z.opis}</li>; })}</ul>}
    {d.prognoza && glosujemy && <Glosy nazwa={`Prognoza, ${d.nazwa}`} g={d.prognoza} />}
    <details><summary>Jak głosują kluby i dlaczego</summary>
      <ul className="kluby">{d.stanowiska.map((x) => <li key={x.partia}><b><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot} <small>{x.ile}</small></b><span className={`glos ${x.glos}`}>{GLOS[x.glos]}{x.umowa ? ' (umowa)' : x.niepewny ? ' (waha się)' : ''}</span>
        <span className="drobne">{x.powody.map((p) => `${p.za ? '+' : '−'} ${p.tekst}`).join(' · ') || 'Brak wyraźnego zdania'}</span>
        {x.partia !== v.gracz && x.glos !== 'za' && !d.rozmowy.includes(x.partia) && glosujemy && <span className="wiersz">{SPOSOBY.filter(([s]) => s !== 'lagodniej' || (d.moj && d.rodzaj === 'program' && d.skala === 1)).map(([s, n]) => <button key={s} type="button" className="maly" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('przekonaj', { druk: d.id, klub: x.partia, sposob: s })}>{n}</button>)}</span>}</li>)}</ul>
      <p className="drobne">Każda rozmowa zajmuje dzień lidera. Z jednym klubem można rozmawiać o projekcie tylko raz.</p></details>
    {d.glosowania.length > 0 && <div>{d.glosowania.map((g) => <WynikGlosowania key={g.id} g={g} />)}</div>}
    <div className="wiersz odstep">
      {moj && glosujemy && !d.moj && <label>Nasz klub <select value={d.moje ?? ''} disabled={zajete} onChange={(e) => void rob('stanowisko', { druk: d.id, glos: (e.target.value || null) as Glos | 'wolne' | null })}><option value="">według linii{d.moje ? '' : ` (${GLOS[moj.glos]})`}</option>{(['za', 'przeciw', 'wstrzymuje', 'wolne'] as const).map((g) => <option key={g} value={g}>{GLOS[g]}</option>)}</select></label>}
      {d.tempo && <><button type="button" disabled={zajete} onClick={() => void rob('tempo', { druk: d.id, szybciej: true })}>Przyspiesz prace</button><button type="button" disabled={zajete} onClick={() => void rob('tempo', { druk: d.id, szybciej: false })}>Do zamrażarki</button></>}
      {d.moj && ['podpisy', 'komisja'].includes(d.etap) && <button type="button" className="zly" disabled={zajete} onClick={() => void rob('wycofaj', { druk: d.id })}>Wycofaj projekt</button>}
    </div>
  </Karta>;
}

function NowyProjekt() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [rodzaj, ustawRodzaj] = useState<'program' | 'uchylenie'>('program');
  const [problem, ustawProblem] = useState('');
  const [szukaj, ustawSzukaj] = useState('');
  const [porzadek, ustawPorzadek] = useState<'ocena' | 'szansa'>('ocena');
  const k = uzyjDanych('katalog', { rodzaj });
  const lista = useMemo(() => (k ?? []).map((x) => ({ ...x, d: sl.programy.find((p) => p.id === x.id)! })).filter((x) => (!problem || x.d.problem === problem) && (!szukaj || `${x.d.nazwa} ${x.d.opis}`.toLocaleLowerCase('pl').includes(szukaj.toLocaleLowerCase('pl')))).sort((a, b) => (porzadek === 'ocena' ? b.ocena - a.ocena : b.za - b.potrzeba - a.za + a.potrzeba)), [k, problem, szukaj, porzadek, sl]);
  return <><div className="filtry"><label>Co chcesz zrobić<select value={rodzaj} onChange={(e) => ustawRodzaj(e.target.value as typeof rodzaj)}><option value="program">Nowa ustawa</option><option value="uchylenie">Uchylenie ustawy</option></select></label>
    <label>Problem<select value={problem} onChange={(e) => ustawProblem(e.target.value)}><option value="">wszystkie</option>{sl.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>
    <label>Szukaj<input type="search" value={szukaj} onChange={(e) => ustawSzukaj(e.target.value)} /></label>
    <label>Najpierw<select value={porzadek} onChange={(e) => ustawPorzadek(e.target.value as typeof porzadek)}><option value="ocena">najbliższe naszej linii</option><option value="szansa">z największą szansą</option></select></label></div>
    {!k && <p aria-busy>Sztab liczy głosy…</p>}
    {k && !lista.length && <p className="drobne">Nic nie pasuje do filtra.</p>}
    <ul className="programy siatka">{lista.slice(0, 60).map((x) => { const pp = x.przeszkody; return <li key={x.id}><b>{x.d.nazwa}</b><p>{x.d.opis}</p><small>{sl.problemy.find((p) => p.id === x.d.problem)?.nazwa} · {koszt(x.d.kosztMld)}</small>
      <small>Wobec naszej linii: <b className={x.ocena > 0.12 ? 'dobrze' : x.ocena < -0.12 ? 'zle' : ''}>{x.ocena > 0.9 ? 'w pełni zgodna' : x.ocena > 0.12 ? 'zgodna' : x.ocena > -0.12 ? 'obojętna' : 'sprzeczna'}</b>. Sztab liczy głosy: {x.za} za, {x.przeciw} przeciw, więc <b className={x.za >= x.potrzeba ? 'dobrze' : 'zle'}>{x.za >= x.potrzeba ? 'raczej przejdzie' : 'raczej przepadnie'}</b>.{x.chetni.length > 0 && ` Poprą: ${x.chetni.map((p) => partia(p)?.skrot).join(', ')}.`}</small>
      <span className="wiersz">{(['poselski', 'obywatelski', 'drugiej-izby'] as const).filter((t) => t !== 'drugiej-izby' || pp[t] === null).map((t) => <button key={t} type="button" className="maly" disabled={zajete || pp[t] !== null} title={pp[t] ?? undefined} onClick={() => void rob('projekt', { rodzaj, tresc: [x.id], tryb: t })}>{{ poselski: 'Złóż w klubie', obywatelski: 'Zbierz podpisy', 'drugiej-izby': 'Przez Senat' }[t]}</button>)}</span>
      {pp.poselski && <span className="powod">{pp.poselski}</span>}</li>; })}</ul>
    {lista.length > 60 && <p className="drobne">Pokazujemy 60 z {lista.length}. Zawęź wybór filtrem.</p>}
    {v.rzad.udzial[v.gracz] ? <p className="drobne">Jesteście w rządzie, więc projekty rządowe zgłosisz szybciej na ekranie „Rząd”.</p> : null}</>;
}

function Izby({ p }: { p: WidokParlamentu }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [kandydat, ustawKandydata] = useState('');
  const [cel, ustawCel] = useState('');
  const [problem, ustawProblem] = useState('');
  const kluby = p.izby[0]!.kluby.filter((k) => k.partia !== sl.zbiorcza);
  return <><div className="dwie">{p.izby.map((i) => <Karta key={i.m} tytul={i.m} dodatek={<span className="drobne">{i.kluby.reduce((a, k) => a + k.ile, 0)} z {i.razem} miejsc obsadzonych</span>}>
    <Sala razem={i.razem} kluby={i.kluby.map((k) => ({ id: k.partia, nazwa: partia(k.partia)?.skrot ?? 'niezrzeszeni', kolor: partia(k.partia)?.kolor ?? '#888', ile: k.ile }))} />
    <ul className="legenda">{i.kluby.map((k) => <li key={k.partia}><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.skrot} <b>{k.ile}</b></li>)}</ul>
    <table><tbody><tr><th scope="row">{i.marszalek}</th><td>{i.szef ? <Czlowiek {...i.szef} /> : 'stanowisko puste'}</td></tr><tr><th scope="row">wicemarszałkowie</th><td>{i.zastepcy.map((z, n) => <span key={z.id}>{n > 0 && ', '}<Czlowiek {...z} /></span>)}</td></tr></tbody></table>
    <details><summary>Komisje ({i.komisje.length})</summary><p className="drobne">Przewodniczący komisji wpływa na tempo prac nad projektami.</p><ul className="komisje">{i.komisje.map((k) => <li key={k.id}>{k.nazwa}<b><Kropka kolor={partia(k.partia ?? '')?.kolor ?? '#888'} />{partia(k.partia ?? '')?.skrot ?? 'brak'}</b></li>)}</ul></details></Karta>)}</div>
    <div className="dwie">
      <Karta tytul="Dyscyplina w klubie" dodatek={<Info>Posłowie mają własne poglądy i lojalność. Ostra dyscyplina zmniejsza liczbę buntów, ale zniechęca ludzi. Zniechęceni odchodzą do innych klubów.</Info>}><div className="wiersz" role="group" aria-label="Dyscyplina">{(['Swoboda', 'Zwykła', 'Ostra'] as const).map((n, i) => <button key={n} type="button" aria-pressed={p.dyscyplina === i} disabled={zajete} onClick={() => void rob('dyscyplina', { poziom: i as 0 | 1 | 2 })}>{n}</button>)}</div></Karta>
      <Karta tytul="Zmiana marszałka"><form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('marszalek', { kandydat }); }}><label>Kandydat z klubu <select value={kandydat} onChange={(e) => ustawKandydata(e.target.value)}><option value="" disabled>Wybierz…</option>{kluby.map((k) => <option key={k.partia} value={k.partia}>{partia(k.partia)?.nazwa}</option>)}</select></label><button type="submit" disabled={zajete || !kandydat}>Złóż wniosek</button></form></Karta>
      <Karta tytul="Komisja śledcza">{p.sledcza ? <><p>Pracuje komisja: {p.sledcza.problem.toLowerCase()}. Bada decyzje partii {partia(p.sledcza.cel)?.nazwa}.{p.sledcza.przewodniczy ? ' Przewodniczy ' : ''}{p.sledcza.przewodniczy && <Czlowiek {...p.sledcza.przewodniczy} />}</p><p className="drobne">Raport za {ile(Math.max(0, p.sledcza.tygodni), TYGODNIE)}.</p></>
        : <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('sledcza', { cel, problem }); }}><label>Czyje decyzje <select value={cel} onChange={(e) => ustawCel(e.target.value)}><option value="" disabled>Wybierz…</option>{v.partie.filter((x) => x.id !== v.gracz && !x.zbiorcza && x.wycofana === null).map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label><label>Temat <select value={problem} onChange={(e) => ustawProblem(e.target.value)}><option value="" disabled>Wybierz…</option>{sl.problemy.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label><button type="submit" disabled={zajete || !cel || !problem}>Złóż wniosek</button></form>}</Karta>
      <Karta tytul="Wcześniejsze wybory"><p>Sejm może skrócić swoją kadencję. Partie głosują za, gdy sondaże dają im więcej, niż mają teraz.</p><button type="button" disabled={zajete} onClick={() => void rob('rzadowe', { co: 'skrocenie' })}>Złóż wniosek o skrócenie kadencji</button></Karta>
    </div></>;
}

export function Parlament() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const [z, ustawZ] = useState('obrady');
  const [kto, ustawKto] = useState('');
  const p = uzyjDanych('parlament');
  if (!p) return <Stan tytul="Sejm i Senat" />;
  const toczace = p.druki.filter((d) => d.trwa && (!kto || (kto === 'moje' ? d.moj : d.kto === kto)));
  const koniec = p.druki.filter((d) => !d.trwa);
  return <><h1>Sejm i Senat</h1>
    <p className="wstep">{p.kadencja}. kadencja, do {dataDluga(p.koniec)}. {v.mandatyKlubow[v.gracz] ? `Wasz klub ma ${ile(v.mandatyKlubow[v.gracz]!, MANDATY)}.` : 'Nie macie nikogo w Sejmie. Możecie zbierać podpisy pod projektami obywatelskimi.'}</p>
    <Zakladki lista={[['obrady', `Projekty w toku (${p.druki.filter((d) => d.trwa).length})`], ['nowy', 'Złóż projekt'], ['glosowania', 'Zakończone'], ['izby', 'Izby, marszałkowie, komisje']]} wybrana={z} wybierz={ustawZ} />
    {z === 'obrady' && <><div className="filtry"><label>Czyje projekty<select value={kto} onChange={(e) => ustawKto(e.target.value)}><option value="">wszystkie</option><option value="moje">nasze</option>{[...new Set(p.druki.filter((d) => d.trwa && !d.moj).map((d) => d.kto))].map((x) => <option key={x} value={x}>{partia(x)?.nazwa}</option>)}</select></label></div>
      {toczace.length ? <div className="dwie">{toczace.map((d) => <Projekt key={d.id} d={d} />)}</div> : <p className="drobne">Żaden taki projekt nie jest teraz w toku.</p>}</>}
    {z === 'nowy' && <NowyProjekt />}
    {z === 'glosowania' && <div className="dwie"><Karta tytul="Zakończone projekty">{koniec.length ? <ul className="programy">{koniec.map((d) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b><small>Druk {d.id} · {ETAP[d.etap]}{d.referendum ? ` · referendum: ${dziesiate(d.referendum.tak)}% za, frekwencja ${dziesiate(d.referendum.frekwencja)}%` : ''}</small>{d.glosowania.map((g) => <WynikGlosowania key={g.id} g={g} />)}</li>)}</ul> : <p className="drobne">Żaden projekt nie zakończył jeszcze drogi.</p>}</Karta>
      <Karta tytul="Inne głosowania">{p.glosowania.length ? p.glosowania.map((g) => <WynikGlosowania key={g.id} g={g} />) : <p className="drobne">Nie było głosowań nad rządem ani nad ludźmi.</p>}</Karta></div>}
    {z === 'izby' && <Izby p={p} />}
    {p.archiwum.length > 0 && z === 'izby' && <Karta tytul="Poprzednie wybory"><div className="przewijana"><table><thead><tr><th scope="col">Data</th><th scope="col">Frekwencja</th><th scope="col">Wyniki</th></tr></thead><tbody>{[...p.archiwum].reverse().map((a) => <tr key={a.data}><th scope="row">{dataDluga(a.data)}</th><td>{dziesiate(a.frekwencja)}%</td><td>{Object.entries(a.partie).filter(([, x]) => x.procent > 1).sort((x, y) => y[1].procent - x[1].procent).map(([id, x]) => `${partia(id)?.skrot ?? id} ${dziesiate(x.procent)}% (${x.mandaty})`).join(', ')}</td></tr>)}</tbody></table></div></Karta>}
  </>;
}
