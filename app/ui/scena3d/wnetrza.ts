/** Wnętrza zbudowane z prostych brył w metrach: sala Sejmu, sala Senatu, sala komisji i Sala Kolumnowa pałacu. Początek układu leży przed mównicą, prezydium jest w stronę -z, a ławy w stronę +z. */
import { AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, PointLight, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Miejsce } from './ludzie.ts';
import { prostokat, teren, type Punkt, type Teren } from './teren.ts';
import { drewno, dywan, flaga, godlo, kamien, kotara, krysztaly, medalion, okno, plotno, wstega, wykladzina } from './tekstury.ts';

export type Pokoj = 'sejm' | 'senat' | 'komisja' | 'palac';
export interface Wnetrze {
  grupa: Group; tablica: (wiersze: readonly (readonly [string, string])[], tytul: string) => void;
  marszalek: Miejsce; sekretarze: Miejsce[]; mownica: Miejsce; rzad: Miejsce[]; goscie: Miejsce[]; /** Osobne miejsce głowy państwa. Bez niego siada z gośćmi. */ loza?: Miejsce; lawy: Miejsce[];
  /** Punkt, z którego widać całość, i cel, na który patrzy kamera. */
  galeria: { z: readonly [number, number, number]; na: readonly [number, number, number] };
  /** Wysokość, na której wiszą tabliczki klubów. */ etykiety: number;
  /** Spacer po sali: gdzie wolno stanąć i gdzie są drzwi. */ spacer?: { teren: Teren; wejscie: Punkt }; galeriaSpacer?: { teren: Teren; wejscie: Punkt };
}
const [PI, cos, sin] = [Math.PI, Math.cos, Math.sin];
const pow = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
/** Zwrócony twarzą do punktu. */
const kuPunktowi = (x: number, z: number, cx = 0, cz = 0): number => Math.atan2(cx - x, cz - z);

/** Zbiera bryły według materiału i łączy je w jedną siatkę, żeby cała sala rysowała się szybko. */
export class Budowa {
  readonly grupa = new Group();
  private readonly l = new Map<Material, BufferGeometry[]>();
  dodaj(mat: Material, g: BufferGeometry): this {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    const l = this.l.get(mat);
    if (l) l.push(n); else this.l.set(mat, [n]);
    return this;
  }
  /** Prostopadłościan: środek podstawy, wymiary. Tekstura liczy się w metrach. */
  blok(mat: Material, x: number, y: number, z: number, w: number, h: number, d: number, obrot = 0): this {
    const g = new BoxGeometry(w, h, d).toNonIndexed();
    const [p, n, uv] = [g.attributes['position']!, g.attributes['normal']!, g.attributes['uv'] as BufferAttribute];
    for (let i = 0; i < p.count; i++) { const [a, b, c] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]; uv.setXY(i, a > b && a > c ? p.getZ(i) : p.getX(i), b > a && b > c ? p.getZ(i) : p.getY(i) + y); }
    return this.dodaj(mat, g.translate(0, h / 2, 0).rotateY(obrot).translate(x, y, z));
  }
  walec(mat: Material, x: number, y: number, z: number, r: number, h: number, r2 = r, n = 18): this { return this.dodaj(mat, new CylinderGeometry(r2, r, h, n).translate(x, y + h / 2, z)); }
  gotowe(cienie = true): Group {
    for (const [mat, l] of this.l) { const m = new Mesh(mergeGeometries(l), mat); m.receiveShadow = cienie && !(mat instanceof MeshBasicMaterial); m.castShadow = cienie && !!mat.userData['cien']; this.grupa.add(m); }
    return this.grupa;
  }
}
/** Pełny wycinek pierścienia: podłoga rzędu, łukowy pulpit albo ściana. Kąty liczone od osi x w stronę +z. */
export function pierscien(r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, seg: number): BufferGeometry {
  const [p, n, uv]: [number[], number[], number[]] = [[], [], []];
  const pkt = (r: number, y: number, a: number): [number, number, number] => [r * cos(a), y, r * sin(a)];
  const czworokat = (v: [number, number, number][], nn: [number, number, number][], t: [number, number][]): void => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...v[i]!); n.push(...nn[i]!); uv.push(...t[i]!); } };
  for (let i = 0; i < seg; i++) {
    const [a, b] = [a0 + ((a1 - a0) * i) / seg, a0 + ((a1 - a0) * (i + 1)) / seg];
    const [ua, ub] = [a * r1, b * r1];
    czworokat([pkt(r0, y1, a), pkt(r0, y1, b), pkt(r1, y1, b), pkt(r1, y1, a)], pow(4, () => [0, 1, 0]), [[ua, r0], [ub, r0], [ub, r1], [ua, r1]]);
    czworokat([pkt(r0, y0, a), pkt(r0, y0, b), pkt(r0, y1, b), pkt(r0, y1, a)], [a, b, b, a].map((x) => [-cos(x), 0, -sin(x)]), [[ua, y0], [ub, y0], [ub, y1], [ua, y1]]);
    czworokat([pkt(r1, y0, b), pkt(r1, y0, a), pkt(r1, y1, a), pkt(r1, y1, b)], [b, a, a, b].map((x) => [cos(x), 0, sin(x)]), [[ub, y0], [ua, y0], [ua, y1], [ub, y1]]);
  }
  for (const [a, k] of [[a0, 1], [a1, -1]] as const) { const v = [pkt(r0, y0, a), pkt(r0, y1, a), pkt(r1, y1, a), pkt(r1, y0, a)]; const nn: [number, number, number] = [k * sin(a), 0, -k * cos(a)]; czworokat(k > 0 ? v : [v[3]!, v[2]!, v[1]!, v[0]!], pow(4, () => nn), k > 0 ? [[r0, y0], [r0, y1], [r1, y1], [r1, y0]] : [[r1, y0], [r1, y1], [r0, y1], [r0, y0]]); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return g;
}
export const mat = (o: ConstructorParameters<typeof MeshLambertMaterial>[0], cien = false): MeshLambertMaterial => { const m = new MeshLambertMaterial({ side: DoubleSide, ...o }); m.userData['cien'] = cien; return m; };
export const polysk = (o: ConstructorParameters<typeof MeshPhongMaterial>[0]): MeshPhongMaterial => { const m = new MeshPhongMaterial({ side: DoubleSide, shininess: 45, specular: 0x4a3a2a, ...o }); m.userData['cien'] = true; return m; };
export const obraz = (map: CanvasTexture, przezroczysty = false): MeshLambertMaterial => mat({ map, transparent: przezroczysty, ...(przezroczysty ? { alphaTest: 0.4 } : {}) });
export const jasny = (kolor: number, map?: CanvasTexture): MeshBasicMaterial => new MeshBasicMaterial({ color: kolor, side: DoubleSide, ...(map ? { map } : {}) });

/** Elektroniczna tablica: jedna tekstura dla wszystkich ekranów sali. */
function tablicaSali() {
  const e = plotno(768, 384, (c, w, h) => { c.fillStyle = '#0a0d12'; c.fillRect(0, 0, w, h); });
  const t = new CanvasTexture(e);
  t.colorSpace = SRGBColorSpace;
  const c = e.getContext('2d')!;
  let ostatni = '';
  return { material: jasny(0xffffff, t), pisz: (wiersze: readonly (readonly [string, string])[], tytul: string): void => {
    const klucz = JSON.stringify([wiersze, tytul]);
    if (klucz === ostatni) return;
    ostatni = klucz;
    c.fillStyle = '#0a0d12'; c.fillRect(0, 0, 768, 384);
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#f0c75e'; c.font = '600 30px "Segoe UI", sans-serif';
    c.fillText(tytul.length > 48 ? `${tytul.slice(0, 46)}…` : tytul, 30, 42, 708);
    const wys = Math.min(74, 300 / Math.max(1, wiersze.length));
    wiersze.slice(0, 6).forEach(([a, b], i) => {
      const y = 104 + i * wys;
      c.fillStyle = '#eef2f5'; c.font = `700 ${Math.min(46, wys * 0.62)}px ui-monospace, Consolas, monospace`; c.textAlign = 'left'; c.fillText(a.toUpperCase(), 30, y, 520);
      c.textAlign = 'right'; c.fillText(b, 738, y);
    });
    t.needsUpdate = true;
  } };
}
/** Flaga na drzewcu ze złotą głowicą. */
export function flagi(b: Budowa, l: readonly (readonly [number, number, number, boolean])[], wys = 2.7, mosiezne = false): void {
  const [pl, ue, drzewce, zloto] = [obraz(flaga(false)), obraz(flaga(true)), mat({ color: mosiezne ? 0xb08d45 : 0x5b3a20 }, true), mat({ color: 0xd9a93a, emissive: 0x3a2a05 })];
  for (const [x, y, z, unia] of l) {
    b.walec(drzewce, x, y, z, 0.022, wys, 0.018, 8).walec(zloto, x, y, z, 0.17, 0.06, 0.13).dodaj(zloto, new ConeGeometry(0.045, 0.16, 8).translate(x, y + wys + 0.07, z));
    // Tkanina zwisa w fałdach: walec o falistym obwodzie, węższy u dołu
    const g = new CylinderGeometry(0.1, 0.27, wys * 0.68, 26, 6, true);
    const p = g.attributes['position']!;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.17 * Math.sin(a * 7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.62); }
    g.computeVertexNormals();
    b.dodaj(unia ? ue : pl, g.translate(x + 0.08, y + wys * 0.63, z + 0.05));
  }
}
export function swiatlo(g: Group, slonce: readonly [number, number, number], zasieg: number, sila = 1.5, niebo = 1.75, ziemia = 0x8a7460, srodek = 0): void {
  g.add(new HemisphereLight(0xfffaf0, ziemia, niebo), new AmbientLight(0xffffff, 0.35));
  const d = new DirectionalLight(0xfff3df, sila);
  d.position.set(slonce[0] + srodek, slonce[1], slonce[2]); d.target.position.set(srodek, 0, 0); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; d.shadow.radius = 4;
  Object.assign(d.shadow.camera, { left: -zasieg, right: zasieg, top: zasieg, bottom: -zasieg, near: 1, far: 60 });
  g.add(d, d.target);
}
/** Ta sama bryła powielona w wielu miejscach. */
function powiel(g: Group, bryla: BufferGeometry, m: Material, l: readonly Miejsce[]): void {
  const s = new InstancedMesh(bryla, m, Math.max(1, l.length));
  s.castShadow = s.receiveShadow = true; s.frustumCulled = false;
  const [x, q, os, w] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0), new Vector3(1, 1, 1)];
  l.forEach((f, i) => s.setMatrixAt(i, x.compose(new Vector3(f.x, f.y, f.z), q.setFromAxisAngle(os, f.kat), w)));
  g.add(s);
}
/** Czarne krzesła ze skrzyżowanym oparciem, jak w stołówce. */
export function krzesla(g: Group, l: readonly Miejsce[]): void {
  const pret = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.016): BufferGeometry => { const [a, b] = [new Vector3(x0, y0, z0), new Vector3(x1, y1, z1)]; const d = b.clone().sub(a); return new CylinderGeometry(r, r, d.length(), 5).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  powiel(g, mergeGeometries([
    new CylinderGeometry(0.21, 0.2, 0.035, 14).translate(0, 0.45, 0), new CylinderGeometry(0.24, 0.24, 0.085, 10, 1, true, PI - 0.95, 1.9).scale(1, 1, 0.42).translate(0, 0.88, -0.11),
    pret(-0.17, 0, 0.17, -0.15, 0.45, 0.14), pret(0.17, 0, 0.17, 0.15, 0.45, 0.14), pret(-0.19, 0, -0.22, -0.18, 0.9, -0.2, 0.019), pret(0.19, 0, -0.22, 0.18, 0.9, -0.2, 0.019),
    pret(-0.18, 0.47, -0.19, 0.17, 0.86, -0.21, 0.013), pret(0.18, 0.47, -0.19, -0.17, 0.86, -0.21, 0.013), pret(-0.17, 0.2, 0.16, 0.17, 0.2, 0.16, 0.01), pret(-0.18, 0.2, -0.2, 0.18, 0.2, -0.2, 0.01),
  ].map((x) => (x.index ? x.toNonIndexed() : x))), polysk({ color: 0x1d1c1f, specular: 0x555555 }), l);
}
/** Złocone krzesła na czterech nogach, z tapicerowanym siedziskiem i oparciem. */
export function krzeslaPalacowe(g: Group, l: readonly Miejsce[]): void {
  const nogi = [-1, 1].flatMap((x) => [-1, 1].map((q) => new CylinderGeometry(0.024, 0.015, 0.42, 7).translate(x * 0.2, 0.21, q * 0.19)));
  powiel(g, mergeGeometries([...nogi, new BoxGeometry(0.48, 0.05, 0.46).translate(0, 0.41, 0), new BoxGeometry(0.46, 0.5, 0.035).rotateX(-0.12).translate(0, 0.78, -0.25), new CylinderGeometry(0.02, 0.02, 0.4, 6).translate(-0.2, 0.55, -0.22), new CylinderGeometry(0.02, 0.02, 0.4, 6).translate(0.2, 0.55, -0.22)]), polysk({ color: 0xc9a24a, specular: 0xffe0a0 }), l);
  powiel(g, mergeGeometries([new BoxGeometry(0.42, 0.06, 0.4).translate(0, 0.45, 0.01), new BoxGeometry(0.36, 0.4, 0.05).rotateX(-0.12).translate(0, 0.78, -0.24)]), mat({ color: 0xc8c39c }, true), l);
}
/** Fotele: jedna siatka powielona na wszystkie miejsca. */
export function fotele(g: Group, l: readonly Miejsce[], kolor: number, nogi: number, porecze: boolean): void {
  const czesci: [BufferGeometry[], number][] = [[[new BoxGeometry(0.46, 0.09, 0.46).translate(0, 0.42, 0), new BoxGeometry(0.46, 0.6, 0.08).rotateX(-0.12).translate(0, 0.76, -0.25)], kolor], [[new CylinderGeometry(0.03, 0.03, 0.4, 6).translate(0, 0.2, 0), new BoxGeometry(0.4, 0.03, 0.4).translate(0, 0.02, 0), ...(porecze ? [-1, 1].map((s) => new BoxGeometry(0.05, 0.04, 0.38).translate(s * 0.27, 0.64, 0)) : [])], nogi]];
  for (const [czesc, k] of czesci) {
    powiel(g, mergeGeometries(czesc), mat({ color: k }, true), l);
  }
}

interface Amfiteatr { r0: number; krok: number; stopien: number; naOsobe: number; kat: readonly [number, number]; przejscia: number; szerPrzejscia: number; minRzedow: number; maxRzedow: number }
/** Rzędy w półkolu z promienistymi przejściami. Miejsca wracają od lewej strony sali do prawej, tak samo jak na schemacie. */
export function amfiteatr(b: Budowa, ile: number, a: Amfiteatr, m: { podloga: Material; pulpit: Material; blat: Material; papier: Material }): { miejsca: Miejsce[]; promien: number; wys: number; /** Między rzędami chodzi się tylko promienistymi przejściami. */ wolno: (x: number, z: number) => boolean; y: (x: number, z: number) => number } {
  const [od, doo] = a.kat;
  const uzytek = (r: number): number => (doo - od) * r - a.przejscia * a.szerPrzejscia;
  let n = a.minRzedow;
  while (n < a.maxRzedow && pow(n, (i) => Math.floor(uzytek(a.r0 + i * a.krok) / a.naOsobe)).reduce((x, y) => x + y, 0) < ile) n++;
  const pr = pow(n, (i) => a.r0 + i * a.krok);
  const suma = pr.reduce((x, r) => x + uzytek(r), 0);
  const miejsca: (Miejsce & { a: number; r: number })[] = [];
  let [narasta, dane] = [0, 0];
  const sekt = a.przejscia + 1;
  pr.forEach((r, i) => {
    const y = i * a.stopien;
    b.dodaj(m.podloga, pierscien(r - 0.62, r + a.krok - 0.62, -0.02, y + 0.001, od - 0.35 / r, doo + 0.35 / r, 64));
    narasta += (ile * uzytek(r)) / suma;
    const wRzedzie = Math.round(narasta) - dane;
    dane += wRzedzie;
    const przerwa = a.szerPrzejscia / r;
    const szer = (doo - od - a.przejscia * przerwa) / sekt;
    for (let s = 0; s < sekt; s++) {
      const p0 = od + s * (szer + przerwa);
      const seg = Math.max(4, Math.round(szer * r));
      b.dodaj(m.pulpit, pierscien(r - 0.52, r - 0.47, y, y + 0.8, p0, p0 + szer, seg)).dodaj(m.blat, pierscien(r - 0.52, r - 0.14, y + 0.72, y + 0.755, p0, p0 + szer, seg));
      for (const k of [p0, p0 + szer - 0.045 / r]) b.dodaj(m.pulpit, pierscien(r - 0.5, r - 0.12, y, y + 0.73, k, k + 0.045 / r, 1));
    }
    for (let k = 0; k < wRzedzie; k++) {
      const u = ((k + 0.5) / wRzedzie) * sekt;
      const s = Math.min(sekt - 1, Math.floor(u));
      const kat = od + s * (szer + przerwa) + (u - s) * szer;
      miejsca.push({ x: r * cos(kat), y, z: r * sin(kat), kat: kuPunktowi(r * cos(kat), r * sin(kat)), siedzi: true, a: kat, r });
      const h = Math.sin(kat * 997 + i * 31) * 0.5 + 0.5;
      if (h > 0.3) b.dodaj(m.papier, new BoxGeometry(0.2, 0.012, 0.27).translate(0.1 * (h - 0.6), 0, 0).rotateY(PI / 2 - kat + (h - 0.6) * 0.5).translate((r - 0.33) * cos(kat), y + 0.763, (r - 0.33) * sin(kat)));
    }
  });
  miejsca.sort((x, y) => y.a - x.a || x.r - y.r);
  const przejscia = {
    wolno: (x: number, z: number): boolean => {
      const r = Math.hypot(x, z);
      if (z < 0.2 || r < a.r0 - 0.75) return true;
      if (r > pr.at(-1)! + 0.1) return false;
      const kat = Math.atan2(z, x);
      const [przerwa, zapas] = [a.szerPrzejscia / r, 0.27 / r];
      const szer = (doo - od - a.przejscia * przerwa) / sekt;
      return Array.from({ length: a.przejscia }, (_, i) => od + (i + 1) * szer + i * przerwa).some((k) => kat > k + zapas && kat < k + przerwa - zapas);
    },
    y: (x: number, z: number): number => { const r = Math.hypot(x, z); return z < 0.2 ? 0 : Math.max(0, Math.min(n - 1, Math.floor((r - a.r0 + 0.62) / a.krok))) * a.stopien; },
  };
  return { miejsca: miejsca.map(({ a: _, r: _2, ...x }) => x), promien: pr.at(-1)!, wys: (n - 1) * a.stopien, ...przejscia };
}
/** Mikrofon na giętkiej szyi. */
const mikrofon = (b: Budowa, m: Material, x: number, y: number, z: number, wys = 0.32, ku = 1): void => { b.dodaj(m, new CylinderGeometry(0.008, 0.008, wys, 5).rotateX(-0.35 * ku).translate(x, y + wys / 2, z)).dodaj(m, new CapsuleGeometry(0.02, 0.05, 2, 6).rotateX(-0.6 * ku).translate(x, y + wys * 0.97, z - 0.35 * ku * wys * 0.5)); };

// ---------- Sejm ----------

function sejm(ile: number): Wnetrze {
  const b = new Budowa();
  const braz = drewno('#6e412a');
  const m = { pulpit: polysk({ map: braz }), blat: polysk({ map: drewno('#80502f', 9) }), podloga: mat({ map: wykladzina('#48706a') }), papier: mat({ color: 0xf4f2ec }) };
  const [kam, zielen, ciemna, jasnyTynk, zloto, czarny, skora] = [mat({ map: kamien('#b99878', [1.7, 2.1]) }), mat({ color: 0xaebba4 }), mat({ color: 0x5a7462 }), mat({ color: 0xe9e4d6 }), mat({ color: 0xc9a24a, emissive: 0x2a1d04 }), mat({ color: 0x1c1b1a }), 0x1f6a50];
  const R = 22.5;
  const { miejsca, promien, wys, ...rzedy } = amfiteatr(b, ile, { r0: 6.9, krok: 1.02, stopien: 0.23, naOsobe: 0.68, kat: [0.06, PI - 0.06], przejscia: 5, szerPrzejscia: 1.15, minRzedow: 10, maxRzedow: 14 }, m);
  // Podłoga i wyłożenie za ostatnim rzędem
  b.dodaj(m.podloga, pierscien(promien + 0.4, R, -0.02, wys + 0.02, 0, PI, 64)).blok(m.podloga, 0, -0.05, -1, 2 * R, 0.05, 18).dodaj(m.podloga, new CircleGeometry(6.6, 48, 0, PI).rotateX(PI / 2).translate(0, 0.004, 0));
  b.dodaj(m.pulpit, pierscien(promien + 0.42, promien + 0.5, wys, wys + 1.05, 0.03, PI - 0.03, 64));
  const SC = -9.4; // ściana prezydialna, w głębi wnęki
  const SP = -5.6; // ściany po bokach wnęki, tuż za ławami rządu i kancelarii
  const POD = 1.8; // podest prezydium: marszałek siedzi wyraźnie wyżej niż stoi mówca
  b.blok(zielen, 0, 0, SC - 0.6, 15.4, 13, 0.3);
  for (const s of [-1, 1]) {
    // Kamienne filary, zielone płyciny i tablice wyników
    b.blok(kam, s * 9.35, 0, (SC + SP) / 2 - 0.1, 3.5, 13, SP - SC + 0.6).blok(zielen, s * 16.9, 0, SP - 0.1, 11.7, 13, 0.6).blok(kam, s * 16.9, 0, SP + 0.22, 11.7, 2.9, 0.08).blok(ciemna, s * 14.6, 3.4, SP + 0.24, 5.4, 2.4, 0.06);
    // Drzwi po bokach prezydium
    b.blok(m.pulpit, s * 4.4, POD, SC - 0.4, 1.5, 2.6, 0.12).blok(zloto, s * 4.4 - s * 0.55, POD + 1.2, SC - 0.32, 0.05, 0.16, 0.04).blok(jasnyTynk, s * 4.4, POD + 2.6, SC - 0.42, 1.75, 0.12, 0.14);
    // Ściany boczne do półkola
    b.blok(kam, s * R, 0, -4.7, 0.4, 13, 9.6);
  }
  const tablica = tablicaSali();
  for (const s of [-1, 1]) b.dodaj(tablica.material, new PlaneGeometry(4.4, 2.2).translate(s * 14.6, 7.5, SP + 0.3)).blok(czarny, s * 14.6, 6.3, SP + 0.18, 4.7, 2.4, 0.08);
  b.dodaj(tablica.material, new PlaneGeometry(4.4, 2.2).rotateY(PI).translate(0, 7.9, R - 2.42)).blok(czarny, 0, 6.7, R - 2.3, 4.7, 2.4, 0.08);
  // Wstęga z godłem
  b.dodaj(obraz(wstega()), new PlaneGeometry(2.7, 11.2).translate(0, 7.3, SC - 0.3)).dodaj(obraz(godlo('#c8142e', '#d9a93a'), true), new PlaneGeometry(1.9, 2.22).translate(0, 8.6, SC - 0.24));
  // Krzyż nad lewymi drzwiami, tak jak na sali
  b.blok(m.pulpit, -4.4, 4.95, SC - 0.4, 0.07, 0.62, 0.05).blok(m.pulpit, -4.4, 5.33, SC - 0.4, 0.36, 0.07, 0.05);
  flagi(b, [[-6.2, POD, SC + 0.95, false], [-5.55, POD, SC + 0.95, true]], 2.9);
  // Galeria z kolumnami dookoła i ściana za nią
  b.dodaj(kam, pierscien(R, R + 0.3, 0, 4.4, 0, PI, 64)).dodaj(jasnyTynk, pierscien(R - 2.1, R + 3.4, 4.35, 4.6, 0, PI, 64)).dodaj(m.pulpit, pierscien(R - 2.1, R - 1.98, 4.6, 5.55, 0, PI, 64)).dodaj(mat({ color: 0xb7a78c }), pierscien(R + 3.2, R + 3.5, 4.4, 13, 0, PI, 64)).dodaj(jasnyTynk, pierscien(R - 2.3, R - 1.3, 10.4, 11.4, 0, PI, 64));
  const kolumna = mat({ color: 0xf1ece0 });
  for (let i = 0; i <= 18; i++) { const a = (i * PI) / 18; b.walec(kolumna, (R - 1.8) * cos(a), 4.6, (R - 1.8) * sin(a), 0.3, 5.9, 0.26, 14); }
  // Sufit ze świetlikiem
  b.dodaj(mat({ color: 0xe9e4d6, emissive: 0x4a463c }), new PlaneGeometry(2 * R + 8, 40).rotateX(PI / 2).translate(0, 13, 7));
  const niebo = jasny(0xfffdf4);
  b.dodaj(niebo, new CircleGeometry(12, 48, 0, PI).rotateX(PI / 2).translate(0, 12.96, 0.5)).dodaj(niebo, new PlaneGeometry(24, 5).rotateX(PI / 2).translate(0, 12.96, -2.2));
  for (let i = 0; i <= 12; i++) { const a = (i * PI) / 12; b.dodaj(jasnyTynk, new BoxGeometry(12, 0.1, 0.12).translate(6, 0, 0).rotateY(-a).translate(0, 12.9, 0.5)); }
  for (const r of [4, 8, 12]) b.dodaj(jasnyTynk, pierscien(r - 0.08, r + 0.08, 12.84, 12.96, 0, PI, 40).translate(0, 0, 0.5));
  // Prezydium: podest, stół marszałka i niższy rząd dla sekretarzy
  b.blok(m.podloga, 0, 0, -7.35, 13.2, POD, 4.1).blok(m.podloga, 0, 0, -4.75, 8.4, 0.5, 1.4);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.blok(m.podloga, s * 5.5, 0, -5.13 + i * 0.3, 2, POD - ((i + 1) * POD) / 7, 0.32);
  b.blok(m.pulpit, 0, 0.5, -5.35, 7.4, POD + 0.33, 0.14).blok(m.blat, 0, POD + 0.73, -5.62, 7.2, 0.06, 0.72).blok(zloto, 0, POD + 0.83, -5.35, 7.5, 0.05, 0.2);
  for (const x of [-3.4, 3.4]) b.blok(m.pulpit, x, POD, -5.65, 0.12, 0.75, 0.7);
  for (const x of [-1.75, 0.45, 2.65]) mikrofon(b, czarny, x, POD + 0.79, -5.6, 0.34, -1);
  for (const x of [-1.9, 0.35, 2.4]) b.blok(m.papier, x, POD + 0.795, -5.72, 0.22, 0.015, 0.3);
  // Fotele stoją jeszcze o stopień wyżej, żeby z ław było widać prowadzących
  b.blok(m.podloga, 0, POD, -6.45, 6.6, 0.3, 1.3);
  // Mównica
  b.blok(m.podloga, 0, 0, -3.35, 3, 0.45, 1.5).dodaj(m.pulpit, new CylinderGeometry(0.78, 0.68, 1.12, 20, 1, true, -PI / 2, PI).translate(0, 1.01, -3.2)).dodaj(m.blat, new CylinderGeometry(0.8, 0.8, 0.05, 20, 1, false, -PI / 2, PI).translate(0, 1.58, -3.2)).blok(zloto, 0, 0.62, -2.5, 0.5, 0.03, 0.03);
  mikrofon(b, czarny, -0.16, 1.6, -2.85, 0.3, -1); mikrofon(b, czarny, 0.16, 1.6, -2.85, 0.3, -1); b.blok(m.papier, 0, 1.61, -3.02, 0.3, 0.012, 0.24);
  // Stół stenografów
  b.dodaj(m.pulpit, pierscien(2.3, 2.4, 0, 0.78, 0.5, PI - 0.5, 20).translate(0, 0, -2.2)).dodaj(m.blat, pierscien(1.8, 2.4, 0.76, 0.8, 0.5, PI - 0.5, 20).translate(0, 0, -2.2));
  // „Pociąg” rządu z lewej i takie same ławy kancelarii naprzeciwko. Biegną równolegle do skrajnych ław poselskich,
  // a siedzący są bokiem do posłów i twarzą do marszałka. Stoją na podeście tej samej wysokości co prezydium
  const [rzad, goscie]: [Miejsce[], Miejsce[]] = [[], []];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const [x, y] = [s * (8.5 + i * 1.12), POD + i * 0.12];
      b.blok(m.podloga, x + s * 0.02, 0, -3.35, 1.13, y, 3).blok(m.pulpit, x - s * 0.62, 0, -3.35, 0.08, y + 0.8, 2.9).blok(m.blat, x - s * 0.47, y + 0.76, -3.35, 0.36, 0.04, 2.9);
      // Pełny bok od strony posłów
      b.blok(m.pulpit, x, 0, -1.86, 1.13, y + 0.86, 0.09).blok(m.blat, x, y + 0.86, -1.86, 1.13, 0.05, 0.14);
      for (let k = 0; k < 3; k++) (s < 0 ? rzad : goscie).push({ x, y, z: -2.5 - k * 0.86, kat: (-s * PI) / 2, siedzi: true });
    }
    // Przejście za ławami łączy ich podest z prezydium
    b.blok(m.pulpit, s * 17, 0, -3.35, 0.1, POD + 1.9, 3).blok(m.podloga, s * 11.8, 0, -5.12, 10.5, POD, 0.6);
  }
  // Loża głowy państwa na galerii, po stronie kancelarii
  const LOZA = (25 * PI) / 180;
  const [lx, lz] = [(R - 1.15) * cos(LOZA), (R - 1.15) * sin(LOZA)];
  const loza: Miejsce = { x: lx, y: 5.05, z: lz, kat: kuPunktowi(lx, lz, 0, -5), siedzi: true };
  b.dodaj(m.podloga, pierscien(R - 1.95, R - 0.2, 4.6, 5.05, LOZA - 0.07, LOZA + 0.07, 6)).dodaj(m.blat, pierscien(R - 2.16, R - 1.94, 5.55, 5.62, LOZA - 0.075, LOZA + 0.075, 6));
  b.dodaj(obraz(godlo('#c8142e', '#d9a93a'), true), new PlaneGeometry(0.62, 0.73).rotateY(PI + PI / 2 - LOZA).translate((R - 2.14) * cos(LOZA), 5.07, (R - 2.14) * sin(LOZA)));
  flagi(b, [[(R - 1.2) * cos(LOZA + 0.06), 4.6, (R - 1.2) * sin(LOZA + 0.06), false]], 2.4);
  // Drzwi z kuluarów w obu bocznych ścianach
  for (const s of [-1, 1]) b.blok(m.pulpit, s * (R - 0.24), 0, -0.78, 0.1, 2.5, 1.5).blok(jasnyTynk, s * (R - 0.22), 2.5, -0.78, 0.16, 0.14, 1.8).blok(zloto, s * (R - 0.32), 1.05, -0.62, 0.05, 0.2, 0.05).blok(zloto, s * (R - 0.32), 1.05, -0.94, 0.05, 0.2, 0.05);
  // Lampy na filarach
  for (const s of [-1, 1]) b.dodaj(niebo, new SphereGeometry(0.16, 12, 8).translate(s * 8.3, 4.6, SP + 0.4)).blok(zloto, s * 8.3, 4.2, SP + 0.33, 0.08, 0.35, 0.08);
  const prez: Miejsce = { x: 0, y: POD + 0.3, z: -6.2, kat: 0, siedzi: true };
  const sekretarze = [-2.2, 2.2].map((x): Miejsce => ({ ...prez, x }));
  const g = b.gotowe();
  fotele(g, miejsca, skora, 0x2d211a, false); fotele(g, [prez, ...sekretarze, ...rzad, ...goscie, loza], 0x1f6a50, 0x2d211a, true);
  swiatlo(g, [7, 17, 5], 25, 1.6, 2.7, 0xb5a38e);
  return { grupa: g, tablica: tablica.pisz, marszalek: prez, sekretarze, mownica: { x: 0, y: 0.45, z: -3.42, kat: 0, siedzi: false }, rzad, goscie, loza, lawy: miejsca, galeria: { z: [0, 7.6, R - 2.6], na: [0, 2.8, -6] }, etykiety: wys + 2.2,
    spacer: { wejscie: { x: 21.4, z: -0.75, kat: -PI / 2 }, teren: teren([prostokat(0, -3.1, 3.3, 1.9), prostokat(0, -0.65, 4.6, 1.7), prostokat(0, -7, 16, 6.6), ...[-1, 1].map((s) => prostokat(s * 15.2, -5, 14.8, 6.5))], (x, z) => Math.abs(x) < 21.9 && rzedy.wolno(x, z), rzedy.y) },
    galeriaSpacer: {
      wejscie: { x: -5.62, z: 20.98, kat: 2.92 },
      teren: teren([...pow(19, (i) => prostokat((R - 1.8) * cos((i * PI) / 18), (R - 1.8) * sin((i * PI) / 18), 0.6, 0.6)), prostokat(lx, lz, 2.6, 2.6)], (x, z) => { const r = Math.hypot(x, z); return z > 0.6 && r > R - 1.68 && r < R + 2.8; }, () => 4.6),
    } };
}

// ---------- Senat ----------

function senat(ile: number): Wnetrze {
  const POD = 0.95; // podest prezydium, wyżej niż mównica
  const b = new Budowa();
  const m = { pulpit: polysk({ map: drewno('#b9692e', 4) }), blat: polysk({ map: drewno('#cc7f3f', 6) }), podloga: mat({ map: wykladzina('#8c8b8a') }), papier: mat({ color: 0xf6f4ee }) };
  const [sciana, bialy, czarny, zloto, swieci, ciemne] = [mat({ color: 0xd9dde0 }), mat({ color: 0xf4f3ef }), mat({ color: 0x17181b }), mat({ color: 0xc9a24a }), jasny(0xffffff), mat({ map: drewno('#4a2c1c') })];
  const { miejsca, promien, wys, ...rzedy } = amfiteatr(b, ile, { r0: 4.6, krok: 1.32, stopien: 0.1, naOsobe: 0.86, kat: [0.1, PI - 0.1], przejscia: 4, szerPrzejscia: 1.05, minRzedow: 4, maxRzedow: 8 }, m);
  const [X, Z0, Z1, H] = [promien + 2.6, -5.6, promien + 2.6, 5.2];
  b.blok(m.podloga, 0, -0.05, (Z0 + Z1) / 2, 2 * X, 0.05, Z1 - Z0).dodaj(m.podloga, pierscien(promien + 0.65, promien + 2, -0.02, wys, 0, PI, 48));
  b.blok(mat({ map: kotara() }), 0, 0, Z0 - 0.1, 2 * X, H, 0.2).blok(sciana, 0, 0, Z1 + 0.1, 2 * X, H, 0.2);
  for (const s of [-1, 1]) {
    b.blok(sciana, s * (X + 0.1), 0, (Z0 + Z1) / 2, 0.2, H, Z1 - Z0);
    b.walec(bialy, s * 6.6, 0, Z0 + 0.75, 0.42, H, 0.42, 24).walec(bialy, s * 6.6, 0, Z0 + 0.75, 0.5, 0.25);
    for (let i = 0; i < 3; i++) b.blok(bialy, s * (X - 0.02), 0.9, 1 + i * 3.6, 0.05, 2.9, 2.6);
  }
  const tablica = tablicaSali();
  // Tablica nad drzwiami z lewej, druga z tyłu, a obok prezydium telewizor
  b.blok(ciemne, -X + 0.06, 0, -2.6, 0.1, 2.5, 2.2).blok(czarny, -X + 0.08, 2.7, -2.6, 0.1, 1.5, 3).dodaj(tablica.material, new PlaneGeometry(2.8, 1.4).rotateY(PI / 2).translate(-X + 0.15, 3.45, -2.6));
  b.blok(czarny, 0, 2.6, Z1 - 0.06, 3, 1.5, 0.1).dodaj(tablica.material, new PlaneGeometry(2.8, 1.4).rotateY(PI).translate(0, 3.35, Z1 - 0.13));
  b.blok(czarny, -4.9, 2.5, Z0 + 0.12, 2, 1.15, 0.08).dodaj(tablica.material, new PlaneGeometry(1.85, 0.93).translate(-4.9, 3.08, Z0 + 0.18));
  b.dodaj(obraz(godlo('#6b3423', '#4a2316'), true), new PlaneGeometry(1.35, 1.58).translate(2.7, 3.5, Z0 + 0.06));
  flagi(b, [[-3.35, POD, Z0 + 0.6, false], [-2.75, POD, Z0 + 0.6, true]], 2.6);
  // Laska marszałkowska w stojaku
  b.walec(zloto, -1.9, POD, Z0 + 0.6, 0.03, 2, 0.045, 10).dodaj(zloto, new SphereGeometry(0.08, 10, 8).translate(-1.9, POD + 2.06, Z0 + 0.6));
  // Prezydium i mównica
  b.blok(m.podloga, 0, 0, -4.4, 8.4, POD, 2.4).blok(m.pulpit, 0, 0, -3.1, 6.6, POD + 0.86, 0.12).blok(m.blat, 0, POD + 0.72, -3.42, 6.5, 0.05, 0.6).blok(m.blat, 0, POD + 0.84, -3.12, 6.7, 0.05, 0.24).blok(m.podloga, 0, POD, -4.15, 6.2, 0.22, 1.1);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.blok(m.podloga, s * (4.35 + i * 0.3), 0, -4.75, 0.32, POD - ((i + 1) * POD) / 5, 1.4);
  for (const s of [-1, 1]) b.blok(m.pulpit, s * 3.3, 0, -3.5, 0.1, 1.06, 0.9).blok(m.pulpit, s * 4.4, 0, -2.75, 1.6, 0.95, 0.1).blok(m.blat, s * 4.4, 0.93, -3, 1.6, 0.05, 0.55);
  for (const x of [-1.1, 0.4, 1.9]) mikrofon(b, czarny, x, POD + 0.77, -3.4, 0.32, -1);
  b.blok(m.podloga, 0, 0, -1.9, 1.7, 0.14, 1.3).blok(m.pulpit, 0, 0.14, -1.5, 1.15, 1.08, 0.08).blok(m.blat, 0, 1.18, -1.7, 1.2, 0.05, 0.5).blok(m.pulpit, -0.56, 0.14, -1.72, 0.06, 1.05, 0.45).blok(m.pulpit, 0.56, 0.14, -1.72, 0.06, 1.05, 0.45);
  mikrofon(b, czarny, -0.12, 1.23, -1.6, 0.28, -1); mikrofon(b, czarny, 0.12, 1.23, -1.6, 0.28, -1);
  // Sufit z owalnym świetlnym gzymsem
  const Zs = 2.6;
  b.dodaj(bialy, new PlaneGeometry(2 * X, Z1 - Z0).rotateX(PI / 2).translate(0, H, (Z0 + Z1) / 2));
  b.dodaj(bialy, new TorusGeometry(1, 0.055, 8, 64).scale(X * 0.78, (Z1 - Z0) * 0.37, 3).rotateX(PI / 2).translate(0, H - 0.12, Zs)).dodaj(swieci, new TorusGeometry(1, 0.02, 6, 64).scale(X * 0.73, (Z1 - Z0) * 0.34, 3).rotateX(PI / 2).translate(0, H - 0.05, Zs));
  b.dodaj(jasny(0xf7f4ec), new CircleGeometry(1, 48).scale(X * 0.72, (Z1 - Z0) * 0.33, 1).rotateX(PI / 2).translate(0, H - 0.02, Zs));
  const prez: Miejsce = { x: 0, y: POD + 0.22, z: -4, kat: 0, siedzi: true };
  const sekretarze = [-1.5, 1.5].map((x): Miejsce => ({ ...prez, x }));
  const g = b.gotowe();
  fotele(g, [...miejsca, prez, ...sekretarze], 0x2c3d72, 0x8a8d92, true);
  swiatlo(g, [5, 12, 7], 15, 1.1, 2.5, 0xc6c8cc);
  return { grupa: g, tablica: tablica.pisz, marszalek: prez, sekretarze, mownica: { x: 0, y: 0.14, z: -2.12, kat: 0, siedzi: false }, rzad: [], goscie: pow(8, (i): Miejsce => ({ x: X - 0.8, y: 0, z: -3.4 + i * 0.85, kat: -PI / 2, siedzi: true })), lawy: miejsca, galeria: { z: [0, 4.1, Z1 - 0.6], na: [0, 1.2, -4] }, etykiety: wys + 2,
    spacer: { wejscie: { x: -X + 1, z: -2.55, kat: PI / 2 }, teren: teren([prostokat(0, -4.2, 10.8, 3.2), prostokat(0, -1.85, 1.8, 1.1), prostokat(-6.6, Z0 + 0.75, 1, 1), prostokat(6.6, Z0 + 0.75, 1, 1), prostokat(X - 0.7, -0.4, 1.1, 7)], (x, z) => Math.abs(x) < X - 0.35 && z > Z0 + 0.35 && z < Z1 - 0.35 && (rzedy.wolno(x, z) || Math.hypot(x, z) > promien + 0.75), (x, z) => (z > 0 && Math.hypot(x, z) > promien + 0.65 ? (Math.hypot(x, z) < promien + 2 ? wys : 0) : rzedy.y(x, z))) } };
}

// ---------- Komisja ----------

function komisja(ile: number): Wnetrze {
  const b = new Budowa();
  const m = { stol: polysk({ map: drewno('#8a4f2b', 8) }), podloga: mat({ map: wykladzina('#5d6f86') }), sciana: mat({ color: 0xece7da }), boazeria: polysk({ map: drewno('#a86f42', 12) }), papier: mat({ color: 0xf6f4ee }) };
  const [czarny, bialy, szyba] = [mat({ color: 0x1a1b1e }), mat({ color: 0xf6f4ee }), jasny(0xffffff, okno())];
  // Podłużny stół: dwa proste boki i półkola na końcach
  const r = 1.75;
  const prosta = Math.max(3, (ile * 0.82 - 2 * PI * r) / 2);
  const obwod = 2 * prosta + 2 * PI * r;
  const naObwodzie = (d: number, R: number): [number, number, number] => {
    d = ((d % obwod) + obwod) % obwod;
    const luk = (PI / 2) * r;
    if (d < luk) { const a = d / r; return [-prosta / 2 - R * cos(a), -R * sin(a), Math.atan2(cos(a), sin(a))]; }
    if ((d -= luk) < prosta) return [-prosta / 2 + d, -R, 0];
    if ((d -= prosta) < 2 * luk) { const a = d / r; return [prosta / 2 + R * sin(a), -R * cos(a), Math.atan2(-sin(a), cos(a))]; }
    if ((d -= 2 * luk) < prosta) return [prosta / 2 - d, R, PI];
    const a = (d - prosta) / r;
    return [-prosta / 2 - R * sin(a), R * cos(a), Math.atan2(sin(a), -cos(a))];
  };
  const lawy = pow(ile, (i): Miejsce => { const [x, z, kat] = naObwodzie((i * obwod) / ile, r + 0.12); return { x, y: 0, z, kat, siedzi: true }; }).sort((a, c) => a.x - c.x || a.z - c.z);
  const rb = r - 0.42;
  b.blok(m.stol, 0, 0.7, 0, prosta, 0.05, 2 * rb).blok(m.stol, 0, 0, 0, prosta, 0.7, 1.1);
  for (const s of [-1, 1]) b.dodaj(m.stol, new CylinderGeometry(rb, rb, 0.05, 28, 1, false, s > 0 ? 0 : PI, PI).translate((s * prosta) / 2, 0.725, 0)).dodaj(m.stol, new CylinderGeometry(0.55, 0.55, 0.7, 20, 1, false, s > 0 ? 0 : PI, PI).translate((s * prosta) / 2, 0.35, 0));
  for (let i = 0; i < ile; i++) { const [x, z, k] = naObwodzie((i * obwod) / ile, r - 0.66); b.dodaj(m.papier, new BoxGeometry(0.21, 0.012, 0.28).rotateY(k + 0.12 * sin(i * 7)).translate(x, 0.758, z)); if (i % 2 === 0) { const [mx, mz] = naObwodzie(((i + 0.5) * obwod) / ile, r - 0.72); b.walec(czarny, mx, 0.75, mz, 0.04, 0.02, 0.04, 8).walec(czarny, mx, 0.75, mz, 0.007, 0.26, 0.007, 5).dodaj(czarny, new SphereGeometry(0.02, 6, 5).translate(mx, 1.02, mz)); } }
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (prosta / 4); b.walec(mat({ color: 0x9fc4d8, transparent: true, opacity: 0.6 }), x, 0.75, 0, 0.045, 0.2, 0.03, 10); }
  const [X, Z, H] = [prosta / 2 + r + 2.6, 4.9, 3.7];
  b.blok(m.podloga, 0, -0.05, 0, 2 * X, 0.05, 2 * Z).blok(bialy, 0, H, 0, 2 * X, 0.05, 2 * Z);
  for (const s of [-1, 1]) b.blok(m.sciana, 0, 0, s * (Z + 0.1), 2 * X, H, 0.2).blok(m.boazeria, 0, 0, s * (Z - 0.02), 2 * X, 1.05, 0.06).blok(m.sciana, s * (X + 0.1), 0, 0, 0.2, H, 2 * Z).blok(m.boazeria, s * (X - 0.02), 0, 0, 0.06, 1.05, 2 * Z);
  const okien = Math.max(2, Math.floor((2 * X) / 2.6));
  for (let i = 0; i < okien; i++) b.dodaj(szyba, new PlaneGeometry(1.45, 2.2).rotateY(PI).translate((i - (okien - 1) / 2) * 2.5, 2.15, Z - 0.07));
  for (let i = 0; i < 3; i++) b.blok(jasny(0xfffcf2), (i - 1) * (X / 1.8), H - 0.06, 0, 1.6, 0.05, 0.5);
  b.dodaj(obraz(godlo('#c8142e', '#d9a93a'), true), new PlaneGeometry(0.85, 1).translate(0, 2.75, -Z + 0.05));
  flagi(b, [[-1.3, 0, -Z + 0.5, false], [1.3, 0, -Z + 0.5, true]], 2.3);
  const tablica = tablicaSali();
  b.blok(czarny, -X + 0.08, 1.45, 0, 0.08, 1.7, 3.2).dodaj(tablica.material, new PlaneGeometry(3.1, 1.55).rotateY(PI / 2).translate(-X + 0.14, 2.3, 0));
  b.blok(czarny, X - 0.08, 1.45, 0, 0.08, 1.7, 3.2).dodaj(tablica.material, new PlaneGeometry(3.1, 1.55).rotateY(-PI / 2).translate(X - 0.14, 2.3, 0));
  b.blok(m.stol, X - 1, 0, -Z + 0.4, 1.4, 2.1, 0.08);
  const g = b.gotowe();
  fotele(g, lawy, 0x39404e, 0x25272c, true);
  swiatlo(g, [3, 9, 6], X + 1, 1.2, 1.9, 0xa09080);
  const stoi: Miejsce = { x: 0, y: 0, z: -Z + 1, kat: 0, siedzi: false };
  return { grupa: g, tablica: tablica.pisz, marszalek: stoi, sekretarze: [], mownica: stoi, rzad: [], goscie: [], lawy, galeria: { z: [X - 0.7, 2.9, Z - 0.6], na: [-1, 0.6, -0.6] }, etykiety: 2,
    spacer: { wejscie: { x: X - 1, z: -Z + 1.1, kat: -PI / 4 }, teren: teren([prostokat(0, 0, prosta + 2 * r + 0.9, 2 * r + 0.9)], (x, z) => Math.abs(x) < X - 0.4 && Math.abs(z) < Z - 0.4) } };
}

// ---------- Sala Kolumnowa pałacu ----------

function palac(): Wnetrze {
  const b = new Budowa();
  const [mieta, bialy, zloto, trzon, posadzka, cien, zaslona, swieci, braz] = [mat({ color: 0xd9e6df }), mat({ color: 0xf8f7f2 }), mat({ color: 0xe0b84e, emissive: 0x4a3508 }), mat({ map: kamien('#9dbcab', [0.9, 1.4], 17) }), mat({ map: dywan() }), mat({ color: 0xb9cdc3 }), mat({ color: 0x9db3a0 }), jasny(0xfff3cf), polysk({ map: drewno('#6a3d22') })];
  const [X, Z0, Z1, H] = [8.4, -11.5, 11.5, 9.2];
  b.blok(posadzka, 0, -0.05, 0, 2 * X, 0.05, Z1 - Z0).dodaj(mat({ map: medalion(), transparent: true }), new CircleGeometry(1.7, 48).scale(1.25, 1, 1).rotateX(-PI / 2).translate(0, 0.012, -0.5));
  const KOL = -7.4; // rząd kolumn, za nim niższa część z balkonem
  b.blok(mieta, 0, 0, Z0 - 0.1, 2 * X, H, 0.2).blok(mieta, 0, 0, Z1 + 0.1, 2 * X, H, 0.2).blok(bialy, 0, H, 0, 2 * X, 0.1, Z1 - Z0);
  b.blok(bialy, 0, 4.7, (KOL + Z0) / 2 - 0.1, 2 * X, 0.35, KOL - Z0 + 0.9).blok(bialy, 0, 5.05, KOL + 0.35, 2 * X, 0.14, 0.3).blok(bialy, 0, 5.75, KOL + 0.35, 2 * X, 0.12, 0.26);
  for (let i = 0; i < 74; i++) if (i % 12 > 1) b.walec(bialy, -X + 0.2 + i * ((2 * X - 0.4) / 73), 5.19, KOL + 0.35, 0.055, 0.56, 0.055, 7);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 2.85;
    b.blok(bialy, x, 0, KOL, 0.86, 0.22, 0.86).walec(bialy, x, 0.22, KOL, 0.42, 0.16, 0.37).walec(trzon, x, 0.38, KOL, 0.34, 3.65, 0.29, 22).walec(bialy, x, 4.03, KOL, 0.3, 0.42, 0.46).blok(bialy, x, 4.45, KOL, 0.95, 0.25, 0.95);
    for (let k = 0; k < 8; k++) b.dodaj(bialy, new SphereGeometry(0.09, 6, 5).scale(0.8, 1.7, 0.8).translate(x + 0.37 * cos((k * PI) / 4), 4.25, KOL + 0.37 * sin((k * PI) / 4)));
  }
  // Gzymsy i pilastry
  for (const s of [-1, 1]) {
    b.blok(mieta, s * (X + 0.1), 0, 0, 0.2, H, Z1 - Z0).blok(bialy, s * (X - 0.12), 4.75, 0, 0.3, 0.3, Z1 - Z0).blok(bialy, s * (X - 0.2), H - 0.45, 0, 0.45, 0.45, Z1 - Z0).blok(bialy, s * (X - 0.03), 0, 0, 0.1, 0.5, Z1 - Z0);
    for (let i = 0; i < 5; i++) {
      const z = -4.9 + i * 3.6;
      const luk = (w: number, h: number, x: number, m: Material): void => { b.dodaj(m, new PlaneGeometry(w, h).rotateY(PI / 2).translate(x, h / 2 + 0.35, z)).dodaj(m, new CircleGeometry(w / 2, 24, 0, PI).rotateY(PI / 2).translate(x, h + 0.35, z)); };
      // Z prawej okna z zasłonami, z lewej arkadowe wnęki
      luk(2.3, 2.75, s * (X - 0.04), bialy);
      if (s > 0) { b.dodaj(jasny(0xffffff, okno()), new PlaneGeometry(1.7, 2.75).rotateY(-PI / 2).translate(X - 0.07, 1.73, z)).dodaj(jasny(0xeaf5fb), new CircleGeometry(0.85, 20, 0, PI).rotateY(PI / 2).translate(X - 0.07, 3.1, z)); for (const q of [-1, 1]) for (let k = 0; k < 4; k++) b.walec(zaslona, X - 0.16, 0.4, z + q * (0.72 + k * 0.1), 0.07, 3, 0.05, 7); b.dodaj(zaslona, new TorusGeometry(0.75, 0.13, 6, 14, PI).rotateZ(PI).rotateY(PI / 2).translate(X - 0.17, 3.7, z)); }
      else luk(1.8, 2.7, -X + 0.08, cien);
      b.dodaj(jasny(s > 0 ? 0xeaf5fb : 0xf3f7f4), new PlaneGeometry(1.5, 2).rotateY(-s * PI / 2).translate(s * (X - 0.04), 6.6, z));
      b.blok(bialy, s * (X - 0.06), 0, z + 1.8, 0.16, 4.75, 0.42).blok(bialy, s * (X - 0.1), 4.4, z + 1.8, 0.26, 0.35, 0.56).blok(bialy, s * (X - 0.06), 5.05, z + 1.8, 0.14, H - 5.5, 0.38);
      if (i < 4) { b.blok(zloto, s * (X - 0.2), 2.5, z + 1.8, 0.08, 0.5, 0.08); for (const q of [-0.16, 0.16]) b.dodaj(swieci, new SphereGeometry(0.06, 8, 6).scale(1, 1.6, 1).translate(s * (X - 0.32), 3.05, z + 1.8 + q)); }
    }
  }
  // Kasetony sufitu
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) { const [x, z] = [(i - 2) * 3.1, -5.4 + k * 2.9]; b.blok(mieta, x, H - 0.03, z, 2.4, 0.04, 2.2).blok(bialy, x, H - 0.09, z - 1.2, 2.6, 0.1, 0.14).blok(bialy, x, H - 0.09, z + 1.2, 2.6, 0.1, 0.14).blok(bialy, x - 1.3, H - 0.09, z, 0.14, 0.1, 2.5).blok(bialy, x + 1.3, H - 0.09, z, 0.14, 0.1, 2.5); }
  // Żyrandol: misa z kryształów, obręcz i świece; mniejsze wiszą za kolumnami
  const zyrandol = (x: number, y: number, z: number, s: number): void => {
    b.dodaj(zloto, new CylinderGeometry(0.02, 0.02, Math.max(0.3, H - y), 6).translate(x, (H + y) / 2, z));
    const kr = jasny(0xffffff, krysztaly());
    b.dodaj(kr, new LatheGeometry([[0, -1], [0.45, -0.9], [0.95, -0.55], [1.18, -0.1]].map(([a, c]) => new Vector2(a! * s, c! * s)), 28).translate(x, y, z));
    b.dodaj(zloto, new TorusGeometry(1.2 * s, 0.06 * s, 8, 36).rotateX(PI / 2).translate(x, y - 0.08 * s, z)).dodaj(zloto, new TorusGeometry(0.75 * s, 0.05 * s, 8, 28).rotateX(PI / 2).translate(x, y + 0.75 * s, z)).dodaj(zloto, new SphereGeometry(0.16 * s, 10, 8).translate(x, y - 1.05 * s, z));
    for (let i = 0; i < 28; i++) { const a = (i * PI) / 14; const k = i % 2 ? 1.2 : 0.75; const yy = i % 2 ? 0.1 : 0.9; b.dodaj(bialy, new CylinderGeometry(0.028 * s, 0.028 * s, 0.22 * s, 5).translate(x + k * s * cos(a), y + yy * s, z + k * s * sin(a))).dodaj(swieci, new SphereGeometry(0.045 * s, 6, 5).scale(1, 1.7, 1).translate(x + k * s * cos(a), y + (yy + 0.17) * s, z + k * s * sin(a))); b.dodaj(kr, new CylinderGeometry(0.012 * s, 0.012 * s, 0.95 * s, 4).rotateZ(0.42).rotateY(-a).translate(x + 0.97 * s * cos(a), y + 0.4 * s, z + 0.97 * s * sin(a))); }
  };
  zyrandol(0, 6.3, 1.4, 1.45);
  for (const x of [-4.3, 0, 4.3]) zyrandol(x, 3.6, -9.6, 0.42);
  // Stół do podpisów, flagi i statywy z mikrofonami
  b.blok(braz, 0, 0.72, -6.1, 1.9, 0.06, 0.85).blok(zloto, 0, 0.66, -6.1, 1.8, 0.05, 0.78); for (const [x, z] of [[-0.85, -5.75], [0.85, -5.75], [-0.85, -6.45], [0.85, -6.45]] as const) b.walec(zloto, x, 0, z, 0.03, 0.68, 0.05, 8);
  b.blok(mat({ color: 0xb01226 }), -0.25, 0.78, -6.05, 0.34, 0.03, 0.26).walec(zloto, 0.4, 0.78, -6.2, 0.05, 0.12, 0.05, 10);
  flagi(b, [[-2.2, 0, -6.9, false], [-1.4, 0, -7, false], [1.4, 0, -7, false], [2.2, 0, -6.9, false]], 2.5);
  const czarny = mat({ color: 0x1a1a1c }, true);
  b.walec(czarny, -3.75, 0, 2.2, 0.17, 0.03).walec(czarny, -3.75, 0, 2.2, 0.012, 1.42, 0.012, 6).dodaj(czarny, new CapsuleGeometry(0.025, 0.08, 2, 6).rotateZ(1).translate(-3.8, 1.46, 2.2));
  b.walec(czarny, 1.75, 0, 1.75, 0.17, 0.03).walec(czarny, 1.75, 0, 1.75, 0.012, 1.42, 0.012, 6).dodaj(czarny, new CapsuleGeometry(0.025, 0.08, 2, 6).rotateZ(-1).translate(1.8, 1.46, 1.75));
  const g = b.gotowe();
  const lampa = new PointLight(0xffe2a8, 26, 16, 1.6); lampa.position.set(0, 5.2, 1.4); g.add(lampa);
  swiatlo(g, [8, 12, 6], 13, 1, 1.9, 0xa9b8a8);
  const pan: Miejsce = { x: -4.4, y: 0, z: 2.2, kat: PI / 2, siedzi: false };
  // Goście stoją za prezydentem przy lewej ścianie i między kolumnami
  const goscie = [...pow(22, (i): Miejsce => ({ x: -6.5 - (i % 2) * 0.75, y: 0, z: 1 - Math.floor(i / 2) * 0.72 + (i % 2) * 0.3, kat: PI / 2 - 0.15, siedzi: false })), ...pow(20, (i): Miejsce => { const strona = i % 2 ? 1 : -1; const k = Math.floor(i / 2); return { x: strona * (3.1 + (k % 5) * 0.82), y: 0, z: -8.3 - Math.floor(k / 5) * 0.8, kat: -strona * 0.2, siedzi: false }; })];
  // Rząd stoi przy prawej ścianie; powyżej szesnastu osób w dwóch szeregach
  const lawy = pow(40, (i): Miejsce => { const wRzedzie = 15; const rz = Math.floor(i / wRzedzie); return { x: 4.9 + rz * 0.95, y: 0, z: 7.2 - (i % wRzedzie) * 0.83 - rz * 0.4, kat: -PI / 2, siedzi: false }; });
  return { grupa: g, tablica: () => undefined, marszalek: pan, sekretarze: [], mownica: { x: 2.2, y: 0, z: 1.75, kat: -Math.PI / 2, siedzi: false }, rzad: [], goscie, lawy, galeria: { z: [-0.6, 2.7, 10.6], na: [0.4, 1.7, -6] }, etykiety: 2.4 };
}

const POKOJE: Record<Pokoj, (ile: number) => Wnetrze> = { sejm, senat, komisja, palac };
const gotowe = new Map<string, Wnetrze>();
/** Oddaje karcie graficznej siatki i tekstury. */
/** Światło trzyma na karcie graficznej mapę cieni, więc też trzeba je oddać. */
export const zwolnij = (g: Group): void => g.traverse((o) => { if (o instanceof DirectionalLight) o.dispose(); if (o instanceof Mesh) { (o.geometry as BufferGeometry).dispose(); const m = o.material as MeshLambertMaterial; m.map?.dispose(); m.dispose(); } });
/** Wnętrze powstaje raz i czeka w pamięci; zależy tylko od liczby miejsc. */
export function wnetrze(p: Pokoj, ile: number): Wnetrze {
  const klucz = `${p}/${ile}`;
  let x = gotowe.get(klucz);
  if (!x) {
    x = POKOJE[p](ile);
    // Pamiętamy cztery ostatnie, resztę oddajemy karcie graficznej
    if (gotowe.size >= 4) { const [k, stare] = gotowe.entries().next().value!; zwolnij(stare.grupa); gotowe.delete(k); }
  }
  // Ostatnio używane na koniec, żeby nie oddać sali, na którą gracz właśnie patrzy
  gotowe.delete(klucz);
  gotowe.set(klucz, x);
  return x;
}
