import { useState } from 'react';
import { Info, Karta, Kropka, Liczba, Pasek, uzyjGry, uzyjPartii, Zmiana } from '../czesci.tsx';
import { dziesiate, ile, koszt, TYGODNIE } from '../format.ts';

export function Rzad() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [filtr, ustaw] = useState('');
  const r = v.rzad;
  const wRzadzie = !!r.udzial[v.gracz];
  const lista = r.mozliwe.map((m) => ({ ...m, d: sl.programy.find((p) => p.id === m.id)! })).filter((m) => (!filtr || m.d.problem === filtr) && !r.programy.some((p) => p.id === m.id));
  return <><h1>Rząd</h1>
    <dl className="liczby">
      <Liczba nazwa="Ocena rządu" wartosc={dziesiate(r.ocena)} zmiana={<Zmiana x={r.zmiana} f={dziesiate} bez="bez zmian" />} info="50 to ocena obojętna. Rządzenie samo w sobie zużywa kredyt zaufania, a poprawa problemów go odbudowuje." />
      <Liczba nazwa="Koszt nowych programów" wartosc={`${r.koszt.toLocaleString('pl-PL')} mld zł`} info={`Rocznie. Minister finansów zgodzi się najwyżej na ${r.budzet} mld zł.`} />
      <Liczba nazwa="Koalicja" wartosc={Object.keys(r.udzial).map((x) => partia(x)?.skrot).join(', ')} />
    </dl>
    <p className="wstep">{wRzadzie ? 'Twoja partia jest w Radzie Ministrów i może zgłaszać programy. Koalicjanci mogą się nie zgodzić, a przegłosowani to zapamiętają.' : 'Twoja partia jest w opozycji. Widzisz, co robi rząd, ale o programach decyduje on sam.'} <span className="drobne">Głosowania w Sejmie i Senacie, ministerstwa i komisje dojdą w następnym etapie.</span></p>
    <Karta tytul="Działające programy">{r.programy.length ? <ul className="programy">{r.programy.map((p) => { const d = sl.programy.find((x) => x.id === p.id)!; return <li key={p.id}><b><Kropka kolor={partia(p.kto)?.kolor ?? '#888'} />{d.nazwa}</b><p>{d.opis}</p><Pasek ile={p.postep} opis={`Postęp: ${p.postep}%`} /><small>{p.zaTygodni ? `pierwsze skutki za ${ile(p.zaTygodni, TYGODNIE)}` : p.postep >= 100 ? 'działa w pełni' : `działa w ${p.postep}%`} · {koszt(d.kosztMld)} · {sl.problemy.find((x) => x.id === d.problem)?.nazwa}</small></li>; })}</ul> : <p className="drobne">Od początku gry rząd nie uruchomił żadnego nowego programu.</p>}</Karta>
    <Karta tytul={wRzadzie ? 'Co możemy uruchomić' : 'Co rząd mógłby zrobić'} dodatek={<label className="wiersz drobne">Problem <select value={filtr} onChange={(e) => ustaw(e.target.value)}><option value="">wszystkie</option>{sl.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>}>
      <ul className="programy siatka">{lista.map((m) => { const os = sl.osie.find((o) => o.id === m.d.os)!; return <li key={m.id}><b>{m.d.nazwa}</b><p>{m.d.opis}</p><small>{sl.problemy.find((x) => x.id === m.d.problem)?.nazwa} · {koszt(m.d.kosztMld)} · skutki po ok. {m.d.opoznienie} tyg. <Info nazwa="Kierunek">{os.nazwa}: {m.d.kierunek < 3.5 ? os.lewy.toLowerCase() : m.d.kierunek > 4.5 ? os.prawy.toLowerCase() : 'środek skali'}.</Info></small>
        {m.przeciw.length > 0 && <small className="zle">Przeciw: {m.przeciw.map((x) => partia(x)?.skrot).join(', ')}</small>}
        {wRzadzie && <><button type="button" disabled={zajete || m.przeszkoda !== null} onClick={() => void rob('program', { id: m.id })}>Uruchom</button>{m.przeszkoda && <span className="powod">{m.przeszkoda}</span>}</>}</li>; })}</ul>
    </Karta></>;
}
