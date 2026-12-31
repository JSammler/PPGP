/** Budynki do chodzenia: gmach Sejmu z kuluarami i gabinetami, plac przed nim, kancelaria premiera i ministerstwo. Wymiary w metrach. */
import { type BufferGeometry, CanvasTexture, BoxGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, type Group, type Material } from 'three';
import { naKolorze } from '../czesci.tsx';
import type { Miejsce } from './ludzie.ts';
import { drewno, elewacja, etykieta, godlo, kamien, kratka, meander, okno, pejzaz, regal, szachownica, sztukateria, szyld, tablicaMarmur, wykladzina, zlobki } from './tekstury.ts';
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
type Punkt3 = readonly [number, number, number];
const pow = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
interface Drzwi { gdzie: number; szer?: number; wys?: number; /** Zamknięte prowadzą do innej części budynku, a otwarte do pokoju. */ zamkniete?: boolean; od?: number; /** Po której stronie stoją otwarte skrzydła. */ skrzydla?: -1 | 1; rama?: Material }

/** Budowa z kolizjami: każda ściana i każdy mebel zostawia ślad na planie. */
class Dom extends Budowa {
  readonly plan: Prostokat[] = [];
  /** Wysokość podłogi, na której stoi to, co właśnie budujemy. */
  poziom = 0;
  /** Ściany niższego piętra nie zasłaniają ludzi na wyższym. */
  niska = false;
  override dodaj(m: Material, g: BufferGeometry): this { return super.dodaj(m, this.poziom ? g.translate(0, this.poziom, 0) : g); }
  readonly siedzenia: Record<'skora' | 'goscie' | 'stol', Miejsce[]> = { skora: [], goscie: [], stol: [] };
  readonly cele: Cel[] = [];
  readonly miejsca: Record<string, Miejsce[]> = {};
  readonly napisy: Strefa['napisy'] = [];
  /** Ościeżnice i skrzydła drzwi oraz ich płyciny. */
  stolarka: Material = polysk({ map: drewno('#6b3f26') });
  plycina: Material = polysk({ map: drewno('#a9774a', 12) });
  readonly drewno = polysk({ map: drewno('#6b3f26') });
  readonly jasneDrewno = polysk({ map: drewno('#a9774a', 12) });
  readonly zloto = mat({ color: 0xc9a24a, emissive: 0x2a1d04 }, true);
  readonly bialy = mat({ color: 0xf5f2ea });
  /** Sufit świeci odbitym światłem, inaczej byłby ciemniejszy od ścian. */
  readonly biel = mat({ color: 0xf5f2ea, emissive: 0x3a3730 });
  readonly czarny = mat({ color: 0x1b1c1f }, true);
  readonly zelazo = mat({ color: 0x23221f });
  readonly mosiadz = mat({ color: 0x9c7a3a, emissive: 0x1d1405 });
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
    const slad = (a: number, b: number): void => { if (b - a < 0.005) return; const s = (a + b) / 2; if (os === 'x') this.zderz(s, stala, b - a, 0.2, !this.niska); else this.zderz(stala, s, 0.2, b - a, !this.niska); };
    const odcinek = (a: number, b: number): void => { klocek(m, a, b, y0, h - y0, 0.2); if (boazeria) klocek(boazeria, a, b, y0, 0.95, 0.25); klocek(this.bialy, a, b, h - 0.16, 0.12, 0.28); slad(a, b); };
    let p = od;
    for (const d of [...drzwi].sort((a, b) => a.gdzie - b.gdzie)) {
      const [szer, wys, prog] = [d.szer ?? 1.4, d.wys ?? 2.45, d.od ?? y0];
      const [a, b] = [d.gdzie - szer / 2, d.gdzie + szer / 2];
      odcinek(p, a);
      klocek(m, a, b, prog + wys, h - prog - wys, 0.2);
      if (prog > y0) klocek(m, a, b, y0, prog - y0, 0.2);
      const rama = d.rama ?? this.stolarka;
      klocek(rama, a - 0.1, a + 0.02, prog, wys + 0.1, 0.32); klocek(rama, b - 0.02, b + 0.1, prog, wys + 0.1, 0.32); klocek(rama, a - 0.1, b + 0.1, prog + wys, 0.14, 0.34);
      // Otwarte skrzydła stoją prostopadle do ściany, po stronie pokoju
      if (d.skrzydla) for (const e of [a + 0.03, b - 0.03]) { const [q, g] = [stala + d.skrzydla * (szer / 4 + 0.1), szer / 2]; const [x, zz, sx, sz] = os === 'x' ? [e, q, 0.05, g] : [q, e, g, 0.05]; this.blok(this.stolarka, x, prog, zz, sx, wys - 0.02, sz).zderz(x, zz, sx, sz); for (const [y, hh] of [[0.2, wys * 0.36], [wys * 0.5, wys * 0.4]] as const) this.blok(this.plycina, x, prog + y, zz, sx + (os === 'x' ? 0.03 : -0.26), hh, sz + (os === 'x' ? -0.26 : 0.03)); }
      if (d.zamkniete) {
        slad(a, b);
        const n = szer > 1.6 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const [q, w] = [a + (i * szer) / n, szer / n];
          klocek(this.stolarka, q + 0.004, q + w - 0.004, prog, wys, 0.1);
          // Płyciny skrzydła i klamka
          for (const [y, hh] of [[0.2, wys * 0.36], [wys * 0.5, wys * 0.4]] as const) klocek(this.plycina, q + 0.16, q + w - 0.16, prog + y, hh, 0.13);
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
  /** Żłobkowana kolumna z cienkim pierścieniem u dołu i u góry. */
  slup(m: Material, x: number, z: number, h: number, r = 0.27): this { return this.walec(m, x, 0, z, r, h, r * 0.88, 28).walec(this.bialy, x, 0, z, r * 1.22, 0.1, r * 1.12, 24).walec(this.bialy, x, h - 0.14, z, r * 0.95, 0.14, r * 1.3, 24).zderz(x, z, r * 1.8, r * 1.8, true); }
  /** Pręt między dwoma punktami. */
  pret(m: Material, a: Punkt3, b: Punkt3, r: number, n = 6): this {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const p = Math.hypot(dx, dz);
    return this.dodaj(m, new CylinderGeometry(r, r, Math.hypot(p, dy), n).rotateX(Math.atan2(p, dy)).rotateY(Math.atan2(dx, dz)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  }
  /** Kuta balustrada z mosiężną poręczą. Na planie zostawia cienką przeszkodę. */
  balustrada(a: Punkt3, b: Punkt3, kolizja = true): this {
    const [dl, kat] = [Math.hypot(b[0] - a[0], b[2] - a[2]), Math.atan2(b[0] - a[0], b[2] - a[2])];
    const n = Math.max(1, Math.round(dl / 0.62));
    const w = (i: number): Punkt3 => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n];
    this.pret(this.mosiadz, [a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], 0.032, 8).pret(this.zelazo, [a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], 0.012, 5);
    for (let i = 0; i <= n; i++) {
      const [x, y, zz] = w(i);
      this.walec(this.zelazo, x, y, zz, 0.014, 1, 0.014, 5);
      if (i === n) break;
      this.dodaj(this.mosiadz, new BoxGeometry(0.03, 0.12, 0.085).rotateY(kat).translate(x, y + 0.56, zz));
      const [x2, y2, z2] = w(i + 0.5);
      // Zwieszony łuk i kwiat w środku każdego pola
      this.dodaj(this.zelazo, new TorusGeometry(dl / n / 2 - 0.02, 0.009, 4, 9, PI).rotateZ(PI).scale(1, 1.7, 1).rotateY(kat - PI / 2).translate(x2, y2 + 0.92, z2)).dodaj(this.mosiadz, new ConeGeometry(0.035, 0.09, 5).rotateX(PI).translate(x2, y2 + 0.36, z2));
    }
    if (kolizja) this.zderz((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.max(0.1, Math.abs(b[0] - a[0])), Math.max(0.1, Math.abs(b[2] - a[2])));
    return this;
  }
  regalNa(x: number, z: number, kat: number, w = 2.2): this {
    const bok = Math.abs(Math.sin(kat)) > 0.5;
    this.mebel(this.drewno, x, 0, z, bok ? 0.38 : w, 2.35, bok ? w : 0.38);
    return this.naScianie(this.ksiazki, x + Math.sin(kat) * 0.2, 1.2, z + Math.cos(kat) * 0.2, w - 0.12, 2.16, kat);
  }
  siedzenie(rodzaj: 'skora' | 'goscie' | 'stol', x: number, z: number, kat: number): Miejsce { const m = { x, y: this.poziom, z, kat, siedzi: true }; this.siedzenia[rodzaj].push(m); this.zderz(x, z, 0.5, 0.5); return m; }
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
  skoncz(o: { wejscie: Punkt; gdzie: (x: number, z: number) => boolean; y?: (x: number, z: number) => number; trasy: Trasa[]; tlo?: number; slonce?: readonly [number, number, number]; zasieg: number; /** Środek budynku: dookoła niego liczą się cienie. */ srodek?: number; sila?: number; niebo?: number; ziemia?: number }): Strefa {
    const g = this.gotowe();
    if (this.siedzenia.skora.length) fotele(g, this.siedzenia.skora, 0x3a211a, 0x2a2522, true);
    if (this.siedzenia.goscie.length) fotele(g, this.siedzenia.goscie, 0x7a2430, 0x4a3322, false);
    if (this.siedzenia.stol.length) fotele(g, this.siedzenia.stol, 0x3b4658, 0x8a8d92, true);
    swiatlo(g, o.slonce ?? [6, 18, 7], o.zasieg, o.sila ?? 0.95, o.niebo ?? 2, o.ziemia ?? 0xb8a890, o.srodek);
    return { grupa: g, teren: teren(this.plan, o.gdzie, o.y), wejscie: o.wejscie, cele: this.cele, miejsca: this.miejsca, trasy: o.trasy, tlo: o.tlo ?? 0x1c1a17, napisy: this.napisy };
  }
}

// ---------- Gmach Sejmu i Senatu ----------

export interface DaneGmachu { kluby: readonly PokojKlubu[]; moje: PokojKlubu; mojeBiuro: string; marszalkowie: readonly [string, string]; /** Czyje kostki są na mikrofonach. */ redakcje: readonly { skrot: string; kolor: string }[] }
const WYS = 4.1;
const GLEBIA = 6.6;
/** Szerokość korytarza i galerii przed gabinetami. */
const KOR = 5.6;
/** O ile hol leży niżej niż piętro i jak wysoko jest podest schodów. */
const DOL = 3.3;
const PODEST = 1.05;
/** Bieg schodów wzdłuż ściany: osiem stopni, spocznik i znowu osiem. Długość 5,6 m. */
const bieg = (d: number): number => { const r = (DOL - PODEST) / 2; return PODEST + r * Math.min(1, Math.max(0, d) / 2.3) + r * Math.min(1, Math.max(0, d - 3.3) / 2.3); };
/** Wysokość podłogi w gmachu: na górze zero, w holu minus 3,3 m. */
const wysokosc = (x: number, z: number): number => {
  if (z <= 0 || x <= -9 || x >= 11 || (z < 2.9 && x <= -5)) return 0;
  if (z < 2.9) return -DOL + (x < 0.6 ? bieg(0.6 - x) : x > 5.4 ? bieg(x - 5.4) : PODEST);
  return -DOL + (x > 0.9 && x < 5.1 && z < 5 ? (PODEST * (5 - z)) / 2.1 : 0);
};
/** Gmach według zdjęć z Sejmu: na dole hol z meandrem na posadzce i schodami, na górze galeria z kolumnami, w lewo kanapy mediów i długi korytarz klubów, w prawo sala posiedzeń. */
export function gmach(d: DaneGmachu): Strefa {
  const b = new Dom();
  b.stolarka = polysk({ map: drewno('#3b2117', 3) }); b.plycina = polysk({ map: drewno('#4c2c1e', 8) });
  const [sciana, biala, dolna, marmur, stopien, posadzka, chodnik, parkiet, granat, zielonyDywan, kolumna, fuga, krata] = [mat({ color: 0xefe8d8 }), mat({ map: sztukateria('#f6f5f1', '#eeeeea'), emissive: 0x35363a }), mat({ map: sztukateria('#eef1f6', '#e0e6f0', DOL), emissive: 0x33363e }), mat({ map: kamien('#dedbcf', [1.5, 1.5], 5, true), emissive: 0x1c1c1c }), mat({ map: kamien('#d3d3c8', [2.4, 1.2], 27, true) }), mat({ map: meander() }), mat({ map: wykladzina('#8f2230') }), mat({ map: drewno('#9a6b43', 21) }), mat({ map: wykladzina('#35506f') }), mat({ map: wykladzina('#44684f') }), mat({ map: zlobki() }), mat({ color: 0x2b2a27 }), jasny(0xffffff, kratka())];
  const gladka = mat({ color: 0xe9edf3, emissive: 0x33363e });
  b.biel.emissive.setHex(0x6a6a6c); b.bialy.emissive.setHex(0x2c2c2e);
  const drzwi: Record<'pn' | 'pd', Drzwi[]> = { pn: [], pd: [] };
  interface Pokoj { x0: number; x1: number; s: -1 | 1; zw: number; x: number; kat: number; z: (gl: number) => number; wejscie: number }
  const pokoj = (x0: number, w: number, s: -1 | 1): Pokoj => {
    const zw = s < 0 ? -KOR : 0;
    const wejscie = x0 + 1.35;
    drzwi[s < 0 ? 'pn' : 'pd'].push({ gdzie: wejscie, szer: 1.6, wys: 2.5, skrzydla: s });
    return { x0, x1: x0 + w, s, zw, x: x0 + w / 2, wejscie, kat: s < 0 ? 0 : PI, z: (gl) => zw + s * gl };
  };
  const wnetrze = (p: Pokoj, podl: Material, dywan: Material, herb = NaN): void => {
    const [z0, z1] = [Math.min(p.zw, p.z(GLEBIA)), Math.max(p.zw, p.z(GLEBIA))];
    b.podloga(podl, p.x0, z0, p.x1, z1).blok(dywan, p.x + 0.4, 0, p.z(3.7), p.x1 - p.x0 - 2.4, 0.015, 3.8).sufit(p.x0, z0, p.x1, z1, 3.4).blok(b.lampa, p.x, 3.34, p.z(3.4), 1.9, 0.05, 0.9);
    for (const x of [p.x0, p.x1]) b.sciana('z', x, z0, z1, 3.4, sciana);
    const tyl = p.z(GLEBIA);
    b.sciana('x', tyl, p.x0, p.x1, 3.4, sciana);
    const n = Math.max(2, Math.floor((p.x1 - p.x0) / 2.6));
    for (let i = 0; i < n; i++) { const x = p.x0 + ((i + 0.5) * (p.x1 - p.x0)) / n; if (!(Math.abs(x - herb) < 1.15)) b.blok(b.bialy, x, 0.98, tyl - p.s * 0.13, 1.5, 0.08, 0.2).naScianie(b.szyba, x, 2.05, tyl - p.s * 0.125, 1.35, 2, p.kat); }
  };
  const tabliczkaPokoju = (p: Pokoj, tekst: string, kolor: string, napis = tekst): void => { b.tabliczka(tekst, kolor, p.wejscie, 2.9, p.zw - p.s * 0.14, p.kat, 1.5); b.napisy.push({ x: p.x, z: p.z(p.s < 0 ? 4.6 : 5.6), tekst: napis }); };
  /** Z planu gracz staje w pokoju, przodem do gospodarza. */
  const stan = (p: Pokoj, x: number, gl: number): Punkt => ({ x, z: p.z(gl), kat: p.kat + PI });
  const krzeslo = (x: number, z: number): void => { b.mebel(b.czarny, x, 0.42, z, 0.5, 0.07, 0.46).blok(b.czarny, x, 0.49, z - 0.2, 0.46, 0.95, 0.06); for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.blok(b.czarny, x + i * 0.21, 0, z + k * 0.19, 0.05, 0.42, 0.05); };
  /** Czarny stół z figurką, jaki stoi pod ścianami holu. */
  const stolik = (x: number, z: number): void => { b.mebel(b.czarny, x, 0.74, z, 1.5, 0.07, 0.6); for (const s of [-1, 1]) b.blok(b.czarny, x + s * 0.6, 0, z, 0.12, 0.74, 0.5); b.walec(b.zelazo, x, 0.81, z, 0.1, 0.06).dodaj(b.zelazo, new CapsuleGeometry(0.07, 0.2, 4, 8).translate(x, 1.03, z)).dodaj(b.zelazo, new SphereGeometry(0.06, 8, 6).translate(x + 0.02, 1.24, z)); krzeslo(x - 1.1, z); krzeslo(x + 1.1, z); };

  // ----- Piętro: gabinety za galerią -----
  const gabinet = (p: Pokoj, id: string, nazwa: string, akcja: string, tekst: string, kolor: string, dywan: Material, herb: boolean): void => {
    wnetrze(p, parkiet, dywan, herb ? p.x + 0.7 : NaN); tabliczkaPokoju(p, tekst, kolor, herb ? 'Marszałek' : d.moje.skrot);
    const { za, goscie } = b.biurko(p.x + 0.7, p.z(4.5), p.s < 0 ? 1 : -1, 2.4);
    b.regalNa(p.x1 - 0.32, p.z(2.3), -PI / 2, 2.6).kwiat(p.x1 - 0.5, p.z(GLEBIA - 0.6)).kwiat(p.x0 + 0.5, p.z(GLEBIA - 0.6)).kanapa(mat({ color: 0x5b3326 }, true), p.x0 + 0.65, p.z(4.1), PI / 2, 2.2).obrazek(p.x0 > 0 ? 1 : 2, p.x0 + 0.15, 2, p.z(4.1), PI / 2);
    b.mebel(b.jasneDrewno, p.x0 + 1.75, 0, p.z(4.1), 0.6, 0.42, 1.1);
    if (herb) { b.godloNa(p.x + 0.7, 2.75, p.z(GLEBIA) - p.s * 0.2, p.kat); flagi(b, [[p.x - 0.9, 0, p.z(GLEBIA - 0.55), false], [p.x + 2.3, 0, p.z(GLEBIA - 0.55), true]], 2.3); }
    b.miejsca[id] = [za, ...goscie, { x: p.x - 1.2, y: 0, z: p.z(2.6), kat: p.kat + 0.5, siedzi: false }];
    b.cel(id, nazwa, akcja, p.x + 0.7, p.z(3.3), stan(p, p.x + 0.7, 1.5), 2.3);
  };
  const moj = pokoj(-13.4, 8.6, -1);
  gabinet(moj, 'biurko', d.mojeBiuro, 'Usiądź do dokumentów', d.mojeBiuro, d.moje.kolor, granat, false);
  b.naScianie(obraz(szyld(d.moje.skrot, d.moje.nazwa, d.moje.kolor, naKolorze(d.moje.kolor))), moj.x1 - 0.14, 1.95, moj.z(5), -PI / 2, 1.5, 1.5);
  gabinet(pokoj(-4.8, 9.2, -1), 'marszalek0', 'Gabinet marszałka Sejmu', 'Porządek obrad i rozmowa', d.marszalkowie[0], '#7a1f2b', chodnik, true);
  gabinet(pokoj(4.4, 8, -1), 'marszalek1', 'Gabinet marszałka Senatu', 'Porządek obrad i rozmowa', d.marszalkowie[1], '#2c3d72', granat, true);

  // ----- Korytarz klubów i kół: tym dłuższy, im więcej ich w izbach -----
  const SZER = 6.8;
  const KON = -14.4; // tu zaczyna się korytarz
  d.kluby.forEach((k, i) => {
    const p = pokoj(KON - SZER * (Math.floor(i / 2) + 1), SZER, i % 2 ? 1 : -1);
    wnetrze(p, parkiet, zielonyDywan); tabliczkaPokoju(p, k.skrot, k.kolor);
    b.miejsca[`klub/${k.id}`] = b.stol(p.x + 0.65, p.z(3.9), 1.35, 2.7, 'z', 7);
    b.naScianie(obraz(szyld(k.skrot, k.nazwa, k.kolor, naKolorze(k.kolor))), p.x1 - 0.14, 1.95, p.z(3.8), -PI / 2, 1.5, 1.5).regalNa(p.x0 + 0.32, p.z(4.4), PI / 2, 2).kwiat(p.x1 - 0.5, p.z(GLEBIA - 0.6)).mebel(b.drewno, p.x1 - 0.45, 0, p.z(0.75), 0.6, 0.85, 0.9).walec(b.czarny, p.x1 - 0.45, 0.85, p.z(0.65), 0.12, 0.34, 0.1, 12);
    b.cel(`klub/${k.id}`, k.nazwa, 'Porozmawiaj z klubem', p.x + 0.65, p.z(2), stan(p, p.x + 0.4, 0.9), 2);
  });
  const rzedow = Math.max(1, Math.ceil(d.kluby.length / 2));
  const L = KON - SZER * rzedow - 1.6;
  const [WSCH, POLUDNIE] = [16, 17];
  b.podloga(marmur, L, -KOR, -14, 0);
  b.sciana('x', -KOR, L, -14, WYS, biala, drzwi.pn.filter((x) => x.gdzie < -14), null).sciana('x', 0, L, -14, WYS, biala, drzwi.pd, null);
  b.sciana('z', L, -KOR, 0, WYS, biala, [{ gdzie: -KOR / 2, szer: 2.2, wys: 2.8, zamkniete: true }], null).tabliczka('SALE KOMISJI', '#4a5a49', L + 0.14, 3.3, -KOR / 2, PI / 2, 2.2);
  // Świetlik przez całą długość i niższy sufit nad kolumnami
  const [SRO, DLU] = [(L - 14) / 2, -14 - L];
  b.blok(b.lampa, SRO, WYS, -KOR / 2, DLU, 0.05, 2.5);
  for (const s of [-1, 1]) {
    b.blok(b.biel, SRO, 3.72, -KOR / 2 + s * 2.03, DLU, 0.42, 1.55).blok(b.bialy, SRO, 3.6, -KOR / 2 + s * 1.62, DLU, 0.14, 0.62);
    for (const r of [1.18, 1.3]) b.blok(fuga, SRO, 0, -KOR / 2 + s * r, DLU, 0.006, 0.05);
    b.blok(fuga, SRO, 0, -KOR / 2 + s * 2.62, DLU, 0.006, 0.05);
    for (let i = 0; i <= rzedow * 2; i++) b.slup(kolumna, KON - (i * SZER) / 2, -KOR / 2 + s * 1.98, 3.62, 0.22);
    for (let i = 0; i < rzedow; i++) b.naScianie(krata, KON - SZER * i - 1.7, 0.56, s < 0 ? -KOR + 0.115 : -0.115, 1.2, 0.78, s < 0 ? 0 : PI);
  }
  // Rząd bez pary: na wolnym miejscu wisi obraz zamiast drzwi
  for (let i = d.kluby.length; i < rzedow * 2; i++) b.obrazek(i, KON - SZER * (Math.floor(i / 2) + 0.75), 2, i % 2 ? -0.16 : -KOR + 0.16, i % 2 ? PI : 0, 1.8);

  // ----- Galeria nad holem -----
  for (const [x0, z0, x1, z1] of [[-14, -KOR, WSCH, 0], [-14, 0, -9, POLUDNIE], [11, 0, WSCH, POLUDNIE], [-9, 0, -5, 2.9]] as const) b.podloga(marmur, x0, z0, x1, z1);
  b.sufit(-14, -KOR, WSCH, POLUDNIE, WYS);
  b.sciana('x', -KOR, -14, WSCH, WYS, biala, drzwi.pn.filter((x) => x.gdzie > -14), null);
  b.sciana('z', -14, 0, POLUDNIE, WYS, biala, [], null).sciana('x', POLUDNIE, -14, -9, WYS, biala, [], null);
  b.sciana('z', WSCH, -KOR, POLUDNIE, WYS, biala, [{ gdzie: 3.6, szer: 2.9, wys: 3, zamkniete: true }], null).sciana('x', POLUDNIE, 11, WSCH, WYS, biala, [{ gdzie: 13.5, szer: 1.6, wys: 2.5, zamkniete: true }], null);
  // Wejście w korytarz
  for (const z of [-KOR + 0.2, -0.2]) b.blok(stopien, -14, 0, z, 0.5, 3.4, 0.4).zderz(-14, z, 0.5, 0.4, true);
  b.blok(b.bialy, -14, 3.4, -KOR / 2, 0.5, WYS - 3.4, KOR).tabliczka('KLUBY I KOŁA', '#4a5a49', -13.73, 3.72, -KOR / 2, PI / 2, 2);
  // Światło spod sufitu wzdłuż ściany z gabinetami i nad holem
  b.blok(b.lampa, 1, WYS - 0.05, -KOR + 0.5, 29, 0.05, 0.5);
  for (const x of [-4, 1, 6]) b.blok(b.lampa, x, WYS - 0.05, 9.5, 3.2, 0.05, 9);
  for (const x of [-11.5, 13.5]) b.blok(b.lampa, x, WYS - 0.05, 8.5, 0.6, 0.05, 13);
  for (const [x, z] of [[-9, 0], [-5, 0], [-1, 0], [3, 0], [7, 0], [11, 0], [-9, 2.9], [11, 2.9], [-9, 7.6], [11, 7.6], [-9, 12.3], [11, 12.3]] as const) b.slup(kolumna, x, z, WYS, 0.3);
  for (const x of [-7, 10.6]) b.mebel(b.czarny, x, 0, -KOR + 0.45, 1.5, 0.95, 0.5);
  for (const x of [-8.4, -5.6, 9.3, 12]) krzeslo(x, -KOR + 0.5);
  b.obrazek(0, 14.2, 2.1, -KOR + 0.16, 0, 1.9).obrazek(1, WSCH - 0.16, 2.1, -2.6, -PI / 2, 2.2).obrazek(2, WSCH - 0.16, 2.1, 9.6, -PI / 2, 2.2).kwiat(15.3, -5, 1.7);
  for (const z of [3, 7.5, 12]) b.obrazek(Math.round(z), -13.84, 2.15, z, PI / 2, 1.8);
  // Portal sali posiedzeń
  for (const s of [-1, 1]) b.slup(kolumna, 15.5, 3.6 + s * 2.05, WYS, 0.26).kwiat(15.4, 3.6 + s * 3.1, 1.7);
  b.blok(stopien, 15.75, 3.15, 3.6, 0.35, 0.55, 3.9).tabliczka('SALA POSIEDZEŃ', '#7a1f2b', 15.55, 3.43, 3.6, -PI / 2, 1.9);
  b.tabliczka('GALERIA DLA GOŚCI', '#7a1f2b', 13.5, 2.95, POLUDNIE - 0.14, PI, 1.9);
  // Media: konferencje przy balustradzie, a dalej kanapy. Mówca ma za plecami hol, więc kamery patrzą w głąb gmachu, a nie na ścianę
  const skora = mat({ color: 0x2b211c }, true);
  const lampaTv = jasny(0xcfe4ff);
  /** Kamera na statywie. `kat`: w którą stronę patrzy obiektyw. */
  const kamera = (x: number, z: number, kat: number, wys = 1.42, reflektor = false): void => {
    const [sx, sz] = [Math.sin(kat), Math.cos(kat)];
    for (let i = 0; i < 3; i++) { const a = kat + PI + (i * 2 * PI) / 3; b.pret(b.czarny, [x + Math.sin(a) * 0.38, 0, z + Math.cos(a) * 0.38], [x, wys - 0.12, z], 0.014, 5); }
    b.dodaj(b.czarny, new BoxGeometry(0.17, 0.22, 0.46).rotateY(kat).translate(x, wys, z)).dodaj(b.czarny, new CylinderGeometry(0.085, 0.06, 0.2, 12).rotateX(PI / 2).rotateY(kat).translate(x + sx * 0.32, wys, z + sz * 0.32)).dodaj(b.zelazo, new BoxGeometry(0.05, 0.05, 0.3).rotateY(kat).translate(x, wys + 0.17, z)).zderz(x, z, 0.55, 0.55);
    if (reflektor) b.dodaj(lampaTv, new BoxGeometry(0.22, 0.13, 0.05).rotateY(kat).translate(x + sx * 0.12, wys + 0.28, z + sz * 0.12));
  };
  const KM = 5.2; // środek stanowiska konferencyjnego
  const kostki = d.redakcje.map((r) => { const t = new CanvasTexture(etykieta(r.skrot, r.kolor, naKolorze(r.kolor))); t.colorSpace = SRGBColorSpace; return [mat({ color: new Color(r.kolor) }), obraz(t, true)] as const; });
  /** Mikrofon z kostką redakcji: gąbka, kostka i uchwyt. `kat`: skąd widać napis. */
  const mikrofon = (x: number, y: number, z: number, kat: number, nr: number): void => {
    b.dodaj(nr % 4 === 2 ? mat({ color: 0xb3202e }) : b.czarny, new CapsuleGeometry(0.036, 0.05, 4, 8).translate(x, y + 0.1, z)).walec(b.czarny, x, y - 0.12, z, 0.015, 0.16, 0.018, 8);
    const k = kostki[nr % Math.max(1, kostki.length)];
    if (!k) return;
    b.dodaj(k[0], new BoxGeometry(0.095, 0.07, 0.095).rotateY(kat).translate(x, y + 0.035, z));
    for (const s of [0, PI]) b.dodaj(k[1], new PlaneGeometry(0.16, 0.04).rotateY(kat + s).translate(x + Math.sin(kat + s) * 0.05, y + 0.035, z + Math.cos(kat + s) * 0.05));
  };
  for (let i = 0; i < 13; i++) {
    const [u, rzad] = [(i - 6) / 6, i % 3];
    const [x, y, zz] = [-10.12 - rzad * 0.11 - 0.12 * u * u, 1.2 - rzad * 0.09 + (i % 2) * 0.04, KM + u * 0.72];
    mikrofon(x, y, zz, -PI / 2, i);
    b.pret(b.czarny, [x, y - 0.1, zz], [-10.85 - rzad * 0.08, 0.02, KM + u * 1], 0.011, 5);
  }
  b.zderz(-10.5, KM, 0.75, 1.9);
  for (const [i, dz] of [-1.35, 0, 1.35].entries()) kamera(-12.65, KM + dz, PI / 2 - dz * 0.35, 1.46 + (i % 2) * 0.12, i !== 1);
  const siedzaMedia: Miejsce[] = [];
  for (const z of [10, 14.2]) {
    b.kanapa(skora, -13.15, z, PI / 2, 2.5).kanapa(skora, -10.15, z, -PI / 2, 2.5).mebel(b.czarny, -11.65, 0, z, 0.65, 0.42, 1.3).blok(b.papier, -11.6, 0.42, z + 0.2, 0.24, 0.02, 0.32).blok(b.zelazo, -11.7, 0.42, z - 0.25, 0.3, 0.02, 0.22);
    for (const [x, dz, kat] of [[-13.02, -0.6, PI / 2], [-13.02, 0.6, PI / 2], [-10.28, 0.4, -PI / 2]] as const) siedzaMedia.push({ x, y: 0, z: z + dz, kat, siedzi: true });
  }
  // Wejścia na żywo: reporter stoi tyłem do korytarza, twarzą do schodów i kamery
  b.miejsca['reporterzy'] = []; b.miejsca['operatorzy'] = [-1.35, 0, 1.35].map((dz) => ({ x: -13.35, y: 0, z: KM + dz, kat: PI / 2, siedzi: false }));
  for (const [i, [x, z]] of ([[-12.3, -1.25], [-9.7, -4.15]] as const).entries()) {
    b.miejsca['reporterzy'].push({ x, y: 0, z, kat: PI / 2, siedzi: false }); b.miejsca['operatorzy'].push({ x: x + 2.65, y: 0, z, kat: -PI / 2, siedzi: false });
    kamera(x + 1.95, z, -PI / 2, 1.5, true); mikrofon(x + 0.37, 1.38, z + 0.16, PI / 2, i + 1);
  }
  b.miejsca['dziennikarze'] = [{ x: -11.5, y: 0, z: KM - 0.75, kat: PI / 2, siedzi: false }, { x: -11.55, y: 0, z: KM + 0.7, kat: PI / 2, siedzi: false }, ...siedzaMedia];
  for (const m of [...b.miejsca['reporterzy'], ...b.miejsca['operatorzy'], ...b.miejsca['dziennikarze'].slice(0, 2)]) b.zderz(m.x, m.z, 0.3, 0.3);

  // ----- Balustrady i schody -----
  const [G, P] = [-DOL, PODEST - DOL];
  const pol = G + bieg(2.8);
  b.balustrada([-5, 0, 0.05], [11, 0, 0.05]).balustrada([-9, 0, 2.9], [-9, 0, POLUDNIE]).balustrada([11, 0, 2.9], [11, 0, POLUDNIE]).balustrada([-9, 0, 2.9], [-5, 0, 2.9]);
  for (const [x0, k] of [[0.6, -1], [5.4, 1]] as const) b.balustrada([x0, P, 2.9], [x0 + k * 2.3, pol, 2.9]).balustrada([x0 + k * 2.3, pol, 2.9], [x0 + k * 3.3, pol, 2.9]).balustrada([x0 + k * 3.3, pol, 2.9], [x0 + k * 5.6, 0, 2.9]).balustrada([x0 - k * 0.3, G, 5], [x0 - k * 0.3, P, 2.9]).zderz(x0 - k * 0.15, 2.9, 0.3, 0.1);
  // Od tego miejsca wszystko stoi na posadzce holu
  b.poziom = -DOL; b.niska = true;
  b.podloga(posadzka, -9, 0, 11, POLUDNIE);
  const klocek = (x: number, z: number, w: number, dl: number, h: number): void => { b.blok(gladka, x, 0, z, w, h - 0.05, dl).blok(stopien, x, h - 0.05, z, w + 0.02, 0.05, dl + 0.06); };
  klocek(3, 1.45, 4.8, 2.9, PODEST);
  for (let i = 0; i < 7; i++) klocek(3, 5 - 0.3 * (i + 0.5), 4.4, 0.3, (PODEST * (i + 1)) / 7);
  for (const [x0, k] of [[0.6, -1], [5.4, 1]] as const) {
    const r = (DOL - PODEST) / 16;
    for (let i = 0; i < 8; i++) { klocek(x0 + k * 0.2875 * (i + 0.5), 1.45, 0.2875, 2.9, PODEST + r * (i + 1)); klocek(x0 + k * (3.3 + 0.2875 * (i + 0.5)), 1.45, 0.2875, 2.9, PODEST + r * (9 + i)); }
    klocek(x0 + k * 2.8, 1.45, 1, 2.9, PODEST + r * 8);
  }
  // Ściany holu pod galerią i kamienny gzyms na wysokości piętra
  b.sciana('x', 2.8, -9, -5, DOL, dolna, [], null).sciana('z', -9.1, 2.8, POLUDNIE, DOL, dolna, [{ gdzie: 9.4, szer: 4, wys: 2.65, rama: b.bialy }], null).sciana('z', 11.1, 2.8, POLUDNIE, DOL, dolna, [{ gdzie: 11, szer: 2, wys: 2.5, zamkniete: true }], null);
  b.sciana('x', -0.1, -5, 11, DOL, dolna, [{ gdzie: 3, szer: 1.7, wys: 1.95, od: PODEST, rama: stopien }], null);
  b.poziom = 0;
  for (const [x, z, w, dl] of [[3, 0.02, 16, 0.24], [-9, 9.95, 0.24, 14.3], [11, 9.95, 0.24, 14.3], [-7, 2.9, 4.2, 0.24]] as const) b.blok(stopien, x, -0.32, z, w, 0.33, dl);
  b.poziom = -DOL;
  b.sciana('x', POLUDNIE, -9.1, 11.1, DOL + WYS, dolna, [{ gdzie: 2, szer: 3.2, wys: 2.8, zamkniete: true }], null).blok(stopien, 1, DOL - 0.3, POLUDNIE - 0.05, 20, 0.33, 0.3);
  for (const x of [-6, -2, 2, 6, 9.4]) b.naScianie(b.szyba, x, DOL + 2.1, POLUDNIE - 0.12, 1.9, 2.9, PI);
  // Marmurowy portal na podeście: przejście do Senatu
  for (const s of [-1, 1]) b.blok(stopien, 3 + s * 1.03, PODEST, 0.06, 0.32, 1.95, 0.2);
  b.blok(stopien, 3, PODEST + 1.93, 0.06, 2.4, 0.3, 0.24).tabliczka('SENAT', '#2c3d72', 3, PODEST + 2.08, 0.19, 0, 0.95);
  b.podloga(marmur, 1.9, -2.6, 4.1, 0, PODEST).blok(b.lampa, 3, PODEST + 2.02, -1.4, 2, 0.04, 2.2);
  for (const s of [-1, 1]) b.blok(b.bialy, 3 + s * 1, PODEST, -1.3, 0.08, 2.05, 2.5);
  b.blok(b.bialy, 3, PODEST, -2.6, 2.1, 2.05, 0.08).blok(b.stolarka, 3, PODEST, -2.52, 0.95, 1.9, 0.06).blok(b.plycina, 3, PODEST + 0.95, -2.49, 0.65, 0.75, 0.06).blok(b.plycina, 3, PODEST + 0.15, -2.49, 0.65, 0.65, 0.06).blok(b.zloto, 3.36, PODEST + 0.9, -2.46, 0.03, 0.14, 0.05);
  // Zasłony w wejściu do Sali Kolumnowej i smuga ciepłego światła na jej parkiecie
  const zaslona = mat({ color: 0x3d4a47 }, true);
  b.podloga(parkiet, -13.6, 7.2, -9, 11.6, 0.01).blok(mat({ color: 0x3a2a1c }), -13.6, 0, 9.4, 0.1, 2.8, 4.4);
  for (const s of [-1, 1]) {
    b.blok(mat({ color: 0x54402c }), -11.4, 0, 9.4 + s * 2.1, 4.4, 2.8, 0.1);
    const g = new PlaneGeometry(1, 1, 26, 12);
    const q = g.attributes['position']!;
    for (let i = 0; i < q.count; i++) {
      const [u, t] = [q.getX(i) + 0.5, 0.5 - q.getY(i)]; // od ściany do środka i od góry do dołu
      const zwis = t < 0.62 ? 1 - 0.78 * Math.pow(t / 0.62, 1.7) : 0.22 + 0.1 * ((t - 0.62) / 0.38);
      q.setXYZ(i, -9.02 + 0.07 * Math.sin(u * 40) * (0.5 + t * 0.5), 2.62 * (1 - t), 9.4 + s * (2 - 2.04 * u * zwis));
    }
    g.computeVertexNormals(); b.dodaj(zaslona, g).blok(b.mosiadz, -8.98, 0.98, 9.4 + s * 1.77, 0.1, 0.06, 0.5);
  }
  b.blok(mat({ color: 0x3a2c1e }), -11.4, 2.75, 9.4, 4.5, 0.06, 4.4).blok(zaslona, -9, 2.45, 9.4, 0.12, 0.22, 4).tabliczka('SALA KOLUMNOWA', '#5a4322', -8.98, 2.96, 9.4, PI / 2, 1.9);
  b.tabliczka('STOŁÓWKA', '#5a3a22', 10.98, 2.92, 11, -PI / 2, 1.7);
  // Pod schodami: gablota z laską marszałkowską, tablice pamiątkowe, czarne stoły
  b.mebel(b.stolarka, -4.6, 0, 3.35, 1.1, 0.25, 0.6).blok(b.stolarka, -4.6, 1.95, 3.35, 1.1, 0.12, 0.6).blok(b.bialy, -4.6, 0.25, 3.1, 1, 1.7, 0.03).walec(b.zloto, -4.6, 0.3, 3.35, 0.03, 1.45, 0.03, 8).dodaj(b.zloto, new SphereGeometry(0.08, 10, 8).translate(-4.6, 1.8, 3.35));
  for (const i of [-1, 1]) for (const k of [-1, 1]) b.blok(b.stolarka, -4.6 + i * 0.52, 0.25, 3.35 + k * 0.27, 0.05, 1.7, 0.05);
  const tablica = obraz(tablicaMarmur());
  b.naScianie(tablica, -3.3, 1.35, 2.99, 0.95, 1.4, 0).naScianie(tablica, 9.6, 1.35, 2.99, 0.95, 1.4, 0);
  stolik(-1.2, 3.55); stolik(7.6, 3.55);
  b.walec(b.mosiadz, 5.9, 0, 6, 0.28, 0.04).walec(b.mosiadz, 5.9, 0, 6, 0.025, 1.3, 0.025, 8).blok(b.mosiadz, 5.9, 1.05, 6, 0.8, 1.05, 0.04).zderz(5.9, 6, 0.6, 0.4).naScianie(jasny(0xdfe8df), 5.9, 1.57, 6.03, 0.72, 0.96, 0);
  // Straż przy wejściu
  b.mebel(b.stolarka, -2.2, 0, 14.9, 1.8, 1.05, 0.7).blok(stopien, -2.2, 1.05, 14.9, 1.9, 0.05, 0.8);
  for (const s of [-1, 1]) b.blok(b.bialy, 2 + s * 0.75, 0, 14.7, 0.14, 2.2, 0.5).zderz(2 + s * 0.75, 14.7, 0.14, 0.5);
  b.blok(b.bialy, 2, 2.2, 14.7, 1.64, 0.18, 0.5).kwiat(-8.4, 15.9, 1.8).kwiat(10.4, 15.9, 1.8).kwiat(10.4, 3.5, 1.8);
  b.poziom = 0; b.niska = false;

  b.miejsca['straz'] = [{ x: -2.2, y: G, z: 15.7, kat: PI, siedzi: false }, { x: 4, y: G, z: 15.4, kat: PI, siedzi: false }, { x: 14.9, y: 0, z: 1, kat: -PI / 2 + 0.3, siedzi: false }];
  for (const m of b.miejsca['straz']) b.zderz(m.x, m.z, 0.3, 0.3);
  // Rozmowy na boku: pary i trójki, środek przejść zostaje wolny
  const grupa = (x: number, z: number, n: number, y = 0): Miejsce[] => pow(n, (i) => { const a = (i * 2 * PI) / n + x; return { x: x + Math.sin(a) * 0.55, y, z: z + Math.cos(a) * 0.55, kat: a + PI, siedzi: false }; });
  b.miejsca['kuluary'] = [...grupa(-5.6, 7, 3, G), ...grupa(8.4, 8, 2, G), ...grupa(-6.6, 13, 2, G), ...grupa(7.4, 13.6, 3, G), ...grupa(12.6, 9, 3), ...grupa(12.4, -1.2, 2), ...grupa(-3.2, -1.1, 2), ...grupa(5.4, -1.1, 3)];
  for (const m of b.miejsca['kuluary']) b.zderz(m.x, m.z, 0.3, 0.3);

  b.cel('sejm', 'Sala posiedzeń Sejmu', 'Wejdź na salę', 15.7, 3.6, { x: 13.7, z: 3.6, kat: -PI / 2 }, 2.3)
    .cel('galeria', 'Galeria dla gości', 'Wejdź na galerię', 13.5, 16.8, { x: 13.5, z: 15.3, kat: PI }, 1.8)
    .cel('dziennikarze', 'Media na kanapach', 'Podejdź do dziennikarzy', -11.6, 8.9, { x: -11.65, z: 7.7, kat: 0 }, 1.9)
    .cel('konferencja', 'Miejsce na konferencje', 'Stań przed mikrofonami', -9.9, KM, { x: -9.62, z: KM, kat: -PI / 2 }, 1.5)
    .cel('relacja', 'Reporterzy na żywo', 'Udziel komentarza', -11.9, -1.6, { x: -11, z: -2.55, kat: -PI / 4 }, 1.7)
    .cel('komisje', 'Sale komisji', 'Wybierz komisję', L, -KOR / 2, { x: L + 1.5, z: -KOR / 2, kat: PI / 2 }, 2)
    .cel('senat', 'Sala posiedzeń Senatu', 'Przejdź do Senatu', 3, 0.2, { x: 3, z: 1.5, kat: 0 }, 1.6)
    .cel('kolumnowa', 'Sala Kolumnowa', 'Wejdź za zasłonę', -8.9, 9.4, { x: -7.4, z: 9.4, kat: PI / 2 }, 2)
    .cel('stolowka', 'Stołówka sejmowa', 'Wejdź na obiad', 10.9, 11, { x: 9.5, z: 11, kat: -PI / 2 }, 1.8)
    .cel('wyjscie', 'Wyjście na plac', 'Wyjdź z gmachu', 2, 17, { x: 2, z: 15.8, kat: PI }, 1.6);
  b.napisy.push({ x: 1.5, z: 10, tekst: 'Hol' }, { x: -11.6, z: 12.4, tekst: 'Media' }, { x: 18.6, z: 3.9, tekst: 'Sejm' }, { x: 3, z: 2.2, tekst: 'Senat' }, { x: -5.2, z: 9.8, tekst: 'Kolumnowa' }, { x: 7.8, z: 11.4, tekst: 'Stołówka' }, { x: 13.5, z: 14.6, tekst: 'Galeria' }, { x: L - 2.8, z: -2.5, tekst: 'Komisje' });
  const tam = (...l: [number, number][]): Trasa => [...l, ...l.slice(1, -1).reverse()];
  return b.skoncz({
    wejscie: { x: 2, z: 13.4, kat: PI }, gdzie: (x, z) => x > L && x < WSCH && z > -KOR - GLEBIA && z < POLUDNIE, y: wysokosc,
    trasy: [tam([L + 1.6, -2.4], [14, -2.9]), tam([13.2, -3.6], [L + 2.4, -3.3]), tam([-2.4, 12], [2.2, 6.6], [2.6, 1.6], [-7, 1.6], [-7, -2], [KON - 5, -2.6]), tam([6.4, 11.8], [4, 7.2], [3.6, 1.3], [12.4, 1.3], [13.2, 5.6]), tam([KON - 3, -2.8], [-8.2, -2.2]), tam([-3.6, 11], [4.6, 10.4], [8.6, 10.6])],
    zasieg: (WSCH - L) / 2 + 3, srodek: (WSCH + L) / 2, sila: 0.7, niebo: 2.1,
  });
}

// ---------- Sala Kolumnowa i stołówka ----------

/** Sala narad klubów i wysłuchań: dwa rzędy białych kolumn, stół prezydialny i krzesła dla gości. */
export function salaKolumnowa(): Strefa {
  const b = new Dom();
  const [X, Z, H] = [11, 7, 5.2];
  const [sciana, parkiet, kolumna, czerwony] = [mat({ map: sztukateria('#f2ecdc', '#e9e1cd', H) }), mat({ map: drewno('#a87a4c', 21) }), mat({ map: zlobki(), color: 0xffffff, emissive: 0x2c2a24 }), mat({ map: wykladzina('#8f2230') })];
  b.podloga(parkiet, -X, -Z, X, Z).sufit(-X, -Z, X, Z, H).blok(czerwony, 0.6, 0, 0, 14, 0.012, 1.5);
  b.sciana('x', -Z, -X, X, H, sciana, [], null).sciana('x', Z, -X, X, H, sciana, [], null).sciana('z', -X, -Z, Z, H, sciana, [], null).sciana('z', X, -Z, Z, H, sciana, [{ gdzie: 0, szer: 2.6, wys: 2.9, zamkniete: true }], null);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.slup(kolumna, -8.6 + i * 3.5, s * 4.9, H, 0.34);
  for (let i = 0; i < 5; i++) b.naScianie(b.szyba, -6.9 + i * 3.5, 2.75, -Z + 0.12, 1.8, 3.2, 0).obrazek(i, -6.9 + i * 3.5, 2.5, Z - 0.16, PI, 1.7);
  // Żyrandole: pierścień świec na mosiężnej obręczy
  for (const x of [-5, 0.5, 6]) { b.dodaj(b.mosiadz, new TorusGeometry(0.75, 0.03, 6, 28).rotateX(PI / 2).translate(x, H - 1.3, 0)).walec(b.mosiadz, x, H - 1.3, 0, 0.02, 1.3, 0.02, 6); for (let i = 0; i < 12; i++) { const a = (i * PI) / 6; b.dodaj(b.lampa, new SphereGeometry(0.075, 8, 6).translate(x + Math.sin(a) * 0.75, H - 1.2, Math.cos(a) * 0.75)); } }
  // Prezydium na podwyższeniu
  b.blok(b.drewno, -9.6, 0, 0, 2.6, 0.001, 7).mebel(b.drewno, -8.5, 0, 0, 0.8, 0.78, 5.4).blok(b.bialy, -8.5, 0.78, 0, 0.9, 0.04, 5.5);
  b.miejsca['prezydium'] = [-1.8, 0, 1.8].map((z) => b.siedzenie('skora', -9.4, z, PI / 2));
  for (const z of [-1.8, 0, 1.8]) b.walec(b.czarny, -8.4, 0.82, z, 0.05, 0.02).pret(b.czarny, [-8.4, 0.82, z], [-8.62, 1.12, z], 0.009);
  b.godloNa(-X + 0.15, 3.4, 0, PI / 2, 1.2); flagi(b, [[-10.3, 0, -2.6, false], [-10.3, 0, 2.6, true]], 2.9);
  b.miejsca['goscie'] = [];
  for (let r = 0; r < 6; r++) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.miejsca['goscie'].push(b.siedzenie('goscie', -5.2 + r * 1.35, s * (1.25 + i * 0.68), -PI / 2));
  // Stół z materiałami organizacji
  b.mebel(b.jasneDrewno, 7.2, 0, -6.1, 2.6, 0.8, 0.7);
  for (let i = 0; i < 6; i++) b.blok([b.papier, b.szyba, mat({ color: 0x4d7a9a })][i % 3]!, 6.2 + i * 0.4, 0.8, -6.1, 0.24, 0.03 + (i % 3) * 0.03, 0.32);
  b.miejsca['stol'] = [{ x: 7.2, y: 0, z: -6.62, kat: 0, siedzi: false }]; b.kwiat(10.3, -6.3, 1.8).kwiat(10.3, 6.3, 1.8);
  b.cel('narada', 'Stół prezydialny', 'Zwołaj naradę klubu', -8.2, 0, { x: -6.6, z: 0, kat: -PI / 2 }, 2)
    .cel('wysluchanie', 'Wysłuchanie publiczne', 'Porozmawiaj z organizacjami', 7.2, -5.8, { x: 7.2, z: -4.4, kat: PI }, 2)
    .cel('drzwi', 'Wyjście', 'Wróć do holu', X, 0, { x: X - 1.5, z: 0, kat: -PI / 2 }, 1.9);
  b.napisy.push({ x: -8.6, z: 3.6, tekst: 'Prezydium' }, { x: 7.4, z: -3.2, tekst: 'Organizacje' }, { x: 9.4, z: 1.4, tekst: 'Hol' });
  return b.skoncz({ wejscie: { x: X - 1.5, z: 0, kat: -PI / 2 }, gdzie: (x, z) => Math.abs(x) < X && Math.abs(z) < Z, trasy: [[[8.8, 4.1], [-6.4, 4.1]]], zasieg: 14, sila: 0.8, niebo: 2.05 });
}
export const STOLIKOW = 10;
/** Stołówka: lada, okna na ogród i stoliki, przy których siedzą razem ludzie z różnych partii. Jedno krzesło przy każdym jest wolne dla gracza. */
export function stolowka(): Strefa {
  const b = new Dom();
  const [X, Z, H] = [10.5, 7, 3.7];
  const [sciana, plytki, posadzka, blat, sok, zupa, chleb] = [mat({ color: 0xf1ead6 }), mat({ map: kamien('#dfe6e0', [0.3, 0.3], 14, true) }), mat({ map: szachownica() }), mat({ color: 0xece3cf }), mat({ color: 0xd9822b }), mat({ color: 0xb8432c }), mat({ color: 0xc08a4a })];
  b.podloga(posadzka, -X, -Z, X, Z).sufit(-X, -Z, X, Z, H);
  b.sciana('x', -Z, -X, X, H, plytki, [], null).sciana('x', Z, -X, X, H, sciana, [{ gdzie: -8, szer: 2, wys: 2.5, zamkniete: true }]).sciana('z', -X, -Z, Z, H, sciana).sciana('z', X, -Z, Z, H, sciana);
  for (const x of [-6.5, -2, 2.5, 7]) for (const z of [-1.5, 3.5]) b.dodaj(b.lampa, new CylinderGeometry(0.34, 0.42, 0.16, 20).translate(x, H - 0.95, z)).walec(b.zelazo, x, H - 0.9, z, 0.012, 0.9, 0.012, 5);
  for (const z of [-3.6, -0.6, 2.4, 5.2]) b.naScianie(b.szyba, X - 0.13, 2.2, z, 1.9, 2.2, -PI / 2);
  for (const [i, x] of [-3.6, 0.6, 4.8].entries()) b.obrazek(i, x, 2.2, Z - 0.16, PI, 1.7);
  // Lada z szybą, garnkami i tablicą dnia
  b.mebel(b.jasneDrewno, 0, 0, -5.2, 12, 0.92, 0.8).blok(b.bialy, 0, 0.92, -5.2, 12.2, 0.05, 0.95).mebel(b.bialy, 0, 0, -6.65, 12, 0.9, 0.5);
  b.blok(mat({ color: 0xcfe3e6, transparent: true, opacity: 0.35 }), -1.5, 0.97, -5.35, 6.5, 0.5, 0.04);
  for (let i = 0; i < 7; i++) { const x = -4.2 + i * 0.9; b.walec(b.czarny, x, 0.97, -5.05, 0.24, 0.13, 0.27, 16).walec([zupa, chleb, b.zielen, sok][i % 4]!, x, 1.08, -5.05, 0.22, 0.03, 0.22, 16); }
  for (let i = 0; i < 9; i++) b.walec(b.bialy, 2.6 + (i % 3) * 0.28, 0.97, -5.3 + Math.floor(i / 3) * 0.2, 0.1, 0.05 + (i % 4) * 0.05, 0.12, 12);
  b.walec(b.czarny, 4.6, 0.97, -5.2, 0.2, 0.5, 0.17, 14).tabliczka('DANIE DNIA: PIEROGI', '#2c3a30', -1.5, 2.65, -Z + 0.14, 0, 3.4).tabliczka('KOMPOT 6 ZŁ', '#2c3a30', 3.6, 2.65, -Z + 0.14, 0, 2.2);
  b.miejsca['bufet'] = [-2.4, 2.2].map((x) => ({ x, y: 0, z: -5.95, kat: 0, siedzi: false }));
  b.miejsca['kolejka'] = [0.8, 1.6].map((x) => ({ x, y: 0, z: -4.2, kat: PI, siedzi: false })); for (const m of b.miejsca['kolejka']) b.zderz(m.x, m.z, 0.3, 0.3);
  // Stoliki: trzy zajęte krzesła i jedno wolne, od strony przejścia
  for (let i = 0; i < STOLIKOW; i++) {
    const [x, z] = [-7.6 + (i % 5) * 3.8, i < 5 ? -1.6 : 3.2];
    b.mebel(blat, x, 0.72, z, 1.15, 0.05, 1.15).walec(b.zelazo, x, 0, z, 0.05, 0.72, 0.05, 8).walec(b.zelazo, x, 0, z, 0.32, 0.03);
    b.miejsca[`stolik/${i}`] = [b.siedzenie('stol', x - 0.95, z, PI / 2), b.siedzenie('stol', x, z - 0.95, 0), b.siedzenie('stol', x + 0.95, z, -PI / 2)];
    b.siedzenie('stol', x, z + 0.95, PI);
    for (const [k, [dx, dz]] of ([[-0.35, 0], [0, -0.35], [0.35, 0]] as const).entries()) b.walec(b.bialy, x + dx, 0.77, z + dz, 0.12, 0.015, 0.14, 14).walec([chleb, zupa, b.zielen][(i + k) % 3]!, x + dx, 0.785, z + dz, 0.09, 0.02, 0.08, 10).walec([sok, b.szyba][(i + k) % 2]!, x + dx * 0.6 + 0.16, 0.77, z + dz * 0.6 + 0.16, 0.035, 0.12, 0.04, 8);
    b.cel(`stolik/${i}`, `Stolik ${i + 1}`, 'Dosiądź się', x, z, { x: x + 0.35, z: z + 1.55, kat: PI + 0.2 }, 1.85);
  }
  b.kwiat(-9.8, -4, 1.7).kwiat(9.8, 6.3, 1.7).mebel(b.drewno, -5.4, 0, 6.5, 1.3, 1, 0.5);
  b.cel('bufet', 'Lada', 'Posłuchaj plotek przy ladzie', -1.6, -4.9, { x: -1.6, z: -3.6, kat: PI }, 1.7)
    .cel('drzwi', 'Wyjście', 'Wróć do holu', -8, Z, { x: -8, z: 5.7, kat: PI }, 1.7);
  b.napisy.push({ x: 0, z: -5.7, tekst: 'Lada' }, { x: -8, z: 6.2, tekst: 'Hol' });
  return b.skoncz({ wejscie: { x: -8, z: 5.6, kat: 2.5 }, gdzie: (x, z) => Math.abs(x) < X && Math.abs(z) < Z, trasy: [[[-9.6, 0.9], [9.6, 0.9]], [[8.6, 5.3], [-6, 5.3]]], zasieg: 13, sila: 0.85, niebo: 2.05 });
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
