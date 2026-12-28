/** Jedna skrzynka na wszystko, co czeka na decyzję: najważniejsze na górze, każda sprawa z ilustracją i ludźmi, których dotyczy. */
import { useState, type ReactNode } from 'react';
import { Karta, uzyjGry, uzyjPartii, Wskazowki } from '../czesci.tsx';
import { obrazDla, Scena, type WScenie } from '../Sceny.tsx';
import { KartaOferty } from './Wybory.tsx';
import { Zmiany } from './Biuro.tsx';
import { ile, TYGODNIE } from '../format.ts';

const NAZWA: Record<string, string> = { wstrzas: 'nagłe zdarzenie', 'dawna-sprawa': 'dawna afera', odplyw: 'kryzys zaufania', budowa: 'budowa', cel: 'cel kwartału', boom: 'fala poparcia', idea: 'moda na ideę', spolka: 'spółki państwowe', 'zadanie-org': 'organizacje', protest: 'protest', kryzys: 'kryzys', 'kryzys-opozycja': 'kryzys', sledcza: 'komisja śledcza', przywodztwo: 'kongres', kontrasygnata: 'podpis', gosc: 'dyplomacja', 'rozmowy-gosc': 'dyplomacja', glosowanie: 'Sejm', dlug: 'Sejm', posel: 'klub', zarzad: 'zarząd partii', frakcja: 'frakcje w partii', miedzy: 'inne partie', debata: 'debata', sad: 'sąd', sedzia: 'Trybunał', wyrok: 'Trybunał', 'oferta-rzadu': 'negocjacje koalicyjne', lokalna: 'samorząd', unia: 'Unia', gwiazda: 'partia', 'koalicja-lokalna': 'samorząd', kampania: 'kampania', glowa: 'wybory prezydenckie', 'glowa-druga': 'wybory prezydenckie', 'druga-miasta': 'druga tura w miastach', fabula: 'historia', epoka: 'epoka', slowa: 'archiwum wypowiedzi', budzet: 'budżet państwa' };
interface List { klucz: string; tytul: string; rodzaj: string; tygodni: number; pilne: boolean; waga: number; obraz: string; tresc: ReactNode }
export function Skrzynka() {
  const { v, rob, zajete, decyzje, idz } = uzyjGry();
  const partia = uzyjPartii();
  const [wybrany, ustaw] = useState<string | null>(null);
  const barwa = (id: string | undefined): string => partia(id ?? '')?.kolor ?? '#6b7280';
  const tura = v.tura.dni ? 1 : v.tura.ile;
  const l: List[] = [
    ...v.sprawy.map((w): List => { const ludzie: WScenie[] = w.postacie.slice(0, 4).map((o) => ({ ...o, kolor: barwa(o.partia) })); const obraz = obrazDla(w.obraz, w.typ);
      return { klucz: w.klucz, tytul: w.tytul, rodzaj: w.watek ?? NAZWA[w.typ] ?? 'rząd i parlament', tygodni: w.tygodni, pilne: w.tygodni <= 1, waga: w.wazna ? 2 : 1, obraz, tresc: <><Scena nazwa={obraz} kolor={v.moja.kolor} ludzie={ludzie} dzieci={w.watek ? <span className="nazwa-watku">{w.watek}</span> : undefined} /><p>{w.tekst}</p>
        <div className="opcje">{w.opcje.map((o) => <button type="button" key={o.id} disabled={zajete} onClick={() => { void rob('sprawa', { klucz: w.klucz, opcja: o.id }).then((x) => { if (x.ok && (w.typ === 'misja' || w.typ === 'budzet') && o.id === 'sam') idz('rzad'); if (x.ok && w.typ === 'oferta-rzadu' && o.id === 'rozmowy') idz('rzad'); }); }}><b>{o.tekst}</b><span>{o.opis}</span></button>)}</div></> }; }),
    ...v.wydarzenia.map((w): List => { const obraz = obrazDla(null, w.kategoria); return { klucz: w.klucz, tytul: w.tytul, rodzaj: w.kategoria, tygodni: w.termin, pilne: w.termin <= tura, waga: 1, obraz, tresc: <><Scena nazwa={obraz} kolor={v.moja.kolor} /><p>{w.tekst}</p>
      <div className="opcje">{w.opcje.map((o, i) => <button type="button" key={i} disabled={zajete} onClick={() => void rob('decyzja', { klucz: w.klucz, opcja: i })}><b>{o.tekst}</b><span>{o.ryzyko}</span><Wskazowki lista={o.skutki} /></button>)}</div></> }; }),
    ...v.oferty.map((o): List => ({ klucz: `${o.arena}/${o.od}`, tytul: `Oferta: ${partia(o.od)?.nazwa ?? ''}`, rodzaj: o.arenaNazwa, tygodni: o.tygodni, pilne: o.tygodni <= 1, waga: 2, obraz: 'kawiarnia', tresc: <KartaOferty o={o} /> })),
  ].sort((a, b) => Number(b.pilne) - Number(a.pilne) || b.waga - a.waga || a.tygodni - b.tygodni);
  const x = l.find((y) => y.klucz === wybrany) ?? l[0];
  return <>
    {decyzje.map((d, i) => <Karta key={`d${i}`} tytul={d.tytul} klasa="rozstrzygniete"><p className="drobne">Twoja decyzja: {d.wybor}</p><p>{d.opis}</p><Zmiany lista={d.zmiany} puste="Na razie nic się nie zmieniło. Skutki przyjdą później albo zależą od innych." /></Karta>)}
    {x && <section className="skrzynka" aria-label={`Do decyzji: ${l.length}`}><header><h2>Do decyzji <em>{l.length}</em></h2>{l.length > 1 && <p className="drobne">Najpilniejsze na górze. Resztę możesz zostawić na później.</p>}</header>
      {l.length > 1 && <ul className="listy" role="group" aria-label="Sprawy">{l.map((y) => <li key={y.klucz}><button type="button" aria-pressed={y.klucz === x.klucz} onClick={() => ustaw(y.klucz)}><Scena nazwa={y.obraz} kolor={v.moja.kolor} /><span><b>{y.tytul}</b><small className={y.pilne ? 'zle' : ''}>{y.waga > 1 && '★ '}{y.rodzaj} · {y.pilne ? 'ostatni tydzień' : ile(y.tygodni, TYGODNIE)}</small></span></button></li>)}</ul>}
      <article key={x.klucz} className="wydarzenie"><header><h3>{x.tytul}</h3><span className="termin">{x.rodzaj} · {x.pilne ? 'ostatnia tura na decyzję' : `${ile(x.tygodni, TYGODNIE)} na decyzję`}</span></header>{x.tresc}</article></section>}
  </>;
}
