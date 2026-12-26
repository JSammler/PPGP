/** Sala obrad: miejsce każdej osoby, znaki przy ważnych funkcjach i głosy w wybranym głosowaniu. */
import { useMemo, useState } from 'react';
import type { WidokParlamentu } from '../../engine/src/index.ts';
import { Info, Karta, Kropka, naKolorze, uzyjDanych, uzyjGry, uzyjPartii } from './czesci.tsx';
import { WynikGlosowania } from './ekrany/Parlament.tsx';
import { dataKrotka } from './format.ts';

type Miejsce = WidokParlamentu['izby'][number]['sala'][number];
type Znak = Miejsce['znaki'][number];
const ZNAKI: Record<Znak, readonly [string, string]> = { marszalek: ['M', 'marszałek'], premier: ['P', 'szef rządu'], lider: ['L', 'lider partii'], szef: ['K', 'szef klubu lub koła'], minister: ['R', 'minister'], wicemarszalek: ['W', 'wicemarszałek'] };
const KODY: Record<string, string> = { z: 'za', p: 'przeciw', w: 'wstrzymuje się', n: 'poza salą' };

/** Miejsca posłów w półkolu, które otwiera się ku górze, w stronę prezydium. */
function rozstaw(razem: number) {
  const rzedy = Math.max(2, Math.min(11, Math.round(Math.sqrt(razem / 4.2))));
  const odstep = razem < 45 ? 44 : Math.min(60, 330 / Math.max(1, rzedy - 1));
  const pr = Array.from({ length: rzedy }, (_, i) => (razem < 45 ? 95 + 14 * Math.max(0, 4 - rzedy) : 165) + i * odstep);
  const suma = pr.reduce((a, b) => a + b, 0);
  // Miejsca w rzędach z zaokrągleniem narastającym, żeby suma zgadzała się co do jednego
  let [narasta, dane] = [0, 0];
  const m = pr.flatMap((r) => { narasta += (razem * r) / suma; const n = Math.round(narasta) - dane; dane += n; return Array.from({ length: n }, (_, k) => ({ r, a: n > 1 ? Math.PI * (k / (n - 1)) : Math.PI / 2 })); });
  return { miejsca: m.sort((x, y) => y.a - x.a || x.r - y.r).map(({ r, a }): [number, number] => [r * Math.cos(a), r * Math.sin(a)]), promien: Math.min(16, odstep * 0.36, ((suma * Math.PI) / razem) * 0.43), dol: pr.at(-1)! };
}
/** Komisja: wszyscy wokół jednego długiego stołu, od lewicy po prawicę. */
const STOL = { r: 66, brzeg: 27, odstep: 42 };
function przyStole(ile: number) {
  const { r } = STOL;
  // Małe komisje siedzą luźniej, żeby stół zawsze był podłużny
  const prosta = Math.max(130, (ile * STOL.odstep - 2 * Math.PI * r) / 2);
  const obwod = 2 * prosta + 2 * Math.PI * r;
  const miejsca = Array.from({ length: ile }, (_, i): [number, number] => {
    // Od lewego końca stołu, górnym bokiem w prawo i dolnym z powrotem
    let d = (i * obwod) / ile;
    const luk = (Math.PI / 2) * r;
    if (d < luk) return [-prosta / 2 - r * Math.cos(d / r), -r * Math.sin(d / r)];
    if ((d -= luk) < prosta) return [-prosta / 2 + d, -r];
    if ((d -= prosta) < 2 * luk) return [prosta / 2 + r * Math.sin(d / r), -r * Math.cos(d / r)];
    if ((d -= 2 * luk) < prosta) return [prosta / 2 - d, r];
    d -= prosta;
    return [-prosta / 2 - r * Math.sin(d / r), r * Math.cos(d / r)];
  });
  // Od lewego końca stołu do prawego, żeby lewica i prawica siedziały po swoich stronach
  miejsca.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { miejsca, promien: 15, dol: r, szer: prosta / 2 + r, stol: { w: prosta + 2 * (r - STOL.brzeg), h: 2 * (r - STOL.brzeg) } };
}
interface Postac { id: string; nazwa: string; partia: string; rola: string; litera: string; x: number; y: number; r: number; glosuje: boolean }
/** Stała kolejność zapalania się głosów: każdy naciska przycisk w swoim tempie. */
export const tempo = (id: string): number => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return ((h >>> 0) % 997) / 997; };

export interface DaneSali { ludzie: readonly Miejsce[]; nazwa: string; /** Prezydium, rząd i galeria; komisja obraduje bez nich. */ izba: 0 | 1 | null; glosy: Record<string, string> | null; kandydaci?: readonly { nazwa: string; partia: string }[] | undefined; /** Jaka część głosów już się zapaliła, 0-1. */ ujawnione?: number; mowca?: { nazwa: string; partia: string } | null }
/**
 * Sala od strony ław poselskich: u góry galeria z głową państwa, pod nią prezydium z marszałkiem, niżej mównica,
 * a po jej lewej stronie ławy rządowe (tylko w pierwszej izbie). Kto siedzi w prezydium albo w rządzie, nie zajmuje już fotela w ławach.
 * Kluby siedzą od lewicy przez środek do prawicy, patrząc na ekran od strony ław.
 * W drugiej izbie nie ma ław rządowych: jej członkowie w rządzie siedzą na swoich zwykłych miejscach.
 */
export function Lawy({ ludzie, glosy, kandydaci, nazwa, izba, ujawnione = 1, mowca }: DaneSali) {
  const { osoba, v } = uzyjGry();
  const partia = uzyjPartii();
  const [kto, ustaw] = useState<string | null>(null);
  const P = v.panstwo;
  const { postacie, galeria } = useMemo(() => {
    if (izba === null) return { postacie: [] as Postac[], galeria: [] as Postac[] };
    const naSali = new Set(ludzie.map((x) => x.id));
    const l: Postac[] = [];
    const prowadzi = P.marszalkowie[izba]?.osoba;
    if (prowadzi) l.push({ ...prowadzi, rola: P.marszalkowie[izba]!.izba, litera: 'M', x: 0, y: -118, r: 21, glosuje: naSali.has(prowadzi.id) });
    // Dwoje sekretarzy obrad z dwóch największych klubów, każde po swojej stronie sali
    const kluby = [...new Set(ludzie.map((x) => x.partia))];
    const licz = (p: string) => ludzie.filter((x) => x.partia === p).length;
    const najwieksze = [...kluby].sort((a, b) => licz(b) - licz(a)).slice(0, 2);
    const zwykli = kluby.filter((p) => najwieksze.includes(p)).map((p) => ludzie.filter((x) => x.partia === p && !x.znaki.length).at(-1)).filter((x) => !!x);
    zwykli.forEach((x, i) => l.push({ id: x.id, nazwa: x.nazwa, partia: x.partia, rola: 'sekretarz obrad', litera: '', x: i ? 54 : -54, y: -112, r: 13, glosuje: true }));
    const rzad = izba === 1 ? [] : [...(P.szef ? [{ ...P.szef, rola: 'szef rządu', litera: 'P' }] : []), ...P.ministrowie.filter((m) => m.id !== P.szef?.id).map((m) => ({ id: m.id, nazwa: m.nazwa, partia: m.partia, rola: `minister (${m.resort.replace('Ministerstwo ', '')})`, litera: 'R' }))].filter((m) => m.id !== prowadzi?.id);
    const kol = Math.ceil(rzad.length / 2);
    rzad.forEach((m, i) => l.push({ ...m, x: -148 - (i % kol) * Math.min(34, 340 / Math.max(1, kol - 1)), y: i < kol ? -64 : -100, r: m.litera === 'P' ? 17 : 13, glosuje: naSali.has(m.id) }));
    const g = P.glowa;
    const gal: Postac[] = [{ id: g.id, nazwa: g.nazwa, partia: g.partia, rola: g.tytul, litera: '★', x: 0, y: -222, r: 23, glosuje: false }, ...P.kancelaria.map((k, i): Postac => ({ id: k.id, nazwa: k.nazwa, partia: '', rola: k.stanowisko, litera: '', x: (i % 2 ? 1 : -1) * (58 + 40 * Math.floor(i / 2)), y: -218, r: 13, glosuje: false }))];
    return { postacie: l, galeria: gal };
  }, [izba, ludzie, P]);
  const zajete = useMemo(() => new Set(postacie.map((x) => x.id)), [postacie]);
  const wLawach = useMemo(() => ludzie.filter((x) => !zajete.has(x.id)), [ludzie, zajete]);
  const uklad = useMemo(() => (izba === null ? przyStole(wLawach.length) : { ...rozstaw(wLawach.length), szer: 0, stol: null }), [izba, wLawach.length]);
  const { miejsca, promien: r, dol, stol } = uklad;
  const poId = useMemo(() => new Map(wLawach.map((x, i) => [x.id, { x, i }])), [wLawach]);
  const kod = (id: string): string | undefined => (glosy && tempo(id) <= ujawnione ? glosy[id] : undefined);
  const czeka = ujawnione < 1;
  const opisGlosu = (k: string | undefined): string => (k === undefined ? (czeka ? 'jeszcze nie głosuje' : 'nie głosuje') : KODY[k] ?? `głos na: ${kandydaci?.[Number(k)]?.nazwa ?? '?'}`);
  const gora = izba === null ? -dol - r - 14 : -268;
  const wys = dol + r + 14 - gora;
  const W = izba === null ? Math.max(300, uklad.szer + r + 14) : 512;
  const osobaPod = kto === null ? null : postacie.find((x) => x.id === kto) ?? galeria.find((x) => x.id === kto) ?? (() => { const y = poId.get(kto); return y ? { ...y.x, rola: y.x.znaki.map((z) => ZNAKI[z][1]).join(', '), x: miejsca[y.i]![0], y: miejsca[y.i]![1], glosuje: true } : null; })();
  const zdarzenie = (e: { target: EventTarget }): string | null => (e.target as Element).closest('[data-id]')?.getAttribute('data-id') ?? null;
  const znak = (id: string, p: string, x: number, y: number, R: number, litera: string, glosuje: boolean, obrys: boolean) => {
    const kolor = partia(p)?.kolor ?? '#8c8676';
    const k = kod(id);
    const pokaz = glosy !== null && glosuje;
    const fill = !pokaz ? kolor : k === 'z' ? 'var(--dobrze)' : k === 'p' ? 'var(--zle)' : k !== undefined && kandydaci && /^\d/.test(k) ? partia(kandydaci[Number(k)]?.partia ?? '')?.kolor ?? '#888' : 'none';
    const tekst = !pokaz ? naKolorze(kolor) : fill === 'none' ? 'var(--tekst)' : k === 'z' || k === 'p' ? 'var(--karta)' : naKolorze(fill);
    const slabo = glosy !== null && !glosuje;
    return <g key={id} data-id={id} className={kto === id ? 'pod' : ''} opacity={slabo ? 0.45 : 1}>
      {pokaz && k === 'p' ? <rect x={x - R * 0.88} y={y - R * 0.88} width={R * 1.76} height={R * 1.76} rx={2} fill={fill} /> : pokaz && k === undefined && czeka ? <circle cx={x} cy={y} r={R * 0.8} fill={kolor} opacity={0.22} /> : pokaz && (k === undefined || k === 'n') ? <circle cx={x} cy={y} r={R * 0.45} fill="var(--ramka)" opacity={0.5} /> : <circle cx={x} cy={y} r={fill === 'none' ? R * 0.8 : R} fill={fill} stroke={fill === 'none' ? 'var(--ramka)' : 'none'} strokeWidth={3} />}
      <circle cx={x} cy={y} r={R * 1.12 + 2} fill="transparent" stroke={obrys ? 'var(--tekst)' : 'none'} strokeWidth={1.6} />
      {litera && <text x={x} y={y + R * 0.36} textAnchor="middle" fontSize={R * 1.05} fontWeight={800} fill={tekst}>{litera}</text>}
    </g>;
  };
  const kluby = [...new Set(ludzie.map((x) => x.partia))];
  return <div className="lawy">
    <svg viewBox={`${-W} ${gora} ${2 * W} ${wys}`} style={izba === null ? { maxHeight: '20rem' } : undefined} role="img" aria-label={`${nazwa}: miejsca ${ludzie.length} osób${izba === null ? '' : izba === 0 ? ', prezydium, ławy rządowe i galeria' : ', prezydium i galeria'}. Lista osób jest w tabeli poniżej.`} onMouseOver={(e) => ustaw(zdarzenie(e))} onMouseLeave={() => ustaw(null)} onClick={(e) => { const i = zdarzenie(e); if (i !== null) osoba(i); }}>
      {izba !== null && <g className="meble">
        <rect x={-196} y={-256} width={392} height={62} rx={8} className="galeria" /><text x={208} y={-219} className="podpis-sali">galeria</text>
        <path d="M-96 -78 Q0 -104 96 -78 L88 -58 Q0 -80 -88 -58 Z" className="stol" />
        {izba === 0 && <><rect x={-512} y={-126} width={386} height={84} rx={8} className="pociag" /><text x={-506} y={-132} className="podpis-sali">rząd</text></>}
        <path d="M-26 -40 h52 l-8 34 h-36 Z" className="stol" /><text x={36} y={-14} className="podpis-sali">mównica</text>
        {mowca && <circle cx={0} cy={-48} r={15} fill={partia(mowca.partia)?.kolor ?? '#888'} stroke="var(--tekst)" strokeWidth={2} />}
      </g>}
      {stol && <rect x={-stol.w / 2} y={-stol.h / 2} width={stol.w} height={stol.h} rx={stol.h / 2} className="stol" />}
      {galeria.map((x) => znak(x.id, x.partia, x.x, x.y, x.r, x.litera, false, x.litera !== ''))}
      {postacie.map((x) => znak(x.id, x.partia, x.x, x.y, x.r, x.litera, x.glosuje, true))}
      {miejsca.map(([x, y], i) => {
        const o = wLawach[i]!;
        const z = o.znaki[0];
        return znak(o.id, o.partia, x, y, z ? r * 1.15 : r, z ? ZNAKI[z][0] : '', true, !!z);
      })}
      {izba === null && <><text x={0} y={6} textAnchor="middle" className="srodek" style={{ fontSize: 30 }}>{wLawach.length}</text><text x={0} y={25} textAnchor="middle" className="podpis-sali" style={{ fontSize: 14 }}>przy stole</text></>}
    </svg>
    {osobaPod && <div className="dymek-sali" style={{ left: `${Math.max(12, Math.min(88, (100 * (osobaPod.x + W)) / (2 * W)))}%`, top: `${(100 * (osobaPod.y - gora)) / wys}%` }} role="status"><b>{osobaPod.nazwa}</b><span>{osobaPod.partia && <><Kropka kolor={partia(osobaPod.partia)?.kolor ?? '#888'} />{partia(osobaPod.partia)?.skrot ?? ''}</>}{osobaPod.rola && `${osobaPod.partia ? ', ' : ''}${osobaPod.rola}`}</span>{glosy && <span>{osobaPod.glosuje ? opisGlosu(kod(osobaPod.id)) : 'nie ma mandatu w tej izbie'}</span>}</div>}
    <ul className="legenda" aria-label="Legenda">{!glosy ? kluby.map((id) => <li key={id}><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.zbiorcza ? 'niezrzeszeni' : partia(id)?.skrot} <b>{ludzie.filter((x) => x.partia === id).length}</b></li>)
      : kandydaci ? kandydaci.map((k) => <li key={k.nazwa}><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{k.nazwa}</li>) : <><li><i className="ksztalt za" />za</li><li><i className="ksztalt przeciw" />przeciw</li></>}
      {glosy && <><li><i className="ksztalt wstrzymuje" />wstrzymuje się</li><li><i className="ksztalt nie" />nie głosuje</li></>}
      {izba !== null && <li><b className="znak-sali">★</b>{P.glowa.tytul}</li>}
      {(Object.keys(ZNAKI) as Znak[]).filter((z) => ludzie.some((x) => x.znaki[0] === z) || (izba !== null && (izba === 0 ? 'MPR' : 'M').includes(ZNAKI[z][0]))).map((z) => <li key={z}><b className="znak-sali">{ZNAKI[z][0]}</b>{ZNAKI[z][1]}</li>)}</ul>
  </div>;
}

const FILTRY = [['', 'wszystkie'], ['izba', 'nad ustawami'], ['komisja', 'w komisjach'], ['ludzie', 'rząd, marszałkowie, wota']] as const;
export function SalaObrad({ p }: { p: WidokParlamentu }) {
  const { v, osoba, naSale } = uzyjGry();
  const partia = uzyjPartii();
  const [izba, ustawIzbe] = useState<0 | 1>(0);
  const [numer, ustawNumer] = useState<number | null>(null);
  const [filtr, ustawFiltr] = useState('');
  const glosy = uzyjDanych('glosy', { id: numer ?? -1 });
  const g = p.glosowania.find((x) => x.id === numer);
  const iz = p.izby[izba]!;
  const lista = p.glosowania.filter((x) => (filtr === 'komisja' ? x.komisja : filtr === 'izba' ? x.druk !== null && !x.komisja : filtr === 'ludzie' ? x.druk === null : true));
  const nowe = new Set(v.parlamentTydzien.glosowania.map((x) => x.id));
  return <div className="obrady">
    <Karta tytul={g ? g.sprawa : iz.m} dodatek={<span className="wiersz">{g ? <><button type="button" className="maly" onClick={() => naSale([g.id])}>▶ Obejrzyj głosowanie</button><button type="button" className="maly" onClick={() => ustawNumer(null)}>Pokaż kluby</button></> : ([0, 1] as const).map((i) => <button key={i} type="button" className="maly" aria-pressed={i === izba} onClick={() => ustawIzbe(i)}>{p.izby[i]!.m}</button>)}<Info>Każdy znak to jedna osoba. Najedź, żeby zobaczyć, kto to. Kliknij, żeby otworzyć życiorys. Po prawej wybierz głosowanie, a sala pokaże, kto jak głosował.</Info></span>}>
      {g?.komisja && <p className="drobne">Głosowała komisja. Reszta izby nie brała udziału.</p>}
      <Lawy ludzie={iz.sala} izba={izba} glosy={g ? glosy ?? {} : null} kandydaci={g?.kandydaci} nazwa={iz.m} />
      {g && <WynikGlosowania key={g.id} g={g} otwarte />}
      <details><summary>Lista osób na sali ({iz.sala.length})</summary><div className="przewijana wysoka"><table><thead><tr><th scope="col">Osoba</th><th scope="col">Klub</th><th scope="col">Funkcja</th>{g && <th scope="col">Głos</th>}</tr></thead><tbody>{iz.sala.map((x) => <tr key={x.id}><th scope="row"><button type="button" className="lacze" onClick={() => osoba(x.id)}>{x.nazwa}</button></th><td><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot}</td><td>{x.znaki.map((z) => ZNAKI[z][1]).join(', ')}</td>{g && <td>{((k) => (k === undefined ? '' : KODY[k] ?? g.kandydaci?.[Number(k)]?.nazwa ?? ''))(glosy?.[x.id])}</td>}</tr>)}</tbody></table></div></details>
    </Karta>
    <Karta tytul="Głosowania" klasa="lista-glosowan" dodatek={<select aria-label="Rodzaj głosowań" value={filtr} onChange={(e) => ustawFiltr(e.target.value)}>{FILTRY.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>}>
      {lista.length ? <ol className="glosowania">{lista.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === numer} onClick={() => { ustawNumer(x.id); ustawIzbe(x.izba); }}>
        <span className="drobne">{dataKrotka(x.data)} · {x.komisja ? 'komisja' : p.izby[x.izba]!.m}{x.runda ? ` · tura ${x.runda}` : ''}{nowe.has(x.id) ? ' · nowe' : ''}</span><b>{x.sprawa}</b>
        <span className={x.przyjete ? 'dobrze' : 'zle'}>{x.przyjete ? '✓' : '✕'} {x.kandydaci ? `${x.za} głosów, potrzeba ${x.potrzeba}` : `${x.za} : ${x.przeciw}`}</span></button></li>)}</ol> : <p className="drobne">W tej kadencji nie było jeszcze takich głosowań. Pojawią się tu same.</p>}
    </Karta>
  </div>;
}
