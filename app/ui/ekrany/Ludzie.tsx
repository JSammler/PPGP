import { useMemo, useState } from 'react';
import { Karta, Kropka, Okno, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii, Znak } from '../czesci.tsx';
import { CECHA, ile as ileCo, OSOBY } from '../format.ts';

/** Życiorys w oknie: otwiera się z każdego miejsca, w którym pojawia się nazwisko. */
export function OknoOsoby({ id, zamknij }: { id: string; zamknij: () => void }) {
  const partia = uzyjPartii();
  const o = uzyjDanych('osoba', { id });
  if (o === undefined) return <Okno tytul="Wczytuję…" zamknij={zamknij}><p aria-busy>Szukamy teczki.</p></Okno>;
  if (o === null) return <Okno tytul="Brak danych" zamknij={zamknij}><p>Ta osoba nie działa już w polityce.</p></Okno>;
  const p = partia(o.partia);
  return <Okno tytul={o.nazwa} zamknij={zamknij} szerokie><div className="zyciorys">
    <p className="wiersz">{p && <Znak p={p} duzy />}<span><b>{p?.zbiorcza ? 'niezrzeszeni' : p?.nazwa}</b>{o.lider ? ', szef partii' : ''}<br /><span className="drobne">{o.funkcja} · {o.wiek} lat · województwo {o.region}</span></span></p>
    <div className="dwie"><div><h3>Droga</h3><p className="drobne">{o.wyksztalcenie}</p><ol className="droga">{o.etapy.map((e, i) => <li key={i} className={e.wGrze ? 'nowe' : ''}><time>{e.lata}</time><span>{e.funkcja}</span></li>)}</ol></div>
      <div><h3>Cechy</h3><table><tbody>{Object.entries(o.cechy).map(([c, x]) => <tr key={c}><th scope="row" title={CECHA[c]?.[1]}>{CECHA[c]?.[0] ?? c}</th><td><Pasek ile={x} opis={`${CECHA[c]?.[0]}: ${x}`} /></td><td className="l">{x}</td></tr>)}</tbody></table>
        <h3>Jaki jest</h3><ul className="punkty">{[...o.mocne, ...o.slabe, o.pasja, o.ambicja, ...(o.swoj && o.poziomLojalnosci !== null ? [`${o.lojalnosc} Lojalność: ${o.poziomLojalnosci}.`] : [])].map((x) => <li key={x}>{x}</li>)}</ul></div></div>
    <p className="drobne">Postać i życiorys są zmyślone.</p></div></Okno>;
}
export function Ludzie() {
  const { v, sl, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [p, ustawP] = useState(v.gracz);
  const [szukaj, ustawSzukaj] = useState('');
  const [izba, ustawIzbe] = useState('');
  const [ile, ustawIle] = useState(80);
  const l = uzyjDanych('ludzie', p ? { partia: p } : {});
  const lista = useMemo(() => (l ?? []).filter((x) => (izba === '' || (izba === 'nie' ? x.izba === null : x.izba === Number(izba))) && (!szukaj || `${x.nazwa} ${x.funkcja}`.toLocaleLowerCase('pl').includes(szukaj.toLocaleLowerCase('pl')))), [l, izba, szukaj]);
  if (!l) return <Stan tytul="Ludzie" />;
  return <><h1>Ludzie</h1><p className="wstep">Posłowie, senatorowie, ministrowie i zaplecze partii. Kliknij nazwisko, żeby zobaczyć życiorys. Wszyscy są zmyśleni.</p>
    <div className="filtry"><label>Partia<select value={p} onChange={(e) => { ustawP(e.target.value); ustawIle(80); }}><option value="">wszystkie</option>{v.partie.filter((x) => x.wycofana === null).map((x) => <option key={x.id} value={x.id}>{x.zbiorcza ? 'Niezrzeszeni' : x.nazwa}</option>)}</select></label>
      <label>Gdzie<select value={izba} onChange={(e) => ustawIzbe(e.target.value)}><option value="">wszędzie</option><option value="0">{sl.izby[0].m}</option><option value="1">{sl.izby[1].m}</option><option value="nie">poza parlamentem</option></select></label>
      <label>Szukaj nazwiska lub funkcji<input type="search" value={szukaj} onChange={(e) => ustawSzukaj(e.target.value)} /></label></div>
    <Karta tytul={ileCo(lista.length, OSOBY)}><div className="przewijana"><table className="ludzie"><thead><tr><th scope="col">Nazwisko</th><th scope="col">Funkcja</th><th scope="col">Region</th><th scope="col" className="l">Wiek</th>{p === v.gracz && <th scope="col">Lojalność</th>}</tr></thead>
      <tbody>{lista.slice(0, ile).map((x) => <tr key={x.id}><th scope="row"><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} /><button type="button" className="lacze" onClick={() => osoba(x.id)}>{x.nazwa}</button>{!p && <small> {partia(x.partia)?.skrot}</small>}</th><td>{x.funkcja}</td><td>{sl.wojewodztwa.find((w) => w.id === x.region)?.nazwa}</td><td className="l">{x.wiek}</td>{p === v.gracz && <td>{x.lojalnosc === null ? '' : <Pasek ile={x.lojalnosc} znacznik={45} opis={`Lojalność: ${x.lojalnosc}`} />}</td>}</tr>)}</tbody></table></div>
      {lista.length > ile && <p><button type="button" onClick={() => ustawIle(ile + 200)}>Pokaż więcej</button></p>}</Karta></>;
}
