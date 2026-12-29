/** Biblioteka raportów, czytelnia z zapisem do PDF i filmowy skrót roku albo kadencji. */
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Karta, Stan, uzyjDanych, uzyjGry } from '../czesci.tsx';
import { Dokument, type Raport } from '../Dokument.tsx';
import { Scena } from '../Sceny.tsx';
import { dataDluga, dziesiate } from '../format.ts';
import { zagraj } from '../dzwiek.ts';

type Ktory = { rodzaj: Raport['rodzaj']; numer: number };
const OBRAZ = { rok: 'miasto', izba: 'izba', partia: 'kongres', kadencja: 'urna', program: 'wiec', umowa: 'narada', lista: 'kongres' } as const;
/** Zapis do pliku: w aplikacji od razu PDF, w przeglądarce okno druku z opcją „Zapisz jako PDF”. */
function uzyjWydruku(r: Raport | null | undefined, nazwa: string): { drukuj: () => void; stan: string; drukuje: boolean } {
  const [drukuje, ustaw] = useState(false);
  const [stan, ustawStan] = useState('');
  useEffect(() => {
    if (!drukuje || !r) return;
    const tytul = document.title;
    const plik = `${r.tytul} – ${nazwa}`.replace(/[\\/:*?"<>|]/g, '');
    document.title = plik;
    const koniec = (t = ''): void => { document.title = tytul; ustaw(false); ustawStan(t); };
    const t = setTimeout(() => {
      if (window.gra?.pdf) { void window.gra.pdf(plik).then((x) => koniec(x ? `Zapisano: ${x}` : ''), (e: Error) => koniec(`Nie udało się zapisać pliku: ${e.message}`)); return; }
      window.addEventListener('afterprint', () => koniec(), { once: true });
      window.print();
    }, 150);
    return () => clearTimeout(t);
  }, [drukuje, r, nazwa]);
  return { drukuj: () => ustaw(true), stan, drukuje };
}
function Czytelnia({ k, wroc, film }: { k: Ktory; wroc: () => void; film: () => void }) {
  const { v } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const r = uzyjDanych('raport', k);
  const w = uzyjWydruku(r, ja.skrot);
  if (r === undefined) return <Stan tytul="Drukujemy…" />;
  if (!r) return <><h1>Raporty</h1><p>Za ten okres nie ma jeszcze danych.</p><button type="button" onClick={wroc}>Wróć</button></>;
  return <><h1 className="ukryte">{r.tytul}</h1>
    <div className="pasek-raportu"><button type="button" onClick={wroc}>← Wszystkie dokumenty</button><span className="rosnie" />{(k.rodzaj === 'rok' || k.rodzaj === 'kadencja') && <button type="button" onClick={film}>▶ Obejrzyj skrót</button>}<button type="button" onClick={() => document.querySelector('.podpisy-dok')?.scrollIntoView({ block: 'center' })}>✎ {r.strony[0]?.podpis ? 'Zobacz podpis' : 'Podpisz'}</button><button type="button" className="glowny" disabled={w.drukuje} onClick={w.drukuj}>Zapisz jako PDF</button></div>
    {!window.gra?.pdf && <p className="drobne srodkiem">W oknie druku wybierz drukarkę „Zapisz jako PDF”. Żeby zachować kolory okładki, włącz „Grafika w tle”.</p>}{w.stan && <p role="status" className="drobne srodkiem">{w.stan}</p>}
    <div className="biurko-raportu"><Dokument r={r} gracz={ja} /></div>
    {w.drukuje && createPortal(<div id="wydruk"><style>{`@page { @bottom-left { content: "${r.wydawca} · ${r.sygnatura}"; } }`}</style><Dokument r={r} gracz={ja} druk /></div>, document.body)}</>;
}
/** Skrót: najważniejsze chwile jako kadry, z linią poparcia, która rośnie razem z opowieścią. */
function Film({ rodzaj, numer, zamknij }: { rodzaj: 'rok' | 'kadencja'; numer: number; zamknij: () => void }) {
  const { v } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const f = uzyjDanych('film', { rodzaj, numer });
  const [n, ustaw] = useState(0);
  const [stop, ustawStop] = useState(document.documentElement.dataset['ruch'] === 'false');
  const ile = f ? f.kadry.length + 2 : 0;
  const krok = useCallback((o: number) => ustaw((x) => Math.max(0, Math.min(ile - 1, x + o))), [ile]);
  useEffect(() => { if (f) zagraj('dzingiel'); }, [f]);
  useEffect(() => { if (stop || !ile || n >= ile - 1) return; const t = setTimeout(() => krok(1), n ? 6500 : 4000); return () => clearTimeout(t); }, [n, stop, ile, krok]);
  useEffect(() => { const g = (e: KeyboardEvent): void => { if (e.key === 'Escape') zamknij(); else if (e.key === 'ArrowRight') krok(1); else if (e.key === 'ArrowLeft') krok(-1); else return; e.preventDefault(); e.stopPropagation(); }; window.addEventListener('keydown', g, true); return () => window.removeEventListener('keydown', g, true); }, [krok, zamknij]);
  if (!f) return null;
  const k = f.kadry[n - 1];
  const maks = Math.max(1, ...f.sondaze);
  const widac = Math.max(2, Math.round((f.sondaze.length * Math.max(1, n)) / (ile - 1)));
  const lider = { nazwa: ja.lider, plec: ja.plecLidera, wiek: ja.wiekLidera, kolor: ja.kolor };
  return createPortal(<div className="film" role="dialog" aria-modal aria-label={`Skrót: ${f.tytul}`} style={{ ['--moj' as string]: ja.kolor }}>
    <div className="kadr" key={n}><Scena nazwa={n === 0 ? 'studio' : k ? k.obraz : 'wiec'} kolor={ja.kolor} ludzie={k ? [] : [{ ...lider, nastroj: n && f.sondaze.at(-1)! >= f.sondaze[0]! ? 'radosc' : 'spokoj' }]} /></div>
    <div className="napis" key={`t${n}`} aria-live="polite">{n === 0 ? <><small>{f.okres}</small><h1>{f.tytul}</h1><p>{f.haslo}</p></> : k ? <><small>{dataDluga(k.data)}</small><p>{k.tekst}</p></> : <><h1>{f.haslo}</h1><dl className="r-liczby">{f.glowne.map((x) => <div key={x.nazwa}><dt>{x.nazwa}</dt><dd>{x.wartosc}</dd>{x.zmiana && <dd>{x.zmiana}</dd>}</div>)}</dl></>}</div>
    <div className="film-dol"><svg viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden><path d={f.sondaze.slice(0, widac).map((y, i) => `${i ? 'L' : 'M'}${((600 * i) / Math.max(1, f.sondaze.length - 1)).toFixed(1)} ${(56 - (50 * y) / maks).toFixed(1)}`).join('')} fill="none" stroke="#fff" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg><b>{dziesiate(f.sondaze[widac - 1] ?? 0)}%</b>
      <div><button type="button" onClick={() => krok(-1)} disabled={!n} aria-label="Poprzedni kadr">◀</button><button type="button" onClick={() => ustawStop(!stop)}>{stop ? '▶ Graj' : '❚❚ Pauza'}</button><button type="button" onClick={() => krok(1)} disabled={n >= ile - 1} aria-label="Następny kadr">▶</button><button type="button" onClick={zamknij}>Zamknij</button></div></div>
    <div className="film-postep" aria-hidden>{Array.from({ length: ile }, (_, i) => <i key={i} className={i <= n ? 'byl' : ''} />)}</div>
  </div>, document.body);
}
function Okladka({ rodzaj, tytul, opis, trwa, podpisany, onClick }: { podpisany?: boolean; rodzaj: Raport['rodzaj']; tytul: string; opis: string; trwa?: boolean; onClick: () => void }) {
  const { v } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  return <button type="button" className="okladka-mala" style={{ ['--moj' as string]: ja.kolor }} onClick={onClick}><Scena nazwa={OBRAZ[rodzaj]} kolor={ja.kolor} /><b>{tytul}</b><span>{opis}</span>{trwa && <em>okres trwa</em>}{podpisany && <em className="podpisany">✎ podpisany</em>}</button>;
}
export function Raporty() {
  const { v } = uzyjGry();
  const [k, ustaw] = useState<Ktory | null>(null);
  const [film, ustawFilm] = useState<{ rodzaj: 'rok' | 'kadencja'; numer: number } | null>(null);
  const l = uzyjDanych('raporty');
  if (!l) return <Stan tytul="Raporty" />;
  const kino = film && <Film {...film} zamknij={() => ustawFilm(null)} />;
  if (k) return <><Czytelnia key={`${k.rodzaj}${k.numer}`} k={k} wroc={() => ustaw(null)} film={() => ustawFilm({ rodzaj: k.rodzaj as 'rok', numer: k.numer })} />{kino}</>;
  return <><h1>Raporty</h1><p className="wstep">Gotowe dokumenty z liczbami, wykresami i tabelami. Każdy możesz przeczytać tutaj, podpisać albo zapisać jako PDF. Raport roczny ukazuje się w styczniu, a ten z bieżącego roku pokazuje dane do dziś.</p>
    <Karta tytul="Dokumenty partii"><div className="okladki">{l.dokumenty.map((x) => <Okladka key={x.rodzaj} {...x} podpisany={l.podpisane.some((q) => `${q}-`.startsWith(`${x.rodzaj}-${x.numer}-`))} onClick={() => ustaw({ rodzaj: x.rodzaj, numer: x.numer })} />)}</div></Karta>
    {l.lata.map((r) => <Karta key={r.rok} tytul={`Rok ${r.rok}${r.trwa ? ', do dziś' : ''}`} dodatek={<button type="button" onClick={() => ustawFilm({ rodzaj: 'rok', numer: r.rok })}>▶ Rok w skrócie</button>}><div className="okladki">{r.raporty.map((x) => <Okladka key={x.rodzaj} {...x} trwa={r.trwa} podpisany={l.podpisane.includes(`${x.rodzaj}-${r.rok}`)} onClick={() => ustaw({ rodzaj: x.rodzaj, numer: r.rok })} />)}</div></Karta>)}
    {!l.lata.length && <p className="drobne">Pierwsze dane pojawią się po pierwszej turze.</p>}
    <Karta tytul="Kadencje"><div className="okladki">{l.kadencje.map((x) => <div key={x.nr}><Okladka rodzaj="kadencja" tytul={x.tytul} opis={`Od ${dataDluga(x.od)}. Całość: ustawy, obietnice, wybory i ludzie.`} trwa={x.trwa} podpisany={l.podpisane.includes(`kadencja-${x.nr}`)} onClick={() => ustaw({ rodzaj: 'kadencja', numer: x.nr })} /><button type="button" className="lacze" onClick={() => ustawFilm({ rodzaj: 'kadencja', numer: x.nr })}>▶ {x.tytul} w skrócie</button></div>)}</div></Karta>
    <p className="drobne">Partia: {v.partie.find((p) => p.id === v.gracz)!.nazwa}.</p>{kino}</>;
}
