/** Tłum postaci: każda część ciała to jedna siatka powielona dla wszystkich, więc 560 osób rysuje się kilkunastoma poleceniami. */
import { BoxGeometry, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, LatheGeometry, Matrix4, MeshLambertMaterial, OctahedronGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, Euler, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wyglad } from '../postac.tsx';
import { marynarka, twarz } from './tekstury.ts';

/** Miejsce na sali. `kat`: obrót wokół pionu, zero patrzy w stronę +z. */
export interface Miejsce { x: number; y: number; z: number; kat: number; siedzi: boolean }
export interface Figura { id: string; nazwa: string; partia: string; plec: 'k' | 'm'; wiek: number; /** Kolor ubrania. */ kolor: string; miejsce: Miejsce; rola: string; glosuje: boolean; teczka?: boolean; /** Trzyma mikrofon w uniesionej ręce. */ mikrofon?: boolean }
export type Znacznik = 'za' | 'przeciw' | 'wstrzymuje' | 'kandydat';

const BIODRA = { siedzi: 0.47, stoi: 0.9 };
const BARK = new Vector3(0.205, 0.49, 0);
/** Wysokość oczu nad podłogą. */
export const oczy = (m: Miejsce): number => m.y + (m.siedzi ? BIODRA.siedzi : BIODRA.stoi) + 0.76;

const lacz = (l: BufferGeometry[]): BufferGeometry => mergeGeometries(l.map((x) => (x.index ? x.toNonIndexed() : x)));
/** `prosto`: postać z trzy razy mniejszą liczbą trójkątów, dla telefonów i wolnych kart graficznych. */
function bryly(prosto: boolean): Record<Czesc, BufferGeometry> {
  const g = (n: number): number => (prosto ? Math.max(4, Math.round(n * 0.5)) : n);
  const kapsula = (r: number, dl: number): CapsuleGeometry => new CapsuleGeometry(r, dl, prosto ? 1 : 2, g(7));
  const tulow = new LatheGeometry([[0, -0.1], [0.19, -0.1], [0.185, 0.05], [0.195, 0.2], [0.225, 0.38], [0.215, 0.47], [0.15, 0.545], [0.07, 0.58], [0, 0.585]].map(([x, y]) => new Vector2(x, y)), g(12)).scale(1, 1, 0.6);
  const noga = (b: number): BufferGeometry[] => [kapsula(0.078, 0.36).rotateX(Math.PI / 2 - 0.05).translate(b * 0.1, -0.02, 0.23), kapsula(0.06, 0.34).translate(b * 0.1, -0.24, 0.45), new BoxGeometry(0.09, 0.07, 0.24).translate(b * 0.1, -0.435, 0.5)];
  const prosta = (b: number): BufferGeometry[] => [new CylinderGeometry(0.085, 0.06, 0.86, 7).translate(b * 0.095, -0.46, 0), new BoxGeometry(0.09, 0.06, 0.25).translate(b * 0.095, -0.87, 0.05)];
  const czapka = (): BufferGeometry => new SphereGeometry(0.119, g(14), g(7), 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.93, 1.1, 1.02).rotateX(-0.56).translate(0, 0.014, -0.006);
  // Nos i uszy biorą z tekstury czystą skórę, stąd stałe współrzędne
  const dodatki = (): BufferGeometry[] => [new SphereGeometry(0.0165, 7, 6).scale(0.85, 1.5, 1).translate(0, -0.014, 0.109), ...[-1, 1].map((b) => new SphereGeometry(0.024, 7, 6).scale(0.5, 1.15, 0.8).translate(b * 0.1, -0.004, -0.002))].map((x) => { const uv = x.attributes['uv']!; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.75, 0.5); return x; });
  return {
    tulow, nogiSiedzace: lacz([...noga(-1), ...noga(1)]), nogiStojace: lacz([...prosta(-1), ...prosta(1)]),
    // Ramię zwisa od barku w dół; zgięte ma przedramię oparte na pulpicie
    ramieProste: kapsula(0.052, 0.42).translate(0, -0.23, 0), dlonProsta: new SphereGeometry(0.05, 7, 6).scale(0.8, 1.25, 0.6).translate(0, -0.55, 0),
    ramieZgiete: lacz([kapsula(0.052, 0.2).translate(0, -0.12, 0), kapsula(0.047, 0.22).rotateX(Math.PI / 2 - 0.12).translate(0, -0.235, 0.12)]), dlonZgieta: new SphereGeometry(0.047, 7, 6).scale(0.85, 0.6, 1.2).translate(0, -0.215, 0.3),
    koszula: new CylinderGeometry(0.13, 0.012, 0.34, 9, 1, true, -0.62, 1.24).scale(0.62, 1, 0.42).rotateX(-0.12).translate(0, 0.4, 0.098),
    krawat: lacz([new BoxGeometry(0.045, 0.05, 0.02).translate(0, 0.545, 0.128), new CylinderGeometry(0.018, 0.034, 0.28, 4).scale(1, 1, 0.35).rotateX(-0.13).translate(0, 0.38, 0.151)]),
    glowa: lacz([new SphereGeometry(0.108, g(18), g(14)).scale(0.92, 1.17, 1), ...(prosto ? [] : dodatki())]), szyja: new CylinderGeometry(0.05, 0.058, 0.12, 8).translate(0, 0.6, 0),
    krotkie: czapka(), dlugie: lacz([czapka(), new SphereGeometry(0.115, g(12), g(9)).scale(1.12, 1.5, 0.72).translate(0, -0.07, -0.056)]), kok: lacz([czapka(), new SphereGeometry(0.052, 8, 6).translate(0, 0.085, -0.115)]),
    broda: new SphereGeometry(0.113, 10, 5, 0.1, Math.PI - 0.2, Math.PI * 0.66, Math.PI * 0.28).scale(0.93, 1.17, 1.02),
    okulary: lacz([...[-1, 1].map((b) => new TorusGeometry(0.024, 0.0035, 4, 12).translate(b * 0.035, 0.004, 0.108)), new BoxGeometry(0.02, 0.004, 0.004).translate(0, 0.006, 0.109)]),
    teczka: new BoxGeometry(0.23, 0.31, 0.022),
    za: new SphereGeometry(0.085, 12, 9), przeciw: new BoxGeometry(0.15, 0.15, 0.15), wstrzymuje: new TorusGeometry(0.07, 0.022, 6, 14), kandydat: new OctahedronGeometry(0.1),
  };
}
type Czesc = 'tulow' | 'nogiSiedzace' | 'nogiStojace' | 'ramieProste' | 'ramieZgiete' | 'dlonProsta' | 'dlonZgieta' | 'koszula' | 'krawat' | 'glowa' | 'szyja' | 'krotkie' | 'dlugie' | 'kok' | 'broda' | 'okulary' | 'teczka' | Znacznik;
const wzory: Partial<Record<'pelne' | 'proste', Record<Czesc, BufferGeometry>>> = {};
/** Drobiazgi, których z kilku metrów nie widać. */
const DROBIAZGI = /^(koszula|krawat|okulary|dlonProsta|dlonZgieta|szyja)$/;
let materialy: { zwykly: Material; twarz: Material; marynarka: Material; swieci: Material } | undefined;

const ZERO = new Matrix4().makeScale(0, 0, 0);
const [m, m2, q, poz, skala, e] = [new Matrix4(), new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Euler()];
const lokalna = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => m2.compose(poz.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), skala.set(1, 1, 1));

interface Stan { miejsce: Miejsce; baza: Matrix4; skala: number; reka: number; gest: number; /** Oklaski: faza ruchu dłoni albo -1. */ klaszcze: number; ukryta: boolean; teczka: boolean; glowa: number; znak: Znacznik | null }

export class Tlum {
  readonly grupa = new Group();
  readonly figury: readonly Figura[];
  readonly stany: Stan[];
  private readonly cz = {} as Record<Czesc, InstancedMesh>;
  private readonly numery: Map<string, number>;
  /** Skąd patrzymy. Znaki głosów tuż przed oczami są mniejsze, żeby nie zasłaniały sali. */
  private oko: readonly [number, number] = [0, 99];
  private readonly prosto: boolean;
  constructor(figury: readonly Figura[], prosto = false) {
    this.prosto = prosto;
    this.figury = figury;
    this.numery = new Map(figury.map((f, i) => [f.id, i]));
    const w3 = (wzory[prosto ? 'proste' : 'pelne'] ??= bryly(prosto));
    materialy ??= { zwykly: new MeshLambertMaterial(), twarz: new MeshLambertMaterial({ map: twarz() }), marynarka: new MeshLambertMaterial({ map: marynarka() }), swieci: new MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.25 }) };
    const n = Math.max(1, figury.length);
    for (const k of Object.keys(w3) as Czesc[]) {
      const ile = /ramie|dlon/.test(k) ? 2 * n : n;
      const x = new InstancedMesh(w3[k], k === 'glowa' ? materialy.twarz : k === 'tulow' ? materialy.marynarka : /^(za|przeciw|wstrzymuje|kandydat)$/.test(k) ? materialy.swieci : materialy.zwykly, ile);
      x.instanceMatrix.setUsage(DynamicDrawUsage);
      x.frustumCulled = false;
      x.visible = false;
      x.castShadow = k === 'tulow' || k === 'glowa' || k === 'nogiStojace';
      for (let i = 0; i < ile; i++) x.setMatrixAt(i, ZERO);
      this.cz[k] = x;
      this.grupa.add(x);
    }
    const c = new Color();
    this.stany = figury.map((f, i) => {
      const w = wyglad(f);
      const barwa = (k: Czesc, kolor: string, jasnosc = 1, j = i): void => { this.cz[k].setColorAt(j, c.set(kolor).multiplyScalar(jasnosc)); };
      // Lekkie różnice odcienia, żeby klub nie zlał się w jedną plamę
      const odcien = 0.86 + ((w.h >>> 14) % 9) * 0.03;
      barwa('tulow', f.kolor, odcien); for (const k of ['nogiSiedzace', 'nogiStojace'] as const) barwa(k, ['#23262f', '#2b2a2e', '#1f2836'][w.h % 3]!);
      for (const b of [0, 1]) { barwa('ramieProste', f.kolor, odcien, 2 * i + b); barwa('ramieZgiete', f.kolor, odcien, 2 * i + b); barwa('dlonProsta', w.skora, 1, 2 * i + b); barwa('dlonZgieta', w.skora, 1, 2 * i + b); }
      barwa('koszula', f.plec === 'k' ? ['#fbf7ef', '#f0dfe0', '#e6ecf5'][w.h % 3]! : '#fdfdfd'); barwa('krawat', ['#2a2f45', '#6d1f2b', '#26333d', '#3d3d42'][(w.h >>> 6) % 4]!);
      barwa('glowa', w.skora); barwa('szyja', w.skora, 0.93); for (const k of ['krotkie', 'dlugie', 'kok', 'broda'] as const) barwa(k, w.wlosy); barwa('okulary', '#26262a'); barwa('teczka', '#c4122f');
      barwa('za', '#2fbf5c'); barwa('przeciw', '#e5383b'); barwa('wstrzymuje', '#f2c14e'); barwa('kandydat', '#ffffff');
      return { miejsce: f.miejsce, baza: new Matrix4(), skala: (f.plec === 'k' ? 0.94 : 1) * (0.97 + ((w.h >>> 16) % 7) * 0.01), reka: 0, gest: f.mikrofon ? 0.35 : 0, klaszcze: -1, ukryta: false, teczka: !!f.teczka, glowa: 0, znak: null };
    });
    this.stany.forEach((_, i) => this.ustaw(i));
    this.gotowe();
  }
  numer(id: string | null | undefined): number { return id ? this.numery.get(id) ?? -1 : -1; }
  gotowe(): void { for (const x of Object.values(this.cz)) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; } }
  kolorZnaku(i: number, kolor: string): void { this.cz.kandydat.setColorAt(i, new Color(kolor)); }
  private daj(k: Czesc, j: number, s: Stan, lok: Matrix4 | null): void {
    // Części, której nikt w tym tłumie nie używa, karta graficzna w ogóle nie liczy
    if (lok && !s.ukryta && !(this.prosto && DROBIAZGI.test(k))) this.cz[k].visible = true;
    this.cz[k].setMatrixAt(j, lok && !s.ukryta ? m.multiplyMatrices(s.baza, lok) : ZERO);
  }
  /** Przelicza całą postać po zmianie miejsca albo widoczności. */
  ustaw(i: number): void {
    const [f, s] = [this.figury[i]!, this.stany[i]!];
    const { x, y, z, kat, siedzi } = s.miejsce;
    s.baza.compose(poz.set(x, y + (siedzi ? BIODRA.siedzi : BIODRA.stoi * s.skala), z), q.setFromEuler(e.set(0, kat, 0)), skala.setScalar(s.skala));
    const w = wyglad(f);
    this.daj('tulow', i, s, lokalna(0, 0, 0)); this.daj('szyja', i, s, lokalna(0, 0, 0)); this.daj('koszula', i, s, lokalna(0, 0, 0));
    this.daj('krawat', i, s, f.plec === 'm' ? lokalna(0, 0, 0) : null);
    this.daj('nogiSiedzace', i, s, siedzi ? lokalna(0, 0, 0) : null); this.daj('nogiStojace', i, s, siedzi ? null : lokalna(0, 0, 0));
    this.ustawGlowe(i);
    for (const [k, jest] of [['krotkie', f.plec === 'm' && !w.lysy], ['dlugie', f.plec === 'k' && w.fryzura !== 2], ['kok', f.plec === 'k' && w.fryzura === 2], ['broda', w.broda], ['okulary', w.okulary]] as const) if (!jest) this.daj(k, i, s, null);
    this.ustawRece(i); this.ustawZnak(i);
  }
  ustawGlowe(i: number): void {
    const [f, s] = [this.figury[i]!, this.stany[i]!];
    const w = wyglad(f);
    const g = lokalna(0, 0.755, 0.012, 0, s.glowa, 0).clone();
    this.daj('glowa', i, s, g);
    if (f.plec === 'k') this.daj(w.fryzura === 2 ? 'kok' : 'dlugie', i, s, g); else if (!w.lysy) this.daj('krotkie', i, s, g);
    if (w.broda) this.daj('broda', i, s, g);
    if (w.okulary) this.daj('okulary', i, s, g);
  }
  ustawRece(i: number): void {
    const s = this.stany[i]!;
    for (const b of [0, 1]) {
      const strona = b ? -1 : 1; // bark 1 to prawa ręka postaci zwróconej ku +z
      const j = 2 * i + b;
      const prawa = b === 1;
      const klaszcze = s.klaszcze >= 0;
      const w = prawa ? Math.max(s.reka, s.gest) : 0;
      // Uniesiona ręka jest zawsze zgięta w łokciu, z dłonią do góry: przy głosowaniu, ślubowaniu i w gestach mówcy
      const wGorze = w >= 0.02;
      const zgieta = klaszcze || wGorze || s.miejsce.siedzi || s.teczka;
      const roz = klaszcze ? 0.5 + 0.22 * Math.sin(s.klaszcze) : 0;
      const lok = zgieta ? lokalna(strona * BARK.x, BARK.y - 0.02 + 0.03 * w, 0.01, klaszcze ? -0.45 : -1.6 * w, klaszcze ? -strona * roz : strona * 0.25 * w, 0) : lokalna(strona * BARK.x, BARK.y, 0, -0.05, 0, strona * 0.09);
      this.daj('ramieZgiete', j, s, zgieta ? lok : null); this.daj('dlonZgieta', j, s, zgieta ? lok : null);
      this.daj('ramieProste', j, s, zgieta ? null : lok); this.daj('dlonProsta', j, s, zgieta ? null : lok);
    }
    this.daj('teczka', i, s, s.teczka && s.klaszcze < 0 ? lokalna(-0.02, 0.24, 0.31, -0.25, 0, 0.04) : null);
  }
  ustawZnak(i: number): void {
    const s = this.stany[i]!;
    const d = Math.min(1, Math.max(0.3, Math.hypot(s.miejsce.x - this.oko[0], s.miejsce.z - this.oko[1]) / 5));
    for (const k of ['za', 'przeciw', 'wstrzymuje', 'kandydat'] as const) this.daj(k, i, s, s.znak === k ? lokalna(0, 1.02 + 0.08 * d, 0).scale(skala.setScalar(d)) : null);
  }
  patrzyZ(x: number, z: number): void { this.oko = [x, z]; this.stany.forEach((s, i) => { if (s.znak) this.ustawZnak(i); }); this.gotowe(); }
  usun(): void { for (const x of Object.values(this.cz)) x.dispose(); }
}
