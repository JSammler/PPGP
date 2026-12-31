/** Budynki do chodzenia: gmach Sejmu z kuluarami i gabinetami, plac przed nim, kancelaria premiera i ministerstwo. Wymiary w metrach. */
import { CanvasTexture, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, type Group, type Material } from 'three';
import { naKolorze } from '../czesci.tsx';
import type { Miejsce } from './ludzie.ts';
import { drewno, elewacja, etykieta, godlo, kamien, medalion, okno, pejzaz, regal, szachownica, szyld, wykladzina } from './tekstury.ts';
import { prostokat, teren, type Prostokat, type Punkt, type Teren } from './teren.ts';
import { Budowa, flagi, fotele, jasny, mat, obraz, pierscien, polysk, swiatlo } from './wnetrza.ts';

/** Miejsce, w którym da się coś zrobić. `stan`: gdzie staje gracz, który przenosi się tu z planu budynku. */
export interface Cel { id: string; nazwa: string; akcja: string; x: number; z: number; zasieg: number; stan: Punkt }
export type Trasa = readonly (readonly [number, number])[];
export interface Strefa {
  grupa: Group; teren: Teren; wejscie: Punkt; cele: Cel[]; /** Gdzie stoją i siedzą ludzie, według pokoju. */ miejsca: Record<string, Miejsce[]>; trasy: Trasa[]; tlo: number;
  /** Podpisy na planie. */ napisy: { x: number; z: number; tekst: string }[];
}
export interface PokojKlubu { id: string; skrot: string; nazwa: string; kolor: string }

const PI = Math.PI;
const pow = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
interface Drzwi { gdzie: number; szer?: number; wys?: number; /** Zamknięte prowadzą do innej części budynku, a otwarte do pokoju. */ zamkniete?: boolean; od?: number }

/** Budowa z kolizjami: każda ściana i każdy mebel zostawia ślad na planie. */
class Dom extends Budowa {
  readonly plan: Prostokat[] = [];
  readonly siedzenia: Record<'skora' | 'goscie' | 'stol', Miejsce[]> = { skora: [], goscie: [], stol: [] };
  readonly cele: Cel[] = [];
  readonly miejsca: Record<string, Miejsce[]> = {};
  readonly napisy: Strefa['napisy'] = [];
  readonly drewno = polysk({ map: drewno('#6b3f26') });
  readonly jasneDrewno = polysk({ map: drewno('#a9774a', 12) });
  readonly zloto = mat({ color: 0xc9a24a, emissive: 0x2a1d04 }, true);
  readonly bialy = mat({ color: 0xf5f2ea });
  /** Sufit świeci odbitym światłem, inaczej byłby ciemniejszy od ścian. */
  readonly biel = mat({ color: 0xf5f2ea, emissive: 0x3a3730 });
  readonly czarny = mat({ color: 0x1b1c1f }, true);
  readonly papier = mat({ color: 0xf6f4ee });
  readonly zielen = mat({ color: 0x3f7a45 }, true);
  readonly lampa = jasny(0xfffbee);
  readonly szyba = jasny(0xffffff, okno());
  private readonly ksiazki = obraz(regal());
  private readonly obrazy = [1, 2, 3].map((i) => obraz(pejzaz(i)));
  private readonly herb = obraz(godlo('#c8142e', '#d9a93a'), true);
  private readonly ekran = jasny(0x1f3b57);

  zderz(x: number, z: number, w: number, d: number, sciana = false): this { this.plan.push(prostokat(x, z, w, d, sciana)); return this; }
  mebel(m: Material, x: number, y: number, z: number, w: number, h: number, d: number): this { return this.blok(m, x, y, z, w, h, d).zderz(x, z, w, d); }
  /** Prosta ściana wzdłuż osi x albo z, z otworami drzwiowymi, listwą i boazerią. */
  sciana(os: 'x' | 'z', stala: number, od: number, doo: number, h: number, m: Material, drzwi: readonly Drzwi[] = [], boazeria: Material | null = this.jasneDrewno, y0 = 0): this {
    const klocek = (mm: Material, a: number, b: number, y: number, wys: number, gr: number): void => { if (b - a < 0.005) return; const s = (a + b) / 2; if (os === 'x') this.blok(mm, s, y, stala, b - a, wys, gr); else this.blok(mm, stala, y, s, gr, wys, b - a); };
    const slad = (a: number, b: number): void => { if (b - a < 0.005) return; const s = (a + b) / 2; if (os === 'x') this.zderz(s, stala, b - a, 0.2, true); else this.zderz(stala, s, 0.2, b - a, true); };
    const odcinek = (a: number, b: number): void => { klocek(m, a, b, y0, h - y0, 0.2); if (boazeria) klocek(boazeria, a, b, y0, 0.95, 0.25); klocek(this.bialy, a, b, h - 0.16, 0.12, 0.28); slad(a, b); };
    let p = od;
    for (const d of [...drzwi].sort((a, b) => a.gdzie - b.gdzie)) {
      const [szer, wys, prog] = [d.szer ?? 1.4, d.wys ?? 2.45, d.od ?? y0];
      const [a, b] = [d.gdzie - szer / 2, d.gdzie + szer / 2];
      odcinek(p, a);
      klocek(m, a, b, prog + wys, h - prog - wys, 0.2);
      if (prog > y0) klocek(m, a, b, y0, prog - y0, 0.2);
      klocek(this.drewno, a - 0.1, a + 0.02, prog, wys + 0.1, 0.32); klocek(this.drewno, b - 0.02, b + 0.1, prog, wys + 0.1, 0.32); klocek(this.drewno, a - 0.1, b + 0.1, prog + wys, 0.14, 0.34);
      if (d.zamkniete) {
        slad(a, b);
        const n = szer > 1.6 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const [q, w] = [a + (i * szer) / n, szer / n];
          klocek(this.drewno, q + 0.02, q + w - 0.02, prog, wys, 0.1);
          // Płyciny skrzydła i klamka
          for (const [y, hh] of [[0.2, wys * 0.36], [wys * 0.5, wys * 0.4]] as const) klocek(this.jasneDrewno, q + 0.16, q + w - 0.16, prog + y, hh, 0.13);
          const g = n === 2 ? (i ? q + 0.12 : q + w - 0.12) : q + w - 0.14;
          klocek(this.zloto, g - 0.025, g + 0.025, prog + 0.95, 0.24, 0.2);
        }
      }
      p = b;
    }
    odcinek(p, doo);
    return this;
  }
  podloga(m: Material, x0: number, z0: number, x1: number, z1: number, y = 0): this { return this.blok(m, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2, x1 - x0, 0.05, z1 - z0); }
  sufit(x0: number, z0: number, x1: number, z1: number, h: number): this { return this.blok(this.biel, (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0, 0.06, z1 - z0); }
  /** Płaski obraz na ścianie. `kat`: w którą stronę patrzy. */
  naScianie(m: Material, x: number, y: number, z: number, w: number, h: number, kat: number): this { return this.dodaj(m, new PlaneGeometry(w, h).rotateY(kat).translate(x, y, z)); }
  obrazek(i: number, x: number, y: number, z: number, kat: number, w = 1.5): this {
    const [n, m] = [Math.abs(Math.sin(kat)) > 0.5, w * 0.68];
    return this.blok(this.zloto, x, y - m / 2 - 0.07, z, n ? 0.05 : w + 0.14, m + 0.14, n ? w + 0.14 : 0.05).naScianie(this.obrazy[i % 3]!, x + Math.sin(kat) * 0.035, y, z + Math.cos(kat) * 0.035, w, m, kat);
  }
  tabliczka(tekst: string, kolor: string, x: number, y: number, z: number, kat: number, w = 1.5): this {
    const t = new CanvasTexture(etykieta(tekst, kolor, naKolorze(kolor)));
    t.colorSpace = SRGBColorSpace;
    return this.naScianie(obraz(t, true), x, y, z, w, w / 4, kat);
  }
  godloNa(x: number, y: number, z: number, kat: number, w = 0.7): this { return this.naScianie(this.herb, x, y, z, w, w * 1.17, kat); }
  kwiat(x: number, z: number, h = 1.5): this {
    this.walec(this.bialy, x, 0, z, 0.2, 0.42, 0.26, 12).zderz(x, z, 0.5, 0.5);
    for (let i = 0; i < 9; i++) { const a = i * 2.4; this.dodaj(this.zielen, new ConeGeometry(0.11, h * (0.55 + (i % 3) * 0.16), 5).translate(0, h * 0.36, 0).rotateZ(0.22 + (i % 4) * 0.12).rotateY(a).translate(x, 0.42, z)); }
    return this;
  }
  kolumna(m: Material, x: number, z: number, h: number, r = 0.42): this { return this.blok(this.bialy, x, 0, z, r * 2.5, 0.22, r * 2.5).walec(m, x, 0.22, z, r, h - 0.6, r * 0.88, 24).walec(this.bialy, x, h - 0.38, z, r * 0.9, 0.2, r * 1.2, 20).blok(this.bialy, x, h - 0.18, z, r * 2.6, 0.18, r * 2.6).zderz(x, z, r * 2.3, r * 2.3, true); }
  regalNa(x: number, z: number, kat: number, w = 2.2): this {
    const bok = Math.abs(Math.sin(kat)) > 0.5;
    this.mebel(this.drewno, x, 0, z, bok ? 0.38 : w, 2.35, bok ? w : 0.38);
    return this.naScianie(this.ksiazki, x + Math.sin(kat) * 0.2, 1.2, z + Math.cos(kat) * 0.2, w - 0.12, 2.16, kat);
  }
  siedzenie(rodzaj: 'skora' | 'goscie' | 'stol', x: number, z: number, kat: number): Miejsce { const m = { x, y: 0, z, kat, siedzi: true }; this.siedzenia[rodzaj].push(m); this.zderz(x, z, 0.5, 0.5); return m; }
  kanapa(m: Material, x: number, z: number, kat: number, w = 2): this {
    const bok = Math.abs(Math.sin(kat)) > 0.5;
    const [sx, sz] = [Math.sin(kat), Math.cos(kat)];
    this.blok(m, x, 0.12, z, bok ? 0.85 : w, 0.32, bok ? w : 0.85).blok(m, x - sx * 0.34, 0.12, z - sz * 0.34, bok ? 0.2 : w, 0.75, bok ? w : 0.2).zderz(x, z, bok ? 0.9 : w, bok ? w : 0.9);
    for (const s of [-1, 1]) this.blok(m, x + (bok ? 0 : s * (w / 2 - 0.09)), 0.12, z + (bok ? s * (w / 2 - 0.09) : 0), bok ? 0.85 : 0.18, 0.52, bok ? 0.18 : 0.85);
    return this;
  }
  /** Biurko z fotelem gospodarza i dwoma krzesłami dla gości. `ku`: +1, gdy gospodarz patrzy w stronę +z. */
  biurko(x: number, z: number, ku: 1 | -1, w = 2.2): { za: Miejsce; goscie: Miejsce[] } {
    const kat = ku > 0 ? 0 : PI;
    this.blok(this.drewno, x, 0.72, z, w, 0.07, 1).blok(this.drewno, x, 0, z + ku * 0.38, w - 0.2, 0.72, 0.06).zderz(x, z, w, 1);
    for (const s of [-1, 1]) this.blok(this.drewno, x + s * (w / 2 - 0.3), 0, z, 0.5, 0.72, 0.85);
    this.blok(this.czarny, x + 0.62, 0.79, z - ku * 0.05, 0.62, 0.42, 0.04).naScianie(this.ekran, x + 0.62, 1, z - ku * 0.075, 0.56, 0.35, ku > 0 ? PI : 0).blok(this.czarny, x + 0.62, 0.79, z, 0.2, 0.03, 0.16);
    this.blok(this.papier, x - 0.1, 0.79, z - ku * 0.1, 0.24, 0.015, 0.32).blok(this.papier, x - 0.45, 0.79, z + ku * 0.12, 0.24, 0.05, 0.32);
    this.walec(this.zloto, x - w / 2 + 0.22, 0.79, z, 0.08, 0.025).walec(this.zloto, x - w / 2 + 0.22, 0.8, z, 0.012, 0.34, 0.012, 6).dodaj(mat({ color: 0x2e6a4c, emissive: 0x0c2417 }, true), new CylinderGeometry(0.06, 0.15, 0.13, 14, 1, true).translate(x - w / 2 + 0.22, 1.16, z));
    return { za: this.siedzenie('skora', x, z - ku * 0.95, kat), goscie: [-0.6, 0.6].map((s) => this.siedzenie('goscie', x + s, z + ku * 1.15, kat + PI)) };
  }
  /** Stół narad z krzesłami dookoła. Zwraca miejsca: pierwsze na czele stołu. */
  stol(x: number, z: number, w: number, d: number, wzdluz: 'x' | 'z', osob: number, rodzaj: 'stol' | 'skora' = 'stol'): Miejsce[] {
    this.blok(this.jasneDrewno, x, 0.71, z, w, 0.06, d).blok(this.drewno, x, 0, z, w * 0.55, 0.71, d * 0.4).zderz(x, z, w, d);
    const [dl, kr] = wzdluz === 'x' ? [w, d] : [d, w];
    const naStrone = Math.floor((osob - 1) / 2);
    const m = [wzdluz === 'x' ? this.siedzenie(rodzaj, x - dl / 2 - 0.42, z, PI / 2) : this.siedzenie(rodzaj, x, z - dl / 2 - 0.42, 0)];
    for (let i = 0; i < naStrone; i++) for (const s of [-1, 1]) { const q = -dl / 2 + ((i + 0.5) * dl) / naStrone; m.push(wzdluz === 'x' ? this.siedzenie(rodzaj, x + q, z + s * (kr / 2 + 0.38), s > 0 ? PI : 0) : this.siedzenie(rodzaj, x + s * (kr / 2 + 0.38), z + q, s > 0 ? -PI / 2 : PI / 2)); }
    for (const p of m) this.blok(this.papier, p.x + Math.sin(p.kat) * 0.62, 0.775, p.z + Math.cos(p.kat) * 0.62, 0.24, 0.012, 0.24);
    return m;
  }
  cel(id: string, nazwa: string, akcja: string, x: number, z: number, stan: Punkt, zasieg = 1.9): this { this.cele.push({ id, nazwa, akcja, x, z, stan, zasieg }); return this; }
  skoncz(o: { wejscie: Punkt; gdzie: (x: number, z: number) => boolean; y?: (x: number, z: number) => number; trasy: Trasa[]; tlo?: number; slonce?: readonly [number, number, number]; zasieg: number; sila?: number; niebo?: number; ziemia?: number }): Strefa {
    const g = this.gotowe();
    if (this.siedzenia.skora.length) fotele(g, this.siedzenia.skora, 0x3a211a, 0x2a2522, true);
    if (this.siedzenia.goscie.length) fotele(g, this.siedzenia.goscie, 0x7a2430, 0x4a3322, false);
    if (this.siedzenia.stol.length) fotele(g, this.siedzenia.stol, 0x3b4658, 0x8a8d92, true);
    swiatlo(g, o.slonce ?? [6, 18, 7], o.zasieg, o.sila ?? 0.95, o.niebo ?? 2, o.ziemia ?? 0xb8a890);
    return { grupa: g, teren: teren(this.plan, o.gdzie, o.y), wejscie: o.wejscie, cele: this.cele, miejsca: this.miejsca, trasy: o.trasy, tlo: o.tlo ?? 0x1c1a17, napisy: this.napisy };
  }
}

// ---------- Gmach Sejmu i Senatu ----------

export interface DaneGmachu { kluby: readonly PokojKlubu[]; moje: PokojKlubu; mojeBiuro: string; marszalkowie: readonly [string, string] }
const WYS = 4.1;
const GLEBIA = 6.6;
/** Hol wejściowy, kuluary i pokoje po obu stronach. Korytarz jest tym dłuższy, im więcej klubów i kół w izbach. */
export function gmach(d: DaneGmachu): Strefa {
  const b = new Dom();
  const [sciana, kamienna, posadzka, chodnik, parkiet, granat, zielonyDywan] = [mat({ color: 0xefe8d8 }), mat({ map: kamien('#d8c8ab', [1.6, 1.2], 9, true) }), mat({ map: szachownica() }), mat({ map: wykladzina('#8f2230') }), mat({ map: drewno('#9a6b43', 21) }), mat({ map: wykladzina('#35506f') }), mat({ map: wykladzina('#44684f') })];
  const trzon = mat({ map: kamien('#c9b594', [0.8, 2.4], 31, true) });
  // Kolejki miejsc: północ i południe, w prawo i w lewo od środka. Pokój staje tam, gdzie korytarz jest najkrótszy
  const koniec = [5.2, 5.2, 10.2, 10.2];
  const drzwi: Record<'pn' | 'pd', Drzwi[]> = { pn: [], pd: [] };
  interface Pokoj { x0: number; x1: number; s: -1 | 1; zw: number; x: number; kat: number; z: (gl: number) => number; wejscie: number }
  const pokoj = (w: number, k = koniec.indexOf(Math.min(...koniec))): Pokoj => {
    const strona = k % 2 ? -1 : 1;
    const [s, zw] = k < 2 ? [-1 as const, -5] : [1 as const, 0];
    const [a, c] = [strona * koniec[k]!, strona * (koniec[k]! + w)];
    koniec[k] = koniec[k]! + w;
    const [x0, x1] = [Math.min(a, c), Math.max(a, c)];
    const x = (x0 + x1) / 2;
    const wejscie = x0 + 1.25;
    drzwi[s < 0 ? 'pn' : 'pd'].push({ gdzie: wejscie });
    return { x0, x1, s, zw, x, wejscie, kat: s < 0 ? 0 : PI, z: (gl) => zw + s * gl };
  };
  const wnetrze = (p: Pokoj, podl: Material, dywan: Material, herb = NaN): void => {
    const [z0, z1] = [Math.min(p.zw, p.z(GLEBIA)), Math.max(p.zw, p.z(GLEBIA))];
    b.podloga(podl, p.x0, z0, p.x1, z1).blok(dywan, p.x + 0.4, 0, p.z(3.7), p.x1 - p.x0 - 2.4, 0.015, 3.8).sufit(p.x0, z0, p.x1, z1, 3.4).blok(b.lampa, p.x, 3.34, p.z(3.4), 1.9, 0.05, 0.9);
    for (const x of [p.x0, p.x1]) b.sciana('z', x, z0, z1, 3.4, sciana);
    const tyl = p.z(GLEBIA);
    b.sciana('x', tyl, p.x0, p.x1, 3.4, sciana);
    const n = Math.max(2, Math.floor((p.x1 - p.x0) / 2.6));
    for (let i = 0; i < n; i++) if (!(Math.abs(p.x0 + ((i + 0.5) * (p.x1 - p.x0)) / n - herb) < 1.15)) b.blok(b.bialy, p.x0 + ((i + 0.5) * (p.x1 - p.x0)) / n, 0.98, tyl - p.s * 0.13, 1.5, 0.08, 0.2).naScianie(b.szyba, p.x0 + ((i + 0.5) * (p.x1 - p.x0)) / n, 2.05, tyl - p.s * 0.125, 1.35, 2, p.kat);
  };
  const tabliczkaPokoju = (p: Pokoj, tekst: string, kolor: string, napis = tekst): void => { b.tabliczka(tekst, kolor, p.wejscie + 1.75, 1.95, p.zw - p.s * 0.14, p.kat, 1.7); b.napisy.push({ x: p.x, z: p.z(p.s < 0 ? 4.6 : 5.6), tekst: napis }); };
  /** Z planu gracz staje w pokoju, przodem do gospodarza. */
  const stan = (p: Pokoj, x: number, gl: number): Punkt => ({ x, z: p.z(gl), kat: p.kat + PI });

  // Gabinet z biurkiem: marszałkowie i lider partii
  const gabinet = (p: Pokoj, id: string, nazwa: string, akcja: string, tekst: string, kolor: string, podl: Material, dywan: Material, herb: boolean): void => {
    wnetrze(p, podl, dywan, herb ? p.x + 0.7 : NaN); tabliczkaPokoju(p, tekst, kolor, herb ? 'Marszałek' : d.moje.skrot);
    const { za, goscie } = b.biurko(p.x + 0.7, p.z(4.5), p.s < 0 ? 1 : -1, 2.4);
    b.regalNa(p.x1 - 0.32, p.z(2.3), -PI / 2, 2.6).kwiat(p.x1 - 0.5, p.z(GLEBIA - 0.6)).kwiat(p.x0 + 0.5, p.z(GLEBIA - 0.6)).kanapa(mat({ color: 0x5b3326 }, true), p.x0 + 0.65, p.z(4.1), PI / 2, 2.2).obrazek(p.x0 > 0 ? 1 : 2, p.x0 + 0.15, 2, p.z(4.1), PI / 2);
    b.mebel(b.jasneDrewno, p.x0 + 1.75, 0, p.z(4.1), 0.6, 0.42, 1.1);
    if (herb) { b.godloNa(p.x + 0.7, 2.75, p.z(GLEBIA) - p.s * 0.2, p.kat); flagi(b, [[p.x - 0.9, 0, p.z(GLEBIA - 0.55), false], [p.x + 2.3, 0, p.z(GLEBIA - 0.55), true]], 2.3); }
    b.miejsca[id] = [za, ...goscie, { x: p.x - 1.4, y: 0, z: p.z(2.6), kat: p.kat + 0.5, siedzi: false }];
    b.cel(id, nazwa, akcja, p.x + 0.7, p.z(3.3), stan(p, p.x + 0.7, 1.5), 2.3);
  };
  const m0 = pokoj(9.2, 0);
  gabinet(m0, 'marszalek0', 'Gabinet marszałka Sejmu', 'Porządek obrad i rozmowa', d.marszalkowie[0], '#7a1f2b', parkiet, chodnik, true);
  const moj = pokoj(8.6, 1);
  gabinet(moj, 'biurko', d.mojeBiuro, 'Usiądź do dokumentów', d.mojeBiuro, d.moje.kolor, parkiet, granat, false);
  b.naScianie(obraz(szyld(d.moje.skrot, d.moje.nazwa, d.moje.kolor, naKolorze(d.moje.kolor))), moj.x1 - 0.14, 1.95, moj.z(5), -PI / 2, 1.5, 1.5);
  gabinet(pokoj(8, 2), 'marszalek1', 'Gabinet marszałka Senatu', 'Porządek obrad i rozmowa', d.marszalkowie[1], '#2c3d72', parkiet, granat, true);

  // Pokoje klubów i kół: stół narad, szyld, regał
  for (const k of d.kluby) {
    const p = pokoj(6.8);
    wnetrze(p, parkiet, zielonyDywan); tabliczkaPokoju(p, k.skrot, k.kolor);
    b.miejsca[`klub/${k.id}`] = b.stol(p.x + 0.55, p.z(3.8), 1.35, 2.7, 'z', 7);
    b.naScianie(obraz(szyld(k.skrot, k.nazwa, k.kolor, naKolorze(k.kolor))), p.x1 - 0.14, 1.95, p.z(3.8), -PI / 2, 1.5, 1.5).regalNa(p.x0 + 0.32, p.z(4.4), PI / 2, 2).kwiat(p.x1 - 0.5, p.z(GLEBIA - 0.6)).mebel(b.drewno, p.x1 - 0.45, 0, p.z(0.75), 0.6, 0.85, 0.9).walec(b.czarny, p.x1 - 0.45, 0.85, p.z(0.65), 0.12, 0.34, 0.1, 12);
    b.cel(`klub/${k.id}`, k.nazwa, 'Porozmawiaj z klubem', p.x + 0.55, p.z(2), stan(p, p.x + 0.3, 0.9), 2);
  }

  const [P, L] = [Math.max(koniec[0]!, koniec[2]!) + 1.6, -Math.max(koniec[1]!, koniec[3]!) - 1.6];
  // Kuluary: ściany z drzwiami, czerwony chodnik, kinkiety i obrazy
  b.podloga(posadzka, L, -5, P, 0).blok(chodnik, (L + P) / 2, 0, -2.5, P - L - 1.2, 0.012, 2.2).sufit(L, -5, P, 0, WYS);
  b.sciana('x', -5, L, P, WYS, sciana, [...drzwi.pn, { gdzie: 0, szer: 2.9, wys: 3, zamkniete: true }]);
  b.sciana('x', 0, L, -10, WYS, sciana, drzwi.pd.filter((x) => x.gdzie < 0)).sciana('x', 0, 10, P, WYS, sciana, drzwi.pd.filter((x) => x.gdzie > 0));
  b.sciana('z', P, -5, 0, WYS, sciana, [{ gdzie: -2.5, szer: 2.2, wys: 2.8, zamkniete: true }]).sciana('z', L, -5, 0, WYS, sciana, [{ gdzie: -2.5, szer: 2.2, wys: 2.8, zamkniete: true }]);
  b.tabliczka('SENAT', '#2c3d72', P - 0.15, 3.3, -2.5, -PI / 2, 2.2).tabliczka('SALE KOMISJI', '#4a5a49', L + 0.15, 3.3, -2.5, PI / 2, 2.4);
  for (let x = L + 3; x < P - 2; x += 4.6) b.blok(b.lampa, x, WYS - 0.07, -2.5, 1.3, 0.06, 0.5);
  const wolna = (x: number, l: readonly Drzwi[]): boolean => l.every((q) => Math.abs(q.gdzie - x) > 1.8 && Math.abs(q.gdzie + 1.75 - x) > 1.8);
  let nr = 0;
  for (let x = L + 2; x < P - 1.5; x += 3.1) { if (Math.abs(x) > 4.6 && wolna(x, drzwi.pn)) b.obrazek(nr++, x, 2, -4.86, 0, 1.3); if (Math.abs(x) > 11.4 && wolna(x, drzwi.pd)) b.obrazek(nr++, x, 2, -0.14, PI, 1.3); }
  // Portal sali posiedzeń
  for (const s of [-1, 1]) b.kolumna(trzon, s * 2.15, -4.5, WYS, 0.28);
  b.blok(kamienna, 0, 3.15, -4.75, 4, 0.5, 0.35).tabliczka('SALA POSIEDZEŃ', '#7a1f2b', 0, 3.4, -4.56, 0, 1.9).kwiat(-3.4, -4.5, 1.8).kwiat(3.4, -4.5, 1.8);

  // Hol: dwa rzędy kolumn, schody na galerię, bufet i wejście z ulicy
  const [H, ZH] = [6.2, 16];
  b.podloga(posadzka, -10, 0, 10, ZH).dodaj(mat({ map: medalion(), transparent: true }), new CircleGeometry(2.3, 48).rotateX(-PI / 2).translate(0, 0.012, 7)).blok(chodnik, 0, 0, 1.9, 2.4, 0.012, 3.8).sufit(-10, 0, 10, ZH, H);
  b.sciana('z', -10, 0, ZH, H, kamienna, [{ gdzie: 11.2, szer: 1.6, wys: 2.5, od: 2.1, zamkniete: true }], null).sciana('z', 10, 0, ZH, H, kamienna, [], null).sciana('x', ZH, -10, 10, H, kamienna, [{ gdzie: 0, szer: 3.2, wys: 3, zamkniete: true }], null);
  b.blok(kamienna, 0, WYS, 0, 20.2, H - WYS, 0.3);
  for (const s of [-1, 1]) {
    for (const z of [2.6, 6.4, 10.2, 14]) b.kolumna(trzon, s * 5.2, z, H, 0.44);
    b.kolumna(trzon, s * 9.4, 0.1, WYS, 0.34).kolumna(trzon, s * 3.4, 0.1, WYS, 0.34);
    for (const z of [2.6, 6.4]) b.blok(b.zloto, s * 9.86, 2.5, z, 0.08, 0.45, 0.1).dodaj(b.lampa, new SphereGeometry(0.15, 12, 8).translate(s * 9.72, 3.05, z));
    b.naScianie(b.szyba, s * 5.6, 3, ZH - 0.12, 2.1, 3.4, PI);
  }
  for (const [x, z] of [[-2.4, 4.5], [2.4, 4.5], [-2.4, 11], [2.4, 11], [-7.6, 6], [7.6, 6]] as const) b.dodaj(b.lampa, new CylinderGeometry(0.55, 0.42, 0.16, 20).translate(x, H - 0.9, z)).dodaj(b.zloto, new TorusGeometry(0.56, 0.03, 6, 24).rotateX(PI / 2).translate(x, H - 0.82, z)).walec(b.zloto, x, H - 0.82, z, 0.015, 0.82, 0.015, 5);
  b.godloNa(0, 5.15, 0.17, 0, 1.3);
  flagi(b, [[-2.5, 0, 0.75, false], [2.5, 0, 0.75, true]], 2.7);
  // Schody w lewo, z mosiężną poręczą
  const [SX, SG, SW] = [-6.1, -9, 2.1]; // początek, koniec biegu i wysokość podestu
  const stopni = 14;
  for (let i = 0; i < stopni; i++) { const [x, y] = [SX - ((i + 0.5) * (SX - SG)) / stopni, ((i + 1) * SW) / stopni]; b.blok(kamienna, x, 0, 11.2, (SX - SG) / stopni + 0.01, y, 2.6); b.blok(chodnik, x, y, 11.2, (SX - SG) / stopni, 0.012, 1.5); }
  b.blok(kamienna, (SG - 10) / 2, 0, 11.2, 10 + SG, SW, 2.6);
  for (const z of [9.85, 12.55]) {
    b.zderz((SX - 10) / 2, z, 10 + SX, 0.12);
    for (let i = 0; i <= 8; i++) { const x = SX - (i * (SX + 9.9)) / 8; b.walec(b.zloto, x, Math.max(0, Math.min(1, (SX - x) / (SX - SG))) * SW, z, 0.02, 0.95, 0.02, 6); }
    b.dodaj(b.zloto, new CylinderGeometry(0.035, 0.035, Math.hypot(SX - SG, SW), 8).rotateZ(PI / 2 - Math.atan2(SW, SX - SG) + PI / 2 - PI / 2).translate((SX + SG) / 2, SW / 2 + 0.95, z)).blok(b.zloto, (SG - 9.9) / 2, SW + 0.93, z, 0.9, 0.05, 0.06);
  }
  b.tabliczka('GALERIA', '#7a1f2b', -9.87, SW + 2.85, 11.2, PI / 2, 1.6);
  // Bufet po prawej: lada, półka i stoliki
  b.mebel(b.drewno, 9.1, 0, 11.6, 0.7, 1.05, 4).blok(kamienna, 9.05, 1.05, 11.6, 0.85, 0.05, 4.1).blok(b.jasneDrewno, 9.8, 1.3, 11.6, 0.25, 1.5, 3.6);
  for (let i = 0; i < 12; i++) b.walec(i % 3 ? b.bialy : b.zloto, 9.72, 1.36 + (i % 2) * 0.62, 10.1 + i * 0.27, 0.06, 0.2, 0.05, 8);
  b.walec(b.czarny, 9.05, 1.1, 10.4, 0.2, 0.4, 0.17, 14).tabliczka('BUFET', '#5a3a22', 9.86, 3.35, 11.6, -PI / 2, 1.6);
  b.miejsca['bufet'] = [{ x: 9.55, y: 0, z: 11.2, kat: -PI / 2, siedzi: false }];
  for (const z of [9.4, 13.4]) { b.walec(b.bialy, 7.4, 0.72, z, 0.42, 0.04).walec(b.czarny, 7.4, 0, z, 0.04, 0.72, 0.04, 8).zderz(7.4, z, 0.8, 0.8); b.miejsca['bufet']!.push(b.siedzenie('stol', 7.4, z - 0.75, 0), b.siedzenie('stol', 7.4, z + 0.75, PI)); }
  // Straż przy wejściu
  b.mebel(b.drewno, -3.4, 0, 14.4, 1.7, 1.05, 0.7).blok(b.bialy, -3.4, 1.05, 14.4, 1.8, 0.04, 0.8);
  for (const s of [-1, 1]) b.blok(b.bialy, s * 0.75, 0, 13.9, 0.14, 2.2, 0.5).zderz(s * 0.75, 13.9, 0.14, 0.5);
  b.blok(b.bialy, 0, 2.2, 13.9, 1.64, 0.18, 0.5);
  b.miejsca['straz'] = [{ x: -3.4, y: 0, z: 15.15, kat: PI, siedzi: false }, { x: 2, y: 0, z: 14.7, kat: PI, siedzi: false }, { x: 1.95, y: 0, z: -4.05, kat: 0.2, siedzi: false }];
  // Miejsce dla kamer przy sali posiedzeń
  for (const x of [5.4, 6.6]) { for (let i = 0; i < 3; i++) b.dodaj(b.czarny, new CylinderGeometry(0.014, 0.014, 1.35, 5).rotateZ(0.22).rotateY((i * 2 * PI) / 3).translate(x, 0.67, -0.95)); b.blok(b.czarny, x, 1.35, -1.05, 0.16, 0.2, 0.46).dodaj(b.czarny, new CylinderGeometry(0.07, 0.05, 0.12, 12).rotateX(PI / 2).translate(x, 1.46, -1.33)).zderz(x, -0.95, 0.5, 0.5); }
  b.miejsca['dziennikarze'] = [{ x: 5.35, y: 0, z: -0.35, kat: PI, siedzi: false }, { x: 6.7, y: 0, z: -0.35, kat: PI, siedzi: false }, { x: 4.4, y: 0, z: -1.35, kat: PI + 0.5, siedzi: false }];
  // Rozmowy w kuluarach: pary i trójki przy ścianach, środek zostaje wolny
  const grupa = (x: number, z: number, n: number): Miejsce[] => pow(n, (i) => { const a = (i * 2 * PI) / n + x; return { x: x + Math.sin(a) * 0.55, y: 0, z: z + Math.cos(a) * 0.55, kat: a + PI, siedzi: false }; });
  b.miejsca['kuluary'] = [...grupa(-7.6, 0.9, 3), ...grupa(7.6, 2.6, 2), ...grupa(-3, 8.7, 2), ...grupa(L + 3.4, -1, 2), ...grupa(P - 3.4, -4, 3), ...grupa(-7.7, 4.6, 2), ...grupa(2.1, 10.2, 3)];
  for (const m of b.miejsca['kuluary']!) b.zderz(m.x, m.z, 0.3, 0.3);

  b.cel('sejm', 'Sala posiedzeń Sejmu', 'Wejdź na salę', 0, -4.6, { x: 0, z: -2.7, kat: 0 }, 2.1)
    .cel('galeria', 'Galeria dla gości', 'Wejdź na galerię', -9.8, 11.2, { x: -8.8, z: 11.2, kat: PI / 2 }, 1.7)
    .cel('senat', 'Sala posiedzeń Senatu', 'Przejdź do Senatu', P, -2.5, { x: P - 1.5, z: -2.5, kat: -PI / 2 }, 2)
    .cel('komisje', 'Sale komisji', 'Wybierz komisję', L, -2.5, { x: L + 1.5, z: -2.5, kat: PI / 2 }, 2)
    .cel('wyjscie', 'Wyjście na plac', 'Wyjdź z gmachu', 0, 16, { x: 0, z: 14.9, kat: PI }, 1.7)
    .cel('bufet', 'Bufet sejmowy', 'Posłuchaj plotek', 8.6, 11.6, { x: 7.4, z: 11.5, kat: PI / 2 }, 1.7)
    .cel('dziennikarze', 'Dziennikarze', 'Podejdź do kamer', 5.9, -1.6, { x: 5.9, z: -2.9, kat: 0 }, 1.8);
  b.napisy.push({ x: 0, z: 8, tekst: 'Hol' }, { x: 0, z: -6.6, tekst: 'Sala Sejmu' }, { x: P + 2.4, z: -2.5, tekst: 'Senat' }, { x: L - 2.8, z: -2.5, tekst: 'Komisje' });
  return b.skoncz({
    wejscie: { x: 0, z: 12.6, kat: PI }, gdzie: (x, z) => x > L && x < P && z > -5 - GLEBIA && z < ZH,
    y: (x, z) => (x < SX && z > 9.85 && z < 12.55 ? Math.min(1, (SX - x) / (SX - SG)) * SW : 0),
    trasy: [[[L + 1.6, -2], [P - 1.6, -2]], [[P - 2.4, -3], [L + 2.4, -3]], [[-1.2, 12], [-1.2, -2.2], [-9, -2.4], [-1.2, -2.2]], [[1.3, 5.2], [1.3, -2.2], [P - 5, -2.5], [1.3, -2.2]], [[L + 5, -2.7], [-3, -1.6]], [[3.9, 12.4], [3.9, 3], [1.9, 0.4], [1.6, -2.6], [1.9, 0.4], [3.9, 3]]],
    zasieg: Math.max(P, -L) + 3, sila: 0.75, niebo: 2.05,
  });
}

// ---------- Plac przed Sejmem ----------

function drzewo(b: Dom, kora: Material, lisc: Material, x: number, z: number, h: number): void {
  b.walec(kora, x, 0, z, 0.2, h * 0.45, 0.13, 8).zderz(x, z, 0.45, 0.45);
  for (let i = 0; i < 4; i++) { const a = i * 2.1 + x; b.dodaj(lisc, new IcosahedronGeometry(h * (0.24 - i * 0.02), 1).translate(x + Math.sin(a) * h * 0.13, h * (0.55 + i * 0.12), z + Math.cos(a) * h * 0.13)); }
}
export function plac(): Strefa {
  const b = new Dom();
  const [mur, okna, trawa, bruk, asfalt, kora, lisc, fryz, gzyms] = [mat({ map: kamien('#ece5d5', [2.2, 1.1], 41, true) }), mat({ map: elewacja() }), mat({ map: wykladzina('#6f9a55') }), mat({ map: kamien('#b9b2a5', [0.8, 0.8], 12, true) }), mat({ color: 0x4a4c50 }), mat({ color: 0x5a4433 }, true), mat({ color: 0x5f8f4a }, true), mat({ map: kamien('#d9cdb4', [0.7, 1.8], 61, true) }), mat({ color: 0xf6f1e5 })];
  b.podloga(trawa, -46, -30, 46, 17).podloga(bruk, -7, 0, 7, 17.2, 0.02).podloga(bruk, -46, 13.5, 46, 17.5, 0.02).podloga(asfalt, -46, 17.5, 46, 27, 0.01).podloga(trawa, -46, 27, 46, 44);
  for (let x = -42; x < 44; x += 6) b.blok(b.bialy, x, 0.012, 22.2, 2.6, 0.008, 0.16);
  // Skrzydła po bokach, wejście pośrodku i rotunda sali posiedzeń za nim
  for (const s of [-1, 1]) b.blok(okna, s * 23, 0, -6, 30, 10.8, 10).blok(gzyms, s * 23, 10.8, -6, 30.6, 0.5, 10.6).zderz(s * 23, -6, 30, 10, true);
  b.blok(mur, 0, 0, -5, 16.2, 12.4, 9).blok(gzyms, 0, 12.4, -5, 17, 0.6, 9.8).zderz(0, -5, 16.2, 9, true);
  b.dodaj(mur, pierscien(12, 13, 0, 15, 0, 2 * PI, 64).translate(0, 0, -22)).dodaj(fryz, pierscien(12.9, 13.12, 11, 13.6, 0, 2 * PI, 64).translate(0, 0, -22)).dodaj(gzyms, pierscien(0, 13.4, 15, 15.5, 0, 2 * PI, 64).translate(0, 0, -22));
  // Portyk
  for (const x of [-5.4, -2.7, 2.7, 5.4]) b.kolumna(mur, x, 1.5, 7.2, 0.48);
  b.blok(gzyms, 0, 7.2, 1, 13.4, 0.9, 3).blok(bruk, 0, 0, 1, 13, 0.02, 3);
  b.blok(b.drewno, 0, 0, -0.45, 3.4, 3.5, 0.12).blok(b.zloto, 0, 1.1, -0.36, 0.06, 0.9, 0.08).blok(mur, 0, 3.5, -0.4, 4.2, 0.4, 0.3); for (const s of [-1, 1]) b.blok(mur, s * 1.95, 0, -0.4, 0.4, 3.6, 0.3).naScianie(b.szyba, s * 5, 2.7, -0.42, 2, 3.6, 0);
  b.godloNa(0, 9.8, -0.44, 0, 1.9).tabliczka('SEJM RZECZYPOSPOLITEJ POLSKIEJ', '#7a1f2b', 0, 4.35, -0.2, 0, 3.6);
  // Maszty, drzewa, latarnie, ogrodzenie
  flagi(b, [[-8.2, 0, 4.6, false], [-9.7, 0, 4.6, false], [8.2, 0, 4.6, true], [9.7, 0, 4.6, false]], 6.4);
  for (const [x, z, h] of [[-14, 6, 6.5], [-20, 9.5, 7.5], [-27, 6, 7], [-34, 10, 8], [14, 6, 7], [20.5, 9.5, 6.4], [27, 5.5, 7.6], [34, 9.8, 7], [-12, 32, 8], [2, 33, 7], [15, 31.5, 8.4], [-28, 33, 7.6], [30, 33, 8]] as const) drzewo(b, kora, lisc, x, z, h);
  for (const x of [-24, -10.5, 10.5, 24]) b.walec(b.czarny, x, 0, 13.2, 0.06, 3.6, 0.04, 8).dodaj(b.lampa, new SphereGeometry(0.22, 12, 9).translate(x, 3.75, 13.2)).zderz(x, 13.2, 0.3, 0.3);
  for (const s of [-1, 1]) { b.zderz(s * 26.6, 12.9, 39, 0.14); for (let x = 7.4; x < 46; x += 0.42) b.blok(b.czarny, s * x, 0, 12.9, 0.03, 1.25, 0.03); for (const y of [0.25, 1.15]) b.blok(b.czarny, s * 26.6, y, 12.9, 38.6, 0.05, 0.05); }
  // Rządowa limuzyna przy krawężniku
  const [lakier, guma, szkloAuta] = [polysk({ color: 0x14161b, specular: 0x9aa4b4, shininess: 90 }), mat({ color: 0x17181a }, true), mat({ color: 0x3d4a57 }, true)];
  const auto = (x: number, z: number): void => {
    b.blok(lakier, x, 0.32, z, 4.8, 0.55, 1.85).blok(lakier, x - 0.15, 0.87, z, 2.5, 0.12, 1.72).blok(szkloAuta, x - 0.15, 0.98, z, 2.35, 0.38, 1.6).blok(lakier, x - 0.15, 1.35, z, 2.2, 0.07, 1.6).blok(b.lampa, x + 2.4, 0.6, z + 0.6, 0.05, 0.14, 0.36).blok(b.lampa, x + 2.4, 0.6, z - 0.6, 0.05, 0.14, 0.36).zderz(x, z, 4.8, 1.85);
    for (const q of [-1.5, 1.5]) for (const s of [-0.86, 0.86]) b.dodaj(guma, new CylinderGeometry(0.34, 0.34, 0.22, 18).rotateX(PI / 2).translate(x + q, 0.34, z + s));
  };
  auto(4.6, 18.9); auto(-9, 18.9);
  b.miejsca['straz'] = [{ x: 2.4, y: 0, z: 1.7, kat: 0, siedzi: false }, { x: 6.6, y: 0, z: 16.8, kat: PI, siedzi: false }];
  b.miejsca['kuluary'] = [{ x: -5.5, y: 0, z: 9, kat: 0.9, siedzi: false }, { x: -4.7, y: 0, z: 9.6, kat: 0.9 + PI, siedzi: false }, { x: 5.6, y: 0, z: 7.2, kat: -1.2, siedzi: false }, { x: 4.9, y: 0, z: 7.5, kat: 1.9, siedzi: false }];
  for (const m of b.miejsca['kuluary']) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('gmach', 'Gmach Sejmu', 'Wejdź do środka', 0, 0, { x: 0, z: 1.2, kat: 0 }, 1.8).cel('auto', 'Rządowa limuzyna', 'Wybierz, dokąd jedziemy', 4.6, 17.6, { x: 4, z: 16.4, kat: 0.4 }, 2);
  b.napisy.push({ x: 0, z: -4.5, tekst: 'Sejm' }, { x: 4.6, z: 20.8, tekst: 'Limuzyna' });
  return b.skoncz({ wejscie: { x: 0, z: 1.2, kat: 0 }, gdzie: (x, z) => Math.abs(x) < 38 && z > -0.1 && z < 18.4, trasy: [[[-34, 15.4], [34, 15.4]], [[30, 14.6], [-30, 14.6]], [[1.6, 3.4], [1.6, 14.8], [22, 15.9], [1.6, 14.8]]], tlo: 0xbfd9ec, slonce: [14, 26, 24], zasieg: 36, sila: 2.1, niebo: 1.7, ziemia: 0x8a8f7a });
}

// ---------- Kancelaria premiera ----------

export function kancelaria(): Strefa {
  const b = new Dom();
  const [sciana, zielona, posadzka, dywan, parkiet, trzon] = [mat({ color: 0xf0e7d2 }), mat({ color: 0xb9cbb8 }), mat({ map: szachownica() }), mat({ map: wykladzina('#8a1f2c') }), mat({ map: drewno('#8f5f39', 23) }), mat({ map: kamien('#d9d0bd', [0.8, 2.4], 33, true) })];
  const [H, Z] = [4.6, 10];
  // Hol, po lewej gabinet premiera, po prawej sala Rady Ministrów
  b.podloga(posadzka, -6, 0, 6, Z).blok(dywan, 0, 0, 5, 2.2, 0.012, 9.6).sufit(-6, 0, 6, Z, H).podloga(parkiet, -17, 0, -6, Z).sufit(-17, 0, -6, Z, H).podloga(parkiet, 6, 0, 21, Z).sufit(6, 0, 21, Z, H);
  b.sciana('x', 0, -17, 21, H, sciana).sciana('x', Z, -17, 21, H, sciana, [{ gdzie: 0, szer: 2.6, wys: 3, zamkniete: true }]).sciana('z', -17, 0, Z, H, zielona).sciana('z', 21, 0, Z, H, zielona).sciana('z', -6, 0, Z, H, sciana, [{ gdzie: 6.5, szer: 1.7, wys: 2.7 }]).sciana('z', 6, 0, Z, H, sciana, [{ gdzie: 6.5, szer: 1.7, wys: 2.7 }]);
  for (const s of [-1, 1]) { b.kolumna(trzon, s * 3.6, 2.4, H, 0.34).kolumna(trzon, s * 3.6, 7.6, H, 0.34).kwiat(s * 5.3, 0.7, 1.8).obrazek(s + 1, s * 5.86, 2.2, 2.6, -s * PI / 2, 1.8); b.blok(b.lampa, 0, H - 0.07, 5 + s * 2.4, 1.6, 0.06, 1); }
  b.godloNa(0, 3.15, 0.14, 0, 1.3).tabliczka('KANCELARIA PREMIERA', '#7a1f2b', 0, 2, 0.14, 0, 2.6); flagi(b, [[-1.7, 0, 0.7, false], [1.7, 0, 0.7, true]], 2.7);
  b.tabliczka('GABINET PREMIERA', '#7a1f2b', -5.86, 3.1, 6.5, PI / 2, 2).tabliczka('RADA MINISTRÓW', '#2c3d72', 5.86, 3.1, 6.5, -PI / 2, 2);
  b.mebel(b.drewno, 4.4, 0, 4.9, 0.8, 1.05, 2).blok(b.bialy, 4.4, 1.05, 4.9, 0.9, 0.04, 2.1);
  // Gabinet premiera
  b.blok(dywan, -11.5, 0, 4.6, 7, 0.015, 5.6).blok(b.lampa, -11.5, H - 0.07, 5, 2.4, 0.06, 1.2);
  const { za, goscie } = b.biurko(-11.5, 2.6, 1, 2.8);
  b.godloNa(-11.5, 3.1, 0.14, 0, 1).regalNa(-14.6, 0.34, 0, 2.8).regalNa(-8.4, 0.34, 0, 2.8).kwiat(-16.3, 0.8, 1.8); flagi(b, [[-12.9, 0, 0.8, false], [-13.35, 0, 0.8, false], [-10.1, 0, 0.8, true], [-9.65, 0, 0.8, true]], 2.6);
  const skora = mat({ color: 0x6b2f25 }, true);
  b.kanapa(skora, -14.3, 7.2, 0, 2.4).kanapa(skora, -14.3, 9.2, PI, 2.4).mebel(b.jasneDrewno, -14.3, 0, 8.2, 1.4, 0.42, 0.6).obrazek(0, -16.86, 2.2, 5, PI / 2, 2.2);
  for (const x of [-14.6, -11.5, -8.4]) b.naScianie(b.szyba, x, 2.6, Z - 0.14, 1.7, 2.6, PI);
  b.miejsca['premier'] = [za, ...goscie, { x: -8.6, y: 0, z: 4.2, kat: -PI / 2, siedzi: false }];
  // Sala Rady Ministrów: długi stół, premier na czele
  b.blok(mat({ map: wykladzina('#33486b') }), 13.5, 0, 4.6, 13, 0.015, 7);
  b.miejsca['rada'] = b.stol(13.5, 4.6, 10.6, 1.9, 'x', 21, 'skora');
  for (const s of [-1, 1]) b.blok(b.lampa, 13.5 + s * 3, H - 0.07, 4.8, 2.4, 0.06, 1); b.godloNa(20.86, 3, 4.6, -PI / 2, 1); flagi(b, [[20.4, 0, 3, false], [20.4, 0, 6.2, true]], 2.6);
  for (const x of [8.6, 11.9, 15.2, 18.5]) b.naScianie(b.szyba, x, 2.6, Z - 0.14, 1.7, 2.6, PI); b.obrazek(2, 10, 2.4, 0.14, 0, 2).obrazek(1, 17, 2.4, 0.14, 0, 2);
  b.miejsca['straz'] = [{ x: 1.9, y: 0, z: 9.2, kat: PI, siedzi: false }]; b.miejsca['kuluary'] = [{ x: 5.25, y: 0, z: 4.9, kat: -PI / 2, siedzi: false }, { x: -2, y: 0, z: 4.2, kat: 1.3, siedzi: false }, { x: -1.2, y: 0, z: 4.4, kat: 1.3 + PI, siedzi: false }];
  for (const m of b.miejsca['kuluary'].slice(1)) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('premier', 'Gabinet premiera', 'Sprawy rządu', -11.5, 4, { x: -11.5, z: 5.6, kat: PI }, 2.5).cel('rada', 'Sala Rady Ministrów', 'Rząd i jego programy', 8.2, 5.8, { x: 7.1, z: 6.5, kat: PI / 2 + 0.2 }, 2).cel('wyjazd', 'Wyjście z kancelarii', 'Wróć na plac albo jedź dalej', 0, Z, { x: 0, z: Z - 1.3, kat: PI }, 1.8);
  b.napisy.push({ x: -11.5, z: 5, tekst: 'Gabinet premiera' }, { x: 13.5, z: 8.2, tekst: 'Rada Ministrów' }, { x: 0, z: 5, tekst: 'Hol' });
  return b.skoncz({ wejscie: { x: 0, z: 8.4, kat: PI }, gdzie: (x, z) => x > -17 && x < 21 && z > 0 && z < Z, trasy: [[[1.6, 8], [1.6, 3], [-0.4, 2.4], [1.6, 3]], [[-2, 6.5], [-7.4, 6.5]]], zasieg: 20 });
}

// ---------- Ministerstwo ----------

type Rekwizyt = 'globus' | 'sejf' | 'makieta' | 'pojazd' | 'rosliny' | 'ksiazki' | 'ekrany' | 'puchar' | 'waga' | 'apteczka';
/** Jeden plan budynku, a każdy resort ma własny kolor, znak i rekwizyt. */
const RESORTY: Record<string, readonly [string, string, Rekwizyt]> = {
  finanse: ['#2f5d50', '💰', 'sejf'], wewnetrzne: ['#2b4a7a', '🚓', 'pojazd'], obrona: ['#4b5b36', '🛡️', 'pojazd'], zagraniczne: ['#27527a', '🌍', 'globus'], sprawiedliwosc: ['#5a2d4d', '⚖️', 'waga'], zdrowie: ['#2a7d86', '🏥', 'apteczka'], edukacja: ['#b06a1f', '🎓', 'ksiazki'], rodzina: ['#a0496a', '👪', 'rosliny'],
  infrastruktura: ['#6b5a2a', '🚆', 'pojazd'], rolnictwo: ['#6f7a26', '🌾', 'rosliny'], klimat: ['#2f7a4a', '🌳', 'rosliny'], energia: ['#b5891f', '⚡', 'makieta'], aktywa: ['#3f4757', '🏭', 'makieta'], cyfryzacja: ['#3a3f9a', '💻', 'ekrany'], rozwoj: ['#8a4a2a', '🏗️', 'makieta'], fundusze: ['#1f3f8f', '🇪🇺', 'globus'],
  nauka: ['#4a3f8a', '🔬', 'ksiazki'], kultura: ['#8a2f3f', '🎭', 'ksiazki'], sport: ['#b0382a', '🏅', 'puchar'],
};
function rekwizyt(b: Dom, co: Rekwizyt, kolor: Material, x: number, z: number): void {
  b.mebel(b.drewno, x, 0, z, 1.5, 0.75, 0.9);
  const y = 0.75;
  if (co === 'globus') b.walec(b.zloto, x, y, z, 0.14, 0.05).walec(b.zloto, x, y, z, 0.02, 0.2, 0.02, 6).dodaj(mat({ color: 0x3f7fae }, true), new SphereGeometry(0.34, 20, 14).translate(x, y + 0.5, z)).dodaj(b.zielen, new SphereGeometry(0.345, 12, 6, 0.4, 1.6, 0.6, 1.1).translate(x, y + 0.5, z)).dodaj(b.zloto, new TorusGeometry(0.38, 0.015, 6, 30).rotateZ(0.4).translate(x, y + 0.5, z));
  else if (co === 'sejf') b.blok(b.czarny, x, y, z, 0.8, 0.75, 0.65).dodaj(b.zloto, new TorusGeometry(0.13, 0.02, 6, 20).translate(x, y + 0.4, z + 0.34)).walec(b.zloto, x + 0.55, y, z, 0.09, 0.22, 0.09, 14).walec(b.zloto, x - 0.55, y, z, 0.09, 0.12, 0.09, 14);
  else if (co === 'makieta') for (let i = 0; i < 9; i++) b.blok(i % 2 ? b.bialy : kolor, x - 0.5 + (i % 3) * 0.48, y, z - 0.26 + Math.floor(i / 3) * 0.26, 0.2, 0.16 + ((i * 7) % 5) * 0.09, 0.16);
  else if (co === 'pojazd') { b.blok(kolor, x, y + 0.12, z, 1.05, 0.2, 0.4).blok(kolor, x - 0.08, y + 0.32, z, 0.5, 0.17, 0.34); for (const q of [-0.36, -0.12, 0.12, 0.36]) for (const s of [-0.2, 0.2]) b.dodaj(b.czarny, new CylinderGeometry(0.09, 0.09, 0.06, 12).rotateX(PI / 2).translate(x + q, y + 0.09, z + s)); }
  else if (co === 'rosliny') for (let i = 0; i < 8; i++) { const px = x - 0.6 + i * 0.17; b.walec(b.bialy, px, y, z + (i % 2) * 0.25 - 0.12, 0.06, 0.12, 0.07, 8).dodaj(i % 3 ? b.zielen : b.zloto, new ConeGeometry(0.08, 0.32 + (i % 3) * 0.08, 6).translate(px, y + 0.3, z + (i % 2) * 0.25 - 0.12)); }
  else if (co === 'ksiazki') for (let i = 0; i < 12; i++) b.blok([kolor, b.bialy, b.zloto, b.czarny][i % 4]!, x - 0.55 + (i % 4) * 0.36, y + Math.floor(i / 4) * 0.07, z, 0.3, 0.065, 0.42, (i * 0.37) % 0.4);
  else if (co === 'ekrany') for (const s of [-1, 0, 1]) b.blok(b.czarny, x + s * 0.48, y + 0.12, z, 0.44, 0.32, 0.04, -s * 0.3).naScianie(jasny(0x57b6e8), x + s * 0.48, y + 0.28, z + 0.03, 0.38, 0.25, -s * 0.3);
  else if (co === 'puchar') for (const s of [-0.45, 0, 0.45]) b.walec(b.zloto, x + s, y, z, 0.1, 0.05).walec(b.zloto, x + s, y + 0.05, z, 0.025, 0.14, 0.025, 8).dodaj(b.zloto, new CylinderGeometry(0.16, 0.05, 0.26 + (s ? 0 : 0.12), 16, 1, true).translate(x + s, y + 0.32, z));
  else if (co === 'waga') { b.walec(b.zloto, x, y, z, 0.17, 0.05).walec(b.zloto, x, y, z, 0.022, 0.72, 0.022, 8).blok(b.zloto, x, y + 0.7, z, 0.86, 0.03, 0.03); for (const s of [-0.41, 0.41]) b.walec(b.zloto, x + s, y + 0.36, z, 0.05, 0.04, 0.16, 16).walec(b.zloto, x + s, y + 0.4, z, 0.005, 0.3, 0.005, 4); }
  else b.blok(b.bialy, x, y, z, 0.75, 0.42, 0.4).blok(mat({ color: 0xc8202e }), x, y + 0.16, z, 0.32, 0.1, 0.42).blok(mat({ color: 0xc8202e }), x, y + 0.05, z, 0.1, 0.32, 0.42).dodaj(b.czarny, new CapsuleGeometry(0.02, 0.2, 2, 6).rotateZ(PI / 2).translate(x, y + 0.47, z));
}
export function ministerstwo(id: string, nazwa: string): Strefa {
  const b = new Dom();
  const [kolor, znak, co] = RESORTY[id] ?? ['#3f4757', '🏛️', 'ksiazki' as const];
  const barwa = mat({ color: kolor, side: DoubleSide }, true);
  const [sciana, posadzka, dywan, parkiet] = [mat({ color: 0xefece4 }), mat({ map: kamien('#cfcac0', [1.2, 1.2], 14, true) }), mat({ map: wykladzina(kolor) }), mat({ map: drewno('#a67a4e', 25) })];
  const [H, Z] = [3.6, 9];
  // Sekretariat przy wejściu, a za nim gabinet ministra
  b.podloga(posadzka, -5, 0, 4, Z).sufit(-5, 0, 4, Z, H).podloga(parkiet, 4, 0, 15, Z).sufit(4, 0, 15, Z, H).blok(dywan, -0.5, 0, 6.2, 8.4, 0.014, 1.8).blok(dywan, 9.8, 0, 4.4, 7.4, 0.015, 5.6);
  b.sciana('x', 0, -5, 15, H, sciana).sciana('x', Z, -5, 15, H, sciana, [{ gdzie: -2.4, szer: 2.2, wys: 2.7, zamkniete: true }]).sciana('z', -5, 0, Z, H, barwa).sciana('z', 15, 0, Z, H, barwa).sciana('z', 4, 0, Z, H, sciana, [{ gdzie: 6.2, szer: 1.6 }]);
  const tablica = obraz(szyld(znak, nazwa, kolor, '#ffffff'));
  b.naScianie(tablica, -4.86, 2.1, 3.4, PI / 2, 2.2, 2.2).naScianie(tablica, 14.86, 2.2, 7.4, -PI / 2, 1.5, 1.5).tabliczka('MINISTER', kolor, 3.86, 2.95, 6.2, -PI / 2, 1.7);
  const s = b.biurko(0.4, 2.4, 1, 2);
  b.kanapa(barwa, -4.3, 7.6, PI / 2, 1.9).kwiat(3.4, 0.7).kwiat(-4.4, 0.7).obrazek(1, 0.4, 2.2, 0.14, 0, 1.6).regalNa(3.7, 3.4, -PI / 2, 2);
  const g = b.biurko(9.8, 2.7, 1, 2.6);
  b.godloNa(9.8, 2.75, 0.14, 0, 0.8).regalNa(6.7, 0.34, 0, 2.4).regalNa(12.9, 0.34, 0, 2.4).kwiat(14.4, 0.7, 1.7); flagi(b, [[8.3, 0, 0.75, false], [11.3, 0, 0.75, true]], 2.4);
  rekwizyt(b, co, barwa, 13.4, 4.8); b.stol(7.2, 7.7, 2, 1.1, 'x', 3);
  for (const x of [-0.2, 2.6, 7.2, 10, 12.8]) b.naScianie(b.szyba, x, 2.1, Z - 0.14, 1.6, 2.1, PI); for (const x of [-0.5, 9.8]) b.blok(b.lampa, x, H - 0.07, 4.6, 2.2, 0.06, 1);
  b.miejsca['sekretariat'] = [s.za]; b.miejsca['minister'] = [g.za, { x: 12, y: 0, z: 4.2, kat: -2.2, siedzi: false }]; b.miejsca['kuluary'] = [{ x: 2.3, y: 0, z: 7.8, kat: -2, siedzi: false }];
  b.cel('minister', 'Gabinet ministra', 'Sprawy resortu', 9.8, 4.1, { x: 9.8, z: 5.7, kat: PI }, 2.5).cel('sekretariat', 'Sekretariat', 'Zapytaj, nad czym pracuje resort', 0.4, 3.6, { x: 0.4, z: 5, kat: PI }, 1.8).cel('wyjazd', 'Wyjście z ministerstwa', 'Wróć na plac albo jedź dalej', -2.4, Z, { x: -2.4, z: Z - 1.3, kat: PI }, 1.8);
  b.napisy.push({ x: -0.5, z: 6.4, tekst: 'Sekretariat' }, { x: 9.6, z: 6, tekst: 'Gabinet' });
  return b.skoncz({ wejscie: { x: -2.4, z: 7.6, kat: PI - 0.4 }, gdzie: (x, z) => x > -5 && x < 15 && z > 0 && z < Z, trasy: [[[-3, 6.2], [5.6, 6.2]]], zasieg: 15 });
}
