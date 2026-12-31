/** Sala oczami polityka: ława, mównica, fotel marszałka, ława rządowa albo galeria. Obrót o 360 stopni myszą, palcem i strzałkami. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Kropka, naKolorze, uzyjGry, uzyjPartii } from './czesci.tsx';
import { zagraj } from './dzwiek.ts';
import { obsadaSali, type Funkcyjny } from './obsada.ts';
import type { Widok } from '../../engine/src/index.ts';
import { KODY, ZNAKI, type DaneSali3D, type Rola } from './sala.tsx';
import type { Figura, Miejsce } from './scena3d/ludzie.ts';
import { silnik, zOczu, type Silnik } from './scena3d/silnik.ts';
import type { Wnetrze } from './scena3d/wnetrza.ts';
import { chwilaGlosu } from './format.ts';

export const KOLOR_BEZ_PARTII = '#3a3f4b';
/** Miejsce, z którego gracz patrzy, i pełny ekran przechodzą między debatą a głosowaniem. */
export const pamiec: { rola: Rola; siedzi: string | null; pelny: boolean } = { rola: 'lawa', siedzi: null, pelny: false };

/** Płótno, sterowanie i pełny ekran: wspólne dla posiedzeń i uroczystości. */
export function Okno3D({ gotowe, zmiana, opis, pelny, ustawPelny, bezPelnego, naWybor, dymek, children, sterowanie }: { /** Scena zawsze zajmuje cały ekran, a Esc ją kończy. */ bezPelnego?: boolean; gotowe: (s: Silnik) => void; /** Kiedy sala ma się ułożyć od nowa. */ zmiana: readonly unknown[]; opis: string; pelny: boolean; ustawPelny: (x: boolean) => void; naWybor?: ((id: string) => void) | undefined; dymek?: ((id: string) => ReactNode) | undefined; children?: ReactNode; sterowanie?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const igla = useRef<HTMLSpanElement>(null);
  const s = silnik()!;
  const [pod, ustawPod] = useState<{ id: string; x: number; y: number } | null>(null);
  useEffect(() => { const e = ref.current!; s.zamontuj(e); return () => s.odmontuj(e); }, [s]);
  useEffect(() => { gotowe(s); }, [s, ...zmiana]);
  useEffect(() => {
    s.naWybor = naWybor ?? null;
    s.naNajechanie = (id, x, y) => ustawPod((p) => (id ? { id, x, y } : p && null));
    s.naObrot = (k) => { if (igla.current) igla.current.style.transform = `rotate(${Math.round((-k * 180) / Math.PI + 180)}deg)`; };
    s.kolkoPrzybliza = pelny;
  });
  useEffect(() => { s.plotno.setAttribute('aria-label', opis); s.plotno.setAttribute('role', 'img'); }, [s, opis]);
  useEffect(() => {
    if (!pelny) return;
    const f = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); ustawPelny(false); } };
    // Pierwszy w kolejce, żeby Esc zamknął pełny ekran, a nie całe posiedzenie
    window.addEventListener('keydown', f, true);
    document.documentElement.classList.add('bez-przewijania');
    return () => { window.removeEventListener('keydown', f, true); document.documentElement.classList.remove('bez-przewijania'); };
  }, [pelny, ustawPelny]);
  return <div className={`sala3d ${pelny ? 'pelna' : ''}`} ref={ref}>
    <div className="ster-kamery" role="group" aria-label="Kamera">
      <span className="kompas" aria-hidden title="Strzałka wskazuje prezydium"><span ref={igla}>▲</span></span>
      <button type="button" aria-label="Obróć w lewo" title="Obróć w lewo" onClick={() => s.skrec(0.6)}>◀</button><button type="button" aria-label="Obróć w prawo" title="Obróć w prawo" onClick={() => s.skrec(-0.6)}>▶</button>
      <button type="button" aria-label="Obejrzyj się za siebie" title="Obejrzyj się za siebie" onClick={() => s.skrec(Math.PI)}>↶</button>
      <button type="button" aria-label="Przybliż" title="Przybliż" onClick={() => s.przybliz(0.8)}>+</button><button type="button" aria-label="Oddal" title="Oddal" onClick={() => s.przybliz(1.25)}>−</button>
      {!bezPelnego && <button type="button" className="na-pelny" onClick={() => ustawPelny(!pelny)}>{pelny ? 'Zamknij pełny ekran' : 'Pełny ekran'}</button>}
    </div>
    {pod && dymek && <div className="dymek-sali" style={{ left: `${Math.max(12, Math.min(88, pod.x * 100))}%`, top: `${pod.y * 100}%` }} role="status">{dymek(pod.id)}</div>}
    {sterowanie}{children}
  </div>;
}

/** Rozsadza ludzi po sali. Wspólne dla posiedzeń i spaceru, na którym gracz nie siedzi w ławie (`bez`). */
export function ulozSale(s: Silnik, v: Widok, partia: ReturnType<typeof uzyjPartii>, ludzie: DaneSali3D['ludzie'], izba: DaneSali3D['izba'], spacer?: { bez: string }): void {
  const kolor = (p: string): string => partia(p)?.kolor ?? KOLOR_BEZ_PARTII;
  const obsada = obsadaSali(ludzie, izba, v.panstwo);
  const zajete = new Set([...(obsada.marszalek ? [obsada.marszalek] : []), ...obsada.sekretarze, ...obsada.rzad].map((x) => x.id));
  const wLawach = ludzie.filter((x) => !zajete.has(x.id));
  const klucz = `${spacer ? `spacer/${s.oszczednie}/` : ''}${v.ziarno}/${ludzie.map((x) => x.id + kolor(x.partia)).join()}/${[...zajete].join()}/${obsada.galeria.map((x) => x.id).join()}`;
  s.pokaz(izba === null ? 'komisja' : izba ? 'senat' : 'sejm', wLawach.length, klucz, (w: Wnetrze): Figura[] => {
    const f = (x: Funkcyjny, m: Miejsce | undefined): Figura[] => (m ? [{ ...x, kolor: kolor(x.partia), miejsce: m }] : []);
    return ([
      ...wLawach.map((x, i): Figura => ({ id: x.id, nazwa: x.nazwa, partia: x.partia, plec: x.plec, wiek: x.wiek, kolor: kolor(x.partia), miejsce: w.lawy[i]!, rola: x.znaki.map((z) => ZNAKI[z][1]).join(', '), glosuje: true })),
      ...(obsada.marszalek ? f(obsada.marszalek, w.marszalek) : []), ...obsada.sekretarze.flatMap((x, i) => f(x, w.sekretarze[i])),
      ...obsada.rzad.flatMap((x, i) => f(x, w.rzad[i])),
      // Głowa państwa nie siedzi drugi raz, jeśli ma tu już miejsce
      ...obsada.galeria.filter((x) => !zajete.has(x.id) && !wLawach.some((y) => y.id === x.id)).flatMap((x, i) => f(x, x.id === v.panstwo.glowa.id ? w.loza ?? w.goscie[i] : w.goscie[obsada.galeria.indexOf(x) - (w.loza ? 1 : 0)])).map((x) => ({ ...x, partia: x.partia || 'gosc' })),
    ] as Figura[]).filter((x) => x.id !== spacer?.bez);
  }, izba === null ? [] : [...new Set(wLawach.map((x) => x.partia))].map((p) => ({ partia: p, nazwa: partia(p)?.zbiorcza ? 'niezrzeszeni' : partia(p)?.skrot ?? '', kolor: kolor(p) })));
}
const NAZWY: Record<Rola, string> = { lawa: 'Z ławy', mownica: 'Z mównicy', marszalek: 'Fotel marszałka', rzad: 'Ława rządowa', galeria: 'Z galerii' };
export function Sala3D({ ludzie, izba, nazwa, glosy, kandydaci, ujawnione = 1, mowca, tablica, akcje, schemat }: DaneSali3D & { schemat: ReactNode }) {
  const { v, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [rola, ustawRole] = useState<Rola>(pamiec.rola);
  const [siedzi, ustawSiedzi] = useState(pamiec.siedzi);
  const [pelny, ustawPelnyStan] = useState(pamiec.pelny);
  const [wybrana, ustawWybrana] = useState<string | null>(null);
  const jest3d = silnik() !== null;
  const ustawPelny = useMemo(() => (x: boolean): void => { pamiec.pelny = x; ustawPelnyStan(x); }, []);
  const obsada = useMemo(() => obsadaSali(ludzie, izba, v.panstwo), [ludzie, izba, v.panstwo]);
  const zajete = useMemo(() => new Set([...(obsada.marszalek ? [obsada.marszalek] : []), ...obsada.sekretarze, ...obsada.rzad].map((x) => x.id)), [obsada]);
  const wLawach = useMemo(() => ludzie.filter((x) => !zajete.has(x.id)), [ludzie, zajete]);
  const kolor = (p: string): string => partia(p)?.kolor ?? KOLOR_BEZ_PARTII;
  // Domyślnie patrzymy oczami lidera, a bez mandatu oczami szefa klubu albo zwykłego posła
  const moi = useMemo(() => wLawach.filter((x) => x.partia === v.gracz).sort((a, b) => b.znaki.length - a.znaki.length || Number(b.znaki.includes('lider')) - Number(a.znaki.includes('lider'))), [wLawach, v.gracz]);
  const ja = wLawach.find((x) => x.id === siedzi) ?? moi.find((x) => x.znaki.includes('lider')) ?? moi[0] ?? wLawach[Math.floor(wLawach.length / 2)];
  const role = (['lawa', ...(izba === null ? [] : ['mownica', 'marszalek', ...(obsada.rzad.length ? ['rzad'] : [])]), 'galeria'] as Rola[]);
  const teraz: Rola = role.includes(rola) ? rola : 'lawa';
  const mowi = mowca?.osoba ?? null;

  const kadr = (s: Silnik): ReturnType<typeof zOczu> => {
    const w = s.pokoj!;
    const srodek: readonly [number, number, number] = izba === null ? [0, 0.9, 0] : [w.marszalek.x, w.marszalek.y + 0.6, w.marszalek.z];
    if (teraz === 'mownica') return { ...zOczu(w.mownica, mowi), nachylenie: 0.03, pole: 72 };
    if (teraz === 'marszalek') { const k = zOczu(w.marszalek, obsada.marszalek?.id ?? null); return { ...k, y: k.y + 0.14, nachylenie: -0.05, pole: 72 }; }
    if (teraz === 'rzad') { const m = s.figura(obsada.rzad[0]!.id)!.miejsce; return { ...zOczu(m, obsada.rzad[0]!.id, [0, 2.2, -4.6]), pole: 74 }; }
    if (teraz === 'galeria' || !ja) { const [x, y, z] = w.galeria.z; return { ...zOczu({ x, y: y - 1.66, z, kat: 0, siedzi: false }, null, w.galeria.na), pole: 66 }; }
    // Mówca siedzący w ławie wstał, więc jego miejsce bierzemy z planu sali, a nie z mównicy
    return zOczu(s.figura(ja.id)!.miejsce, ja.id === mowi ? null : ja.id, srodek);
  };
  const uloz = (s: Silnik): void => ulozSale(s, v, partia, ludzie, izba);
  const pierwszy = useRef(true);
  const zaloz = (s: Silnik): void => { uloz(s); s.ustawMowce(izba === null || !mowi ? null : mowi); s.patrz(kadr(s), pierwszy.current); pierwszy.current = false; };
  const s = jest3d ? silnik()! : null;
  // Głosy zmieniają się w każdej klatce, więc ustawiamy je osobno od układu sali
  const kolory = useMemo(() => kandydaci?.map((k) => kolor(k.partia)) ?? null, [kandydaci]);
  const krok = Math.round(ujawnione * 60);
  useEffect(() => { s?.ustawGlosy(glosy ? { glosy, ujawnione, kolory } : null); }, [s, glosy, krok, kolory, wLawach]);
  const wiersze = JSON.stringify(tablica);
  useEffect(() => { s?.tablica(tablica.wiersze, tablica.tytul); }, [s, wiersze, izba, wLawach]);
  useEffect(() => () => { s?.ustawMowce(null); s?.ustawGlosy(null); }, [s]);
  if (!jest3d) return <><p className="drobne">To urządzenie nie wyświetla grafiki 3D, więc pokazujemy schemat.</p>{schemat}</>;

  const siadaj = (r: Rola, kto: string | null = siedzi): void => { pamiec.rola = r; pamiec.siedzi = kto; ustawRole(r); ustawSiedzi(kto); ustawWybrana(null); };
  const kod = (id: string): string | undefined => { const k = glosy?.[id]; return k !== undefined && chwilaGlosu(id, k) <= ujawnione ? k : undefined; };
  const opisGlosu = (id: string): string => { const k = kod(id); return k === undefined ? (ujawnione < 1 ? 'jeszcze nie głosuje' : 'nie głosuje') : KODY[k] ?? `głos na: ${kandydaci?.[Number(k)]?.nazwa ?? '?'}`; };
  const kto = (id: string): ReactNode => { const f = s!.figura(id); return f && <><b>{f.nazwa}</b><span>{partia(f.partia) && <><Kropka kolor={kolor(f.partia)} />{partia(f.partia)!.skrot}</>}{f.rola && `${partia(f.partia) ? ', ' : ''}${f.rola}`}</span>{glosy && f.glosuje && <span>{opisGlosu(id)}</span>}</>; };
  const oczami = teraz === 'lawa' ? ja?.nazwa : teraz === 'mownica' ? mowca?.nazwa : teraz === 'marszalek' ? obsada.marszalek?.nazwa : teraz === 'rzad' ? obsada.rzad[0]?.nazwa : undefined;
  const w = wybrana === null ? undefined : s!.figura(wybrana);
  return <>
    <Okno3D gotowe={zaloz} zmiana={[wLawach, teraz, ja?.id, mowi, izba]} opis={`${nazwa} w widoku 360 stopni. ${NAZWY[teraz]}. Strzałki obracają kamerę, plus i minus przybliżają. Układ sali jest też na schemacie.`} pelny={pelny} ustawPelny={ustawPelny} naWybor={(id) => ustawWybrana(id)} dymek={kto}
      sterowanie={<div className="miejsca-kamery" role="group" aria-label="Skąd patrzysz">{role.map((r) => <button key={r} type="button" aria-pressed={r === teraz} onClick={() => siadaj(r)}>{izba === null && r === 'lawa' ? 'Przy stole' : izba === null && r === 'galeria' ? 'Z góry' : NAZWY[r]}</button>)}
        {teraz === 'lawa' && moi.length > 1 && <select aria-label="Czyimi oczami patrzysz" value={ja?.id ?? ''} onChange={(e) => siadaj('lawa', e.target.value)}>{ja && !moi.includes(ja) && <option value={ja.id}>{ja.nazwa}</option>}{moi.map((x) => <option key={x.id} value={x.id}>{x.nazwa}{x.znaki[0] ? `, ${ZNAKI[x.znaki[0]][1]}` : ''}</option>)}</select>}</div>}>
      {oczami && <p className="czyimi-oczami">Patrzysz oczami: <b>{oczami}</b>{teraz === 'marszalek' && <button type="button" onClick={() => zagraj('laska')}>Zastukaj laską</button>}</p>}
      {w && <div className="wybrana-osoba" style={{ borderColor: w.kolor }}><button type="button" className="cichy" aria-label="Zamknij" onClick={() => ustawWybrana(null)}>✕</button>{kto(w.id)}<div className="wiersz">{wLawach.some((x) => x.id === w.id) && <button type="button" style={{ background: w.kolor, color: naKolorze(w.kolor) }} onClick={() => siadaj('lawa', w.id)}>Usiądź na tym miejscu</button>}{partia(w.partia) && <button type="button" onClick={() => osoba(w.id)}>Życiorys</button>}</div></div>}
      {pelny && akcje && <div className="akcje-sali">{akcje(teraz)}</div>}
    </Okno3D>
    <ul className="legenda" aria-label="Legenda">{glosy ? <>{kandydaci ? kandydaci.map((k) => <li key={k.nazwa}><Kropka kolor={kolor(k.partia)} />{k.nazwa}</li>) : <><li><i className="ksztalt za" />za: zielona kula nad głową</li><li><i className="ksztalt przeciw" />przeciw: czerwony sześcian</li></>}<li><i className="ksztalt wstrzymuje" />wstrzymuje się: żółty pierścień</li></> : <li>Przeciągnij obraz, żeby się rozejrzeć. Kliknij osobę, żeby zobaczyć, kto to, albo usiąść na jej miejscu.</li>}</ul>
  </>;
}
