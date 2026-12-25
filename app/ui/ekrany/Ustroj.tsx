import { useMemo, useState } from 'react';
import { Czlowiek, Info, Karta, Kropka, Stan, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, dziesiate, GLOS, METODA } from '../format.ts';
import { Glosy } from './Parlament.tsx';

export function Ustroj() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [wybrane, ustawWybrane] = useState<string[]>([]);
  const [nowa, ustawNowa] = useState(false);
  const [tryb, ustawTryb] = useState<'poselski' | 'drugiej-izby'>('poselski');
  const u = uzyjDanych('ustroj');
  const zmiany = useMemo(() => wybrane.map((id) => sl.ustroj.find((z) => z.id === id)!), [wybrane, sl]);
  const konstytucja = nowa || zmiany.some((z) => z.droga === 'konstytucja');
  const projekt = { rodzaj: konstytucja ? 'konstytucja' as const : 'ustroj' as const, tresc: wybrane, tryb, ...(nowa ? { nowa: true } : {}) };
  const o = uzyjDanych('pakiet', projekt);
  if (!u) return <Stan tytul="Ustrój i Konstytucja" />;
  const dziala = new Set(u.zmiany.filter((z) => z.obowiazuje).map((z) => z.id));
  const przelacz = (id: string): void => { const z = sl.ustroj.find((x) => x.id === id)!; ustawWybrane((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l.filter((x) => !z.grupa || sl.ustroj.find((y) => y.id === x)!.grupa !== z.grupa), id])); };
  const kategorie = [...new Set(sl.ustroj.map((z) => z.kategoria))];
  const g = u.glowa;
  return <><h1>Ustrój i Konstytucja</h1>
    <p className="wstep">Tu zmieniasz zasady gry w państwie. Uchwalona zmiana naprawdę działa: inny próg albo metoda liczenia głosów zadziała przy następnych wyborach.</p>
    <div className="dwie">
      <Karta tytul="Zasady, które obowiązują"><table><tbody>
        <tr><th scope="row">Liczenie mandatów w Sejmie</th><td>{METODA[u.metoda] ?? u.metoda}, próg {u.prog.komitet}% (koalicje {u.prog.koalicja}%)</td></tr>
        <tr><th scope="row">Skład izb</th><td>{u.mandaty[0]} i {u.mandaty[1]}{u.mandatyPotem[0] !== u.mandaty[0] || (u.mandatyPotem[1] !== null && u.mandatyPotem[1] !== u.mandaty[1]) ? `, po wyborach ${u.mandatyPotem.join(' i ')}` : ''}. Kadencja: {u.kadencjaLat} lata</td></tr>
        <tr><th scope="row">Odrzucenie weta</th><td>{u.weto}</td></tr>
        <tr><th scope="row">Wotum nieufności</th><td>{u.konstruktywne ? 'z nowym kandydatem' : 'bez nowego kandydata'}, {u.nieufnosc}</td></tr>
        <tr><th scope="row">Zmiana Konstytucji</th><td>Sejm: {u.konstytucja[0]}. Senat: {u.konstytucja[1]}. Przy rozdziałach I, II i XII możliwe referendum.</td></tr>
        <tr><th scope="row">Limit długu państwa</th><td>{u.limitDlugu}% PKB</td></tr></tbody></table>
        {u.uchwalone.length > 0 && <><h3>Uchwalone w tej grze</h3><ul className="punkty">{u.uchwalone.map((d) => <li key={d.id}>{d.nazwa}</li>)}</ul></>}</Karta>
      <Karta tytul={g.tytul.charAt(0).toUpperCase() + g.tytul.slice(1)}><p><Czlowiek id={g.id} nazwa={g.nazwa} partia={g.partia} />, {g.kadencja}. kadencja, do {dataDluga(g.do)}. {u.glowaPowszechnie ? 'Wybierają go obywatele.' : 'Wybiera go parlament.'}</p><p>Może podpisać ustawę, zawetować ją albo zapytać o zdanie Trybunał Konstytucyjny. Przy zmianie Konstytucji nie ma prawa weta.</p>
        {g.wybory && <p><b>Wybory: {dataDluga(g.wybory.data)}.</b> {g.wybory.moj ? <>Kandyduje od nas <Czlowiek {...g.wybory.moj} />.</> : 'Nie wystawiliśmy kandydata.'}</p>}
        {g.ostatnie && <><h3>Ostatnie wybory, {dataDluga(g.ostatnie.data)}</h3>{g.ostatnie.tury.map((t, i) => <p key={i}>{g.ostatnie!.tury.length > 1 ? `Tura ${i + 1}: ` : ''}{Object.entries(t).sort((a, b) => b[1] - a[1]).map(([p, x]) => `${g.ostatnie!.kandydaci[p] ?? ''} (${partia(p)?.skrot}) ${dziesiate(x)}%`).join(', ')}</p>)}</>}</Karta>
    </div>
    <div className="z-boku">
      <div>{kategorie.map((k) => <Karta key={k} tytul={k}><ul className="zmiany">{sl.ustroj.filter((z) => z.kategoria === k).map((z) => <li key={z.id} className={wybrane.includes(z.id) ? 'wybrana' : ''}><label><input type="checkbox" checked={wybrane.includes(z.id)} disabled={dziala.has(z.id)} onChange={() => przelacz(z.id)} /><span><b>{z.nazwa}</b> {dziala.has(z.id) && <span className="etykieta">obowiązuje</span>}<br /><span>{z.opis}</span><br /><small>{z.droga === 'ustawa' ? 'Wystarczy ustawa' : `Konstytucja, rozdział ${z.rozdzial}`}</small></span></label></li>)}</ul></Karta>)}</div>
      <Karta tytul="Twój projekt" klasa="przyklejona">
        {wybrane.length ? <ul className="punkty">{zmiany.map((z) => <li key={z.id}>{z.nazwa} <button type="button" className="lacze" onClick={() => przelacz(z.id)}>usuń</button></li>)}</ul> : <p>Zaznacz zmiany na liście. Do pięciu naraz jako zmiana Konstytucji, co najmniej {u.minNowa} jako całkiem nowa.</p>}
        <label className="tak"><input type="checkbox" checked={nowa} onChange={(e) => ustawNowa(e.target.checked)} />Uchwal nową Konstytucję <Info>Nowa Konstytucja zastępuje obecną. Przepisy, których nie zmieniasz, przechodzą bez zmian. Wymaga takiej samej większości, ale kluby podchodzą do niej ostrożniej.</Info></label>
        <label className="wiersz">Zgłasza <select value={tryb} onChange={(e) => ustawTryb(e.target.value as typeof tryb)}><option value="poselski">grupa posłów</option><option value="drugiej-izby">Senat</option></select></label>
        {wybrane.length > 0 && <p className="drobne">{konstytucja ? 'To zmiana Konstytucji.' : 'Wystarczy zwykła ustawa.'}</p>}
        {o && o.izby.length > 0 && <><h3>Sejm, {o.wymog[0]}</h3><Glosy nazwa="Sejm" g={o.izby[0]!} /><h3>Senat, {o.wymog[1]}</h3><Glosy nazwa="Senat" g={o.izby[1]!} />
          <ul className="kluby">{o.kluby.map((x) => <li key={x.partia}><b><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot} <small>{x.ile}</small></b><span className={`glos ${x.glos}`}>{GLOS[x.glos]}</span><span className="drobne">{x.powody.slice(0, 2).map((p) => `${p.za ? '+' : '−'} ${p.tekst}`).join(' · ')}</span></li>)}</ul></>}
        {o?.przeszkoda && wybrane.length > 0 && <p className="powod">{o.przeszkoda}</p>}
        <button type="button" className="glowny" disabled={zajete || !wybrane.length || !o || o.przeszkoda !== null} onClick={() => { void rob('projekt', projekt).then((x) => { if (x.ok) { ustawWybrane([]); ustawNowa(false); } }); }}>Złóż projekt</button>
        {v.faza !== 'przed' && <p className="drobne">Trwa kampania. Prace, które się nie skończą przed wyborami, przepadną.</p>}
      </Karta></div></>;
}
