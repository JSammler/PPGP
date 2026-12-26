import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { nowaGra, odpowiedzNaOferte, partia, podpisz, porazka, porozumienie, przebiegTury, programyRzadu, Swiat, szukajPartnerow, widok, widokWyborow, wniesProjekt, zaWczesnie, type StanGry } from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (id: string, ziarno = 'poprawki'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const zgodni = (s: StanGry, ...kto: string[]): void => { for (const a of kto) for (const b of kto) if (a !== b) partia(s, a).relacje[b] = 95; };

describe('wspólna lista gracza', () => {
  const szukaj = (s: StanGry, id: string): void => { for (let i = 0; i < 30 && !s.oferty.some((o) => o.od === id); i++) { s.tydzien += 1; szukajPartnerow(w, s, id); } };
  test('nowy partner dołącza dopiero za zgodą gracza', () => {
    const s = gra('razem');
    zgodni(s, 'razem', 'lewica', 'pl2050');
    s.wybory.data = '2027-10-10';
    podpisz(w, s, 'razem', 'lewica', 'lista', 'parlament');
    // Pozostałe partie nie mogą teraz zawierać umów: Polska 2050 zgłosi się do Lewicy
    for (const p of s.partie) if (!['razem', 'lewica', 'pl2050'].includes(p.id)) p.zarejestrowana = false;
    szukaj(s, 'pl2050');
    expect(porozumienie(s, 'parlament', 'razem')!.czlonkowie).toHaveLength(2);
    const o = s.oferty.find((x) => x.od === 'pl2050')!;
    expect(o.forma).toBe('lista');
    expect(widok(w, s).oferty.find((x) => x.od === 'pl2050')!.doListy).toEqual(['lewica']);
    const kopia = structuredClone(s);
    expect(odpowiedzNaOferte(w, s, 'pl2050', 'parlament', 'nie').ok).toBe(true);
    szukaj(s, 'pl2050');
    expect(s.oferty).toHaveLength(0);
    expect(porozumienie(s, 'parlament', 'razem')!.czlonkowie).toHaveLength(2);
    expect(odpowiedzNaOferte(w, kopia, 'pl2050', 'parlament', 'tak').ok).toBe(true);
    expect(porozumienie(kopia, 'parlament', 'razem')!.czlonkowie).toHaveLength(3);
  });
});

test('ekran wyborów działa, gdy w sondażu kampanii jest koalicja, także już rozwiązana', () => {
  const s = gra('razem');
  s.samorzad.data = '2027-03-21';
  s.kampanie.samorzad = { data: '2027-03-21', od: 0, partie: {}, sondaze: [{ data: s.data, procent: { 'koalicja-lewica': 11, ko: 30 } }], zdarzenia: [], nastepne: 9, dziennik: [] };
  podpisz(w, s, 'razem', 'lewica', 'koalicja', 'samorzad');
  const lista = () => widokWyborow(w, s).kampanie.samorzad!.sondaze[0]!.wyniki.find((x) => x.id === 'koalicja-lewica')!;
  expect(lista().nasza).toBe(true);
  s.porozumienia.samorzad = [];
  expect(lista().nazwa).toBe(partia(s, 'lewica').skrot);
});

describe('pamięć o ustawach, które przepadły', () => {
  const zawetowana = (): { s: StanGry; id: string; szef: string } => {
    const s = gra('pis');
    const szef = s.partie.find((p) => p.id === 'ko')!.id;
    const id = programyRzadu(w, s, szef).find((x) => x.przeszkoda === null && w.t.programy.find((p) => p.id === x.id)!.tryb === 'ustawa')!.id;
    s.parlament.porazki = { [`program/${id}`]: { etap: 'zawetowany', tydzien: s.tydzien, glowa: s.glowa.id, kadencja: s.parlament.kadencja, ile: 1 } };
    return { s, id, szef };
  };
  test('komputer nie wraca z tą samą ustawą, dopóki urzęduje ta sama osoba; raz może wrócić z łagodniejszą', () => {
    const { s, id, szef } = zawetowana();
    const n = { rodzaj: 'program' as const, tresc: [id], tryb: 'rzadowy' as const };
    s.tydzien += 100;
    expect(wniesProjekt(w, structuredClone(s), szef, n).ok).toBe(false);
    expect(zaWczesnie(s, { ...n, skala: 0.6 })).toBeNull();
    porazka(s, n)!.ile = 2;
    expect(zaWczesnie(s, { ...n, skala: 0.6 })).not.toBeNull();
    porazka(s, n)!.glowa = 'ktos-inny';
    expect(wniesProjekt(w, s, szef, n).ok).toBe(true);
  });
  test('w trzech latach gry żadna ustawa komputera nie wraca bez zmian po wecie tej samej osoby', () => {
    const s = gra('psl', 'p4');
    const weta = new Set<string>();
    const policzone = new Set<number>();
    const druki = new Set<number>();
    for (let i = 0; i < 156; i++) {
      przebiegTury(w, s);
      for (const d of s.parlament.druki) {
        const k = `${s.parlament.kadencja}/${s.glowa.id}/${d.rodzaj}/${d.tresc.join()}`;
        if (!druki.has(d.id)) { druki.add(d.id); if (d.kto !== s.gracz && d.skala === 1) expect(weta.has(k), d.nazwa).toBe(false); }
        if (d.etap === 'zawetowany' && !policzone.has(d.id)) { policzone.add(d.id); weta.add(k); }
      }
    }
    expect(weta.size).toBeGreaterThan(0);
  }, 60000);
});
