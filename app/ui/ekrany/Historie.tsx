/** Historie: wątki z ludźmi, epoki, wypowiedzi, skutki ustaw po latach, osiągnięcia i plansza dziejów partii. */
import { useState } from 'react';
import { Info, Karta, Kropka, Pasek, Stan, uzyjDanych, uzyjGry, uzyjPartii, Zakladki } from '../czesci.tsx';
import { Odznaka, Portret, Scena } from '../Sceny.tsx';
import { Linie } from '../wykresy.tsx';
import { dataDluga, dataKrotka, dziesiate, ile, liczba, MANDATY, TYGODNIE } from '../format.ts';

export function Historie() {
  const { v } = uzyjGry();
  const [z, ustaw] = useState('watki');
  return <><h1>Historie</h1><Zakladki lista={[['watki', `Ludzie i sprawy${v.fabuly.aktywne.length ? ` (${v.fabuly.aktywne.length})` : ''}`], ['epoki', 'Epoki'], ['slowa', 'Co mówiliśmy'], ['reformy', 'Ustawy po latach'], ['partia', 'Dzieje partii i osiągnięcia']]} wybrana={z} wybierz={ustaw} />
    {z === 'watki' ? <Watki /> : z === 'epoki' ? <Epoki /> : z === 'slowa' ? <Slowa /> : z === 'reformy' ? <Reformy /> : <Dzieje />}</>;
}
type Rola = { nazwa: string; plec: 'k' | 'm'; wiek: number; id?: string; partia?: string };
function Obsada({ l }: { l: readonly Rola[] }) {
  const { osoba } = uzyjGry();
  const partia = uzyjPartii();
  return <ul className="obsada">{l.map((o) => <li key={o.nazwa}><Portret o={o} kolor={partia(o.partia ?? '')?.kolor ?? '#6b7280'} />{o.id ? <button type="button" className="lacze" onClick={() => osoba(o.id!)}>{o.nazwa}</button> : <span>{o.nazwa}</span>}</li>)}</ul>;
}
const Przebieg = ({ l }: { l: readonly { data: string; tytul: string; wybor: string }[] }) => <ol className="przebieg-watku">{l.map((x, i) => <li key={i}><time>{dataKrotka(x.data)}</time><span><b>{x.tytul}</b>{x.wybor && <small>Twój wybór: {x.wybor}</small>}</span></li>)}</ol>;
function Watki() {
  const { v, idz } = uzyjGry();
  const partia = uzyjPartii();
  const f = v.fabuly;
  return <><p className="wstep">Opowieści, które ciągną się miesiącami. Bohaterowie pamiętają Twoje decyzje i potrafią wrócić po latach.</p>
    {f.aktywne.map((a) => <article key={a.nr} className="historia"><Scena nazwa={a.obraz} kolor={v.moja.kolor} ludzie={a.obsada.slice(0, 3).map((o) => ({ ...o, kolor: partia(o.partia ?? '')?.kolor ?? '#6b7280' }))} /><div><h2>{a.nazwa}</h2><p>{a.opis}</p><Obsada l={a.obsada} /><Przebieg l={a.przebieg} />{a.czeka ? <p><b>Czeka na Twoją decyzję.</b> <button type="button" onClick={() => idz('pulpit')}>Do biura</button></p> : <p className="drobne">Trwa {ile(Math.max(1, a.tygodni), TYGODNIE)}. Ciąg dalszy nastąpi.</p>}</div></article>)}
    {!f.aktywne.length && <Karta><p>Teraz nie toczy się żadna historia. Kolejna zacznie się, gdy ktoś zadzwoni nie w porę.</p></Karta>}
    {f.minione.length > 0 && <><h2>Zakończone</h2><div className="dwie">{f.minione.map((a) => <article key={a.nr} className="historia mala"><Scena nazwa={a.obraz} kolor={v.moja.kolor} /><div><h3>{a.nazwa}</h3><p className={a.ton > 0 ? 'dobrze' : a.ton < 0 ? 'zle' : ''}><b>{a.zakonczenie}</b></p><p>{a.tekst}</p><details><summary>{dataDluga(a.od)} – {dataDluga(a.do)}</summary><Obsada l={a.obsada} /><Przebieg l={a.przebieg} /></details></div></article>)}</div></>}
    <p className="drobne">Poznane historie: {f.widziane} z {f.wszystkie}.</p></>;
}
/** Epoka w toku: baner w biurze i pełny opis tutaj. */
export function BanerEpoki() {
  const { v, idz } = uzyjGry();
  const e = v.epoki.trwa;
  if (!e) return null;
  return <button type="button" className="epoka-baner" onClick={() => idz('historie')}><Scena nazwa={e.obraz} kolor={v.moja.kolor} /><span><small>Epoka, {ile(e.tygodni + 1, TYGODNIE)}</small><b>{e.nazwa}</b><em>{e.etapy[e.etap]}: {e.tekst}</em></span></button>;
}
function Epoki() {
  const { v } = uzyjGry();
  const e = v.epoki.trwa;
  return <><p className="wstep">Czasem świat zmienia wszystkim zasady naraz. Epoka trwa miesiącami, a wyborcy długo pamiętają, kto się wtedy sprawdził.</p>
    {e ? <article className="historia"><Scena nazwa={e.obraz} kolor={v.moja.kolor} /><div><h2>{e.nazwa}</h2><p>{e.opis}</p><ol className="etapy-epoki">{e.etapy.map((t, i) => <li key={t} aria-current={i === e.etap ? 'step' : undefined} className={i < e.etap ? 'byl' : ''}>{t}</li>)}</ol><p><b>Teraz:</b> {e.tekst}</p><p className="drobne">Od {dataDluga(e.od)}.</p>{e.wybory.length > 0 && <ul className="punkty">{e.wybory.map((w) => <li key={w}>{w}</li>)}</ul>}</div></article> : <Karta><p>Trwają zwykłe czasy. To też trzeba umieć wykorzystać.</p></Karta>}
    {v.epoki.minione.map((m) => <Karta key={m.od} tytul={m.nazwa} dodatek={<span className="termin">{dataDluga(m.od)} – {dataDluga(m.do)}</span>}><p>{m.tekst}</p></Karta>)}</>;
}
function Slowa() {
  const l = uzyjDanych('slowa');
  if (!l) return <Stan tytul="Szukamy nagrań" />;
  return <Karta tytul="Archiwum wypowiedzi" dodatek={<Info>To, co partia powiedziała publicznie. Gdy zrobisz coś przeciwnego, rywale i dziennikarze to wyciągną. Im starsze słowa, tym słabiej działają.</Info>}>
    {l.length ? <ul className="slowa">{l.map((x) => <li key={x.nr} className={x.zagrozenie ? 'grozi' : ''}><q>{x.tekst}</q><small>{x.gdzie}, {dataDluga(x.data)}</small>{x.zagrozenie && <p className="powod">Uwaga: {x.zagrozenie}</p>}{x.wypomniane && <p className="drobne">Wypomniano nam to {dataDluga(x.wypomniane)}.</p>}</li>)}</ul> : <p className="drobne">Partia nie powiedziała jeszcze niczego, co warto by cytować.</p>}</Karta>;
}
const WERDYKT = { sukces: ['✓ Zadziałało', 'dobrze'], czesciowo: ['◐ Częściowo', ''], porazka: ['✕ Nie zadziałało', 'zle'] } as const;
function Reformy() {
  const r = uzyjDanych('reformy');
  const partia = uzyjPartii();
  if (!r) return <Stan tytul="Eksperci liczą" />;
  return <><Karta tytul="Co wyszło z ustaw" dodatek={<Info>Po dwóch, trzech latach eksperci porównują zapowiedzi ze skutkami. Odejmują to, co zmieniło się w całym kraju bez związku z ustawą. Wyborcy pamiętają, kto ją wprowadził.</Info>}>
    {r.ocenione.length ? <ul className="reformy">{r.ocenione.map((o) => { const w = WERDYKT[o.werdykt as keyof typeof WERDYKT] ?? [o.werdykt, '']; return <li key={o.program + o.data}><b><Kropka kolor={partia(o.kto)?.kolor ?? '#888'} />{o.nazwa}</b><span className={w[1]}>{w[0]}</span><span className="przed-po"><small>{o.problemNazwa}</small><Pasek ile={o.po} znacznik={o.przed} opis={`${o.problemNazwa}: było ${Math.round(o.przed)}, jest ${Math.round(o.po)}`} /><small>{Math.round(o.przed)} → {Math.round(o.po)}, zapowiadano poprawę o {dziesiate(Math.abs(o.zapowiedz))}. Inne sprawy kraju w tym czasie: {o.tlo > 0.5 ? `gorzej o ${dziesiate(o.tlo)}` : o.tlo < -0.5 ? `lepiej o ${dziesiate(-o.tlo)}` : 'bez zmian'}</small></span></li>; })}</ul> : <p className="drobne">Na pierwsze oceny trzeba poczekać około dwóch lat od wejścia ustawy w życie.</p>}</Karta>
    {r.czekaja.length > 0 && <Karta tytul="Czekają na ocenę"><ul className="glosowania-krotko">{r.czekaja.slice(0, 20).map((x) => <li key={x.program}><Kropka kolor={partia(x.kto)?.kolor ?? '#888'} /><span>{x.nazwa}</span><small>za {ile(x.zostalo, TYGODNIE)}</small></li>)}</ul></Karta>}</>;
}
function Dzieje() {
  const { v } = uzyjGry();
  const h = uzyjDanych('historiaPartii');
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  if (!h) return <Stan tytul="Otwieramy album" />;
  const zdobyte = h.osiagniecia.filter((o) => o.data);
  return <><section className="dzieje-plansza"><Scena nazwa="kongres" kolor={ja.kolor} ludzie={[{ nazwa: ja.lider, plec: ja.plecLidera, wiek: ja.wiekLidera, kolor: ja.kolor, nastroj: 'radosc' }]} /><div><h2>{ja.nazwa}</h2><p>Najwyżej w sondażach: <b>{dziesiate(h.szczyt.v)}%</b> ({dataDluga(h.szczyt.data)}).{h.wybory.length > 0 && ` Wyniki wyborów: ${h.wybory.map((w) => `${w.data.slice(0, 4)}: ${dziesiate(w.procent)}% (${ile(w.mandaty, MANDATY)})`).join(', ')}.`}</p></div></section>
    {h.sondaze.length > 2 && <Karta tytul="Droga partii"><Linie opis="Poparcie partii od początku gry" x={h.sondaze.map((x) => x.data)} podpisX={dataKrotka} wysokosc={240} serie={[{ id: ja.id, nazwa: ja.skrot, kolor: ja.kolor, punkty: h.sondaze.map((x) => x.v), gruba: true }]} /></Karta>}
    <Karta tytul={`Osiągnięcia: ${zdobyte.length} z ${h.osiagniecia.length}`}><ul className="osiagniecia">{[...h.osiagniecia].sort((a, b) => Number(!!b.data) - Number(!!a.data) || Number(a.odStartu) - Number(b.odStartu)).map((o) => <li key={o.id} className={o.data ? 'jest' : ''}><Odznaka nazwa={o.obraz} jest={!!o.data} /><div><b>{o.nazwa}</b><p>{o.opis}</p>{o.data ? <small>{dataDluga(o.data)}</small> : o.odStartu ? <small>tę partię to nie dotyczy: warunek był spełniony na starcie</small> : o.prog > 1 ? <span className="z-paskiem"><Pasek ile={Math.min(o.teraz, o.prog)} max={o.prog} opis={`${o.teraz} z ${o.prog}`} /><small>{liczba(o.teraz)} z {liczba(o.prog)}</small></span> : null}</div></li>)}</ul></Karta>
    <Karta tytul="Najważniejsze daty"><ol className="r-os">{[...h.zdarzenia].reverse().map((z, i) => <li key={i}><time>{dataDluga(z.data)}</time><span>{z.tekst}</span></li>)}</ol></Karta></>;
}
