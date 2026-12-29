/** Rysowane postacie. Wygląd wynika z nazwiska, więc ta sama osoba wszędzie wygląda tak samo. */
import type { ReactNode } from 'react';

export interface Osoba { nazwa: string; plec: 'k' | 'm'; wiek: number }
export type Nastroj = 'radosc' | 'spokoj' | 'smutek' | 'napiecie';
const SKORA = ['#f0cbb0', '#e3b594', '#eec3a3', '#d6a280', '#f3d5bf'];
const WLOSY = ['#3a2a20', '#1f1a18', '#6b4a2e', '#b27b3c', '#8a4a2a', '#4a3226'];
const skrot = (t: string): number => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };

/** Cechy wyglądu wyliczone z nazwiska: te same na rysunku i na sali 3D. */
export function wyglad(o: Osoba) {
  const h = skrot(o.nazwa);
  const k = o.plec === 'k';
  const siwy = o.wiek + ((h >>> 5) % 12) > 62;
  return { h, skora: SKORA[h % SKORA.length]!, siwy, wlosy: siwy ? (h % 2 ? '#a9a9ac' : '#c9c8c5') : WLOSY[(h >>> 3) % WLOSY.length]!, fryzura: (h >>> 7) % 3, lysy: !k && o.wiek > 45 && (h >>> 9) % 4 === 0, broda: !k && (h >>> 11) % 4 === 0, okulary: (h >>> 13) % 3 === 0 };
}
function Glowa({ o, nastroj }: { o: Osoba; nastroj: Nastroj }) {
  const { skora, siwy, wlosy, fryzura, lysy, broda, okulary } = wyglad(o);
  const k = o.plec === 'k';
  return <g>
    {k && fryzura !== 2 && <path d="M33 46c-2-24 12-34 27-34s29 10 27 34c-1 18 3 30-3 38H36c-6-8-2-20-3-38z" fill={wlosy} />}
    <path d="M50 66h20v20c-6 6-14 6-20 0z" fill={skora} /><path d="M50 70q10 8 20 0v5q-10 7-20 0z" fill="#0002" />
    <ellipse cx="39" cy="50" rx="4" ry="6" fill={skora} /><ellipse cx="81" cy="50" rx="4" ry="6" fill={skora} /><ellipse cx="60" cy="47" rx="21" ry="25" fill={skora} />
    {k ? [<path key="a" d="M38 48c-3-22 8-32 22-32s26 10 22 32c-2-12-8-18-16-21-8 8-20 10-28 21z" fill={wlosy} />, <path key="b" d="M38 46c-3-20 8-30 22-30s25 10 22 30c-6-6-10-14-12-18-8 6-24 6-32 18z" fill={wlosy} />, <g key="c" fill={wlosy}><circle cx="60" cy="14" r="9" /><path d="M38 44c-3-20 8-29 22-29s25 9 22 29c-4-9-12-14-22-14s-18 5-22 14z" /></g>][fryzura]
      : lysy ? <path d="M38 46c-2-6-2-11 0-15 1 4 1 8 1 15zM82 46c2-6 2-11 0-15-1 4-1 8-1 15z" fill={wlosy} />
      : [<path key="a" d="M38 44c-4-20 8-29 22-29s26 9 22 29c-3-8-6-12-10-14-10 4-20 3-26 0-4 3-6 6-8 14z" fill={wlosy} />, <path key="b" d="M38 44c-5-18 6-31 24-30 16 0 24 12 20 30-2-7-4-10-6-13-12 0-24-2-30-6-5 6-6 12-8 19z" fill={wlosy} />, <path key="c" d="M39 40c-2-16 8-23 21-23s23 7 21 23c-3-8-10-12-21-12s-18 4-21 12z" fill={wlosy} />][fryzura]}
    {broda && <path d="M40 52c1 16 9 22 20 22s19-6 20-22c-3 6-7 8-11 8q-9-4-18 0c-4 0-8-2-11-8z" fill={wlosy} opacity=".9" />}
    <g fill="#241c18"><circle cx="51.500" cy={nastroj === 'napiecie' ? 45.500 : 47} r="2.300" /><circle cx="68.500" cy={nastroj === 'napiecie' ? 45.500 : 47} r="2.300" /></g>
    <path d={nastroj === 'smutek' ? 'M47 41l8-2M73 41l-8-2' : 'M47 40q4-3 8 0M65 40q4-3 8 0'} stroke={siwy ? '#77736d' : '#3a2a20'} strokeWidth="2" fill="none" strokeLinecap="round" />
    {okulary && <g fill="none" stroke="#2b2b2f" strokeWidth="1.600"><circle cx="51.500" cy="47" r="6.500" /><circle cx="68.500" cy="47" r="6.500" /><path d="M58 46h4" /></g>}
    {nastroj === 'radosc' ? <path d="M51 58q9 11 18 0z" fill="#fff" stroke="#8c4a3b" strokeWidth="1.500" /> : nastroj === 'napiecie' ? <ellipse cx="60" cy="62" rx="3.200" ry="2.600" fill="#8c4a3b" /> : <path d={nastroj === 'smutek' ? 'M53 63q7-6 14 0' : 'M53 60q7 5 14 0'} stroke="#8c4a3b" strokeWidth="2" fill="none" strokeLinecap="round" />}
  </g>;
}
/** Popiersie albo postać z uniesionymi rękami. `ubior`: kolor marynarki; akcent partii jest na krawacie i apaszce. */
export function Postac({ o, kolor, nastroj = 'spokoj', koszulka = false, klasa = '', dodatek }: { o: Osoba; kolor: string; nastroj?: Nastroj; /** Działacz w koszulce w barwach partii. */ koszulka?: boolean; klasa?: string; dodatek?: ReactNode }) {
  const h = skrot(o.nazwa);
  const k = o.plec === 'k';
  const ubior = koszulka ? kolor : ['#22303f', '#2d2f36', '#3b3a4a', '#1e3a4d'][(h >>> 4) % 4]!;
  const skora = SKORA[h % SKORA.length]!;
  return <svg viewBox="-20 0 160 170" className={`postac ${klasa}`} aria-hidden>
    {nastroj === 'radosc' && <g strokeLinecap="round" fill="none"><path d="M26 104C4 88-4 60-2 34M94 104c22-16 30-44 28-70" stroke={ubior} strokeWidth="17" /><path d="M-2 34v-6M122 34v-6" stroke={skora} strokeWidth="13" /></g>}
    <path d="M12 170c-2-50 6-74 34-82q14 9 28 0c28 8 36 32 34 82z" fill={ubior} />
    {koszulka ? <path d="M48 87q12 12 24 0" stroke="#fff" strokeWidth="3" fill="none" /> : k ? <><path d="m46 88 14 34 14-34-14 6z" fill={kolor} /></> : <><path d="m46 88 14 32 14-32-14 6z" fill="#fff" /><path d="m56 95 4 5 4-5 4 40-8 9-8-9z" fill={kolor} /></>}
    <Glowa o={o} nastroj={nastroj} />
    {(nastroj === 'napiecie' || klasa.includes('klaszcze')) && [-1, 1].map((q) => <g key={q} className={q < 0 ? 'dlon-l' : 'dlon-p'}><path d={`M${60 + q * 42} 166Q${60 + q * 40} 138 ${60 + q * 9} 132`} stroke={ubior} strokeWidth="15" fill="none" strokeLinecap="round" /><path d={`M${60 + q * 42} 166Q${60 + q * 40} 138 ${60 + q * 9} 132`} stroke="#0002" strokeWidth="2" fill="none" transform="translate(0 -8)" /><ellipse cx={60 + q * 5} cy="127" rx="6.500" ry="10" fill={skora} transform={`rotate(${q * -14} 60 127)`} /></g>)}{dodatek}
  </svg>;
}
/** Bezimienny działacz: potrzebny tylko w tłumie. */
export const dzialacz = (n: number, ziarno: string): Osoba => ({ nazwa: `${ziarno}/${n}`, plec: skrot(`${ziarno}${n}`) % 2 ? 'k' : 'm', wiek: 19 + (skrot(`${n}${ziarno}`) % 55) });
