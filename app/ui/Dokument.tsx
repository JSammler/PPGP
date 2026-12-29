/** Dokument raportu: okładka, spis, streszczenie, numerowane rozdziały, wykresy i tabele. Ten sam na ekranie i na papierze. */
import { Podpisy } from './Podpis.tsx';
import type { ReactNode } from 'react';
import { naKolorze, Znak } from './czesci.tsx';
import { Sala } from './wykresy.tsx';
import { Scena } from './Sceny.tsx';
import { dataDluga, dataKrotka, dziesiate, liczba } from './format.ts';
import type { Wynik } from '../wspolne/sesja.ts';

/** Raport opisuje okres, a dokument partyjny tylko ustalenia, więc nie ma opisu metody. */
const okresowy = (r: Raport): boolean => r.okres.includes(' – ');
export type Raport = NonNullable<Wynik<'raport'>>;
type Blok = Raport['sekcje'][number]['bloki'][number];
type Barwy = (id: string | undefined, i: number) => string;
/** Kolejne serie bez partii: stała kolejność barw, sprawdzona pod kątem daltonizmu. */
const SERIE = ['#1f5fa8', '#c2571a', '#7a4aa0', '#2f7d4f'];
const OKLADKA: Record<string, string> = { rok: 'miasto', izba: 'izba', partia: 'kongres', kadencja: 'urna', program: 'wiec', umowa: 'narada', lista: 'kongres' };
const wart = (x: number, j: string): string => `${Number.isInteger(x) ? liczba(x) : dziesiate(x)}${j}`;

function Linie({ b, kolor }: { b: Extract<Blok, { typ: 'linie' }>; kolor: Barwy }) {
  const [W, H, l, p, g, d] = [660, 250, 30, 96, 10, 24];
  const l2 = b.serie.filter((s) => s.wartosci.length);
  const n = Math.max(2, b.daty.length);
  const maks = Math.max(1, ...l2.flatMap((s) => s.wartosci));
  const krok = [1, 2, 5, 10, 20, 25, 50].find((k) => maks / k <= 5) ?? 100;
  const gora = Math.ceil((maks * 1.03) / krok) * krok;
  const x = (i: number): number => l + ((W - l - p) * i) / (n - 1);
  const y = (v: number): number => g + (H - g - d) * (1 - v / gora);
  const konce = l2.map((s, i) => ({ s, i, v: s.wartosci.at(-1)!, y: y(s.wartosci.at(-1)!) })).sort((a, c) => a.y - c.y);
  for (let k = 1; k < konce.length; k++) konce[k]!.y = Math.max(konce[k]!.y, konce[k - 1]!.y + 12);
  let dol = H - d + 4;
  for (let k = konce.length - 1; k >= 0; k--) { konce[k]!.y = Math.min(konce[k]!.y, dol); dol = konce[k]!.y - 12; }
  const co = Math.max(1, Math.round(n / 7));
  return <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${b.tytul}. ${konce.map((k) => `${k.s.nazwa} ${wart(k.v, b.jednostka)}`).join(', ')}`}>
    {Array.from({ length: Math.round(gora / krok) + 1 }, (_, k) => k * krok).map((v) => <g key={v}><path d={`M${l} ${y(v)}H${W - p}`} stroke={v ? '#e2ded3' : '#8c8676'} /><text x={l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
    {b.daty.map((t, i) => (i % co === 0 && i < n - co / 2 ? <text key={t} x={x(i)} y={H - 6} textAnchor={i ? 'middle' : 'start'}>{dataKrotka(t)}</text> : null))}
    {l2.map((s, i) => <path key={s.nazwa} d={s.wartosci.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('')} fill="none" stroke={kolor(s.partia, i)} strokeWidth="2.200" strokeLinejoin="round" />)}
    {konce.map((k) => <g key={k.s.nazwa}><circle cx={x(k.s.wartosci.length - 1)} cy={y(k.v)} r="3.500" fill={kolor(k.s.partia, k.i)} stroke="#fff" strokeWidth="1.500" /><path d={`M${W - p + 5} ${y(k.v)}L${W - p + 14} ${k.y}`} stroke={kolor(k.s.partia, k.i)} /><text x={W - p + 17} y={k.y + 4} className="podpis">{k.s.nazwa} {wart(k.v, b.jednostka)}</text></g>)}
  </svg>;
}
function Slupki({ b, kolor }: { b: Extract<Blok, { typ: 'slupki' }>; kolor: Barwy }) {
  const m = b.jednostka === '%' ? 100 : Math.max(1, ...b.pozycje.map((x) => Math.max(x.wartosc, x.przed ?? 0)));
  return <div className="r-slupki" role="list">{b.pozycje.map((x) => <div key={x.nazwa} role="listitem"><span>{x.nazwa}</span><span className="tor"><i style={{ width: `${(100 * x.wartosc) / m}%`, background: x.partia ? kolor(x.partia, 0) : SERIE[0] }} />{x.przed !== undefined && <u style={{ left: `${(100 * x.przed) / m}%` }} />}</span><b>{x.tekst ?? wart(x.wartosc, b.jednostka)}</b>{x.przed !== undefined && <small>{x.wartosc === x.przed ? 'bez zmian' : `${x.wartosc > x.przed ? '+' : '−'}${wart(Math.abs(x.wartosc - x.przed), '')}`}</small>}</div>)}</div>;
}
const Liczby = ({ l }: { l: Raport['glowne'] }) => <dl className="r-liczby">{l.map((x) => <div key={x.nazwa}><dt>{x.nazwa}</dt><dd>{x.wartosc}</dd>{x.zmiana && <dd className={`zm ${x.dobrze === 1 ? 'dobrze' : x.dobrze === -1 ? 'zle' : ''}`}>{x.zmiana}</dd>}</div>)}</dl>;

export function Dokument({ r, gracz, druk = false }: { r: Raport; druk?: boolean; gracz: { nazwa: string; skrot: string; kolor: string; logo?: string | null } }) {
  const kolor: Barwy = (id, i) => (id && r.partie[id]?.kolor) || SERIE[i % SERIE.length]!;
  let [wykres, tabela] = [0, 0];
  const blok = (b: Blok, i: number): ReactNode => {
    if (b.typ === 'tekst') return <div key={i}>{b.tekst.map((t) => <p key={t}>{t}</p>)}</div>;
    if (b.typ === 'wniosek') return <p key={i} className="r-wniosek">{b.tekst}</p>;
    if (b.typ === 'liczby') return <Liczby key={i} l={b.pozycje} />;
    if (b.typ === 'os') return <figure key={i}><figcaption><b>{b.tytul}</b></figcaption>{b.zdarzenia.length ? <ol className="r-os">{b.zdarzenia.map((z, k) => <li key={k}><time>{dataKrotka(z.data)}</time><span>{z.tekst}</span></li>)}</ol> : <p className="r-pusto">Brak wpisów.</p>}</figure>;
    if (b.typ === 'tabela') return <figure key={i} className={b.wiersze.length > 12 ? 'dluga' : ''}><figcaption><small>Tabela {++tabela}</small><b>{b.tytul}</b></figcaption>{b.wiersze.length ? <table><thead><tr>{b.kolumny.map((k) => <th key={k.nazwa} scope="col" className={k.liczba ? 'l' : ''}>{k.nazwa}</th>)}</tr></thead><tbody>{b.wiersze.map((w, k) => <tr key={k} className={w[0] === 'Razem' && k === b.wiersze.length - 1 ? 'suma' : ''}>{w.map((x, j) => <td key={j} className={b.kolumny[j]?.liczba ? 'l' : ''}>{x}</td>)}</tr>)}</tbody></table> : <p className="r-pusto">{b.pusta}</p>}</figure>;
    const nr = ++wykres;
    return <figure key={i}><figcaption><small>Wykres {nr}</small><b>{b.tytul}</b><span>{b.opis}</span></figcaption>
      {b.typ === 'linie' ? <Linie b={b} kolor={kolor} /> : b.typ === 'slupki' ? (b.pozycje.length ? <Slupki b={b} kolor={kolor} /> : <p className="r-pusto">Za mało danych.</p>) : <div className="r-izba"><Sala razem={b.kluby.reduce((a, k) => a + k.mandaty, 0)} kluby={b.kluby.map((k, q) => ({ id: k.partia, nazwa: r.partie[k.partia]?.nazwa ?? '', kolor: kolor(k.partia, 0), ile: k.mandaty, strona: q }))} /><ul>{b.kluby.map((k) => <li key={k.partia}><i style={{ background: kolor(k.partia, 0) }} />{r.partie[k.partia]?.skrot} <b>{k.mandaty}</b></li>)}</ul></div>}
    </figure>;
  };
  return <article className="dokument" lang="pl" style={{ ['--r' as string]: gracz.kolor, ['--na-r' as string]: naKolorze(gracz.kolor) }}>
    <section className="papier okladka">
      <header><span>{r.wydawca}</span><span>{r.sygnatura}</span></header>
      <Scena nazwa={OKLADKA[r.rodzaj] ?? 'miasto'} kolor={gracz.kolor} />
      <div className="tytulowa"><p>{r.nadtytul}</p><h1>{r.tytul}</h1><p className="haslo">{r.haslo}</p></div>
      <Liczby l={r.glowne} />
      <footer><Znak p={gracz} duzy /><span><b>{r.okres}</b>{r.trwa ? 'Dane wstępne, okres jeszcze trwa. ' : ''}Stan na {dataDluga(r.data)}</span></footer>
    </section>
    <section className="papier">
      <div className="r-spis"><h2>Spis treści</h2><ol>{r.sekcje.map((s) => <li key={s.id}><a href={`#r-${s.id}`} onClick={(e) => { e.preventDefault(); e.currentTarget.closest('.dokument')?.querySelector(`#r-${s.id}`)?.scrollIntoView({ block: 'start' }); }}>{s.tytul}</a></li>)}</ol></div>
      <div className="r-skrot"><h2>Najważniejsze w skrócie</h2><ul>{r.skrot.map((t) => <li key={t}>{t}</li>)}</ul></div>
      {r.sekcje.map((s, i) => <section key={s.id} id={`r-${s.id}`} className="r-sekcja"><h2><i>{i + 1}</i>{s.tytul}</h2>{s.bloki.map(blok)}</section>)}
      {!okresowy(r) && <Podpisy r={r} druk={druk} />}
      {okresowy(r) && <aside className="r-metoda"><h3>Jak powstał ten raport</h3><p>Wszystkie liczby pochodzą z danych zebranych od {r.okres.split(' – ')[0]} do {r.okres.split(' – ')[1]}. Poparcie to średnia sondaży, więc może się różnić od wyniku wyborów o kilka punktów. Zmiany podajemy względem początku okresu. Osoby są zmyślone.</p><p className="r-podpis"><span>{r.wydawca}</span><span>{dataDluga(r.data)}</span></p></aside>}
      {okresowy(r) && <Podpisy r={r} druk={druk} />}
    </section>
  </article>;
}
