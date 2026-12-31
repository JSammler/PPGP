import { PrzyStole } from './Pokoje.tsx';
import { useMemo, useState } from 'react';
import { Info, Karta, Kropka, Liczba, Okno, Pasek, uzyjDanych, uzyjGry, uzyjPartii, Zakladki, Znak } from '../czesci.tsx';
import { CECHA, dataKrotka, ETAP, ile as ileCo, OSOBY } from '../format.ts';
import { Portret } from '../Sceny.tsx';

const GLOSY: Record<string, string> = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymał(a) się', nieobecny: 'nieobecność' };
const stosunek = (x: number): string => (x > 45 ? 'przyjaźń' : x > 15 ? 'sympatia' : x > 4 ? 'życzliwość' : x > -5 ? 'obojętność' : x > -16 ? 'chłód' : x > -46 ? 'niechęć' : 'wrogość');
/** Profil w oknie: otwiera się z każdego miejsca, w którym pojawia się nazwisko. */
export function OknoOsoby({ id, zamknij }: { id: string; zamknij: () => void }) {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const o = uzyjDanych('osoba', { id });
  const [z, ustaw] = useState('kim');
  if (o === undefined) return <Okno tytul="Wczytuję…" zamknij={zamknij}><p aria-busy>Szukamy teczki.</p></Okno>;
  if (o === null) return <Okno tytul="Brak danych" zamknij={zamknij}><p>Ta osoba nie działa już w polityce.</p></Okno>;
  const p = partia(o.partia);
  const kolor = p?.kolor ?? '#6b7280';
  const cechy = Object.entries(o.cechy);
  const mapa = cechy.map(([, x], i) => { const a = (2 * Math.PI * i) / cechy.length - Math.PI / 2; return [70 * (x / 100) * Math.cos(a), 70 * (x / 100) * Math.sin(a)].map((y) => y.toFixed(1)).join(' '); });
  return <Okno tytul={o.nazwa} zamknij={zamknij} szerokie><div className="profil" style={{ ['--p' as string]: kolor }}>
    <header><Portret o={o} kolor={kolor} duzy nastroj={o.poziomLojalnosci !== null && o.poziomLojalnosci < 35 ? 'smutek' : 'spokoj'} />
      <div><p>{p && <Znak p={p} />} <b>{p?.zbiorcza ? 'niezrzeszeni' : p?.nazwa}</b></p><p className="funkcja">{o.funkcja}</p><p className="drobne">{o.wiek} lat · {o.region} · {o.przeszlosc.toLowerCase()}</p>
        <p className="wiersz">{o.lider && <span className="etykieta">lider partii</span>}{o.nastepca && <span className="etykieta">następca</span>}<span className="etykieta" title={o.charakter.usposobienie.opis}>{o.charakter.usposobienie.nazwa}</span></p></div>
      <dl><div><dt>Znana twarz</dt><dd>{o.slawa}<small> ze 100</small></dd></div><div><dt>Renoma</dt><dd>{o.renoma}<small> ze 100</small></dd></div>{o.poziomLojalnosci !== null && <div><dt>Lojalność</dt><dd className={o.poziomLojalnosci < 40 ? 'zle' : ''}>{o.poziomLojalnosci}</dd></div>}{o.doLidera !== null && <div><dt>Stosunek do Ciebie</dt><dd className={o.doLidera < -15 ? 'zle' : o.doLidera > 15 ? 'dobrze' : ''}>{stosunek(o.doLidera)}</dd></div>}</dl></header>
    <Zakladki lista={[['kim', 'Kim jest'], ['praca', 'Praca w Sejmie'], ['ludzie', `Ludzie i pamięć${o.wiezi.length ? ` (${o.wiezi.length})` : ''}`], ['droga', 'Kariera'], ...(o.lider && o.partia === v.gracz ? [] : [['obiad', 'Rozmowa'] as [string, string]])]} wybrana={z} wybierz={ustaw} />
    {z === 'kim' && <div className="dwie"><div>
      <svg viewBox="-150 -102 300 206" className="roza" role="img" aria-label={cechy.map(([c, x]) => `${CECHA[c]?.[0]}: ${Math.round(x)}`).join(', ')}>{[25, 50, 75, 100].map((r) => <circle key={r} r={0.7 * r} />)}<path d={`M${mapa.join('L')}Z`} />{cechy.map(([c, x], i) => { const a = (2 * Math.PI * i) / cechy.length - Math.PI / 2; return <text key={c} x={83 * Math.cos(a)} y={83 * Math.sin(a)} textAnchor={Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end'}><title>{CECHA[c]?.[1]}</title>{CECHA[c]?.[0]}<tspan x={83 * Math.cos(a)} dy="12">{Math.round(x)}</tspan></text>; })}</svg></div>
      <div><dl className="charakter"><dt>Chce</dt><dd><b>{o.charakter.cel.nazwa}.</b> {o.charakter.cel.opis}</dd><dt>Słabość</dt><dd><b>{o.charakter.slabosc.nazwa}.</b> {o.charakter.slabosc.opis}</dd>{o.poziomAmbicji !== null && <><dt>Ambicja</dt><dd><Pasek ile={o.poziomAmbicji} opis={`Ambicja: ${o.poziomAmbicji}`} /> {o.poziomAmbicji}</dd></>}</dl>
        <ul className="punkty">{[...o.mocne, ...o.slabe, o.pasja].map((x) => <li key={x}>{x}</li>)}</ul></div></div>}
    {z === 'praca' && <><dl className="liczby"><Liczba nazwa="Głosowania" wartosc={o.naSali.glosow} />{o.naSali.zKlubem !== null && <Liczba nazwa="Zgodnie z klubem" wartosc={`${o.naSali.zKlubem}%`} />}{o.naSali.obecnosc !== null && <Liczba nazwa="Obecność" wartosc={`${o.naSali.obecnosc}%`} />}<Liczba nazwa="Prowadzi ustawy" wartosc={o.prowadzi.length} /></dl>
      {o.prowadzi.length > 0 && <ul className="punkty">{o.prowadzi.map((d) => <li key={d.nazwa}>Sprawozdawca: <b>{d.nazwa}</b> <small>({ETAP[d.etap] ?? d.etap})</small></li>)}</ul>}
      {o.glosy.length ? <ul className="glosowania-krotko">{o.glosy.map((g) => <li key={g.id}><span className={g.glos === 'za' ? 'dobrze' : g.glos === 'przeciw' ? 'zle' : ''} aria-hidden>{g.glos === 'za' ? '✓' : g.glos === 'przeciw' ? '✕' : '–'}</span><span>{g.sprawa}<small>{dataKrotka(g.data)} · {GLOSY[g.glos]}{g.zKlubem ? '' : ' · inaczej niż klub'}</small></span><b /></li>)}</ul> : <p className="drobne">Ta osoba nie ma mandatu albo jeszcze nie głosowała.</p>}</>}
    {z === 'ludzie' && <div className="dwie"><div><h3>Bliscy i wrogowie</h3>{o.wiezi.length ? <ul className="wiezi">{o.wiezi.map((w) => <li key={w.id}><Portret o={w} kolor={partia(w.partia)?.kolor ?? '#6b7280'} /><span><button type="button" className="lacze" onClick={() => osoba(w.id)}>{w.nazwa}</button> <b className={w.ile > 0 ? 'dobrze' : 'zle'}>{w.ile > 0 ? '♥' : '⚡'} {stosunek(w.ile)}</b><small>{w.powod}</small></span></li>)}</ul> : <p className="drobne">Trzyma się na uboczu: ani przyjaciół, ani wrogów.</p>}</div>
      <div><h3>Co pamięta</h3>{o.pamiec.length ? <ol className="r-os">{o.pamiec.map((m, i) => <li key={i} className={m.ton > 0 ? 'plus' : m.ton < 0 ? 'minus' : ''}><time>{dataKrotka(m.data)} {m.data.slice(0, 4)}</time><span>{m.tekst}</span></li>)}</ol> : <p className="drobne">Nic szczególnego jeszcze się nie wydarzyło.</p>}</div></div>}
    {z === 'droga' && <><p className="drobne">{o.wyksztalcenie}</p><ol className="droga">{o.etapy.map((e, i) => <li key={i} className={e.wGrze ? 'nowe' : ''}><time>{e.lata}</time><span>{e.funkcja}</span></li>)}</ol></>}
    {z === 'obiad' && <div className="pokoj-tresc"><PrzyStole ludzie={[{ id: o.id, nazwa: o.nazwa, partia: o.partia }]} /></div>}
    {o.swoj && !o.lider && !o.nastepca && <p className="przyciski lewo"><button type="button" disabled={zajete || v.faza === 'po'} onClick={() => void rob('nastepca', { co: 'wybierz', id: o.id })}>Wskaż na następcę</button></p>}
    <p className="drobne">Postać i życiorys są zmyślone.</p></div></Okno>;
}
const RODZAJ = [['', 'Wszyscy'], ['urzad', 'Najwyższe urzędy'], ['byly', 'Byłe urzędy'], ['lider', 'Liderzy partii'], ['klub', 'Szefowie klubów']] as const;
/** Ranking: urzędy dziś i dawniej, przywództwo, umiejętności i zaufanie do partii. */
function Najwazniejsi() {
  const { osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [f, ustaw] = useState('');
  const l = uzyjDanych('najwazniejsi');
  if (!l) return <p aria-busy>Komentatorzy układają listę…</p>;
  const lista = l.map((x, i) => ({ ...x, miejsce: i + 1 })).filter((x) => !f || (x.rodzaj as string[]).includes(f));
  return <><div className="filtry" role="group" aria-label="Kogo pokazać">{RODZAJ.map(([id, n]) => <button key={id} type="button" aria-pressed={f === id} onClick={() => ustaw(id)}>{n}</button>)}</div>
    <Karta tytul="Najważniejsi politycy w Polsce" dodatek={<Info>Renoma łączy obecny urząd, dawne urzędy (z czasem znaczą mniej), przywództwo w partii i jej sondaże, charyzmę, kompetencje i wiarygodność partii.</Info>}><div><table className="ludzie najwazniejsi"><thead><tr><th scope="col" className="l">Lp.</th><th scope="col">Nazwisko</th><th scope="col">Dziś</th><th scope="col">Wcześniej</th><th scope="col" className="l">Wiek</th><th scope="col">Renoma</th></tr></thead>
      <tbody>{lista.map((x) => <tr key={x.id}><td className="l">{x.miejsce}</td><th scope="row"><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(x.id)}>{x.nazwa}</button><small> {partia(x.partia)?.skrot}</small></th><td>{x.funkcje.length ? x.funkcje.join(', ') : <span className="drobne">poza polityką</span>}</td><td className="drobne">{x.byle.join(', ')}</td><td className="l">{x.wiek}</td><td className="renoma"><Pasek ile={x.renoma} opis={`Renoma: ${x.renoma} na 100`} /> <b>{x.renoma}</b></td></tr>)}</tbody></table></div>
      {!lista.length && <p className="drobne">Nikt nie pasuje do tego filtra.</p>}</Karta>
    <p className="drobne">Daty dawnych urzędów i partie są prawdziwe. Osoby są zmyślone, tak jak wszyscy politycy w grze.</p></>;
}
export function Ludzie() {
  const [z, ustaw] = useState('najwazniejsi');
  return <><h1>Politycy</h1><Zakladki lista={[['najwazniejsi', 'Najważniejsi politycy'], ['wszyscy', 'Wszyscy']]} wybrana={z} wybierz={ustaw} />{z === 'najwazniejsi' ? <Najwazniejsi /> : <Wszyscy />}</>;
}
function Wszyscy() {
  const { v, sl, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [p, ustawP] = useState(v.gracz);
  const [szukaj, ustawSzukaj] = useState('');
  const [izba, ustawIzbe] = useState('');
  const [ile, ustawIle] = useState(80);
  const l = uzyjDanych('ludzie', p ? { partia: p } : {});
  const lista = useMemo(() => (l ?? []).filter((x) => (izba === '' || (izba === 'nie' ? x.izba === null : x.izba === Number(izba))) && (!szukaj || `${x.nazwa} ${x.funkcja}`.toLocaleLowerCase('pl').includes(szukaj.toLocaleLowerCase('pl')))), [l, izba, szukaj]);
  if (!l) return <p aria-busy>Wczytuję…</p>;
  return <><p className="wstep">Posłowie, senatorowie, ministrowie i zaplecze partii. Kliknij nazwisko, żeby zobaczyć życiorys. Wszyscy są zmyśleni.</p>
    <div className="filtry"><label>Partia<select value={p} onChange={(e) => { ustawP(e.target.value); ustawIle(80); }}><option value="">wszystkie</option>{v.partie.filter((x) => x.wycofana === null).map((x) => <option key={x.id} value={x.id}>{x.zbiorcza ? 'Niezrzeszeni' : x.nazwa}</option>)}</select></label>
      <label>Gdzie<select value={izba} onChange={(e) => ustawIzbe(e.target.value)}><option value="">wszędzie</option><option value="0">{sl.izby[0].m}</option><option value="1">{sl.izby[1].m}</option><option value="nie">poza parlamentem</option></select></label>
      <label>Szukaj nazwiska lub funkcji<input type="search" value={szukaj} onChange={(e) => ustawSzukaj(e.target.value)} /></label></div>
    <Karta tytul={ileCo(lista.length, OSOBY)}><div className="przewijana"><table className="ludzie"><thead><tr><th scope="col">Nazwisko</th><th scope="col">Funkcja</th><th scope="col">Region</th><th scope="col" className="l">Wiek</th>{p === v.gracz && <th scope="col">Lojalność</th>}</tr></thead>
      <tbody>{lista.slice(0, ile).map((x) => <tr key={x.id}><th scope="row"><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(x.id)}>{x.nazwa}</button>{!p && <small> {partia(x.partia)?.skrot}</small>}</th><td>{x.funkcja}</td><td>{sl.wojewodztwa.find((w) => w.id === x.region)?.nazwa}</td><td className="l">{x.wiek}</td>{p === v.gracz && <td>{x.lojalnosc === null ? '' : <Pasek ile={x.lojalnosc} znacznik={45} opis={`Lojalność: ${x.lojalnosc}`} />}</td>}</tr>)}</tbody></table></div>
      {lista.length > ile && <p><button type="button" onClick={() => ustawIle(ile + 200)}>Pokaż więcej</button></p>}</Karta></>;
}
