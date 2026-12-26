/** Referendum ogólnokrajowe: pytanie, zgoda izby, kampania i wynik. */
import { useState } from 'react';
import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, DNI, dziesiate, ile, liczba, TYGODNIE, zl } from '../format.ts';
import { Glosy } from './Parlament.tsx';
import { Linie } from '../wykresy.tsx';

const DROGA = { izba: 'Uchwała Sejmu', glowa: 'Prezydent za zgodą Senatu', obywatele: 'Wniosek obywateli' } as const;
const ZDANIA = [['tak', 'Głosujcie „tak”'], ['nie', 'Głosujcie „nie”'], ['bojkot', 'Zostańcie w domu'], ['milczy', 'Bez stanowiska']] as const;
const KROTKO = { tak: '„tak”', nie: '„nie”', bojkot: 'bojkot', milczy: 'milczy' } as const;
export function Referenda() {
  const { v, sl, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [problem, ustawProblem] = useState('');
  const d = uzyjDanych('referenda');
  if (!d) return <p aria-busy>Wczytuję pytania…</p>;
  const t = d.trwa;
  const pytania = d.pytania.filter((q) => !problem || q.problem === problem).sort((a, b) => Math.abs(b.nasze) + b.uwaga / 50 - Math.abs(a.nasze) - a.uwaga / 50);
  return <>
    {t ? <Karta tytul={t.nazwa} klasa="wydarzenie" dodatek={<span className="termin">{t.etap === 'podpisy' ? 'zbiórka podpisów' : t.etap === 'wniosek' ? 'czeka na zgodę izby' : `za ${ile(t.dni ?? 0, DNI)}`}</span>}>
      <p className="wyroznione">„{t.tresc}”</p><p className="drobne"><Kropka kolor={partia(t.kto)?.kolor ?? '#888'} />{partia(t.kto)?.nazwa} · {DROGA[t.droga]}{t.program && ` · dotyczy ustawy: ${t.program}`}</p>
      {t.etap === 'podpisy' && <p>Podpisy: <b>{liczba(t.podpisy)}</b> z {liczba(t.potrzeba)} <Pasek ile={t.podpisy} max={t.potrzeba} opis={`${liczba(t.podpisy)} podpisów`} /></p>}
      {t.prognoza && <><p>Głosowanie: {t.izba}, za {ile(Math.max(0, t.termin - v.tydzien), TYGODNIE)}.</p><Glosy nazwa="Prognoza zgody na referendum" g={t.prognoza} /></>}
      {t.etap === 'kampania' && <><p>Głosowanie: <b>{dataDluga(t.data!)}</b>{t.razem ? ', razem z wyborami' : ''}. Wynik wiąże, gdy zagłosuje ponad połowa uprawnionych.</p>
        <div className="wiersz" role="group" aria-label="Nasze stanowisko">{ZDANIA.map(([id, n]) => <button key={id} type="button" aria-pressed={t.moje === id} disabled={zajete} onClick={() => void rob('stanowiskoReferendum', { zdanie: id })}>{n}</button>)}</div>
        <div className="wiersz odstep" role="group" aria-label="Wydatki na kampanię">{d.poziomy.map((p) => <button key={p.id} type="button" aria-pressed={t.poziom === p.id} disabled={zajete} onClick={() => void rob('kampaniaReferendum', { poziom: p.id })}>{p.nazwa}{p.zl ? ` (${zl(p.zl)})` : ''}</button>)}</div>
        <p>{Object.entries(t.stanowiska).filter(([p]) => partia(p)).map(([p, z]) => <span key={p} className="etykieta"><Kropka kolor={partia(p)!.kolor} />{partia(p)!.skrot}: {KROTKO[z]}</span>)}</p>
        {t.sondaze.length > 1 && <Linie opis="Sondaże przed referendum: odsetek odpowiedzi „tak” i przewidywana frekwencja" wysokosc={200} x={t.sondaze.map((s) => String(s.tydzien))} podpisX={(x) => `tydzień ${Number(x) + 1}`} prog={{ y: 50, tekst: '50%' }} serie={[{ id: 'tak', nazwa: '„Tak”', kolor: 'var(--akcent)', punkty: t.sondaze.map((s) => s.tak), gruba: true }, { id: 'f', nazwa: 'Udział', kolor: 'var(--tekst-2)', punkty: t.sondaze.map((s) => s.frekwencja) }]} />}</>}
    </Karta> : <p>Referendum zarządza Sejm bezwzględną większością albo prezydent za zgodą Senatu. Wniosek może też złożyć 500 tysięcy obywateli, ale decyduje Sejm. <Info>Obywatele nie mogą pytać o wydatki i dochody państwa, obronność ani amnestię. Przy frekwencji do 50% wynik jest tylko opinią.</Info></p>}
    {!t && <Karta tytul="Zadaj pytanie" dodatek={<label>Temat <select value={problem} onChange={(e) => ustawProblem(e.target.value)}><option value="">wszystkie</option>{sl.problemy.map((p) => <option key={p.id} value={p.id}>{p.nazwa}</option>)}</select></label>}>
      <ul className="programy siatka">{pytania.map((q) => <li key={q.id}><b>{q.nazwa}</b><p>„{q.pytanie}”</p><small>Według badań „tak” powie ok. {q.badanie}%. Nam odpowiada {q.nasze > 0.3 ? <b className="dobrze">„tak”</b> : q.nasze < -0.3 ? <b className="zle">„nie”</b> : 'każdy wynik'}.{q.program && ` Dotyczy ustawy: ${q.program}.`}</small>
        <span className="wiersz">{q.drogi.map((g) => <button key={g.id} type="button" className="maly" disabled={zajete || g.przeszkoda !== null} title={g.przeszkoda ?? undefined} onClick={() => void rob('wniesReferendum', { pytanie: q.id, droga: g.id })}>{DROGA[g.id]}</button>)}</span>{q.drogi.every((g) => g.przeszkoda) && <span className="powod">{q.drogi[0]!.przeszkoda}</span>}</li>)}</ul></Karta>}
    {d.archiwum.length > 0 && <Karta tytul="Dotychczasowe referenda"><ul className="programy">{d.archiwum.map((x) => <li key={x.data}><b>{x.nazwa}</b><p>„{x.tresc}”</p><small>{dataDluga(x.data)} · „tak” {dziesiate(x.tak)}% · frekwencja {dziesiate(x.frekwencja)}% · {x.wiazace ? '✓ wynik wiążący' : 'wynik niewiążący'}</small></li>)}</ul></Karta>}
  </>;
}
