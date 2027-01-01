import { useEffect, useState } from 'react';
import type { PrognozaGracza } from '../../../engine/src/index.ts';
import { wolaj } from '../klient.ts';
import { Info, Karta, Kropka, Tabela, uzyjGry } from '../czesci.tsx';
import { Przeplywy } from './Przeplywy.tsx';
import { Linie, Slupki } from '../wykresy.tsx';
import { dataDluga, dataKrotka, dziesiate, liczba, zeZnakiem } from '../format.ts';

/** Wspólne listy liczą się w wyborach razem, a pracownie pytają o partie osobno. */
export function WspolneListy() {
  const { v } = uzyjGry();
  if (!v.komitetySondaz.length) return null;
  return <div className="wspolne"><h3>Wspólne listy razem</h3><ul>{v.komitetySondaz.map((k) => <li key={k.nazwa}><span>{k.czlonkowie.map((id) => <Kropka key={id} kolor={v.partie.find((p) => p.id === id)?.kolor ?? '#888'} />)}{k.nazwa}</span><b>{dziesiate(k.sondaz)}%</b></li>)}</ul><p className="drobne">W dniu wyborów ich wynik podamy łącznie. Próg: {v.prog.komitet}% dla listy jednej partii, {v.prog.koalicja}% dla koalicji.</p></div>;
}
/** Po wyborach: o ile pomyliły się pracownie, a co zmieniło się w samym dniu głosowania. */
function SondazeAWynik() {
  const { v } = uzyjGry();
  const [ktore, ustaw] = useState(0);
  const lista = [...v.sondazeAWynik].reverse();
  const a = lista[ktore];
  if (!a) return null;
  const p = (id: string) => v.partie.find((x) => x.id === id);
  return <Karta tytul="Sondaże a wynik" dodatek={lista.length > 1 ? <select aria-label="Wybory" value={ktore} onChange={(e) => ustaw(Number(e.target.value))}>{lista.map((x, i) => <option key={x.data} value={i}>{dataDluga(x.data)}</option>)}</select> : <span className="drobne">{dataDluga(a.data)}</span>}>
    <p>Rozjazd ma dwie części. Pierwsza to błąd pracowni: źle dobrane próby i wyborcy, którzy nie przyznają się do wyboru. Druga to sam dzień głosowania: część ludzi porzuca partie pod progiem, a w innych elektoratach więcej osób zostaje w domu.</p>
    <Tabela opis="Sondaże a wynik wyborów" glowka={['Partia', 'Ostatnia średnia', 'Wynik', 'Różnica', 'w tym błąd sondaży', 'w tym dzień głosowania']} wiersze={a.partie.map((x) => [<><Kropka kolor={p(x.id)?.kolor ?? '#888'} />{p(x.id)?.skrot ?? x.id}</>, `${dziesiate(x.sondaz)}%`, `${dziesiate(x.wynik)}%`, <b>{zeZnakiem(x.wynik - x.sondaz)}</b>, zeZnakiem(x.nastroje - x.sondaz), zeZnakiem(x.wynik - x.nastroje)])} />
    <p className="drobne">Partie ze wspólnych list pokazujemy osobno: ich udział to szacunek z głosów, które przyniosły liście. Dlatego partia z wynikiem poniżej progu może mieć mandaty, jeśli startowała ze wspólnej listy.</p></Karta>;
}
export function Sondaze() {
  const { v, sl } = uzyjGry();
  const [pr, ustawPr] = useState<PrognozaGracza | null>(null);
  useEffect(() => { let trwa = true; ustawPr(null); if (v.faza !== 'po') void wolaj('prognoza').then((x) => { if (trwa) ustawPr(x); }); return () => { trwa = false; }; }, [v]);
  const partie = v.partie.filter((p) => !p.zbiorcza && p.wycofana === null).sort((a, b) => b.sondaz - a.sondaz);
  const poId = new Map(v.partie.map((p) => [p.id, p]));
  const data = (t: number): string => dataKrotka(v.historia.find((h) => h.tydzien === t)?.data ?? v.data);
  const szansa = (x: number): string => (x > 0.99 ? 'prawie pewna' : x < 0.01 ? 'prawie zerowa' : `${Math.round(100 * x)}%`);
  const serie = partie.slice(0, 9).concat(partie.slice(9).filter((p) => p.id === v.gracz));
  // W kampanii codziennej średnia zmienia się w środku tygodnia: ostatni punkt to dzisiaj, tak jak liczba u góry ekranu
  const wykres = v.historia.length && v.historia.at(-1)!.data < v.data ? [...v.historia, { data: v.data, sondaze: Object.fromEntries(partie.map((p) => [p.id, p.sondaz / 100])) as Record<string, number> }] : v.historia;
  return <><h1>Sondaże</h1>
    <Karta tytul="Średnia sondaży" dodatek={<Info>Nowsze i większe badania ważą więcej. Pracownie mylą się po swojemu, a czasem wszystkie w tę samą stronę. Prawdziwe poparcie poznasz dopiero w dniu wyborów.</Info>}>
      {v.historia.length > 1 ? <Linie opis="Średnia sondaży partii w kolejnych tygodniach. Dokładne liczby są w tabeli poniżej." wysokosc={360} x={wykres.map((h) => h.data)} podpisX={dataKrotka} prog={{ y: v.prog.komitet, tekst: `próg ${v.prog.komitet}%` }} serie={serie.map((p) => ({ id: p.id, nazwa: p.skrot, kolor: p.kolor, gruba: p.id === v.gracz, punkty: wykres.map((h) => (h.sondaze[p.id] === undefined ? null : 100 * h.sondaze[p.id]!)) }))} />
        : <Slupki opis="Średnia sondaży" linia={{ ile: v.prog.komitet, tekst: `próg ${v.prog.komitet}%` }} dane={partie.map((p) => ({ id: p.id, nazwa: p.skrot, kolor: p.kolor, ile: p.sondaz, tekst: `${dziesiate(p.sondaz)}%`, mocny: p.id === v.gracz }))} />}
      <WspolneListy />
    </Karta>
    <Przeplywy />
    <div className="dwie">
      <Karta tytul="Gdyby wybory były dziś" dodatek={<Info>{liczba(200)} symulacji z realistycznym błędem sondaży. Słupek to wynik najbardziej typowy, a cienka kreska obejmuje 9 na 10 symulacji.</Info>}>
        {v.faza === 'po' ? <p>Wybory już się odbyły.</p> : !pr ? <p className="drobne" aria-busy>Liczę symulacje…</p> : <>
          <Slupki opis="Prognoza mandatów" linia={{ ile: pr.wiekszosc, tekst: `większość, ${pr.wiekszosc} mandatów` }} max={Math.max(pr.wiekszosc + 10, ...pr.partie.map((p) => p.mandaty[2]))} dane={[...pr.partie].filter((p) => p.mandaty[2] > 0 || p.id === v.gracz).sort((a, b) => b.mandaty[0] - a.mandaty[0]).map((p) => ({ id: p.id, nazwa: poId.get(p.id)?.skrot ?? p.nazwa, kolor: p.kolor, ile: p.mandaty[0], od: p.mandaty[1], do: p.mandaty[2], tekst: `${Math.round(p.mandaty[0])}`, dymek: `${p.nazwa}: od ${Math.round(p.mandaty[1])} do ${Math.round(p.mandaty[2])} mandatów, szansa na próg ${szansa(p.szansaNaProg)}` }))} />
          <p>Szansa, że obecna koalicja utrzyma większość: <b>{szansa(pr.rzad)}</b>.</p>
          <details><summary>Tabela</summary><Tabela opis="Prognoza" glowka={['Komitet', 'Mandaty', '9 na 10 symulacji', 'Szansa na próg']} wiersze={pr.partie.map((p) => [p.nazwa, Math.round(p.mandaty[0]), `${Math.round(p.mandaty[1])}-${Math.round(p.mandaty[2])}`, szansa(p.szansaNaProg)])} /></details></>}
      </Karta>
      <Karta tytul="Badania własne" dodatek={<Info>Większa próba i tylko dla Ciebie. Zamówisz je w Działaniach.</Info>}>
        {v.wewnetrzne.length ? <Tabela opis="Badania własne" glowka={['Data i obszar', ...partie.slice(0, 7).map((p) => p.skrot)]} wiersze={[...v.wewnetrzne].reverse().slice(0, 8).map((s) => [`${data(s.tydzien)}, ${obszar(s, sl)}`, ...partie.slice(0, 7).map((p) => dziesiate(100 * (s.wyniki[p.id] ?? 0)))])} /> : <p className="drobne">Nie masz jeszcze własnych badań.</p>}
      </Karta>
    </div>
    <SondazeAWynik />
    <Karta tytul="Ostatnie badania"><Tabela opis="Ostatnie opublikowane sondaże" glowka={['Pracownia', 'Data', 'Próba', ...partie.slice(0, 10).map((p) => p.skrot)]} wiersze={[...v.sondaze].reverse().slice(0, 14).map((s) => [s.nazwa, data(s.tydzien), liczba(s.proba), ...partie.slice(0, 10).map((p) => (s.wyniki[p.id] === undefined ? '·' : dziesiate(100 * s.wyniki[p.id]!)))])} /></Karta>
  </>;
}
const obszar = (s: { jednostki: readonly string[] | null }, sl: { jednostki: readonly { id: string; woj: string }[]; wojewodztwa: readonly { id: string; nazwa: string }[] }): string => {
  if (!s.jednostki) return 'kraj';
  const pierwsza = s.jednostki[0];
  const w = sl.jednostki.find((j) => j.id === pierwsza)?.woj;
  return sl.wojewodztwa.find((x) => x.id === w)?.nazwa ?? 'region';
};
