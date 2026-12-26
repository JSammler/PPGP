/** Moduły wersji 0.9, część druga: kongres, komisja śledcza, spółki, organizacje, kryzysy i bilans. */
import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import {
  kontrolaSpolki, nadzorSpolek, najwazniejsi, nowaGra, politykaKadrowa, przebiegTury, rozstrzygnijSprawe, ruchWyscigu, spotkanieZOrganizacja, Swiat, trwajace, widokBilansu, widokKryzysu, widokOrganizacji, widokSledczej, widokSpolek, widokWyscigu, zacznijKryzys, zadajPytanie, zwolajKongres, type Sprawa, type StanGry,
} from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (partia: string, ziarno = 'panstwo'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia });
const dodaj = (s: StanGry) => (x: Sprawa): void => { s.sprawy.push(x); };
/** Gra, w której na wszystko pada odpowiedź domyślna. */
const graj = (s: StanGry, tygodni: number, co?: (s: StanGry) => void): StanGry => { for (let i = 0; i < tygodni; i++) { co?.(s); for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); przebiegTury(w, s); } return s; };

describe('kongres', () => {
  test('po przegranym kongresie gra toczy się dalej z nowym liderem', () => {
    const s = gra('lewica', 'kongres');
    const stary = s.partie.find((p) => p.id === 'lewica')!.lider.id;
    expect(zwolajKongres(w, s, true).ok).toBe(true);
    const k = widokWyscigu(w, s).trwa!.kandydaci;
    expect(k.map((x) => x.id)).not.toContain(stary);
    expect(k.reduce((a, x) => a + x.poparcie, 0)).toBeGreaterThan(97);
    expect(ruchWyscigu(s, 'objazd', k[1]!.id).ok).toBe(false);
    expect(ruchWyscigu(s, 'wskaz', k[1]!.id).ok).toBe(true);
    expect(ruchWyscigu(s, 'objazd', k[1]!.id).ok).toBe(true);
    graj(s, 8);
    expect(s.wyscigi['lewica']).toBeUndefined();
    const nowy = s.partie.find((p) => p.id === 'lewica')!.lider.id;
    expect(nowy).not.toBe(stary);
    expect(s.osoby.some((o) => o.id === nowy)).toBe(false);
    graj(s, 10);
  });
  test('lider zadowolonej partii zwykle broni stanowiska, a skłóconej częściej je traci', () => {
    const wygrane = (zadowolenie: number): number => { let n = 0; for (let i = 0; i < 24; i++) { const s = gra(i % 2 ? 'ko' : 'pis', `obrona-${i}`); const p = s.partie.find((x) => x.id === s.gracz)!; const lider = p.lider.id; for (const f of p.frakcje) f.zadowolenie = zadowolenie; zwolajKongres(w, s, false); graj(s, 7, () => { for (const f of p.frakcje) f.zadowolenie = zadowolenie; }); if (s.partie.find((x) => x.id === s.gracz)!.lider.id === lider) n++; } return n; };
    const [dobrze, zle] = [wygrane(72), wygrane(20)];
    expect(dobrze).toBeGreaterThan(13);
    expect(zle).toBeLessThan(dobrze);
  }, 40_000);
});

test('komisja śledcza: posłowie pytają, a pytania zmieniają dowody', () => {
  const s = gra('pis', 'sledcza');
  let pytan = 0;
  graj(s, 150, () => {
    const v = widokSledczej(w, s);
    if (v) expect(JSON.stringify(v)).not.toMatch(/"wina"|"wie"/);
    if (!v?.trwa?.mozeszPytac) return;
    const przed = trwajace(s)!.rozmowa.length;
    if (zadajPytanie(w, s, v.pytania[pytan % v.pytania.length]!.id, v.moi[0]!.id).ok) { pytan++; expect(trwajace(s)?.rozmowa.length ?? 99).toBeGreaterThan(przed); }
  });
  if (!pytan) expect(s.parlament.sledcza ?? null).toBeNull();
}, 30_000);

test('spółki: przy obsadzie partyjnej wyniki są gorsze, a afer więcej niż przy fachowcach', () => {
  const ile = (rodzaj: 'swoi' | 'fachowcy'): { afery: number; wynik: number } => { let afery = 0, wynik = 0; for (let i = 0; i < 8; i++) { const s = gra('ko', `spolki-${i}`); s.gracz = nadzorSpolek(s); politykaKadrowa(s, rodzaj); graj(s, 40); afery += s.spolki.afery.length; const l = Object.values(s.spolki.lista); wynik += l.reduce((a, x) => a + x.wynik, 0) / l.length; } return { afery, wynik: wynik / 8 }; };
  const [swoi, fachowcy] = [ile('swoi'), ile('fachowcy')];
  expect(swoi.wynik).toBeLessThan(fachowcy.wynik);
  expect(swoi.afery).toBeGreaterThanOrEqual(fachowcy.afery);
  // Osiem światów po 40 tygodni: afera zdarza się, ale nie co miesiąc
  expect(swoi.afery / 8).toBeLessThan(4);
  const s = gra('pis');
  expect(kontrolaSpolki(w, s, widokSpolek(w, s).lista[0]!.id, dodaj(s)).ok).toBe(true);
}, 40_000);

test('organizacje: rozmowa poprawia stosunki, a żądania mają termin', () => {
  const s = gra('ko', 'org');
  const o = widokOrganizacji(w, s).lista.find((x) => x.spotkanie)!;
  const przed = s.organizacje[o.id]!.wobec['ko']!;
  expect(spotkanieZOrganizacja(w, s, o.id, 'rozmowa').ok).toBe(true);
  expect(s.organizacje[o.id]!.wobec['ko']!).toBeGreaterThan(przed);
  expect(spotkanieZOrganizacja(w, s, o.id, 'rozmowa').ok).toBe(false);
  graj(s, 60);
  for (const x of Object.values(s.organizacje)) { expect(x.napiecie).toBeGreaterThanOrEqual(0); expect(x.napiecie).toBeLessThanOrEqual(100); if (x.zadanie) expect(w.t.programy.some((p) => p.id === x.zadanie!.program)).toBe(true); }
});

test('każdy kryzys ma etapy, kończy się oceną i nie zostaje na zawsze', () => {
  for (const [i, k] of w.t.kryzysy.lista.entries()) {
    const s = gra(i % 2 ? 'ko' : 'pis', `kryzys-${k.id}`);
    zacznijKryzys(w, s, k.id, dodaj(s));
    expect(widokKryzysu(w, s).trwa!.etapy.length).toBeGreaterThan(1);
    graj(s, 26);
    expect(s.kryzysy.some((x) => x.id === k.id), k.id).toBe(true);
    expect(s.kryzys?.id).not.toBe(k.id);
  }
}, 30_000);

test('najważniejsi: prezydent i premier są na górze, a byli premierzy na liście', () => {
  const l = najwazniejsi(w, gra('ko'));
  expect(l.slice(0, 4).some((x) => x.funkcje.includes('prezydent'))).toBe(true);
  expect(l.slice(0, 4).some((x) => x.funkcje.includes('premier'))).toBe(true);
  expect(l.filter((x) => x.byle.some((b) => b.startsWith('premier'))).length).toBeGreaterThanOrEqual(3);
  for (const r of ['urzad', 'byly', 'lider', 'klub'] as const) expect(l.some((x) => x.rodzaj.includes(r)), r).toBe(true);
  expect(l.map((x) => x.renoma)).toEqual([...l.map((x) => x.renoma)].sort((a, b) => b - a));
});

test('bilans zamyka kadencję i zaczyna następną; stan przechodzi przez zapis bez zmian', () => {
  const s = gra('ko', 'bilans');
  while (s.data < '2028-03-01') graj(s, 1);
  const b = widokBilansu(w, s);
  expect(b.length).toBeGreaterThanOrEqual(2);
  expect(b[0]!.trwa).toBe(true);
  for (const x of b.slice(1)) { expect(x.trwa).toBe(false); expect(x.wynik).not.toBeNull(); }
  for (const x of b) { expect(x.ocena).toBeGreaterThanOrEqual(1); expect(x.ocena).toBeLessThanOrEqual(6); }
  const z = JSON.parse(JSON.stringify(s)) as StanGry;
  przebiegTury(w, s); przebiegTury(w, z);
  expect(z).toEqual(JSON.parse(JSON.stringify(s)));
}, 30_000);
