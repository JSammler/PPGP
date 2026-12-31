import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Strefa } from '../../app/ui/scena3d/budynki.ts';
import { prostokat, przesun, teren, type Punkt, type Teren } from '../../app/ui/scena3d/teren.ts';

// Tekstury rysują się na płótnie, którego tu nie ma: wystarczy atrapa, która przyjmie każde polecenie
const pedzel: unknown = new Proxy(() => undefined, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'width' ? 10 : pedzel), apply: () => pedzel, set: () => true });
let B: typeof import('../../app/ui/scena3d/budynki.ts');
let M: typeof import('../../app/ui/scena3d/miejsca.ts');
let U: typeof import('../../app/ui/scena3d/urzedy.ts');
const TV = [{ skrot: 'TV', kolor: '#112233' }];
let ST: typeof import('../../app/ui/scena3d/studio.ts');
let W: typeof import('../../app/ui/scena3d/wnetrza.ts');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pedzel }), documentElement: { dataset: {} } });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  B = await import('../../app/ui/scena3d/budynki.ts');
  M = await import('../../app/ui/scena3d/miejsca.ts');
  U = await import('../../app/ui/scena3d/urzedy.ts');
  ST = await import('../../app/ui/scena3d/studio.ts');
  W = await import('../../app/ui/scena3d/wnetrza.ts');
});

/** Wszystkie pola, do których da się dojść od wejścia, na siatce co 15 cm. */
function dojscia(t: Teren, od: Punkt): (x: number, z: number, zasieg: number) => boolean {
  const K = 0.15;
  const byly = new Set<string>();
  const kolejka: [number, number][] = [[0, 0]];
  const pola: [number, number][] = [];
  while (kolejka.length) {
    const [i, j] = kolejka.pop()!;
    const [x, z] = [od.x + i * K, od.z + j * K];
    if (byly.has(`${i},${j}`) || !t.wolno(x, z)) continue;
    byly.add(`${i},${j}`); pola.push([x, z]);
    if (pola.length > 60_000) throw new Error('gracz wychodzi poza budynek');
    kolejka.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return (x, z, zasieg) => pola.some(([a, b]) => Math.hypot(a - x, b - z) <= zasieg);
}
const klub = (i: number) => ({ id: `k${i}`, skrot: `K${i}`, nazwa: `Klub ${i}`, kolor: '#336699' });
function sprawdz(s: Strefa): void {
  expect(s.teren.wolno(s.wejscie.x, s.wejscie.z)).toBe(true);
  const da = dojscia(s.teren, s.wejscie);
  for (const c of s.cele) {
    expect(s.teren.wolno(c.stan.x, c.stan.z), `${c.id}: miejsce z planu jest zastawione`).toBe(true);
    expect(da(c.stan.x, c.stan.z, 0.25), `${c.id}: nie da się dojść`).toBe(true);
    expect(Math.hypot(c.stan.x - c.x, c.stan.z - c.z), `${c.id}: z planu za daleko do działania`).toBeLessThan(c.zasieg);
    expect(da(c.x, c.z, c.zasieg - 0.1), `${c.id}: nie da się podejść`).toBe(true);
  }
  // Przechodnie nie przenikają przez ściany i meble
  for (const t of s.trasy) t.forEach(([x, z], i) => { const [a, b] = t[(i + 1) % t.length]!; for (let k = 0; k <= 40; k++) { const [q, w] = [x + ((a - x) * k) / 40, z + ((b - z) * k) / 40]; expect(s.teren.wolno(q, w), `przechodzień wpada na coś w (${q.toFixed(1)}, ${w.toFixed(1)})`).toBe(true); } });
}

describe('chodzenie', () => {
  const t = teren([prostokat(0, 2, 4, 0.2, true)], () => true);
  it('ściana zatrzymuje nawet długi krok, a po skosie pozwala się ślizgać', () => {
    expect(przesun(t, 0, 0, 0, 5)[1]).toBeLessThan(1.7);
    const [x, z] = przesun(t, 0, 1.5, 1, 1);
    expect(x).toBeCloseTo(1, 1); expect(z).toBeLessThan(1.7);
  });
  it('kto utknął w przeszkodzie, może z niej wyjść', () => expect(przesun(t, 0, 2, 0, 1)[1]).toBeGreaterThan(2.5));
  it('ściana zasłania ludzi za sobą, ale nie obok', () => { expect(t.zaslania(0, 0, 0, 4)).toBe(true); expect(t.zaslania(0, 0, 0, 1.5)).toBe(false); expect(t.zaslania(5, 0, 5, 4)).toBe(false); });
});
describe('budynki', () => {
  it.each([0, 1, 5, 9, 14])('w gmachu z %i klubami da się wejść wszędzie', (n) => sprawdz(B.gmach({ kluby: Array.from({ length: n }, (_, i) => klub(i)), moje: klub(99), mojeBiuro: 'Twoje biuro', marszalek: 'A', redakcje: TV })));
  it('plac', () => sprawdz(B.plac()));
  it('Pałac Prezydencki', () => sprawdz(U.palacPrezydencki('PREZYDENT')));
  it('kancelaria premiera z drzwiami każdego ministerstwa', async () => { const { wczytajTresc } = await import('../../engine/node/gra.ts'); const { resorty } = wczytajTresc(); const s = U.kancelaria(resorty); sprawdz(s); expect(s.cele.filter((c) => c.id.startsWith('ministerstwo/'))).toHaveLength(resorty.length); expect(s.miejsca['rada']!.length).toBeGreaterThan(resorty.length); });
  it('Parlament Europejski i sala szczytów', () => { sprawdz(U.europarlament()); sprawdz(U.salaSzczytow(29)); });
  it.each([30, 39, 51])('urząd marszałkowski z %i radnymi', (n) => { const s = U.urzadMarszalkowski('WOJEWÓDZTWO', n); sprawdz(s); expect(s.miejsca['radni']).toHaveLength(n); });
  it('ambasada', () => sprawdz(U.ambasada('Berlin')));
  it.each([true, false])('Sala Kolumnowa i hol Senatu (konferencja: %s)', (trwa) => { for (const s of [M.salaKolumnowa(TV, trwa), M.holSenatu(TV, trwa)]) { sprawdz(s); expect(s.miejsca['mowca']).toHaveLength(trwa ? 1 : 0); } });
  it('stołówka i centrala partii', () => { sprawdz(M.stolowka()); sprawdz(M.centrala(klub(1), '#fff', TV)); });
  it('hol leży niżej niż piętro, a schody łączą je bez skoków', () => {
    const { teren: t, cele } = B.gmach({ kluby: [klub(1)], moje: klub(99), mojeBiuro: 'x', marszalek: 'A', redakcje: TV });
    expect(t.y(2, 13)).toBeCloseTo(-3.3); expect(t.y(-7, 1.5)).toBe(0); expect(t.y(13, 3)).toBe(0);
    for (const c of cele.filter((x) => ['przedsenat', 'kolumnowa', 'wyjscie'].includes(x.id))) expect(t.y(c.stan.x, c.stan.z), c.id).toBeCloseTo(-3.3);
    // Gdziekolwiek da się zrobić krok, podłoga nie ucieka spod nóg
    for (let x = -13; x < 15.5; x += 0.13) for (let z = -5; z < 16.5; z += 0.13) if (t.wolno(x, z)) for (const [a, b] of [[x + 0.1, z], [x, z + 0.1]] as const) if (t.wolno(a, b)) expect(Math.abs(t.y(a, b) - t.y(x, z)), `skok podłogi w (${x.toFixed(1)}, ${z.toFixed(1)})`).toBeLessThan(0.12);
  });
  it('choinka i ktoś, kto czeka w holu, nie zagradzają drogi', () => sprawdz(B.gmach({ kluby: [klub(1), klub(2)], moje: klub(99), mojeBiuro: 'x', marszalek: 'A', redakcje: TV, choinka: true, zaczepka: 'Pytanie' })));
  it('plac z protestem i zimą', () => { const s = B.plac({ protest: { kto: 'Rolnicy', haslo: 'Nie dla ustawy' }, zima: true }); sprawdz(s); expect(s.miejsca['protest']).toHaveLength(30); });
  it('studio telewizyjne', () => { for (const n of [0, 2, 8]) sprawdz(ST.studio({ nazwa: 'TV', skrot: 'TV', kolor: '#123456' }, Array.from({ length: n }, (_, i) => klub(i)), { tytul: 'a', wiersze: ['b'] })); });
  it('gość z zagranicy stoi w Pałacu, w kancelarii i w centrali', () => { const g = { panstwo: 'JP', kraj: 'Japonia', akcja: 'x' }; for (const s of [U.palacPrezydencki('P', g), U.kancelaria([], g), M.centrala(klub(1), '#fff', TV, { gosc: g, jak: 'porazka' }), M.centrala(klub(1), '#fff', TV, { gosc: g, jak: 'sukces' })]) { sprawdz(s); expect(s.cele.some((c) => c.id === 'gosc')).toBe(true); } });
  it('każda placówka ma swoją flagę', async () => { const { wczytajTresc } = await import('../../engine/node/gra.ts'); const { FLAGI } = await import('../../app/ui/scena3d/tekstury.ts'); for (const p of wczytajTresc().dyplomacja.placowki) if (!p.organizacja) expect(FLAGI[p.id], p.id).toBeDefined(); });
  it('każde ministerstwo', async () => { const { wczytajTresc } = await import('../../engine/node/gra.ts'); for (const r of wczytajTresc().resorty) sprawdz(B.ministerstwo(r.id, r.nazwa)); });
  it('po salach da się przejść między ławami, a galeria jest osobno', () => {
    const s = W.wnetrze('sejm', 440);
    const { teren: t, wejscie: w } = s.spacer!;
    const da = dojscia(t, w);
    expect(da(-20.6, -0.75, 0.3) && da(0, 1.2, 0.3) && da(0, 4.6, 0.3)).toBe(true);
    // Najwyższy rząd leży wyżej niż środek sali i prowadzą do niego przejścia
    const gora = Math.max(...s.lawy.map((m) => Math.hypot(m.x, m.z)));
    const najwyzsze = s.lawy.filter((m) => Math.hypot(m.x, m.z) > gora - 0.3);
    expect(najwyzsze.some((m) => da(m.x, m.z, 1.4))).toBe(true);
    expect(t.y(0, gora)).toBeGreaterThan(2);
    const g = s.galeriaSpacer!;
    expect(g.teren.wolno(g.wejscie.x, g.wejscie.z)).toBe(true);
    expect(dojscia(g.teren, g.wejscie)(-5.52, 20.62, 0.3)).toBe(true);
    expect(dojscia(g.teren, g.wejscie)(-11.2, 21.2, 0.3)).toBe(true);
    for (const p of ['senat', 'komisja'] as const) { const x = W.wnetrze(p, p === 'senat' ? 100 : 30).spacer!; expect(x.teren.wolno(x.wejscie.x, x.wejscie.z), p).toBe(true); expect(dojscia(x.teren, x.wejscie)(p === 'senat' ? 0 : 3.6, p === 'senat' ? 2.4 : -2.6, 0.4), p).toBe(true); }
  });
});
