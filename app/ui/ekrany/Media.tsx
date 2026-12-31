import { useState } from 'react';
import { Info, Karta, Kropka, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { Fale, Wahadlo } from './Biuro.tsx';
import { dataDluga, dataKrotka, dziesiate, liczba, zeZnakiem } from '../format.ts';

const TON = { 1: ['▲', 'przychylnie'], 0: ['●', 'neutralnie'], [-1]: ['▼', 'krytycznie'] } as const;
const TAKTYKA = { rzeczowa: 'fakty i liczby', ofensywna: 'atak', spokojna: 'spokój' };
export function Debaty() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  if (!v.debaty.length) return <p>Debaty odbywają się w kampanii: jedna w prywatnej telewizji dla czołówki sondaży, jedna w telewizji publicznej dla komitetów z listami w całym kraju i na koniec starcie dwóch najsilniejszych partii.</p>;
  return <>{v.debaty.map((d) => { const ja = d.uczestnicy.find((u) => u.partia === v.gracz); return <Karta key={d.id} tytul={d.nazwa} dodatek={<span className="drobne">{dataDluga(d.data)}</span>}>
    <p>{d.opis}</p>
    {!d.odbyta && (d.uczestnicy.length ? <><p>Przy mównicach: {d.uczestnicy.map((u) => `${u.nazwa} (${partia(u.partia)?.skrot})${u.nieobecny ? ', puste miejsce' : ''}`).join(', ')}.</p>
      {ja && !ja.nieobecny && <p className="wiersz"><button type="button" disabled={zajete || ja.przygotowanie! >= 3} onClick={() => void rob('probaDebaty')}>Próba przed debatą</button><span className="drobne">Przygotowanie {ja.przygotowanie} z 3, plan: {TAKTYKA[ja.taktyka!]}. Próba zajmuje dzień lidera.</span></p>}</> : <p className="drobne">Zaproszenia przyjdą niecałe dwa tygodnie wcześniej.</p>)}
    {d.odbyta && <><div className="przewijana"><table><thead><tr><th scope="col">Kto</th>{d.rundy.map((r) => <th key={r.temat} scope="col" className="l">{r.temat}</th>)}<th scope="col" className="l">Nota</th></tr></thead>
      <tbody>{d.uczestnicy.map((u) => <tr key={u.partia} className={u.partia === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={partia(u.partia)?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(u.osoba)}>{u.nazwa}</button> <small>{partia(u.partia)?.skrot}</small></th>{d.rundy.map((r) => { const o = r.oceny[u.partia]; return <td key={r.temat} className="l">{o === undefined ? '·' : Object.values(r.oceny).every((q) => q <= o) ? <b>{dziesiate(o)} ★</b> : dziesiate(o)}</td>; })}<td className="l"><b>{u.nota === null ? 'nieobecność' : dziesiate(u.nota)}</b></td></tr>)}</tbody></table></div>
      <ol className="przebieg-debaty">{d.rundy.map((r) => <li key={r.temat}><b>{r.temat}.</b> {r.komentarz}</li>)}</ol><p className="drobne">Noty od 1 do 10. Gwiazdka: najlepszy głos w rundzie.</p></>}
  </Karta>; })}</>;
}
const JAK = (x: number): string => (x >= 40 ? 'przyjazna' : x >= 12 ? 'życzliwa' : x > -12 ? 'obojętna' : x > -40 ? 'chłodna' : 'wroga');
/** Praca z redakcjami: stosunek każdej z nich do partii i to, co można z nim zrobić. */
const RUCH = { briefing: 'Briefing', wylacznosc: 'Na wyłączność', sprostowanie: 'Sprostowanie' } as const;
function Redakcje() {
  const { v, sl, rob, zajete, osoba, idz } = uzyjGry();
  const { relacje, rozmowa, rzecznik: r } = v.redakcje;
  const kto = r.osoba;
  return <><div className="dwie"><Karta tytul="Biuro prasowe" dodatek={<Info>Briefingi, tematy na wyłączność i sprostowania to praca rzecznika. Im lepsza osoba na stanowisku i im większe biuro prasowe, tym mniej wpadek. Rzecznicy innych partii robią to samo.</Info>}>
    <p>{kto ? <>Rzecznik: <button type="button" className="lacze" onClick={() => osoba(kto.id)}>{kto.nazwa}</button>.</> : <>Partia nie ma rzecznika. <button type="button" className="lacze" onClick={() => idz('partia')}>Powołaj kogoś w zarządzie</button>.</>} Skuteczność biura: <b>{r.praca}%</b> przeciętnej.</p>
    <div className="opcje">{r.linie.map((l) => <button key={l.id} type="button" aria-pressed={l.id === r.linia} disabled={zajete} onClick={() => { if (l.id !== r.linia) void rob('liniaRzecznika', { linia: l.id }); }}><b>{l.nazwa}</b><span>{l.opis}</span></button>)}</div></Karta>
    <Karta tytul="Co zrobił rzecznik">{r.raport.length ? <ul className="wiesci stale">{r.raport.slice(0, 9).map((x, i) => <li key={i}><time>{dataKrotka(x.data)}</time><span><b className={x.udane ? 'dobrze' : 'zle'}>{x.udane ? '✓' : '✕'} {RUCH[x.co]}</b> {x.opis}</span></li>)}</ul> : <p className="drobne">Pierwsze wpisy pojawią się po zakończeniu tury.</p>}</Karta></div>
    <div className="przewijana odstep"><table><caption className="ukryte">Stosunek redakcji do partii</caption><thead><tr><th scope="col">Redakcja</th><th scope="col">Stosunek do nas</th><th scope="col" className="l">Zasięg</th><th scope="col">Lider <Info>Rozmowa z naczelnym bez kamer. Zajmuje dzień lidera, najwyżej raz na dwa tygodnie.</Info></th></tr></thead><tbody>
      {[...sl.media].sort((a, b) => b.zasieg - a.zasieg).map((m) => { const x = relacje[m.id] ?? 0; return <tr key={m.id}><th scope="row">{m.nazwa}<small className="blok">{m.typ}</small></th><td><Wahadlo ile={x} opis={`Stosunek ${x} w skali od -100 do 100`} /> <span className="drobne">{zeZnakiem(x, liczba)}, {JAK(x)}</span></td><td className="l">{Math.round(100 * m.zasieg)}%</td><td><button type="button" className="maly" disabled={zajete || rozmowa !== null} title={rozmowa ?? undefined} onClick={() => void rob('rozmowaZNaczelnym', { medium: m.id })}>Rozmowa z naczelnym</button></td></tr>; })}</tbody></table></div></>;
}
/** Jedno zdarzenie, wiele ujęć: kto jak to pokazał. */
function Serwisy() {
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  if (!v.wiadomosci.length) return <p>Pierwsze serwisy pojawią się po zakończeniu tygodnia.</p>;
  return <div className="dwie">{v.wiadomosci.map((x, i) => { const p = x.partia ? partia(x.partia) : undefined; return <Karta key={i} klasa="serwis" poziom={3} tytul={x.tekst}>{p && <p className="drobne"><Kropka kolor={p.kolor} />{p.nazwa}</p>}<ul>{x.ujecia.map((u) => <li key={u.medium}><b>{sl.media.find((m) => m.id === u.medium)?.nazwa}</b> {p && <span className={u.ton > 0 ? 'dobrze' : u.ton < 0 ? 'zle' : 'drobne'}>{TON[u.ton][0]} {TON[u.ton][1]}</span>} <span>{u.komentarz}</span></li>)}</ul></Karta>; })}</div>;
}
/** Skąd bierze się rozpęd partii i jak mają go rywale. */
function RozpedMedialny() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const l = Object.entries(v.rozped.partie).filter(([id]) => partia(id)).sort((a, b) => b[1].impet - a[1].impet);
  return <><Fale /><div className="dwie"><Karta tytul="Rozpęd partii" dodatek={<Info>Od -100 do 100, na tle innych partii: gdy wszyscy robią to samo, nikt się nie wyróżnia. Duży rozpęd przyciąga wyborców i wpłaty, ujemny odpycha. Bez nowych powodów gaśnie w kilka tygodni.</Info>}><table><tbody>{l.map(([id, r]) => <tr key={id} className={id === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={partia(id)!.kolor} />{partia(id)!.nazwa}</th><td><Wahadlo ile={r.impet} opis={`Rozpęd ${r.impet}`} /></td><td className="l">{zeZnakiem(r.impet, liczba)}</td></tr>)}</tbody></table></Karta>
    <Karta tytul="Skąd nasz rozpęd">{v.rozped.zrodla.length ? <table><tbody>{v.rozped.zrodla.map((z, i) => <tr key={i}><th scope="row">{z.opis}</th><td className={`l ${z.ile > 0 ? 'dobrze' : 'zle'}`}>{zeZnakiem(z.ile)}</td></tr>)}</tbody></table> : <p className="drobne">Na razie nic nie rozpędza partii. Pomagają wystąpienia, wygrane głosowania, wywiady i decyzje.</p>}
      {v.rozped.minione.length > 0 && <><h3>Minione fale</h3><ul>{v.rozped.minione.map((b, i) => <li key={i} className="drobne">{b.tytul}{b.naj !== null ? `: z ${dziesiate(b.zPoparcia)}% do ${dziesiate(b.naj)}%` : ''}</li>)}</ul></>}</Karta></div></>;
}
export function Media() {
  const [z, ustaw] = useState('redakcje');
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const temat = v.spoleczenstwo.problemy.find((p) => p.id === v.media.temat);
  return <><h1>Media</h1><p className="wstep">Temat dnia: <b>{temat?.nazwa}</b>. Redakcje są fikcyjne. Każda ma własną widownię i linię, a to, o kim pisze, zależy od wielkości partii i od tego, co zrobiła w tym tygodniu.</p>
    <Zakladki lista={[['redakcje', 'Redakcje i my'], ['serwisy', 'Serwisy tygodnia'], ['rozped', 'Rozpęd i fale'], ['prasa', 'Prasa'], ['debaty', 'Debaty']]} wybrana={z} wybierz={ustaw} />
    {z === 'debaty' ? <Debaty /> : z === 'redakcje' ? <Redakcje /> : z === 'serwisy' ? <Serwisy /> : z === 'rozped' ? <RozpedMedialny /> : <div className="redakcje">{sl.media.map((m) => { const n = v.media.naglowki.filter((x) => x.medium === m.id); return <Karta key={m.id} tytul={m.nazwa} dodatek={<Info nazwa={`O redakcji ${m.nazwa}`}>{m.typ}. Zasięg {Math.round(100 * m.zasieg)}% wyborców, najwięcej w wieku: {sl.wiekiMediow[m.wiek.indexOf(Math.max(...m.wiek))]}. {m.styl}</Info>}>
      {n.map((x, i) => { const p = x.partia ? partia(x.partia) : undefined; const t = TON[x.ton]; return <p key={i} className={i ? 'tytul-maly' : 'tytul-duzy'}>{x.tekst}{p && <small><Kropka kolor={p.kolor} />{p.skrot} <span className={x.ton > 0 ? 'dobrze' : x.ton < 0 ? 'zle' : ''}>{t[0]} {t[1]}</span></small>}</p>; })}</Karta>; })}</div>}</>;
}
