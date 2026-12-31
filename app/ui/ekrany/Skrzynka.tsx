/** Jedna skrzynka na wszystko, co czeka na decyzję: najważniejsze na górze, każda sprawa z ilustracją i ludźmi, których dotyczy. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info, Karta, uzyjGry, uzyjPartii, Wskazowki } from '../czesci.tsx';
import { obrazDla, Scena, type WScenie } from '../Sceny.tsx';
import { KartaOferty } from './Wybory.tsx';
import { Zmiany } from './Biuro.tsx';
import { gdzieGosc, toGosc, toSzczyt } from './Rozmowy.tsx';
import { dataKrotka, ile, TYGODNIE } from '../format.ts';

const NAZWA: Record<string, string> = { wstrzas: 'nagłe zdarzenie', 'dawna-sprawa': 'dawna afera', odplyw: 'kryzys zaufania', budowa: 'budowa', cel: 'cel kwartału', boom: 'fala poparcia', idea: 'moda na ideę', spolka: 'spółki państwowe', 'zadanie-org': 'organizacje', protest: 'protest', kryzys: 'kryzys', 'kryzys-opozycja': 'kryzys', sledcza: 'komisja śledcza', przywodztwo: 'kongres', kontrasygnata: 'podpis', gosc: 'dyplomacja', 'rozmowy-gosc': 'dyplomacja', glosowanie: 'Sejm', dlug: 'Sejm', posel: 'klub', zarzad: 'zarząd partii', frakcja: 'frakcje w partii', miedzy: 'inne partie', debata: 'debata', sad: 'sąd', sedzia: 'Trybunał', wyrok: 'Trybunał', 'oferta-rzadu': 'negocjacje koalicyjne', lokalna: 'samorząd', unia: 'Unia', gwiazda: 'partia', 'koalicja-lokalna': 'samorząd', kampania: 'kampania', glowa: 'wybory prezydenckie', 'glowa-druga': 'wybory prezydenckie', 'druga-miasta': 'druga tura w miastach', fabula: 'historia', epoka: 'epoka', slowa: 'archiwum wypowiedzi', budzet: 'budżet państwa' };
interface List { klucz: string; tytul: string; rodzaj: string; tygodni: number; pilne: boolean; waga: number; obraz: string; tresc: ReactNode }
export function Skrzynka() {
  const { v, rob, zajete, wynik, zamknijWynik, idz, doSejmu } = uzyjGry();
  const partia = uzyjPartii();
  const [wybrany, ustaw] = useState<string | null>(null);
  const barwa = (id: string | undefined): string => partia(id ?? '')?.kolor ?? '#6b7280';
  const tura = v.tura.dni ? 1 : v.tura.ile;
  const l: List[] = [
    ...v.sprawy.map((w): List => { const ludzie: WScenie[] = w.postacie.slice(0, 4).map((o) => ({ ...o, kolor: barwa(o.partia) })); const obraz = obrazDla(w.obraz, w.typ);
      return { klucz: w.klucz, tytul: w.tytul, rodzaj: w.watek ?? NAZWA[w.typ] ?? 'rząd i parlament', tygodni: w.tygodni, pilne: w.tygodni <= 1, waga: w.wazna ? 2 : 1, obraz, tresc: <><Scena nazwa={obraz} kolor={v.moja.kolor} ludzie={ludzie} dzieci={w.watek ? <span className="nazwa-watku">{w.watek}</span> : undefined} /><p>{w.tekst}</p>
        <div className="opcje">{w.opcje.map((o) => <button type="button" key={o.id} disabled={zajete} onClick={() => { void rob('sprawa', { klucz: w.klucz, opcja: o.id }).then((x) => { if (x.ok && (w.typ === 'misja' || w.typ === 'budzet') && o.id === 'sam') idz('rzad'); if (x.ok && w.typ === 'oferta-rzadu' && o.id === 'rozmowy') idz('rzad'); }); }}><b>{o.tekst}</b><span>{o.opis}</span></button>)}</div>{v.faza !== 'po' && (toGosc(w) || toSzczyt(w)) && <p className="przyciski lewo"><button type="button" onClick={() => doSejmu(toSzczyt(w) ? 'radaue' : gdzieGosc(v)[0])}>{toSzczyt(w) ? 'Usiądź przy stole szczytu' : gdzieGosc(v)[1]}</button><span className="drobne">Ten sam wybór, tylko na miejscu.</span></p>}</> }; }),
    ...v.wydarzenia.map((w): List => { const obraz = obrazDla(null, w.kategoria); return { klucz: w.klucz, tytul: w.tytul, rodzaj: w.kategoria, tygodni: w.termin, pilne: w.termin <= tura, waga: 1, obraz, tresc: <><Scena nazwa={obraz} kolor={v.moja.kolor} /><p>{w.tekst}</p>
      <div className="opcje">{w.opcje.map((o, i) => <button type="button" key={i} disabled={zajete} onClick={() => void rob('decyzja', { klucz: w.klucz, opcja: i })}><b>{o.tekst}</b><span>{o.ryzyko}</span><Wskazowki lista={o.skutki} /></button>)}</div></> }; }),
    ...v.oferty.map((o): List => ({ klucz: `${o.arena}/${o.od}`, tytul: `Oferta: ${partia(o.od)?.nazwa ?? ''}`, rodzaj: o.arenaNazwa, tygodni: o.tygodni, pilne: o.tygodni <= 1, waga: 2, obraz: 'kawiarnia', tresc: <KartaOferty o={o} /> })),
  ].sort((a, b) => Number(b.pilne) - Number(a.pilne) || b.waga - a.waga || a.tygodni - b.tygodni);
  const x = l.find((y) => y.klucz === wybrany) ?? l[0];
  const ramka = useRef<HTMLElement>(null);
  const dalej = useRef<HTMLButtonElement>(null);
  // Skutki pokazują się dokładnie tam, gdzie przed chwilą była karta, i czekają, aż gracz je przeczyta
  useEffect(() => { ramka.current?.scrollIntoView({ block: 'nearest' }); if (wynik) dalej.current?.focus({ preventScroll: true }); }, [wynik]);
  if (wynik) return <section ref={ramka} className="skrzynka skutki-decyzji" aria-label="Skutki decyzji">
    <article aria-live="polite"><header><h3>{wynik.tytul}</h3><span className="termin">rozstrzygnięte</span></header>
      <Scena nazwa={wynik.obraz} kolor={v.moja.kolor} />
      <p className="moj-wybor">Twoja decyzja: <b>{wynik.wybor}</b></p><p className="skutek-opis">{wynik.opis}</p>
      <h4>Co się zmieniło</h4><Zmiany lista={wynik.zmiany} puste="Na razie nic. Skutki przyjdą później albo zależą od innych." />
      <p className="przyciski"><button type="button" ref={dalej} className="glowny" onClick={() => { ustaw(null); zamknijWynik(); }}>{l.length ? `Następna sprawa (${l.length})` : 'Gotowe'}</button></p></article></section>;
  if (!x) return null;
  return <section ref={ramka} className="skrzynka" aria-label={`Do decyzji: ${l.length}`}><header><h2>Do decyzji <em>{l.length}</em></h2>{l.length > 1 && <p className="drobne">Najpilniejsze na początku. Resztę możesz zostawić na później.</p>}</header>
    {l.length > 1 && <ul className="listy" role="group" aria-label="Sprawy">{l.map((y) => <li key={y.klucz}><button type="button" aria-pressed={y.klucz === x.klucz} onClick={() => ustaw(y.klucz)}><Scena nazwa={y.obraz} kolor={v.moja.kolor} /><span><b>{y.tytul}</b><small className={y.pilne ? 'zle' : ''}>{y.waga > 1 && '★ '}{y.rodzaj} · {y.pilne ? 'ostatni tydzień' : ile(y.tygodni, TYGODNIE)}</small></span></button></li>)}</ul>}
    <article key={x.klucz} className="wydarzenie"><header><h3>{x.tytul}</h3><span className="termin">{x.rodzaj} · {x.pilne ? 'ostatnia tura na decyzję' : `${ile(x.tygodni, TYGODNIE)} na decyzję`}</span></header>{x.tresc}</article></section>;
}
const TEMPA = [['wazne', 'tylko najważniejsze'], ['zwykle', 'do trzech naraz'], ['wszystko', 'wszystkie']] as const;
/** Co w tym czasie załatwił sztab i ile spraw ma w ogóle trafiać do lidera. */
export function ZalatwioneSztabu() {
  const { v, poprzedni, rob, zajete } = uzyjGry();
  const od = poprzedni?.tydzien ?? v.tydzien - 6;
  const l = v.zalatwione.filter((x) => x.tydzien > od);
  return <Karta tytul="Sztab załatwił za Ciebie" dodatek={<Info>Każda sprawa wydarzyła się naprawdę i ma skutki. Do Ciebie trafia to, co waży najwięcej. Wątki, kryzysy, budżet i rządowe rozmowy zawsze są Twoje.</Info>}>
    <label className="tempo">Sprawy dla mnie <select value={v.tempo} disabled={zajete} onChange={(e) => void rob('tempoGry', { tempo: e.target.value as typeof v.tempo })}>{TEMPA.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
    {l.length ? <ul className="zalatwione">{l.map((x, i) => <li key={`${x.tydzien}/${i}`}><details><summary><time>{dataKrotka(x.data)}</time> <b>{x.tytul}</b> <span>{x.wybor}</span></summary><p>{x.opis}</p><Zmiany lista={x.zmiany} puste="Bez widocznych skutków." /></details></li>)}</ul> : <p className="drobne">Ostatnio nic. Drobne sprawy pojawią się tutaj razem ze skutkami.</p>}
  </Karta>;
}
/** Wieści z kraju z ostatniej tury. */
export function PrzegladPrasy() {
  const { v, poprzedni } = uzyjGry();
  const [wszystkie, ustaw] = useState(false);
  const od = poprzedni?.tydzien ?? v.tydzien - 6;
  const nowe = v.prasa.filter((x) => x.tydzien > od);
  const l = wszystkie ? v.prasa.slice(0, 40) : nowe.slice(0, 6);
  if (!v.prasa.length) return null;
  return <Karta tytul="Przegląd prasy" klasa="prasa"><ul>{l.map((x) => <li key={`${x.tydzien}/${x.tytul}`}><small>{x.dzial} · {dataKrotka(x.data)}</small><b>{x.tytul}</b><p>{x.tekst}</p></li>)}</ul>
    {v.prasa.length > l.length || wszystkie ? <button type="button" className="lacze" onClick={() => ustaw(!wszystkie)}>{wszystkie ? 'Pokaż najnowsze' : 'Starsze wydania'}</button> : null}</Karta>;
}
