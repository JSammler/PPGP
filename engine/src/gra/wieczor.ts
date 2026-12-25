/** Wieczór wyborczy klatka po klatce: exit poll, spływające głosy i prognoza mandatów z tego, co już policzono. */
import { ordynacjaTypu } from '../reguly.ts';
import { strumien } from '../losowosc.ts';
import { podzielWOkregach, type Komitet } from '../wybory.ts';
import { mapaSondazowa } from './widok.ts';
import type { StanGry, Swiat } from './stan.ts';

export interface Klatka {
  /** Część jednostek, które już policzyły głosy, 0-1. */
  policzono: number;
  /** Ile jednostek z listy `kolejnosc` jest policzonych. */
  jednostek: number;
  glosy: number;
  komitety: { id: string; procent: number; mandaty: number; pewne: boolean }[];
  /** Rozstrzygnięte okręgi jednomandatowe. */
  jednomandatowe: number;
}
export interface Wieczor { klatki: Klatka[]; /** Pierwsza jednostka z okręgu jednomandatowego i klatka, w której znamy zwycięzcę. */ rozstrzygniete: Record<string, number> }

export function wieczorWyborczy(w: Swiat, s: StanGry, ile = 24): Wieczor {
  const x = s.wybory.wynik;
  if (!x) throw new Error('Wybory jeszcze się nie odbyły');
  const listy = s.wybory.komitety;
  const m = w.model(s);
  const o = ordynacjaTypu(w.t.reguly, w.t.kraj.listy, s.data, 'listy-w-okregach');
  const komitety = listy.map((k): Komitet => ({ id: k.id, rodzaj: k.rodzaj }));
  // Nieznane jednostki: geografia z sondaży przeskalowana do exit poll. Tyle wiedzą analitycy w studiu.
  const mapa = mapaSondazowa(w, s).map((r) => listy.map((k) => k.czlonkowie.reduce((a, id) => a + r[m.indeks.get(id)!]!, 0)));
  const waga = m.dane.uprawnieni;
  const razem = waga.reduce((a, b) => a + b, 0);
  const kraj = listy.map((_, i) => mapa.reduce((a, r, d) => a + r[i]! * waga[d]!, 0) / razem);
  const frekwencja = x.glosyWazne / x.uprawnieni;
  const przewidywane = mapa.map((r, d) => {
    const v = r.map((u, i) => (u * x.exitPoll[listy[i]!.id]!) / Math.max(1e-6, kraj[i]!));
    const suma = v.reduce((a, b) => a + b, 0);
    return v.map((y) => Math.round((y / suma) * waga[d]! * frekwencja));
  });
  const okregJednostki = new Map<string, string[]>();
  m.dane.jednostki.forEach((j) => {
    const czesci = w.t.swiat.podzieloneJednostki[j.id];
    okregJednostki.set(j.id, czesci ? Object.keys(czesci) : [w.t.swiat.okregJednomandatowy[j.id]!]);
  });
  const D = m.D;
  const rozstrzygniete: Record<string, number> = {};
  const klatki = Array.from({ length: ile + 1 }, (_, k): Klatka => {
    const n = k === ile ? D : Math.round(D * (k / ile) ** 0.85);
    const znane = new Set(x.kolejnosc.slice(0, n));
    const teraz = m.dane.jednostki.map((_j, d) => (znane.has(d) ? x.glosy[d]! : przewidywane[d]!));
    const okregi = [...w.okregi].map(([id, mandaty]) => ({ id, mandaty, listy: listy.map((q, i) => ({ id: q.id, glosy: m.dane.jednostki.reduce((a, j, d) => a + (j.okreg === id ? teraz[d]![i]! : 0), 0) })) }));
    const r = podzielWOkregach(o, komitety, okregi, strumien(s.ziarno, 'wybory/remisy'));
    const policzone = listy.map((_q, i) => [...znane].reduce((a, d) => a + x.glosy[d]![i]!, 0));
    const suma = policzone.reduce((a, b) => a + b, 0);
    const brak = new Set(m.dane.jednostki.flatMap((j, d) => (znane.has(d) ? [] : okregJednostki.get(j.id)!)));
    for (const j of x.jednomandatowe) if (!brak.has(j.okreg)) rozstrzygniete[j.okreg] ??= k;
    return {
      policzono: suma / x.glosyWazne, jednostek: n, glosy: suma, jednomandatowe: Object.keys(rozstrzygniete).length,
      komitety: r.komitety.map((q, i) => ({ id: q.id, mandaty: q.mandaty, procent: suma ? (100 * policzone[i]!) / suma : 100 * x.exitPoll[q.id]!, pewne: k === ile })),
    };
  });
  return { klatki, rozstrzygniete };
}
