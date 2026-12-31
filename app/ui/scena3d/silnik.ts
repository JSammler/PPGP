/** Kamera z oczu polityka: obrót o 360 stopni, przybliżenie, przejścia między miejscami, wskazywanie ludzi. Jedno płótno na całą grę. */
import { NeutralToneMapping, CanvasTexture, Color, PCFShadowMap, PerspectiveCamera, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { naKolorze } from '../czesci.tsx';
import { chwilaGlosu, koniecRundy, tempo } from '../format.ts';
import { oczy, Tlum, type Figura, type Miejsce, type Znacznik } from './ludzie.ts';
import { etykieta } from './tekstury.ts';
import type { Strefa } from './budynki.ts';
import { przesun, type Punkt, type Teren } from './teren.ts';
import { wnetrze, zwolnij, type Pokoj, type Wnetrze } from './wnetrza.ts';

export interface Kadr { x: number; y: number; z: number; /** Obrót w poziomie; zero patrzy w stronę +z. */ kat: number; nachylenie: number; pole: number; /** Czyimi oczami patrzymy: tej osoby nie rysujemy. */ kto: string | null }
export interface Klub { nazwa: string; kolor: string; partia: string }
interface Glosowanie { glosy: Readonly<Record<string, string>>; ujawnione: number; kolory: readonly string[] | null }
/** Ktoś, kto chodzi tam i z powrotem między punktami. */
interface Wedrowiec { i: number; trasa: readonly (readonly [number, number])[]; cel: number; tempo: number }
const OCZY = 1.66;
/** Po tylu milisekundach bez ruchu gracza ludzie w korytarzach przystają, żeby gra nie zużywała baterii. */
const BEZCZYNNOSC = 25_000;
interface Ruch { i: number; z: Miejsce; do: Miejsce; od: number; czas: number; idzie: boolean }
export const bezRuchu = (): boolean => document.documentElement.dataset['ruch'] === 'false' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const kat = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const lagodnie = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Kadr z oczu osoby na danym miejscu. */
export const zOczu = (m: Miejsce, kto: string | null, na?: readonly [number, number, number]): Kadr => {
  const y = oczy(m);
  // Oczy są odrobinę przed głową, żeby fotel i sąsiedzi nie zasłaniali widoku
  const [x, z] = [m.x + Math.sin(m.kat) * 0.12, m.z + Math.cos(m.kat) * 0.12];
  if (!na) return { x, y, z, kat: m.kat, nachylenie: m.siedzi ? -0.04 : -0.02, pole: 68, kto };
  const [dx, dy, dz] = [na[0] - x, na[1] - y, na[2] - z];
  return { x, y, z, kat: Math.atan2(dx, dz), nachylenie: Math.atan2(dy, Math.hypot(dx, dz)), pole: 62, kto };
};

export class Silnik {
  readonly plotno: HTMLCanvasElement;
  private readonly r: WebGLRenderer;
  private readonly kamera = new PerspectiveCamera(65, 16 / 9, 0.08, 90);
  private scena = new Scene();
  private tlum: Tlum | null = null;
  pokoj: Wnetrze | null = null;
  private etykiety: Sprite[] = [];
  private kadr: Kadr = { x: 0, y: 2, z: 10, kat: Math.PI, nachylenie: 0, pole: 65, kto: null };
  private przejscie: { z: Kadr; do: Kadr; od: number } | null = null;
  private ruchy: Ruch[] = [];
  private mowca = -1;
  private gestykuluje = false;
  private oklaskiDo = 0;
  private rece = new Map<number, number>();
  private brudne = true;
  /** Ostatnie rysowanie, wygładzony odstęp klatek w ruchu i jakość obrazu: na słabym sprzęcie maleje sama. */
  private rysowano = 0;
  private odstep = 16;
  private ciagle = 0;
  private jakosc = 2;
  private ostra = true;
  private klatka = 0;
  private kontener: HTMLElement | null = null;
  private obserwator: ResizeObserver | null = null;
  private wskazniki = new Map<number, { x: number; y: number }>();
  private przesuniecie = 0;
  private klucz = '';
  /** Kto jest pod wskaźnikiem i gdzie na obrazie (0-1). */ naNajechanie: ((id: string | null, x: number, y: number) => void) | null = null;
  naWybor: ((id: string) => void) | null = null;
  naObrot: ((kat: number) => void) | null = null;
  kolkoPrzybliza = false;
  /** Spacer: gdzie wolno iść. Bez niego kamera siedzi w miejscu. */
  private spacer: Teren | null = null;
  private strefa: Strefa | null = null;
  private klawisze = new Set<string>();
  private drazek: readonly [number, number] = [0, 0];
  private poprzednio = 0;
  private krokow = 0;
  private chodzono = 0;
  private podloga = 0;
  private ruszono = 0;
  private wedrowcy: Wedrowiec[] = [];
  private ukryciWCieniu: number[] = [];
  /** Uproszczone postacie: od razu na ekranach dotykowych, a gdzie indziej dopiero, gdy obraz się zacina. */
  oszczednie = matchMedia('(pointer: coarse)').matches;
  naOszczednie: (() => void) | null = null;
  /** Gdzie stoi gracz: wołane w każdej klatce ruchu. */ naKrok: ((p: Punkt) => void) | null = null;

  constructor() {
    this.r = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.r.toneMapping = NeutralToneMapping; this.r.toneMappingExposure = 0.9;
    this.plotno = this.r.domElement;
    const c = this.plotno;
    c.tabIndex = 0;
    c.addEventListener('pointerdown', (e) => { this.wskazniki.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.przesuniecie = 0; try { c.setPointerCapture(e.pointerId); } catch { /* wskaźnik już puszczony */ } });
    c.addEventListener('pointermove', (e) => this.ruchWskaznika(e));
    const pusc = (e: PointerEvent): void => { const byl = this.wskazniki.delete(e.pointerId); if (byl && e.type === 'pointerup' && this.przesuniecie < 6 && !this.wskazniki.size) { const i = this.pod(e); if (i >= 0) this.naWybor?.(this.tlum!.figury[i]!.id); } };
    c.addEventListener('pointerup', pusc); c.addEventListener('pointercancel', pusc);
    c.addEventListener('pointerleave', () => this.naNajechanie?.(null, 0, 0));
    c.addEventListener('wheel', (e) => { if (!this.kolkoPrzybliza && !e.ctrlKey) return; e.preventDefault(); this.przybliz(e.deltaY > 0 ? 1.08 : 0.92); }, { passive: false });
    c.addEventListener('keydown', (e) => {
      if (this.spacer) return;
      const o = { ArrowLeft: [0.14, 0], ArrowRight: [-0.14, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] }[e.key];
      if (o) this.obroc(o[0]!, o[1]!); else if (e.key === '+' || e.key === '=') this.przybliz(0.88); else if (e.key === '-') this.przybliz(1.14); else return;
      e.preventDefault(); e.stopPropagation();
    });
    c.addEventListener('webglcontextlost', (e) => e.preventDefault());
    c.addEventListener('webglcontextrestored', () => { this.r.shadowMap.needsUpdate = true; this.zadaj(); });
  }

  // ---------- Osadzenie na stronie ----------

  zamontuj(e: HTMLElement): void {
    this.kontener = e;
    e.prepend(this.plotno);
    this.obserwator = new ResizeObserver(() => this.rozmiar());
    this.obserwator.observe(e);
    this.rozmiar();
    if (!this.klatka) this.klatka = requestAnimationFrame(this.petla);
  }
  odmontuj(e: HTMLElement): void {
    if (this.kontener !== e) return;
    this.obserwator?.disconnect(); this.obserwator = null;
    this.kontener = null; this.naNajechanie = this.naWybor = this.naObrot = null; this.naKrok = this.naOszczednie = null; this.zakonczSpacer();
    this.wskazniki.clear();
    cancelAnimationFrame(this.klatka); this.klatka = 0;
    this.plotno.remove();
  }
  private rozmiar(): void {
    const e = this.kontener;
    if (!e || !e.clientWidth || !e.clientHeight) return;
    this.r.setPixelRatio(Math.min(this.jakosc, devicePixelRatio));
    this.ostra = this.jakosc >= Math.min(2, devicePixelRatio);
    this.r.setSize(e.clientWidth, e.clientHeight, false);
    this.kamera.aspect = e.clientWidth / e.clientHeight;
    this.zadaj();
  }
  private zadaj(): void { this.brudne = true; }

  // ---------- Spacer ----------

  /** Stawia gracza na ziemi. Od tej chwili klawisze i drążek poruszają kamerą. */
  zacznijSpacer(t: Teren, p: Punkt): void {
    this.spacer = t; this.klawisze.clear(); this.drazek = [0, 0]; this.krokow = 0; this.ruszono = performance.now();
    this.podloga = t.y(p.x, p.z);
    this.patrz({ x: p.x, y: this.podloga + OCZY, z: p.z, kat: p.kat, nachylenie: -0.03, pole: 70, kto: null }, true);
    this.naKrok?.(p);
  }
  zakonczSpacer(): void { this.spacer = null; this.klawisze.clear(); this.drazek = [0, 0]; }
  klawisz(kod: string, wcisniety: boolean): void { if (wcisniety) this.klawisze.add(kod); else this.klawisze.delete(kod); }
  stoj(): void { this.klawisze.clear(); this.drazek = [0, 0]; }
  /** Drążek na ekranie dotykowym: w bok i do przodu, od -1 do 1. */
  ster(bok: number, przod: number): void { this.drazek = [bok, przod]; }
  gdzie(): Punkt { return { x: this.kadr.x, z: this.kadr.z, kat: this.kadr.kat }; }
  private idzie(dt: number): void {
    const t = this.spacer!;
    const k = (...l: string[]): number => (l.some((x) => this.klawisze.has(x)) ? 1 : 0);
    const obrot = k('ArrowLeft', 'KeyQ') - k('ArrowRight');
    let [przod, bok] = [k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + this.drazek[1], k('KeyD') - k('KeyA') + this.drazek[0]];
    const dl = Math.hypot(przod, bok);
    const cel = t.y(this.kadr.x, this.kadr.z);
    if (!obrot && dl < 0.05 && Math.abs(cel - this.podloga) < 0.004) return;
    this.przejscie = null;
    if (dl > 1) { przod /= dl; bok /= dl; }
    const a = kat(this.kadr.kat + obrot * dt * 1.9);
    const v = (k('ShiftLeft', 'ShiftRight') ? 5.6 : 3.1) * dt;
    const [x, z] = przesun(t, this.kadr.x, this.kadr.z, (Math.sin(a) * przod - Math.cos(a) * bok) * v, (Math.cos(a) * przod + Math.sin(a) * bok) * v);
    this.krokow += Math.hypot(x - this.kadr.x, z - this.kadr.z);
    this.podloga += (t.y(x, z) - this.podloga) * Math.min(1, dt * 11);
    if (Math.abs(t.y(x, z) - this.podloga) < 0.004) this.podloga = t.y(x, z);
    // Lekkie kołysanie w rytmie kroków
    this.kadr = { ...this.kadr, x, z, kat: a, y: this.podloga + OCZY + (bezRuchu() ? 0 : Math.sin(this.krokow * 4.1) * 0.022) };
    this.ruszono = performance.now(); this.brudne = true;
    this.naKrok?.({ x, z, kat: a });
  }
  /** Przechodnie poruszają się do 30 razy na sekundę: tyle wystarcza, gdy gracz stoi. */
  private chodza(teraz: number): void {
    const t = this.tlum;
    if (teraz - this.chodzono < 32) return;
    const dt = Math.min(0.1, (teraz - this.chodzono) / 1000);
    this.chodzono = teraz;
    if (!t || !this.wedrowcy.length || this.ukryciWCieniu.length || bezRuchu() || teraz - this.ruszono > BEZCZYNNOSC) return;
    for (const w of this.wedrowcy) {
      const s = t.stany[w.i]!;
      const [cx, cz] = w.trasa[w.cel]!;
      const [dx, dz] = [cx - s.miejsce.x, cz - s.miejsce.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.15) { w.cel = (w.cel + 1) % w.trasa.length; continue; }
      // Ustępuje graczowi, zamiast przez niego przechodzić
      const [px, pz] = [this.kadr.x - s.miejsce.x, this.kadr.z - s.miejsce.z];
      if (Math.hypot(px, pz) < 1.15 && px * dx + pz * dz > 0) continue;
      const v = Math.min(d, w.tempo * dt);
      const a = Math.atan2(dx, dz);
      const x = s.miejsce.x + (dx / d) * v;
      const z = s.miejsce.z + (dz / d) * v;
      s.miejsce = { x, z, y: (this.spacer?.y(x, z) ?? 0) + Math.abs(Math.sin((teraz / 1000) * w.tempo * 4.4)) * 0.028, kat: s.miejsce.kat + kat(a - s.miejsce.kat) * Math.min(1, dt * 6), siedzi: false };
      t.ustaw(w.i);
    }
    t.gotowe(); this.brudne = true;
  }

  // ---------- Kamera ----------

  obroc(dx: number, dy: number): void { this.przejscie = null; this.kadr = { ...this.kadr, kat: kat(this.kadr.kat + dx), nachylenie: Math.max(-1.35, Math.min(1.35, this.kadr.nachylenie + dy)) }; this.zadaj(); }
  przybliz(k: number): void { this.przejscie = null; this.kadr = { ...this.kadr, pole: Math.max(14, Math.min(88, this.kadr.pole * k)) }; this.zadaj(); }
  /** Płynny obrót o zadany kąt, dla przycisków. */
  skrec(dx: number): void { const z = this.przejscie?.do ?? this.kadr; this.patrz({ ...z, kat: kat(z.kat + dx) }); }
  /** Przesiada kamerę na inne miejsce. */
  patrz(k: Kadr, odRazu = false): void {
    this.ukryj(k.kto);
    this.tlum?.patrzyZ(k.x, k.z);
    if (odRazu || bezRuchu()) { this.przejscie = null; this.kadr = k; } else this.przejscie = { z: this.kadr, do: k, od: performance.now() };
    this.zadaj();
  }
  private ukryj(id: string | null): void {
    const t = this.tlum;
    this.kadr = { ...this.kadr, kto: id };
    if (!t) return;
    const n = t.numer(id);
    t.stany.forEach((s, i) => { if (s.ukryta !== (i === n)) { s.ukryta = i === n; t.ustaw(i); } });
    t.gotowe();
  }
  private ruchWskaznika(e: PointerEvent): void {
    const byl = this.wskazniki.get(e.pointerId);
    if (!byl) { const i = this.pod(e); const b = this.plotno.getBoundingClientRect(); this.plotno.style.cursor = i >= 0 ? 'pointer' : 'grab'; this.naNajechanie?.(i >= 0 ? this.tlum!.figury[i]!.id : null, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); return; }
    const [dx, dy] = [e.clientX - byl.x, e.clientY - byl.y];
    this.przesuniecie += Math.abs(dx) + Math.abs(dy);
    if (this.wskazniki.size === 2) {
      const [a, b] = [...this.wskazniki.entries()].find(([id]) => id !== e.pointerId)!;
      void a;
      const [przed, po] = [Math.hypot(byl.x - b.x, byl.y - b.y), Math.hypot(e.clientX - b.x, e.clientY - b.y)];
      if (przed > 10 && po > 10) this.przybliz(przed / po);
    } else if (this.przesuniecie >= 4) { const s = (this.kadr.pole * Math.PI) / 180 / Math.max(200, this.plotno.clientHeight); this.obroc(dx * s, dy * s); this.plotno.style.cursor = 'grabbing'; }
    this.wskazniki.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  /** Najbliższa osoba pod wskaźnikiem: promień kamery przeciw kulom głowy i tułowia. */
  private pod(e: PointerEvent): number {
    const t = this.tlum;
    if (!t) return -1;
    const b = this.plotno.getBoundingClientRect();
    const o = this.kamera.position;
    const d = new Vector3(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, 0.5).unproject(this.kamera).sub(o).normalize();
    let [naj, dl] = [-1, Infinity];
    t.stany.forEach((s, i) => {
      if (s.ukryta) return;
      const y = oczy(s.miejsce);
      for (const [dy, r] of [[0, 0.17], [-0.42, 0.27]] as const) {
        const [x, yy, z] = [s.miejsce.x - o.x, y + dy - o.y, s.miejsce.z - o.z];
        const q = x * d.x + yy * d.y + z * d.z;
        if (this.spacer && (q > 7 || this.spacer.zaslania(o.x, o.z, s.miejsce.x, s.miejsce.z))) continue;
        if (q > 0.2 && q < dl && x * x + yy * yy + z * z - q * q < r * r) { naj = i; dl = q; }
      }
    });
    return naj;
  }

  // ---------- Treść sceny ----------

  /** Ustawia salę i ludzi. Ten sam skład nie buduje się drugi raz. `obsadz` rozdziela ludzi po miejscach wybranej sali. */
  pokaz(pokoj: Pokoj, ile: number, klucz: string, obsadz: (w: Wnetrze) => readonly Figura[], kluby: readonly Klub[] = []): void {
    const k = `${pokoj}/${ile}/${klucz}`;
    if (k === this.klucz) return;
    const w = wnetrze(pokoj, ile);
    this.pokoj = w;
    this.wstaw(k, w.grupa, obsadz(w), w.etykiety, kluby, 0x1c1a17, null);
  }
  /** Budynek do spaceru. W pamięci jest tylko ten, w którym stoi gracz. */
  pokazStrefe(klucz: string, buduj: () => Strefa, obsadz: (s: Strefa) => { ludzie: readonly Figura[]; trasy: Readonly<Record<string, readonly (readonly [number, number])[]>> }): Strefa {
    const k = `strefa/${klucz}/${this.oszczednie}`;
    if (k === this.klucz && this.strefa) return this.strefa;
    const s = buduj();
    this.pokoj = null;
    const { ludzie, trasy } = obsadz(s);
    this.wstaw(k, s.grupa, ludzie, 0, [], s.tlo, s);
    const t = this.tlum!;
    this.wedrowcy = Object.entries(trasy).flatMap(([id, trasa], n) => { const i = t.numer(id); return i < 0 ? [] : [{ i, trasa, cel: 0, tempo: 1.05 + (n % 4) * 0.12 }]; });
    // Cienie liczą się raz, więc przechodnie pojawiają się dopiero po nich: inaczej ich cień zostałby na podłodze
    this.ukryciWCieniu = this.wedrowcy.map((x) => x.i);
    for (const i of this.ukryciWCieniu) { t.stany[i]!.ukryta = true; t.ustaw(i); }
    t.gotowe();
    return s;
  }
  private wstaw(klucz: string, grupa: Strefa['grupa'], ludzie: readonly Figura[], etykiety: number, kluby: readonly Klub[], tlo: number, strefa: Strefa | null): void {
    this.klucz = klucz;
    if (this.strefa) zwolnij(this.strefa.grupa);
    this.strefa = strefa; this.wedrowcy = []; this.ukryciWCieniu = [];
    this.tlum?.usun();
    this.ruchy = []; this.rece.clear(); this.mowca = -1; this.gestykuluje = false; this.oklaskiDo = 0;
    for (const s of this.etykiety) { (s.material as SpriteMaterial).map?.dispose(); s.material.dispose(); }
    this.tlum = new Tlum(ludzie, this.oszczednie && /spacer|strefa/.test(klucz));
    this.scena = new Scene();
    this.scena.background = new Color(tlo);
    this.scena.add(grupa, this.tlum.grupa);
    this.etykiety = kluby.flatMap((kl) => {
      const l = this.tlum!.figury.filter((f) => f.partia === kl.partia && f.miejsce.z > 0);
      if (l.length < 3) return [];
      const [x, z] = [l.reduce((a, f) => a + f.miejsce.x, 0) / l.length, l.reduce((a, f) => a + f.miejsce.z, 0) / l.length];
      const d = Math.max(...l.map((f) => Math.hypot(f.miejsce.x, f.miejsce.z))) / Math.max(1, Math.hypot(x, z));
      const t = new CanvasTexture(etykieta(kl.nazwa, kl.kolor, naKolorze(kl.kolor)));
      t.colorSpace = SRGBColorSpace;
      const s = new Sprite(new SpriteMaterial({ map: t, depthTest: true, toneMapped: false }));
      s.position.set(x * d, etykiety, z * d); s.scale.set(2, 0.5, 1);
      this.scena.add(s);
      return [s];
    });
    this.r.shadowMap.needsUpdate = true;
    this.zadaj();
  }
  figura(id: string | null): Figura | undefined { return this.tlum?.figury[this.tlum.numer(id)]; }
  miejsceOsoby(id: string | null): Miejsce | undefined { return this.tlum?.stany[this.tlum.numer(id)]?.miejsce; }
  tablica(wiersze: readonly (readonly [string, string])[], tytul: string): void { this.pokoj?.tablica(wiersze, tytul); this.zadaj(); }

  /** Osoba wychodzi na mównicę, a poprzednia wraca na swoje miejsce. */
  ustawMowce(id: string | null, gestykuluje = true): void {
    const [t, w] = [this.tlum, this.pokoj];
    if (!t || !w) return;
    const n = t.numer(id);
    this.gestykuluje = gestykuluje && !bezRuchu();
    if (n === this.mowca) return;
    if (this.mowca >= 0) { const s = t.stany[this.mowca]!; s.miejsce = t.figury[this.mowca]!.miejsce; s.gest = 0; t.ustaw(this.mowca); }
    this.mowca = n;
    if (n >= 0) { t.stany[n]!.miejsce = w.mownica; t.ustaw(n); }
    t.gotowe(); this.r.shadowMap.needsUpdate = true; this.zadaj();
  }
  /** Zapala głosy: kto zagłosował, podnosi rękę i dostaje znak nad głową. `null` czyści salę. */
  ustawGlosy(g: Glosowanie | null): void {
    const t = this.tlum;
    if (!t) return;
    t.figury.forEach((f, i) => {
      const s = t.stany[i]!;
      const k = g && f.glosuje && g.glosy[f.id] !== undefined && chwilaGlosu(f.id, g.glosy[f.id]!) <= g.ujawnione ? g.glosy[f.id] : undefined;
      const kandydat = k !== undefined && g!.kolory && /^\d/.test(k);
      const znak: Znacznik | null = k === 'z' ? 'za' : k === 'p' ? 'przeciw' : k === 'w' ? 'wstrzymuje' : kandydat ? 'kandydat' : null;
      if (znak !== s.znak) { s.znak = znak; if (kandydat) t.kolorZnaku(i, g!.kolory![Number(k)] ?? '#888'); t.ustawZnak(i); }
      this.podnies(i, znak && g!.ujawnione < koniecRundy(k!) ? 1 : 0);
    });
    t.gotowe(); this.zadaj();
  }
  private podnies(i: number, cel: number): void {
    const s = this.tlum!.stany[i]!;
    if (bezRuchu()) { if (s.reka !== cel) { s.reka = cel; this.tlum!.ustawRece(i); } this.rece.delete(i); } else if (s.reka !== cel) this.rece.set(i, cel); else this.rece.delete(i);
  }
  wstan(tak: boolean): void { const t = this.tlum; if (!t) return; t.stany.forEach((s, i) => { const siedzi = !tak && t.figury[i]!.miejsce.siedzi; if (i !== this.mowca && t.figury[i]!.miejsce.siedzi && s.miejsce.siedzi !== siedzi) { s.miejsce = { ...s.miejsce, siedzi }; t.ustaw(i); } }); t.gotowe(); this.r.shadowMap.needsUpdate = true; this.zadaj(); }
  oklaski(sekundy: number): void {
    const t = this.tlum;
    if (!t || bezRuchu()) return;
    this.oklaskiDo = performance.now() + sekundy * 1000;
    t.stany.forEach((s, i) => { s.klaszcze = s.teczka || i === this.mowca || s.ukryta ? -1 : tempo(t.figury[i]!.id) * 6; });
    this.zadaj();
  }
  teczka(id: string, ma: boolean): void { const t = this.tlum; const n = t?.numer(id) ?? -1; if (t && n >= 0 && t.stany[n]!.teczka !== ma) { t.stany[n]!.teczka = ma; t.ustawRece(n); t.gotowe(); this.zadaj(); } }
  /** Osoba idzie w nowe miejsce i tam staje. */
  idz(id: string, dokad: Miejsce, czas = 900): void {
    const t = this.tlum;
    const i = t?.numer(id) ?? -1;
    if (!t || i < 0) return;
    this.ruchy = this.ruchy.filter((x) => x.i !== i);
    const s = t.stany[i]!;
    if (bezRuchu() || !czas) { s.miejsce = dokad; t.ustaw(i); t.gotowe(); this.r.shadowMap.needsUpdate = true; } else this.ruchy.push({ i, z: s.miejsce, do: dokad, od: performance.now(), czas, idzie: Math.hypot(s.miejsce.x - dokad.x, s.miejsce.z - dokad.z) > 0.65 });
    this.zadaj();
  }

  // ---------- Pętla ----------

  /** Mierzy tempo w ciągłym ruchu. Gdy obraz się zacina, zmniejsza rozdzielczość. */
  private zmierz(teraz: number): void {
    const d = teraz - this.rysowano;
    this.rysowano = teraz;
    if (++this.ciagle < 3 || d > 1500) return;
    this.odstep += (d - this.odstep) * 0.25;
    if (this.ciagle < 12 || this.odstep < 45) return;
    const nizej = Math.min(this.jakosc, devicePixelRatio) - 0.35;
    this.ciagle = 0;
    if (this.spacer && !this.oszczednie) { this.oszczednie = true; this.naOszczednie?.(); }
    if (nizej < 0.6) return;
    this.jakosc = nizej; this.rozmiar();
  }

  private readonly petla = (teraz: number): void => {
    this.klatka = requestAnimationFrame(this.petla);
    const t = this.tlum;
    if (this.spacer) {
      const dt = Math.min(0.1, (teraz - this.poprzednio) / 1000);
      this.idzie(dt); this.chodza(teraz);
    }
    this.poprzednio = teraz;
    if (this.przejscie) {
      const { z, do: d, od } = this.przejscie;
      const p = Math.min(1, (teraz - od) / 900);
      const e = lagodnie(Math.max(0, p));
      const l = (a: number, b: number): number => a + (b - a) * e;
      // W połowie drogi kamera unosi się lekko nad głowami
      const luk = Math.sin(Math.PI * e) * Math.min(1.6, Math.hypot(d.x - z.x, d.z - z.z) * 0.15);
      this.kadr = { x: l(z.x, d.x), y: l(z.y, d.y) + luk, z: l(z.z, d.z), kat: kat(z.kat + kat(d.kat - z.kat) * e), nachylenie: l(z.nachylenie, d.nachylenie), pole: l(z.pole, d.pole), kto: d.kto };
      if (p >= 1) this.przejscie = null;
      this.brudne = true;
    }
    if (t) {
      let zmiana = false;
      for (const [i, cel] of this.rece) { const s = t.stany[i]!; s.reka += Math.sign(cel - s.reka) * Math.min(Math.abs(cel - s.reka), 0.11); if (Math.abs(cel - s.reka) < 0.001) { s.reka = cel; this.rece.delete(i); } t.ustawRece(i); zmiana = true; }
      for (const x of [...this.ruchy]) {
        const p = Math.min(1, Math.max(0, (teraz - x.od) / x.czas));
        const e = lagodnie(p);
        const s = t.stany[x.i]!;
        const [dx, dz] = [x.do.x - x.z.x, x.do.z - x.z.z];
        // Idąc, patrzy przed siebie, a na końcu odwraca się tam, gdzie ma stać
        const kierunek = x.idzie && p < 0.82 ? Math.atan2(dx, dz) : x.do.kat;
        s.miejsce = { x: x.z.x + dx * e, y: x.z.y + (x.do.y - x.z.y) * e + (x.idzie ? Math.abs(Math.sin(p * x.czas * 0.008)) * 0.03 * Math.sin(Math.PI * p) : 0), z: x.z.z + dz * e, kat: s.miejsce.kat + kat(kierunek - s.miejsce.kat) * (p >= 1 ? 1 : 0.2), siedzi: x.do.siedzi };
        if (p >= 1) { s.miejsce = x.do; this.ruchy.splice(this.ruchy.indexOf(x), 1); }
        t.ustaw(x.i); zmiana = true; this.r.shadowMap.needsUpdate = true;
      }
      // Sama gestykulacja nie musi iść w pełnym tempie: do 30 klatek, a na wolnym sprzęcie rzadziej, żeby gra odpowiadała na kliknięcia
      if (this.gestykuluje && this.mowca >= 0 && teraz - this.rysowano >= Math.max(32, this.odstep > 40 ? this.odstep * 4 : 0)) { const s = t.stany[this.mowca]!; const f = teraz / 1000; s.gest = 0.3 + 0.13 * Math.sin(f * 2.3) + 0.06 * Math.sin(f * 5.1); s.glowa = 0.32 * Math.sin(f * 0.8); t.ustawRece(this.mowca); t.ustawGlowe(this.mowca); zmiana = true; }
      if (this.oklaskiDo) {
        const koniec = teraz > this.oklaskiDo;
        t.stany.forEach((s, i) => { if (s.klaszcze < 0) return; s.klaszcze = koniec ? -1 : s.klaszcze + 0.42; t.ustawRece(i); });
        if (koniec) this.oklaskiDo = 0;
        zmiana = true;
      }
      if (zmiana) { t.gotowe(); this.brudne = true; }
    }
    if (!this.brudne) {
      this.ciagle = 0;
      // Obraz stoi: jedna klatka w pełnej jakości, choćby w ruchu była obniżona
      if (this.ostra || this.gestykuluje || teraz - this.rysowano < 350) return;
      this.ostra = true; this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    } else {
      this.brudne = false;
      const nizsza = this.jakosc < Math.min(2, devicePixelRatio);
      if (this.ostra && nizsza) { this.ostra = false; this.r.setPixelRatio(this.jakosc); }
      this.zmierz(teraz);
    }
    const { x, y, z, kat: a, nachylenie, pole } = this.kadr;
    this.kamera.position.set(x, y, z);
    // Etykieta klubu tuż przed oczami zasłoniłaby salę
    for (const e of this.etykiety) e.visible = Math.hypot(e.position.x - x, e.position.z - z) > 6;
    // Na wąskim ekranie pole widzenia liczymy w poziomie, żeby telefon pokazywał podobny wycinek sali
    this.kamera.fov = this.kamera.aspect < 1 ? Math.min(96, pole * 1.25) : pole;
    this.kamera.updateProjectionMatrix();
    this.kamera.lookAt(x + Math.sin(a) * Math.cos(nachylenie), y + Math.sin(nachylenie), z + Math.cos(a) * Math.cos(nachylenie));
    this.r.render(this.scena, this.kamera);
    if (this.ukryciWCieniu.length && t) { for (const i of this.ukryciWCieniu) { t.stany[i]!.ukryta = false; t.ustaw(i); } this.ukryciWCieniu = []; t.gotowe(); this.brudne = true; }
    this.naObrot?.(a);
  };
}

let wspolny: Silnik | null | undefined;
/** Jeden silnik na całą grę albo null, gdy urządzenie nie obsługuje grafiki 3D. */
export function silnik(): Silnik | null {
  if (wspolny === undefined) { try { wspolny = new Silnik(); } catch { wspolny = null; } }
  return wspolny;
}
