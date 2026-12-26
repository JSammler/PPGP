import { useCallback, useState } from 'react';
import { Info, Karta, Liczba, Pasek, uzyjGry, Wskazowki, Zmiana } from '../czesci.tsx';
import { dataKrotka, dziesiate, koszt, liczba, mala, setne, zeZnakiem } from '../format.ts';
import { Mapa, odcien, Skala } from '../Mapa.tsx';
import { Linie } from '../wykresy.tsx';

const FAZA = { narasta: 'narasta', szczyt: 'w szczycie', slabnie: 'słabnie' };
const MAKRO: Record<string, readonly [string, 1 | -1 | 0]> = { inflacja: ['Inflacja', -1], bezrobocie: ['Bezrobocie', -1], wzrost: ['Wzrost PKB', 1], dlug: ['Dług (% PKB)', -1], deficyt: ['Deficyt (% PKB)', -1] };
export function Spoleczenstwo() {
  const { v, sl, idz } = uzyjGry();
  const s = v.spoleczenstwo;
  const problemy = [...s.problemy].sort((a, b) => b.uwaga * b.poziom - a.uwaga * a.poziom);
  const [id, ustaw] = useState(problemy[0]!.id);
  const p = s.problemy.find((x) => x.id === id)!;
  const [od, doo] = [Math.min(...p.regiony), Math.max(...p.regiony)];
  const kolor = useCallback((i: number): string => odcien(((p.regiony[sl.wojewodztwa.findIndex((w) => w.id === sl.jednostki[i]!.woj)] ?? od) - od) / Math.max(1, doo - od)), [p, sl, od, doo]);
  return <><h1>Społeczeństwo</h1>
    <dl className="liczby">
      {Object.entries(s.makro).map(([k, x]) => <Liczba key={k} nazwa={MAKRO[k]?.[0] ?? k} wartosc={`${dziesiate(x)}%`} />)}
      <Liczba nazwa="Nastroje antysystemowe" wartosc={s.antysystem} info="50 to stan ze stycznia 2027. Im wyżej, tym łatwiej partiom spoza układu i nowym ruchom, a trudniej wszystkim, którzy rządzili." />
      <Liczba nazwa="Polaryzacja" wartosc={s.polaryzacja} info="Im wyższa, tym mocniej wyborcy skupiają się wokół dwóch największych partii." />
    </dl>
    <div className="z-boku">
      <Karta tytul="Problemy" dodatek={<Info>Poziom mówi, jak źle jest naprawdę. Uwaga mówi, jak często ludzie i media o tym rozmawiają. Na wybory działa jedno i drugie.</Info>}>
        <div className="przewijana"><table className="problemy"><thead><tr><th scope="col">Problem</th><th scope="col">Poziom</th><th scope="col" className="l">Zmiana, 8 tyg.</th><th scope="col">Uwaga</th></tr></thead><tbody>
          {problemy.map((x) => <tr key={x.id} className={x.id === id ? 'wybrany' : ''}><th scope="row"><button type="button" className="lacze" aria-pressed={x.id === id} onClick={() => ustaw(x.id)}>{x.nazwa}</button></th><td><Pasek ile={x.poziom} znacznik={x.start} opis={`${x.nazwa}: poziom ${x.poziom} na 100, na początku ${x.start}`} /> {x.poziom}</td><td className="l"><Zmiana x={x.zmiana} dobrze={-1} f={dziesiate} /></td><td><Pasek ile={x.uwaga} kolor="var(--drugi)" opis={`Uwaga ${x.uwaga} na 100`} /> {x.uwaga}</td></tr>)}
        </tbody></table></div><p className="drobne">Kreska na pasku: stan z początku gry.</p>
      </Karta>
      <div className="kolumna boczna"><Karta tytul={p.nazwa}><p>{p.opis}</p>
        {v.historia.length > 1 && <Linie opis={`${p.nazwa}: poziom w czasie`} wysokosc={130} jednostka="" x={v.historia.map((h) => h.data)} podpisX={dataKrotka} serie={[{ id: p.id, nazwa: '', kolor: 'var(--akcent)', punkty: v.historia.map((h) => h.problemy[p.id] ?? null) }]} />}
        <Mapa mala nazwa={`${p.nazwa} w województwach`} jednostki={sl.jednostki} kolor={kolor} opis={(i) => { const w = sl.wojewodztwa.findIndex((x) => x.id === sl.jednostki[i]!.woj); return { tytul: sl.wojewodztwa[w]!.nazwa, wiersze: [['poziom', String(p.regiony[w])]] }; }} /><Skala od={`najlepiej: ${od}`} do={`najgorzej: ${doo}`} />
        <h3>Co można z tym zrobić</h3><ul className="programy-krotko">{sl.programy.filter((x) => x.problem === p.id && !x.ue).map((x) => <li key={x.id}><b>{x.nazwa}</b> <span className="drobne">{koszt(x.kosztMld)}, skutki po ok. {x.opoznienie} tyg.</span></li>)}</ul>
        <button type="button" className="lacze" onClick={() => idz(v.rzad.udzial[v.gracz] ? 'rzad' : 'dzialania')}>{v.rzad.udzial[v.gracz] ? 'Programy rządu' : 'Obiecaj to w kampanii'}</button>
      </Karta></div>
    </div>
    <div className="dwie">
      <Karta tytul="Zjawiska społeczne" dodatek={<Info>Długie fale, które zmieniają poglądy i nastroje. Narastają miesiącami, a z niektórych wyrastają nowe partie.</Info>}>
        {s.fale.length ? <ul className="fale">{s.fale.map((f) => <li key={f.id}><b>{f.nazwa}</b> <span className="etykieta">{FAZA[f.faza as keyof typeof FAZA] ?? f.faza}</span><p>{f.opis}</p><Wskazowki lista={f.skutki.filter((x) => x.tekst !== 'poglądy wyborców')} />{f.osie.map((o) => { const d = sl.osie.find((x) => x.id === o.os)!; return <p key={o.os} className="drobne">{d.nazwa}: wyborcy przesuwają się w stronę „{(o.kierunek > 0 ? d.prawy : d.lewy).toLowerCase()}”.</p>; })}</li>)}</ul> : <p className="drobne">Żadna większa fala teraz nie narasta.</p>}
      </Karta>
      <Karta tytul="Grupy społeczne" dodatek={<Info>Zadowolenie z sytuacji i z rządzących. Kreska to stan z początku gry. Niezadowolona grupa odpływa od partii rządzących.</Info>}>
        <ul className="grupy">{s.grupy.map((g) => <li key={g.id}><span><b>{g.nazwa}</b><small>Najbardziej bolą: {g.problemy.map(mala).join(', ')}</small></span><Pasek ile={g.zadowolenie} znacznik={g.start} opis={`${g.nazwa}: zadowolenie ${g.zadowolenie}, na początku ${g.start}`} /><b>{g.zadowolenie}</b></li>)}</ul>
      </Karta>
      <Karta tytul="Poglądy wyborców" dodatek={<Info>Średnia w skali 1-7. Zmiana liczona od początku gry.</Info>}>
        <table><tbody>{s.osie.map((o, i) => <tr key={o.id}><th scope="row">{sl.osie[i]!.nazwa}</th><td className="l">{setne(o.srednia)}</td><td className="l">{Math.abs(o.zmiana) < 0.01 ? <span className="drobne">bez zmian</span> : `${zeZnakiem(o.zmiana, setne)} w stronę „${(o.zmiana > 0 ? sl.osie[i]!.prawy : sl.osie[i]!.lewy).toLowerCase()}”`}</td></tr>)}</tbody></table>
      </Karta>
      <Karta tytul="Dokąd idzie społeczeństwo" dodatek={<Info>To, co zmienia się na lata: nowe pokolenia i ślad po długich sporach. Mody i fale mijają, a poglądy wracają do tego poziomu, nie do dawnego.</Info>}>
        <table><tbody>{v.przeplywy.pokolenia.map((p, i) => <tr key={p.os}><th scope="row">{sl.osie[i]!.nazwa}</th><td className="l">{Math.abs(p.zmiana) < 0.01 ? <span className="drobne">jak na początku gry</span> : `${setne(Math.abs(p.zmiana))} w stronę „${(p.zmiana > 0 ? sl.osie[i]!.prawy : sl.osie[i]!.lewy).toLowerCase()}”`}</td></tr>)}</tbody></table>
      </Karta>
      <Karta tytul="Ludność" dodatek={<Info>Liczona co kwartał z prawdziwej struktury wieku i umieralności.</Info>}>
        <table><tbody><tr><th scope="row">Uprawnieni do głosowania</th><td className="l">{liczba(s.ludnosc.wyborcy)}</td></tr><tr><th scope="row">Zmarli od początku gry</th><td className="l">{liczba(s.ludnosc.zgony)}</td></tr><tr><th scope="row">Weszli w dorosłość</th><td className="l">{liczba(s.ludnosc.dorosli)}</td></tr></tbody></table>
      </Karta>
    </div></>;
}
