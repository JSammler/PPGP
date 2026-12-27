import { useState } from 'react';
import { Info, Karta, Liczba, Pasek, Tabela, uzyjGry } from '../czesci.tsx';
import { Wyscig } from './Wyscig.tsx';
import { CECHA, dataDluga, ile, koszt, liczba, TYGODNIE, zeZnakiem, zl } from '../format.ts';
import { Mapa, odcien, Skala } from '../Mapa.tsx';
import { Slupki } from '../wykresy.tsx';

export function OsiePartii({ pozycje, srednia, kolor }: { pozycje: readonly number[]; srednia?: readonly number[]; kolor: string }) {
  const { sl } = uzyjGry();
  return <div className="osie odczytowe">{sl.osie.map((o, i) => <div key={o.id}><b>{o.nazwa}</b><span>{o.lewy}</span><Pasek ile={0} opis={`${o.nazwa}: ${pozycje[i]} w skali 1-7${srednia ? `, przeciętny wyborca ${srednia[i]}` : ''}`} /><i className="punkt" style={{ left: `calc(${(pozycje[i]! - 1) / 6} * var(--tor) + var(--poczatek))`, background: kolor }} />{srednia && <i className="punkt pusty" style={{ left: `calc(${(srednia[i]! - 1) / 6} * var(--tor) + var(--poczatek))` }} />}<span>{o.prawy}</span></div>)}</div>;
}
/** Zarząd: sześć funkcji, każda działa na inną część partii. */
function Zarzad() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const z = v.zarzad;
  return <Karta tytul="Zarząd partii" dodatek={<Info>Zarząd zbiera się co siedem tygodni. Wtedy na pulpicie pojawia się sprawa do rozstrzygnięcia. Osoba usunięta z zarządu traci sporo lojalności, a powołana zyskuje. Decyzje wbrew większości też kosztują.</Info>}>
    <ul className="zarzad">{z.funkcje.map((f) => <li key={f.id}>
      <div><b>{f.nazwa}</b> <span className={f.wplyw > 2 ? 'dobrze' : f.wplyw < -2 ? 'zle' : 'drobne'}>{f.wplyw > 0 ? '+' : ''}{f.wplyw}%</span><p className="drobne">{f.opis} Liczy się: {CECHA[f.cecha]![0].toLowerCase()}.</p></div>
      <div>{f.osoba ? <><button type="button" className="lacze" onClick={() => osoba(f.osoba!.id)}>{f.osoba.nazwa}</button> <small>{CECHA[f.cecha]![0].toLowerCase()} {f.osoba.ocena}, lojalność {f.osoba.lojalnosc}, ambicja {f.osoba.ambicja}</small></> : <span className="zle">Nikt. Praca idzie wolniej.</span>}
        <select aria-label={`${f.nazwa}: zmień osobę`} value="" disabled={zajete || v.faza === 'po'} onChange={(e) => void rob('zarzad', { funkcja: f.id, kto: e.target.value })}><option value="">Zmień…</option>{[...z.kandydaci].filter((k) => k.id !== f.osoba?.id).sort((a, b) => b.cechy[f.cecha] - a.cechy[f.cecha]).slice(0, 40).map((k) => <option key={k.id} value={k.id}>{k.nazwa}: {Math.round(k.cechy[f.cecha])}, lojalność {k.lojalnosc}{z.funkcje.some((q) => q.osoba?.id === k.id) ? ' (w zarządzie)' : ''}</option>)}</select></div>
    </li>)}</ul></Karta>;
}
/** Frakcje: ile znaczą, czego chcą i dlaczego są zadowolone albo nie. */
function Frakcje() {
  const { v, rob, zajete, osoba } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const stan = (x: number): readonly [string, string, string] => (x < 34 ? ['▼', 'bunt blisko', 'zle'] : x < 45 ? ['▽', 'niezadowolenie', 'ryzyko'] : x < 62 ? ['•', 'spokój', 'drobne'] : ['▲', 'poparcie', 'dobrze']);
  return <Karta tytul="Frakcje w partii" klasa="szeroko" dodatek={<Info>Frakcja to grupa ludzi z własnym liderem i postulatem. Niezadowolona obniża lojalność posłów, a poniżej 34 stawia ultimatum. Silna i wściekła potrafi odejść i założyć własną partię. W innych partiach działa to tak samo.</Info>}>
    {!v.wnetrze.frakcje.length ? <p className="drobne">Partia jest za mała na frakcje. Pojawią się, gdy będzie w niej więcej polityków.</p> : <ul className="frakcje">{v.wnetrze.frakcje.map((f) => { const [z, n, k] = stan(f.zadowolenie); return <li key={f.id}>
      <div><b>{f.nazwa}</b> <span className={k}>{z} {n}</span><p className="drobne">{f.opis}{f.lider && <> Na czele: <button type="button" className="lacze" onClick={() => osoba(f.lider!.id)}>{f.lider.nazwa}</button>.</>} W parlamencie: {f.wKlubie}.</p></div>
      <dl><dt>Siła w partii</dt><dd><Pasek ile={f.sila} max={100} opis={`Siła: ${f.sila}%`} kolor={ja.kolor} /> {f.sila}%</dd><dt>Zadowolenie</dt><dd><Pasek ile={f.zadowolenie} max={100} opis={`Zadowolenie: ${f.zadowolenie} na 100`} /> {f.zadowolenie}</dd></dl>
      <ul className="drobne powody">{f.powody.map((p) => <li key={p.tekst}><span className={p.ile > 0 ? 'dobrze' : 'zle'}>{p.ile > 0 ? '+' : ''}{p.ile}</span> {p.tekst}</li>)}</ul>
      <div className="wiersz"><button type="button" className="maly" disabled={zajete || v.faza === 'po' || f.rozmowaZa > 0} onClick={() => void rob('frakcja', { id: f.id, co: 'rozmowa' })}>{f.rozmowaZa > 0 ? `Rozmowa za ${ile(f.rozmowaZa, TYGODNIE)}` : 'Porozmawiaj (1 dzień lidera)'}</button>
        {f.postulat && (f.postulat.przyjety ? <span className="drobne">✓ W programie: {f.postulat.nazwa}</span> : <button type="button" className="maly" disabled={zajete || v.faza === 'po'} onClick={() => void rob('frakcja', { id: f.id, co: 'postulat' })}>Weź do programu: {f.postulat.nazwa}</button>)}</div>
    </li>; })}</ul>}</Karta>;
}
function Zaplecze() {
  const { v, rob, zajete } = uzyjGry();
  return <Karta tytul="Zaplecze partii" dodatek={<Info>Pracuje samo, co tydzień. Rozbudowa kosztuje raz, a utrzymanie stale. Kolejny poziom można dodać po ośmiu tygodniach.</Info>}><ul className="zaplecze">{v.wnetrze.zaplecze.map((z) => <li key={z.id}>
    <b>{z.nazwa}</b> <span aria-label={`Poziom ${z.poziom} z ${z.maks}`}>{'●'.repeat(z.poziom)}{'○'.repeat(z.maks - z.poziom)}</span><p>{z.stan}{z.tydzien > 0 && <span className="drobne"> · {liczba(z.tydzien)} zł tygodniowo</span>}</p><p className="drobne">{z.skutek}</p>
    <div className="wiersz">{z.nastepny && <button type="button" className="maly" disabled={zajete || v.faza === 'po' || v.moja.kasa < z.koszt!} onClick={() => void rob('zaplecze', { id: z.id, o: 1 })}>{z.nastepny}: {zl(z.koszt!)}, potem {liczba(z.tydzienPo!)} zł/tydz.</button>}{z.poziom > 0 && <button type="button" className="maly" disabled={zajete || v.faza === 'po'} onClick={() => void rob('zaplecze', { id: z.id, o: -1 })}>Ogranicz</button>}</div>
  </li>)}</ul></Karta>;
}
export function MojaPartia() {
  const { v, sl, rob, zajete } = uzyjGry();
  const m = v.moja;
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const [kredyt, ustawKredyt] = useState(500_000);
  const b = m.bilans;
  const dochody: [string, number, string][] = [['Składki', b.skladki, 'Wpłaty członków.'], ['Drobne darowizny', b.darowizny, 'Rosną razem z poparciem w sondażach.'], ...(b.sympatycy ? [['Stali wpłacający', b.sympatycy, 'Partia bez subwencji żyje z drobnych, regularnych wpłat sympatyków. Płacą chętniej, gdy partia ma rozpęd.'] as [string, number, string]] : []), ['Subwencja', b.subwencja, 'Za wynik w ostatnich wyborach: od 3% głosów dla partii i 6% dla koalicji.'], ['Biura i pensje', b.biura, m.kasa < 300_000 ? 'Tryb oszczędny: w kasie jest mniej niż 300 tys. zł, więc biura działają za nieco ponad połowę zwykłych kosztów.' : 'Rosną razem ze strukturami i liczbą członków. Gęsta sieć biur kosztuje więcej na punkt.'], ['Zaplecze', b.zaplecze, 'Młodzieżówka, biuro prasowe i eksperci.'], ...(b.aparat ? [['Rozrośnięty aparat', b.aparat, 'Partia z dużą kasą obrasta doradcami, kampaniami wizerunkowymi i kosztami, których nikt nie liczy. Zaczyna się powyżej 20 mln zł.'] as [string, number, string]] : []), ['Odsetki', b.odsetki, '9% rocznie od kredytu.']];
  const gotowe = m.listy.okregi.filter((o) => o.podpisy >= m.listy.potrzeba).length;
  return <><h1>{m.nazwa}</h1><p className="wstep">{ja.liniaNazwa}. {sl.linie.find((l) => l.id === m.linia)?.opis}.</p>
    <dl className="liczby">
      <Liczba nazwa="Członkowie" wartosc={liczba(m.czlonkowie)} info="Płacą składki, kandydują i zbierają podpisy. Bez naboru ich ubywa." />
      <Liczba nazwa="Rozpoznawalność" wartosc={`${m.znajomosc}%`} info="Ilu wyborców w ogóle słyszało o partii. Na nieznaną partię prawie nikt nie głosuje." />
      <Liczba nazwa="Ocena lidera" wartosc={m.ocenaLidera} info="50 to ocena obojętna. Powoli wraca do środka." />
      <Liczba nazwa="Wiarygodność" wartosc={m.wiarygodnosc} info="Spada po zmianach programu, zbyt drogich obietnicach i zerwanych umowach. 50 to ocena obojętna." />
      <Liczba nazwa="Struktury" wartosc={m.strukturySrednio} info="Średnia z województw, w skali 0-100." />
    </dl>
    <div className="dwie">
      <Karta tytul="Pieniądze" dodatek={<b className={m.kasa < 0 ? 'zle' : ''}>{zl(m.kasa)}</b>}>
        <table><tbody>{dochody.map(([n, x, o]) => <tr key={n}><th scope="row">{n} <Info nazwa={n}>{o}</Info></th><td className="l">{x ? `${zeZnakiem(x, liczba)} zł` : '0 zł'}</td></tr>)}<tr className="suma"><th scope="row">Razem na tydzień</th><td className="l">{zeZnakiem(b.razem, liczba)} zł</td></tr></tbody></table>
        <form className="wiersz" onSubmit={(e) => { e.preventDefault(); void rob('kredyt', { zl: kredyt }); }}><label>Kredyt<select value={kredyt} onChange={(e) => ustawKredyt(Number(e.target.value))}>{[500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000].map((x) => <option key={x} value={x} disabled={x > m.maksKredyt}>{zl(x)}</option>)}</select></label><button type="submit" disabled={zajete || kredyt > m.maksKredyt || v.faza === 'po'}>Weź kredyt</button></form>
        <p className="drobne">{m.maksKredyt > 0 ? `Bank pożyczy najwyżej ${zl(m.maksKredyt)}.` : 'Bank odmawia: partia nie ma pewnych dochodów.'} {m.kredyt > 0 && `Obecny dług: ${zl(m.kredyt)}.`}</p>
      </Karta>
      <Karta tytul={`${ja.lider}, ${m.lider.wiek} l.`} dodatek={<span className="drobne">{sl.przeszlosci.find((x) => x.id === m.lider.przeszlosc)?.nazwa}</span>}>
        <Slupki opis="Cechy lidera" max={100} dane={sl.cechy.map((c) => ({ id: c, nazwa: CECHA[c]![0], kolor: 'var(--akcent)', ile: m.lider.cechy[c], tekst: String(Math.round(m.lider.cechy[c])), dymek: CECHA[c]![1] }))} />
      </Karta>
      <Wyscig />
      <Frakcje />
      <Zarzad />
      <Zaplecze />
      <Karta tytul="Program" dodatek={<Info>Pełny punkt to stanowisko partii, pusty to przeciętny wyborca według badań. Bliżej nie zawsze znaczy lepiej: liczą się wyborcy, którzy są w Twoim zasięgu.</Info>}>
        <OsiePartii pozycje={ja.pozycje} srednia={v.spoleczenstwo.osie.map((o) => o.srednia)} kolor={ja.kolor} />
        <h3>Obietnice</h3>
        {m.obietnice.length ? <><ul>{m.obietnice.map((o) => { const p = sl.programy.find((x) => x.id === o.program)!; return <li key={o.program}>{p.nazwa} <span className="drobne">{koszt(p.kosztMld)}</span></li>; })}</ul><p className={m.kosztObietnic > m.budzetObietnic ? 'zle' : 'drobne'}>Razem {m.kosztObietnic.toLocaleString('pl-PL')} mld zł rocznie. Ekonomiści uznają za realne do {m.budzetObietnic} mld zł.</p></> : <p className="drobne">Partia niczego jeszcze nie obiecała.</p>}
      </Karta>
      <Karta tytul="Rejestracja i listy">
        {!m.zarejestrowana ? <><p>Partia nie jest jeszcze w ewidencji. {m.rejestracja.tygodniDoDecyzji === null ? 'Zbierz podpisy, a wniosek trafi do sądu.' : `Sąd zdecyduje za ok. ${ile(m.rejestracja.tygodniDoDecyzji, TYGODNIE)}.`}</p><Pasek ile={Math.min(m.rejestracja.podpisy, m.rejestracja.potrzeba)} max={m.rejestracja.potrzeba} opis="Podpisy do rejestracji partii" /><p className="drobne">{liczba(m.rejestracja.podpisy)} z {liczba(m.rejestracja.potrzeba)} podpisów</p></> : <p>Partia jest zarejestrowana.</p>}
        {v.faza === 'kampania' && m.zarejestrowana ? <><p>Podpisy pod listami: komplet w {gotowe} z {m.listy.okregi.length} okręgów, termin {dataDluga(v.wybory.terminList!)}.{m.listy.zwolnienie ? ' Po zarejestrowaniu list w co najmniej połowie okręgów reszta nie wymaga podpisów.' : ''}</p>
          <details><summary>Okręgi</summary><Tabela opis="Podpisy i kandydaci w okręgach" glowka={['Okręg', 'Podpisy', 'Kandydaci', 'Mandaty']} wiersze={m.listy.okregi.map((o) => [sl.okregi[o.okreg]!.nazwa, `${o.podpisy >= m.listy.potrzeba ? '✓ ' : ''}${liczba(o.podpisy)}`, o.kandydaci, o.mandaty])} /></details></>
          : v.faza === 'przed' && <p className="drobne">Podpisy pod listami ({liczba(m.listy.potrzeba)} w okręgu) wolno zbierać dopiero po zarządzeniu wyborów. Kandydatów dostarczają struktury i członkowie.</p>}
      </Karta>
      <Karta tytul="Struktury w województwach">
        <Mapa mala nazwa="Struktury partii w województwach. Te same liczby są w tabeli obok." jednostki={sl.jednostki} kolor={(i) => odcien((m.struktury[sl.jednostki[i]!.woj] ?? 0) / 100)} opis={(i) => ({ tytul: sl.wojewodztwa.find((w) => w.id === sl.jednostki[i]!.woj)!.nazwa, wiersze: [['struktury', String(m.struktury[sl.jednostki[i]!.woj])]] })} /><Skala od="0" do="100" />
      </Karta>
      <Karta tytul="Ranking województw"><Slupki opis="Struktury" max={100} dane={sl.wojewodztwa.map((w) => ({ id: w.id, nazwa: w.nazwa, kolor: 'var(--akcent)', ile: m.struktury[w.id]!, tekst: String(m.struktury[w.id]) })).sort((x, y) => y.ile - x.ile)} /></Karta>
    </div>
  </>;
}
