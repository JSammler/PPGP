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

function rozstaw(razem: number) {
  const rzedy = Math.max(4, Math.min(11, Math.round(Math.sqrt(razem / 4.2))));
  const odstep = 330 / (rzedy - 1);
  const pr = Array.from({ length: rzedy }, (_, i) => 160 + i * odstep);
  const suma = pr.reduce((a, b) => a + b, 0);
  const m = pr.flatMap((r) => { const n = Math.max(2, Math.round((razem * r) / suma)); return Array.from({ length: n }, (_, k) => ({ r, a: Math.PI * (k / (n - 1)) })); });
  // Zaokrąglenia: brakujące miejsca dokładamy w ostatnim rzędzie, nadmiarowe odejmujemy
  while (m.length < razem) { const n = m.filter((x) => x.r === pr.at(-1)).length; m.push({ r: pr.at(-1)!, a: (Math.PI * (m.length % n + 0.5)) / (n - 1) }); }
  m.length = razem;
  return { miejsca: m.sort((x, y) => y.a - x.a || x.r - y.r), promien: Math.min(16, odstep * 0.36, ((suma * Math.PI) / razem) * 0.43) };
}

function Lawy({ ludzie, razem, glosy, kandydaci, nazwa }: { ludzie: readonly Miejsce[]; razem: number; glosy: Record<string, string> | null; kandydaci?: readonly { nazwa: string; partia: string }[] | undefined; nazwa: string }) {
  const { osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [kto, ustaw] = useState<number | null>(null);
  const { miejsca, promien: r } = useMemo(() => rozstaw(Math.max(razem, ludzie.length)), [razem, ludzie.length]);
  const gdzie = (i: number): [number, number] => { const m = miejsca[i]!; return [m.r * Math.cos(m.a), -m.r * Math.sin(m.a)]; };
  const kod = (x: Miejsce): string | undefined => glosy?.[x.id];
  const opisGlosu = (k: string | undefined): string => (k === undefined ? 'nie głosuje' : KODY[k] ?? `głos na: ${kandydaci?.[Number(k)]?.nazwa ?? '?'}`);
  const wybrany = kto === null ? undefined : ludzie[kto];
  const zdarzenie = (e: { target: EventTarget }): number | null => { const x = (e.target as Element).closest('[data-i]')?.getAttribute('data-i'); return x ? Number(x) : null; };
  return <div className="lawy">
    <svg viewBox="-512 -512 1024 540" role="img" aria-label={`${nazwa}: miejsca ${ludzie.length} osób. Lista osób jest w tabeli poniżej.`} onMouseOver={(e) => ustaw(zdarzenie(e))} onMouseLeave={() => ustaw(null)} onClick={(e) => { const i = zdarzenie(e); if (i !== null) osoba(ludzie[i]!.id); }}>
      {miejsca.map((_, i) => {
        const [x, y] = gdzie(i);
        const o = ludzie[i];
        if (!o) return <circle key={`w${i}`} cx={x} cy={y} r={r * 0.6} className="puste" />;
        const kolor = partia(o.partia)?.kolor ?? '#888';
        const k = kod(o);
        const znak = o.znaki[0];
        const R = znak ? r * 1.25 : r;
        const wypelnienie = !glosy ? kolor : k === 'z' ? 'var(--dobrze)' : k === 'p' ? 'var(--zle)' : k !== undefined && kandydaci && /^\d/.test(k) ? partia(kandydaci[Number(k)]?.partia ?? '')?.kolor ?? '#888' : 'none';
        const litera = !glosy ? naKolorze(kolor) : wypelnienie === 'none' ? 'var(--tekst)' : k === 'z' || k === 'p' ? 'var(--karta)' : naKolorze(wypelnienie);
        return <g key={o.id} data-i={i} className={kto === i ? 'pod' : ''}>
          {k === 'p' ? <rect x={x - R * 0.88} y={y - R * 0.88} width={R * 1.76} height={R * 1.76} rx={2} fill={wypelnienie} /> : glosy && (k === undefined || k === 'n') ? <circle cx={x} cy={y} r={R * 0.45} fill="var(--ramka)" opacity={0.5} /> : <circle cx={x} cy={y} r={wypelnienie === 'none' ? R * 0.8 : R} fill={wypelnienie} stroke={wypelnienie === 'none' ? 'var(--przygasly, var(--ramka))' : 'none'} strokeWidth={3} />}
          <circle cx={x} cy={y} r={r * 1.35} fill="transparent" stroke={znak ? 'var(--tekst)' : 'none'} strokeWidth={1.6} />
          {znak && <text x={x} y={y + R * 0.36} textAnchor="middle" fontSize={R * 1.1} fontWeight={800} fill={litera}>{ZNAKI[znak][0]}</text>}
        </g>;
      })}
      <text x={0} y={-24} textAnchor="middle" className="srodek">{ludzie.length}</text><text x={0} y={2} textAnchor="middle" className="podpis-sali">{razem > ludzie.length ? `z ${razem} miejsc` : 'miejsc'}</text>
    </svg>
    {wybrany && <div className="dymek-sali" style={{ left: `${(100 * (gdzie(kto!)[0] + 512)) / 1024}%`, top: `${(100 * (gdzie(kto!)[1] + 512)) / 540}%` }} role="status"><b>{wybrany.nazwa}</b><span><Kropka kolor={partia(wybrany.partia)?.kolor ?? '#888'} />{partia(wybrany.partia)?.skrot ?? ''}{wybrany.znaki.map((z) => `, ${ZNAKI[z][1]}`).join('')}</span>{glosy && <span>{opisGlosu(kod(wybrany))}</span>}</div>}
    <ul className="legenda" aria-label="Legenda">{!glosy ? [...new Set(ludzie.map((x) => x.partia))].map((id) => <li key={id}><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.zbiorcza ? 'niezrzeszeni' : partia(id)?.skrot} <b>{ludzie.filter((x) => x.partia === id).length}</b></li>)
      : kandydaci ? kandydaci.map((k) => <li key={k.nazwa}><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{k.nazwa}</li>) : <><li><i className="ksztalt za" />za</li><li><i className="ksztalt przeciw" />przeciw</li></>}
      {glosy && <><li><i className="ksztalt wstrzymuje" />wstrzymuje się</li><li><i className="ksztalt nie" />nie głosuje</li></>}
      {(Object.keys(ZNAKI) as Znak[]).filter((z) => ludzie.some((x) => x.znaki[0] === z)).map((z) => <li key={z}><b className="znak-sali">{ZNAKI[z][0]}</b>{ZNAKI[z][1]}</li>)}</ul>
  </div>;
}

const FILTRY = [['', 'wszystkie'], ['izba', 'nad ustawami'], ['komisja', 'w komisjach'], ['ludzie', 'rząd, marszałkowie, wota']] as const;
export function SalaObrad({ p }: { p: WidokParlamentu }) {
  const { v, osoba } = uzyjGry();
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
    <Karta tytul={g ? g.sprawa : iz.m} dodatek={<span className="wiersz">{g ? <button type="button" className="maly" onClick={() => ustawNumer(null)}>Pokaż kluby</button> : ([0, 1] as const).map((i) => <button key={i} type="button" className="maly" aria-pressed={i === izba} onClick={() => ustawIzbe(i)}>{p.izby[i]!.m}</button>)}<Info>Każdy znak to jedna osoba. Najedź, żeby zobaczyć, kto to. Kliknij, żeby otworzyć życiorys. Po prawej wybierz głosowanie, a sala pokaże, kto jak głosował.</Info></span>}>
      <Lawy ludzie={iz.sala} razem={iz.razem} glosy={g ? glosy ?? {} : null} kandydaci={g?.kandydaci} nazwa={iz.m} />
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
