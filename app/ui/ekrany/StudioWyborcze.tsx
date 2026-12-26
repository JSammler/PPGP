/** Program specjalny: odliczanie do 21:00, exit poll odsłaniany na słupkach i wejścia na żywo ze sztabów. */
import { useEffect, useMemo, useState } from 'react';
import { naKolorze } from '../czesci.tsx';
import { dataDluga, dziesiate } from '../format.ts';
import { dzialacz, Postac, type Nastroj, type Osoba } from '../postac.tsx';

export interface Startujacy { id: string; nazwa: string; skrot: string; kolor: string; exit: number; osoba: Osoba | null; mandaty?: number | null; /** Średnia sondaży przed głosowaniem, do oceny nastroju. */ sondaz?: number | null; moj?: boolean; podProgiem?: boolean }
type Czesc = 'odliczanie' | 'exit' | 'sztaby';
const bezRuchu = (): boolean => document.documentElement.dataset['ruch'] === 'false' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Liczba, która dobiega do celu razem ze słupkiem. */
function Licznik({ cel, start }: { cel: number; start: boolean }) {
  const [x, ustaw] = useState(0);
  useEffect(() => {
    if (!start) { ustaw(0); return; }
    if (bezRuchu()) { ustaw(cel); return; }
    let id = 0;
    const t0 = performance.now();
    const f = (t: number): void => { const u = Math.min(1, (t - t0) / 1500); ustaw(cel * (1 - (1 - u) ** 3)); if (u < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [cel, start]);
  return <>{dziesiate(x)}%</>;
}
function Odliczanie({ tytul, data, dalej, lista }: { tytul: string; data: string; dalej: () => void; lista: readonly Startujacy[] }) {
  const [s, ustaw] = useState(10);
  useEffect(() => { if (bezRuchu()) { ustaw(0); return; } const t = setInterval(() => ustaw((x) => Math.max(0, x - 1)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s > 0) return; const t = setTimeout(dalej, 1100); return () => clearTimeout(t); }, [s, dalej]);
  return <div className="odliczanie"><p className="program">Program specjalny</p><h1>{tytul}</h1><p>{dataDluga(data)}</p>
    <div className={`zegar-studia ${s <= 3 ? 'blisko' : ''}`} role="timer" aria-live="off">{s ? `20:59:${50 + (10 - s)}` : '21:00:00'}</div>
    <p className="za-chwile">{s ? 'Za chwilę zamkną się lokale wyborcze i podamy wyniki exit poll' : 'Lokale zamknięte. Oto wyniki!'}</p>
    <div className="uczestnicy" aria-hidden>{lista.slice(0, 7).map((x) => x.osoba && <Postac key={x.id} o={x.osoba} kolor={x.kolor} />)}</div></div>;
}
/** Najpierw najsłabsi, zwycięzca na końcu. W pojedynku dwojga oba słupki ruszają razem. */
function ExitPoll({ lista, tytul, dalej }: { lista: readonly Startujacy[]; tytul: string; dalej: () => void }) {
  const dwoje = lista.length === 2;
  const [n, ustaw] = useState(0);
  const razem = dwoje ? 1 : lista.length;
  useEffect(() => { if (n >= razem) return; if (bezRuchu()) { ustaw(razem); return; } const t = setTimeout(() => ustaw(n + 1), n ? (n === razem - 1 ? 2100 : 1050) : 700); return () => clearTimeout(t); }, [n, razem]);
  const maks = Math.max(...lista.map((x) => x.exit), 1);
  const koniec = n >= razem;
  const pierwszy = lista[0]!;
  return <div className="exit-poll"><header><h1>Exit poll</h1><p>{tytul}</p></header>
    <div className={`podium ${dwoje ? 'pojedynek' : ''}`} style={{ ['--ilu' as string]: lista.length }}>{lista.map((x, i) => {
      const widac = dwoje ? n > 0 : i >= lista.length - n;
      const wygrywa = koniec && i === 0;
      return <div key={x.id} className={`kolumna-exit ${widac ? 'widac' : ''} ${wygrywa ? 'pierwszy' : ''} ${x.moj ? 'moja' : ''}`}>
        <div className="szczyt-slupka"><b><Licznik cel={x.exit} start={widac} /></b>{x.osoba && <Postac o={x.osoba} kolor={x.kolor} nastroj={wygrywa ? 'radosc' : 'spokoj'} />}</div>
        <div className="slup" style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${x.kolor} 78%, #fff), ${x.kolor} 35%, color-mix(in oklab, ${x.kolor} 70%, #000))`, color: naKolorze(x.kolor), ['--h' as string]: x.exit / maks }} />
        <div className="podpis-slupka"><strong>{x.skrot}</strong>{x.osoba && !dwoje && <span>{x.osoba.nazwa}</span>}{dwoje && <span>{x.nazwa}</span>}{widac && x.podProgiem && <em>pod progiem</em>}</div></div>;
    })}</div>
    {koniec && <p className="werdykt" role="status">{dwoje || lista.length > 1 ? (pierwszy.exit - (lista[1]?.exit ?? 0) < 1 ? `Zbyt wyrównane, by wskazać zwycięzcę. Minimalnie prowadzi ${pierwszy.osoba && dwoje ? pierwszy.osoba.nazwa : pierwszy.nazwa}` : `Prowadzi ${pierwszy.osoba && dwoje ? pierwszy.osoba.nazwa : pierwszy.nazwa}, przewaga ${dziesiate(pierwszy.exit - (lista[1]?.exit ?? 0))} pkt`) : ''}</p>}
    {koniec && <button type="button" className="glowny" autoFocus onClick={dalej}>Łączymy się ze sztabami</button>}</div>;
}
const OPIS: Record<Nastroj, readonly string[]> = {
  radosc: ['Okrzyki słychać było na dwie ulice dalej.', 'Ktoś już otworzył szampana. Potem drugiego.', 'Na scenie lecą konfetti, a działacze skandują nazwisko.'],
  spokoj: ['Brawa, ale wszyscy patrzą w telefony.', 'Sztab czeka na głosy z małych komisji.', 'Ktoś mówi: „Jeszcze policzymy”. Nikt nie wychodzi.'],
  smutek: ['Na sali cisza. Ktoś wyłączył muzykę.', 'Działacze zbierają chorągiewki. Kanapki zostały.', 'Lider wychodzi na scenę dopiero po kwadransie.'],
};
function nastrojSztabu(x: Startujacy, i: number, glowa: boolean, druga: boolean): Nastroj {
  if (i === 0) return 'radosc';
  if (glowa) return !druga && i === 1 ? 'radosc' : 'smutek';
  if (x.podProgiem) return 'smutek';
  const r = x.sondaz ? x.exit / x.sondaz : 1;
  return r > 1.08 ? 'radosc' : r < 0.9 ? 'smutek' : 'spokoj';
}
function Sztaby({ lista, glowa, druga, dalej }: { lista: readonly Startujacy[]; glowa: boolean; druga: boolean; dalej: () => void }) {
  // Zwycięzca, wicelider, my i ten, kto najbardziej się rozczarował
  const sceny = useMemo(() => { const l = lista.map((x, i) => ({ x, n: nastrojSztabu(x, i, glowa, druga) })); const smutny = l.find((q) => q.n === 'smutek'); return [...new Set([l[0]!, l[1], l.find((q) => q.x.moj), smutny].filter((q) => q !== undefined))]; }, [lista, glowa, druga]);
  const [i, ustaw] = useState(0);
  useEffect(() => { if (bezRuchu() || i >= sceny.length - 1) return; const t = setTimeout(() => ustaw(i + 1), 7000); return () => clearTimeout(t); }, [i, sceny.length]);
  const { x, n } = sceny[i]!;
  return <div className={`sztab ${n}`} key={x.id} style={{ ['--p' as string]: x.kolor }}>
    <div className="sciana">{Array.from({ length: x.skrot.length > 6 ? 1 : 3 }, (_, q) => <span key={q}>{x.skrot}</span>)}</div>
    {n === 'radosc' && <div className="konfetti" aria-hidden>{Array.from({ length: 36 }, (_, q) => <i key={q} style={{ left: `${(q * 29) % 100}%`, animationDelay: `${-((q * 37) % 50) / 10}s`, background: [x.kolor, '#fff', '#f2c744'][q % 3] }} />)}</div>}
    <div className="scena">{[0, 1].map((q) => <Postac key={q} o={dzialacz(q, `${x.id}scena`)} kolor={x.kolor} nastroj={n} klasa="z-tylu" />)}{x.osoba && <Postac o={x.osoba} kolor={x.kolor} nastroj={n} klasa="lider" />}{[2, 3].map((q) => <Postac key={q} o={dzialacz(q, `${x.id}scena`)} kolor={x.kolor} nastroj={n} klasa="z-tylu" />)}<div className="mownica-sztabu"><b>{x.skrot}</b></div></div>
    <div className="tlum" aria-hidden>{Array.from({ length: 22 }, (_, q) => <Postac key={q} o={dzialacz(q, x.id)} kolor={x.kolor} koszulka={q % 3 !== 1} nastroj={n === 'spokoj' ? 'spokoj' : n} dodatek={q % 4 === 0 && n !== 'smutek' ? <g className="flaga"><path d="M122 40V-30" stroke="#d8d2c4" strokeWidth="4" /><path d="M122-30h46q-8 15 0 30h-46z" fill={x.kolor} stroke="#fff" /></g> : undefined} />)}</div>
    <div className="belka belka-sztabu"><em>Na żywo ze sztabu</em><p>{x.nazwa}: {dziesiate(x.exit)}%</p><small>{OPIS[n][(x.id.length + Math.round(x.exit)) % 3]}</small></div>
    <nav className="sceny" aria-label="Sztaby">{sceny.map((q, k) => <button key={q.x.id} type="button" aria-pressed={k === i} onClick={() => ustaw(k)}>{q.x.skrot}</button>)}<button type="button" className="glowny" onClick={dalej}>Liczenie głosów</button></nav>
  </div>;
}
export function StudioWyborcze({ tytul, data, lista, glowa = false, druga = false, zamknij }: { tytul: string; data: string; lista: readonly Startujacy[]; glowa?: boolean; druga?: boolean; zamknij: () => void }) {
  const [c, ustaw] = useState<Czesc>('odliczanie');
  const l = useMemo(() => [...lista].sort((a, b) => b.exit - a.exit).filter((x, i) => i < 8 && x.exit >= 0.5 || x.moj), [lista]);
  const doExit = useMemo(() => () => ustaw('exit'), []);
  return <main className={`studio-wyborcze cz-${c}`} aria-label={`Program specjalny: ${tytul}`}>
    <div className="gora-studia"><span className="logo-programu">Wybory <b>{data.slice(0, 4)}</b></span><span className="na-zywo-studio">● Na żywo</span><button type="button" onClick={zamknij}>Pomiń program</button></div>
    {c === 'odliczanie' ? <Odliczanie tytul={tytul} data={data} lista={l} dalej={doExit} /> : c === 'exit' ? <ExitPoll lista={l} tytul={tytul} dalej={() => ustaw('sztaby')} /> : <Sztaby lista={l} glowa={glowa} druga={druga} dalej={zamknij} />}
  </main>;
}
/** Głowy startujących nad słupkami wyników podczas liczenia. */
export function PasekLiderow({ lista }: { lista: readonly (Startujacy & { teraz: number })[] }) {
  return <ol className="pasek-liderow">{lista.slice(0, 7).map((x) => <li key={x.id} className={x.moj ? 'moja' : ''} style={{ ['--p' as string]: x.kolor }}>{x.osoba && <Postac o={x.osoba} kolor={x.kolor} />}<span><b>{x.skrot}</b><strong>{dziesiate(x.teraz)}%</strong><small>{Math.abs(x.teraz - x.exit) < 0.05 ? 'exit poll' : `exit poll ${dziesiate(x.exit)}%`}</small></span></li>)}</ol>;
}
