/** Zaprzysiężenia na żywo: głowa państwa przed połączonymi izbami i nowy rząd w pałacu. Można patrzeć oczami każdej ze stron. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { WidokUroczystosci } from '../../../engine/src/index.ts';
import { Kropka, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { zagraj } from '../dzwiek.ts';
import { dataDluga } from '../format.ts';
import { dzialacz } from '../postac.tsx';
import { KOLOR_BEZ_PARTII, Okno3D } from '../Sala3D.tsx';
import type { Figura, Miejsce } from '../scena3d/ludzie.ts';
import { bezRuchu, silnik, zOczu, type Kadr, type Silnik } from '../scena3d/silnik.ts';

type Etap = 'poczatek' | 'akty' | 'przysiega' | 'ministrowie' | 'koniec';
type Oko = 'widownia' | 'glowa' | 'marszalek' | 'szef' | 'minister' | 'lawa' | 'gora';
const ETAPY: Record<WidokUroczystosci['rodzaj'], Etap[]> = { glowa: ['poczatek', 'przysiega', 'koniec'], rzad: ['poczatek', 'akty', 'przysiega', 'ministrowie', 'koniec'] };
const CZAS_AKTU = 2100;
const CZAS_SLUBU = 1100;
const NEUTRALNE = ['#2b2f38', '#3a3a42', '#4a3f3a', '#27384a', '#54504a'];
const DROGA: Miejsce = { x: -5.6, y: 0.95, z: -6.9, kat: 0.9, siedzi: false };

/** Szeregi do wspólnego zdjęcia: w środku głowa państwa, obok szef rządu. */
const doZdjecia = (i: number, ile: number): Miejsce => {
  const wRzedzie = Math.ceil(ile / 2);
  const rz = i < wRzedzie ? 0 : 1;
  const k = i - rz * wRzedzie;
  const strona = k % 2 ? 1 : -1;
  return { x: strona * Math.ceil(k / 2) * 0.72 + rz * 0.36, y: 0, z: -3.7 - rz * 0.8, kat: 0, siedzi: false };
};

export function Uroczystosc({ numer, zamknij }: { numer: number; zamknij: () => void }) {
  const u = uzyjDanych('uroczystosc', { numer });
  useEffect(() => { if (u === null) zamknij(); }, [u, zamknij]);
  return u ? <Przebieg u={u} zamknij={zamknij} /> : <p aria-busy>Goście zajmują miejsca…</p>;
}

function Przebieg({ u, zamknij }: { u: WidokUroczystosci; zamknij: () => void }) {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const etapy = ETAPY[u.rodzaj];
  const [nr, ustawNr] = useState(0);
  const [kolej, ustawKolej] = useState(0);
  const [slow, ustawSlow] = useState(0);
  const etap = etapy[nr]!;
  const przysiega = u.rodzaj === 'glowa' ? u.glowa : u.osoby[0]!;
  const slowa = useMemo(() => u.rota.split(' '), [u.rota]);
  const moj = u.osoby.slice(1).find((x) => x.partia === v.gracz);
  const minister = moj ?? u.osoby[1];
  const poselMoj = u.sala.find((x) => x.partia === v.gracz);
  const oczy: readonly (readonly [Oko, string])[] = u.rodzaj === 'glowa'
    ? [['widownia', 'Z pierwszego rzędu'], ['glowa', `Oczami: ${u.glowa.nazwa}`], ...(u.marszalek ? [['marszalek', `Oczami: ${u.marszalek.nazwa}`] as const] : []), ...(poselMoj ? [['lawa', 'Z ławy Twojego klubu'] as const] : []), ['gora', 'Z galerii']]
    : [['widownia', 'Oczami gościa'], ['glowa', `Oczami: ${u.glowa.nazwa}`], ['szef', `Oczami: ${u.osoby[0]!.nazwa}`], ...(minister ? [['minister', `Oczami: ${minister.nazwa}`] as const] : []), ['gora', 'Z końca sali']];
  const [oko, ustawOko] = useState<Oko>('widownia');
  const s3 = silnik();
  const kolor = (p: string): string => partia(p)?.kolor ?? KOLOR_BEZ_PARTII;

  const uloz = useCallback((s: Silnik): void => {
    const osoba = (x: { id: string; nazwa: string; partia: string; plec: 'k' | 'm'; wiek: number; urzad?: string }, miejsce: Miejsce): Figura => ({ id: x.id, nazwa: x.nazwa, partia: x.partia, plec: x.plec, wiek: x.wiek, rola: x.urzad ?? '', kolor: kolor(x.partia), miejsce, glosuje: false });
    if (u.rodzaj === 'glowa') {
      const kluby = [...new Set(u.sala.map((x) => x.partia))].map((p) => ({ partia: p, nazwa: partia(p)?.zbiorcza ? 'niezrzeszeni' : partia(p)?.skrot ?? '', kolor: kolor(p) }));
      s.pokaz('sejm', u.sala.length, `uroczystosc/${v.ziarno}/${u.numer}`, (w) => [...u.sala.map((x, i) => osoba(x, w.lawy[i]!)), ...(u.marszalek ? [osoba(u.marszalek, w.marszalek)] : []), osoba(u.glowa, DROGA)], kluby);
      s.tablica([[partia(u.glowa.partia)?.skrot ?? '', u.glowa.nazwa]], u.zgromadzenie);
    } else s.pokaz('palac', 40, `uroczystosc/${v.ziarno}/${u.numer}`, (w) => [osoba(u.glowa, w.marszalek), ...u.osoby.map((x, i) => osoba(x, w.lawy[i]!)), ...w.goscie.map((m, i): Figura => { const g = dzialacz(i, `gosc-${u.numer}`); return { ...osoba({ ...g, id: `gosc/${i}`, partia: 'gosc' }, m), nazwa: g.nazwa, rola: 'gość uroczystości', kolor: NEUTRALNE[i % NEUTRALNE.length]! }; })]);
  }, [u, v.ziarno]);

  const kadr = (s: Silnik): Kadr => {
    const w = s.pokoj!;
    if (oko === 'gora') { const [x, y, z] = w.galeria.z; return zOczu({ x, y: y - 1.66, z, kat: 0, siedzi: false }, null, w.galeria.na); }
    if (u.rodzaj === 'glowa') {
      if (oko === 'glowa') return { ...zOczu(w.mownica, u.glowa.id), nachylenie: 0.04, pole: 74 };
      if (oko === 'marszalek') return { ...zOczu(w.marszalek, u.marszalek!.id), nachylenie: -0.1, pole: 72 };
      if (oko === 'lawa') return zOczu(s.figura(poselMoj!.id)!.miejsce, poselMoj!.id, [0, 1.8, -4]);
      return { ...zOczu({ x: 1.7, y: 0.1, z: 1.9, kat: 0, siedzi: false }, null, [0, 2.35, -5]), pole: 58 };
    }
    const slubuje = etap === 'ministrowie' && kolej < u.osoby.length - 1 ? s.figura(u.osoby[kolej + 1]!.id)?.miejsce : undefined;
    // Przy wspólnym zdjęciu goście stają naprzeciw rządu
    if (oko === 'widownia') return etap === 'koniec' ? { ...zOczu({ x: 0, y: 0, z: 3.4, kat: 0, siedzi: false }, null, [0, 1.35, -4]), pole: 62 } : etap === 'akty' ? { ...zOczu({ x: 0.3, y: 0, z: 6.4, kat: 0, siedzi: false }, null, [-1.6, 1.3, 1]), pole: 70 } : { ...zOczu({ x: -0.6, y: 0, z: 4.4, kat: 0, siedzi: false }, null, etap === 'przysiega' ? [2.6, 1.45, 1.4] : slubuje ? [slubuje.x, 1.4, slubuje.z] : [3, 1.4, -1.5]), pole: 66 };
    const kto = oko === 'glowa' ? u.glowa : oko === 'szef' ? u.osoby[0]! : minister!;
    const m = miejsceW(s, kto.id);
    return zOczu(m, kto.id, etap === 'koniec' ? [0, 1.8, 6] : oko === 'glowa' ? [4.6, 1.45, etap === 'przysiega' ? 1.75 : 1.2] : [-4.4, 1.55, 2.2]);
  };
  /** Gdzie osoba stoi w tym etapie, także wtedy, gdy dopiero tam idzie. */
  const miejsceW = (s: Silnik, id: string): Miejsce => {
    const wszyscy = [u.glowa, ...u.osoby];
    if (etap === 'koniec') return doZdjecia(wszyscy.findIndex((x) => x.id === id), wszyscy.length);
    if (etap === 'przysiega' && id === u.osoby[0]?.id) return s.pokoj!.mownica;
    return s.figura(id)!.miejsce;
  };

  useEffect(() => { ustawKolej(0); ustawSlow(0); }, [etap]);
  // Ustawienie ludzi w danym etapie
  const ustawEtap = useCallback((s: Silnik): void => {
    if (u.rodzaj === 'glowa') {
      s.wstan(etap !== 'poczatek');
      s.idz(u.glowa.id, etap === 'poczatek' ? DROGA : s.pokoj!.mownica, 1500);
    } else {
      const wszyscy = [u.glowa, ...u.osoby];
      wszyscy.forEach((x) => s.idz(x.id, miejsceW(s, x.id), 1400));
      // Przysięga się z rękami wzdłuż ciała, więc teczki wracają dopiero do wspólnego zdjęcia
      for (const x of u.osoby) s.teczka(x.id, etap === 'koniec');
    }
    if (etap === 'koniec') { s.oklaski(5); zagraj('oklaski'); }
  }, [u, etap]);
  const zaloz = (s: Silnik): void => { uloz(s); ustawEtap(s); };
  useEffect(() => { if (s3?.pokoj) s3.patrz(kadr(s3)); }, [oko, etap, etap === 'ministrowie' && oko === 'widownia' ? kolej : 0]);
  useEffect(() => { if (etap === 'poczatek') zagraj(u.rodzaj === 'glowa' ? 'laska' : 'gwar'); }, []);

  // Akty powołania i ślubowanie ministrów idą po kolei
  const ilu = etap === 'akty' ? u.osoby.length : etap === 'ministrowie' ? u.osoby.length - 1 : 0;
  useEffect(() => {
    if (!ilu || !s3) return;
    if (kolej >= ilu) return;
    const x = u.osoby[etap === 'akty' ? kolej : kolej + 1]!;
    if (etap === 'ministrowie') {
      // Składający przysięgę występuje krok przed szereg, a potem wraca
      const m = s3.figura(x.id)!.miejsce;
      s3.idz(x.id, { ...m, x: m.x + Math.sin(m.kat) * 0.6, z: m.z + Math.cos(m.kat) * 0.6 }, 350);
      const t = setTimeout(() => ustawKolej((k) => k + 1), CZAS_SLUBU);
      return () => { clearTimeout(t); s3.idz(x.id, m, 350); };
    }
    const w = s3.pokoj!;
    s3.idz(x.id, { x: w.marszalek.x + 1.15, y: 0, z: w.marszalek.z, kat: -Math.PI / 2, siedzi: false }, CZAS_AKTU * 0.42);
    const a = setTimeout(() => { s3.teczka(x.id, true); zagraj('papier'); s3.idz(x.id, s3.figura(x.id)!.miejsce, CZAS_AKTU * 0.45); }, CZAS_AKTU * 0.55);
    const b = setTimeout(() => ustawKolej((k) => k + 1), CZAS_AKTU);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [etap, kolej, ilu, s3]);
  // Rota pojawia się słowo po słowie
  useEffect(() => {
    if (etap !== 'przysiega' || slow >= slowa.length) return;
    if (bezRuchu()) { ustawSlow(slowa.length); return; }
    const t = setTimeout(() => ustawSlow((x) => x + 1), slow ? 210 : 1500);
    return () => clearTimeout(t);
  }, [etap, slow, slowa.length]);

  const trwa = kolej < ilu || (etap === 'przysiega' && slow < slowa.length);
  const dalej = (): void => {
    if (etap === 'przysiega' && slow < slowa.length) ustawSlow(slowa.length);
    else if (kolej < ilu) { if (etap === 'akty') for (const x of u.osoby) { s3?.teczka(x.id, true); if (s3) s3.idz(x.id, s3.figura(x.id)!.miejsce, 500); } ustawKolej(ilu); }
    else if (nr + 1 < etapy.length) ustawNr(nr + 1); else zamknij();
  };
  const teraz = etap === 'akty' ? u.osoby[kolej] : etap === 'ministrowie' ? u.osoby[kolej + 1] : undefined;
  const osoba = (x: { nazwa: string; partia: string; urzad: string }): ReactNode => <><Kropka kolor={kolor(x.partia)} /><b>{x.nazwa}</b>, {x.urzad}</>;
  const dodatek = (x: { dodatek: string | null }): ReactNode => x.dodatek && slow >= slowa.length && <i> {x.dodatek}</i>;
  const tresc: Record<Etap, ReactNode> = {
    poczatek: u.rodzaj === 'glowa' ? <p>{u.marszalek ? <>{osoba(u.marszalek)}: </> : ''}„Otwieram {u.zgromadzenie}. {u.izby.join(' i ')} obradują dziś razem. Proszę o złożenie przysięgi.”</p>
      : <p>{osoba(u.glowa)}, powołuje nowy rząd. Naprzeciw stoją {osoba(u.osoby[0]!)}, i ministrowie ({u.osoby.length - 1}).</p>,
    akty: teraz ? <p>Akt powołania odbiera {osoba(teraz)}. <small>{kolej + 1} z {u.osoby.length}</small></p> : <p>Wszyscy mają już akty powołania. Czas na przysięgę.</p>,
    przysiega: <><p>{osoba(przysiega)}:</p><p className="rota" aria-label={u.rota}>„{slowa.map((x, i) => <span key={i} className={i < slow ? '' : 'przyszle'} aria-hidden>{x} </span>)}{dodatek(przysiega)}”</p></>,
    ministrowie: teraz ? <p>Przysięgę składa {osoba(teraz)}. <small>{kolej + 1} z {ilu}</small></p> : <p>Cały rząd złożył przysięgę.</p>,
    koniec: u.rodzaj === 'glowa' ? <p>{osoba(u.glowa)}, obejmuje urząd. Zgromadzeni wstają i biją brawo.</p> : <p>Rząd rozpoczyna pracę. Wspólne zdjęcie z głową państwa.</p>,
  };
  const przyciski = <div className="wiersz"><button type="button" className="glowny" onClick={dalej}>{trwa ? 'Przyspiesz' : nr + 1 < etapy.length ? 'Dalej' : 'Zakończ uroczystość'}</button>{nr + 1 < etapy.length && <button type="button" onClick={zamknij}>Pomiń</button>}</div>;
  const tytul = u.rodzaj === 'glowa' ? 'Zaprzysiężenie głowy państwa' : 'Zaprzysiężenie rządu';
  if (!s3) return <main className="wieczor"><header><div><p className="drobne">{dataDluga(u.data)}</p><h1>{tytul}</h1></div></header><section className="karta">{tresc[etap]}{przyciski}</section></main>;
  return <main className="uroczystosc"><Okno3D gotowe={zaloz} zmiana={[ustawEtap, uloz]} opis={`${tytul}, ${dataDluga(u.data)}. Widok 360 stopni.`} pelny bezPelnego ustawPelny={zamknij}
    dymek={(id) => { const f = s3.figura(id); return f && <>{f.partia !== 'gosc' && <b>{f.nazwa}</b>}<span>{partia(f.partia) && <><Kropka kolor={kolor(f.partia)} />{partia(f.partia)!.skrot}</>}{f.rola && `${partia(f.partia) ? ', ' : ''}${f.rola}`}</span></>; }}
    sterowanie={<div className="miejsca-kamery" role="group" aria-label="Skąd patrzysz">{oczy.map(([o, n]) => <button key={o} type="button" aria-pressed={o === oko} onClick={() => ustawOko(o)}>{n}</button>)}</div>}>
    <h1 className="tytul-uroczystosci"><small>{dataDluga(u.data)}</small>{tytul}</h1>
    <div className="akcje-sali" aria-live="polite">{tresc[etap]}{przyciski}</div>
  </Okno3D></main>;
}
