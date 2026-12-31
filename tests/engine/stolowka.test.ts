import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { nowaGra, rozmowaPrzyStole, stosunek, Swiat, widokRozmowcy, zmienWiez, type StanGry } from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
const gra = (): StanGry => nowaGra(w, 'stolowka', { rodzaj: 'istniejaca', partia: 'lewica' });
const goscie = (s: StanGry) => s.osoby.filter((o) => o.izba === 0 && o.partia !== s.gracz && o.partia !== w.t.kraj.zbiorcza);

describe('rozmowy w stołówce', () => {
  it('najwyżej trzy w turze, bez dnia lidera i nie w kółko z tą samą osobą', () => {
    const s = gra();
    const ja = s.partie.find((p) => p.id === s.gracz)!;
    const dni = ja.dni;
    const l = goscie(s);
    expect(rozmowaPrzyStole(w, s, l[0]!.id, 'dom').ok).toBe(true);
    expect(rozmowaPrzyStole(w, s, l[0]!.id, 'pasja').ok).toBe(false);
    expect(rozmowaPrzyStole(w, s, l[1]!.id, 'dom').ok && rozmowaPrzyStole(w, s, l[2]!.id, 'dom').ok).toBe(true);
    expect(rozmowaPrzyStole(w, s, l[3]!.id, 'dom').ok).toBe(false);
    expect(ja.dni).toBe(dni);
    s.tydzien += 1;
    expect(widokRozmowcy(w, s, l[3]!.id)?.zostalo).toBe(3);
    expect(rozmowaPrzyStole(w, s, l[0]!.id, 'dom').ok).toBe(false);
    s.tydzien += 6;
    expect(rozmowaPrzyStole(w, s, l[0]!.id, 'dom').ok).toBe(true);
    // Stare wpisy znikają, żeby zapis nie rósł
    expect(Object.keys(ja.ostatnio).filter((k) => k.startsWith('stolowka/'))).toHaveLength(3);
  });
  it('przyjaciel chętnie rozmawia o polityce, a wróg się kłóci, i widać to przed rozmową', () => {
    const wynik = (ile: number): { relacja: number; wiez: number; szanse: string[] } => {
      const s = gra();
      const ja = s.partie.find((p) => p.id === s.gracz)!;
      let [relacja, wiez] = [0, 0];
      const szanse: string[] = [];
      for (const o of goscie(s).slice(0, 40)) {
        zmienWiez(s, ja.lider.id, o.id, ile, 'próba');
        const [r, z] = [ja.relacje[o.partia] ?? 0, stosunek(s, ja.lider.id, o.id)];
        szanse.push(widokRozmowcy(w, s, o.id)!.tematy.find((t) => t.id === 'zgoda')!.szansa);
        s.tydzien += 1;
        expect(rozmowaPrzyStole(w, s, o.id, 'zgoda').ok).toBe(true);
        relacja += (ja.relacje[o.partia] ?? 0) - r; wiez += stosunek(s, ja.lider.id, o.id) - z;
      }
      return { relacja, wiez, szanse };
    };
    const [przyjaciele, wrogowie] = [wynik(90), wynik(-90)];
    expect(przyjaciele.wiez).toBeGreaterThan(wrogowie.wiez); expect(przyjaciele.relacja).toBeGreaterThan(wrogowie.relacja);
    expect(wrogowie.relacja).toBeLessThan(0);
    expect(przyjaciele.szanse.filter((x) => x === 'dobra').length).toBeGreaterThan(wrogowie.szanse.filter((x) => x === 'dobra').length);
  });
  it('każdy temat ma odpowiedź, także rozmowa z kimś z własnej partii', () => {
    const s = gra();
    for (const o of [...goscie(s).slice(0, 12), ...s.osoby.filter((x) => x.partia === s.gracz).slice(0, 4)]) for (const t of widokRozmowcy(w, s, o.id)!.tematy) { s.tydzien += 7; const x = rozmowaPrzyStole(w, s, o.id, t.id); expect(x.ok && x.opis).toMatch(/: ./); expect(x.ok && x.opis).not.toMatch(/undefined|NaN/); }
    expect(rozmowaPrzyStole(w, s, s.partie.find((p) => p.id === s.gracz)!.lider.id, 'dom').ok).toBe(false);
  });
});
