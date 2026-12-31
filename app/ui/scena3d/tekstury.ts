/** Tekstury rysowane na płótnie: drewno, kamień, dywany, flagi, godło i tablice. Żadnych plików graficznych, więc gra dalej mieści się w jednym pliku. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

type Rysuj = (c: CanvasRenderingContext2D, w: number, h: number) => void;
export function plotno(w: number, h: number, f: Rysuj): HTMLCanvasElement {
  const e = document.createElement('canvas');
  e.width = w; e.height = h;
  f(e.getContext('2d')!, w, h);
  return e;
}
/** `metry`: ile metrów sali pokrywa jeden kafel. Geometria ma współrzędne tekstury w metrach. */
export function tekstura(w: number, h: number, f: Rysuj, metry?: readonly [number, number]): CanvasTexture {
  const t = new CanvasTexture(plotno(w, h, f));
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (metry) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / metry[0], 1 / metry[1]); }
  return t;
}
/** Własny generator, żeby słoje i żyły kamienia były zawsze takie same. */
const los = (ziarno: number) => () => { ziarno = (Math.imul(ziarno, 1664525) + 1013904223) >>> 0; return ziarno / 4294967296; };

export const drewno = (kolor: string, ziarno = 7): CanvasTexture => tekstura(256, 256, (c, w, h) => {
  const r = los(ziarno);
  c.fillStyle = kolor; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const y = r() * h;
    c.strokeStyle = r() > 0.5 ? `rgba(30,12,2,${0.05 + r() * 0.13})` : `rgba(255,215,160,${0.03 + r() * 0.08})`;
    c.lineWidth = 0.6 + r() * 2.4;
    c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 16, w * 0.7, y + (r() - 0.5) * 16, w, y); c.stroke();
  }
}, [1.6, 0.8]);
/** `gladki`: drobne ziarno i cienkie żyłki zamiast dużych plam, na posadzki i ściany oglądane z bliska. */
export const kamien = (kolor: string, plyta: readonly [number, number], ziarno = 3, gladki = false): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(ziarno);
  c.fillStyle = kolor; c.fillRect(0, 0, w, h);
  if (gladki) {
    for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,250,235,.16)' : 'rgba(70,45,25,.1)'; c.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 2.4); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = r() > 0.4 ? 'rgba(255,250,235,.2)' : 'rgba(90,60,35,.13)'; c.lineWidth = 0.6 + r() * 1.6; let [x, y] = [r() * w, r() * h]; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += 14 + r() * 26; y += r() * 40 - 20; c.lineTo(x, y); } c.stroke(); }
  } else for (let i = 0; i < 260; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,240,215,${r() * 0.09})` : `rgba(60,35,20,${r() * 0.09})`; c.beginPath(); c.ellipse(r() * w, r() * h, 8 + r() * 60, 4 + r() * 20, r() * 3, 0, 7); c.fill(); }
  // Cztery płyty o trochę innym odcieniu i spoiny
  for (const [x, y, a] of [[0, 0, 0.1], [1, 1, 0.07], [1, 0, 0]] as const) { c.fillStyle = `rgba(50,25,10,${a})`; c.fillRect((x * w) / 2, (y * h) / 2, w / 2, h / 2); }
  c.strokeStyle = 'rgba(40,25,15,.5)'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
}, [plyta[0] * 2, plyta[1] * 2]);
export const wykladzina = (kolor: string, ziarno = 5): CanvasTexture => tekstura(128, 128, (c, w, h) => {
  const r = los(ziarno);
  c.fillStyle = kolor; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)'; c.fillRect(r() * w, r() * h, 1.6, 1.6); }
}, [1, 1]);
/** Dywan pałacowy: miętowe tło z drobnymi rombami. */
export const dywan = (): CanvasTexture => tekstura(256, 256, (c, w, h) => {
  const r = los(11);
  c.fillStyle = '#8fb3a2'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(20,60,45,.06)'; c.fillRect(r() * w, r() * h, 2, 2); }
  for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) { c.save(); c.translate(x * w, y * h); c.rotate(Math.PI / 4); c.fillStyle = '#c9a66a'; c.fillRect(-7, -7, 14, 14); c.fillStyle = '#7d5a35'; c.fillRect(-3, -3, 6, 6); c.restore(); }
}, [1.1, 1.1]);
export const medalion = (): CanvasTexture => tekstura(512, 512, (c, w) => {
  const s = w / 2;
  c.clearRect(0, 0, w, w); c.translate(s, s);
  for (const [r, k] of [[1, '#7a6a45'], [0.94, '#b9a670'], [0.86, '#8a7848'], [0.8, '#a8bfa6'], [0.55, '#b9a670'], [0.5, '#8fb3a2']] as const) { c.fillStyle = k; c.beginPath(); c.arc(0, 0, s * r, 0, 7); c.fill(); }
  for (let i = 0; i < 24; i++) { c.save(); c.rotate((i * Math.PI) / 12); c.fillStyle = i % 2 ? '#7a6a45' : '#c9b57d'; c.beginPath(); c.ellipse(0, -s * 0.67, s * 0.05, s * 0.11, 0, 0, 7); c.fill(); c.restore(); }
});
/** Srebrna ściana sali senackiej: pionowe pasy z ażurowym wzorem. */
export const kotara = (): CanvasTexture => tekstura(256, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#d3d6d9' : '#a9adb2');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#f1f3f5'; c.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const x = (i + 0.5) * (w / 8); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x, (k + (i % 2 ? 0.3 : 0.8)) * (h / 6), 7, 15, 0, 0, 7); c.stroke(); } }
}, [1.6, 3.2]);

/** Orzeł w koronie. Rysunek w polu 100 na 118. */
export function orzel(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
  const pioro = (px: number, py: number, dl: number, sz: number, kat: number): void => { c.save(); c.translate(px, py); c.rotate(kat); c.beginPath(); c.moveTo(-sz * 0.6, 0); c.quadraticCurveTo(-sz, dl * 0.75, 0, dl); c.quadraticCurveTo(sz, dl * 0.75, sz * 0.6, 0); c.closePath(); c.fill(); c.stroke(); c.restore(); };
  c.fillStyle = '#fdfdfb'; c.strokeStyle = '#a9adb0'; c.lineWidth = 0.7;
  for (const b of [-1, 1]) {
    c.save(); c.translate(50, 0); c.scale(b, 1);
    // Lotki: długie na zewnątrz, krótsze przy ciele
    for (let i = 0; i < 8; i++) pioro(40 - i * 4.1, 24 + i * 2.6, [44, 48, 48, 45, 40, 34, 28, 22][i]!, 3.5, -0.2 + i * 0.045);
    // Ramię skrzydła
    c.beginPath(); c.moveTo(6, 40); c.bezierCurveTo(14, 26, 20, 22, 25, 12); c.bezierCurveTo(29, 3, 38, 3, 43, 9); c.bezierCurveTo(47, 15, 46, 24, 42, 31); c.bezierCurveTo(34, 40, 20, 46, 8, 54); c.closePath(); c.fill(); c.stroke();
    for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(36 - i * 6, 25 + i * 5, 4.6, 0.2, 2.6); c.stroke(); }
    c.restore();
  }
  for (let i = -3; i <= 3; i++) pioro(50 + i * 2.2, 78, 34 - Math.abs(i) * 3.2, 4, -i * 0.2);
  c.beginPath(); c.moveTo(50, 27); c.bezierCurveTo(60, 32, 64, 48, 61, 62); c.bezierCurveTo(59, 74, 55, 80, 50, 84); c.bezierCurveTo(45, 80, 41, 74, 39, 62); c.bezierCurveTo(36, 48, 40, 32, 50, 27); c.fill(); c.stroke();
  for (let k = 0; k < 5; k++) for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(50 + i * 4 + (k % 2 ? 2 : 0), 42 + k * 7, 2.4, 0.3, 2.8); c.stroke(); }
  // Szyja i głowa zwrócona w prawo heraldycznie
  c.beginPath(); c.moveTo(43, 38); c.bezierCurveTo(44, 28, 47, 26, 44, 20); c.bezierCurveTo(43, 12, 56, 10, 57, 19); c.bezierCurveTo(58, 27, 57, 32, 58, 40); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e2b437'; c.strokeStyle = '#8f6a12';
  c.beginPath(); c.moveTo(45, 17); c.quadraticCurveTo(37, 17, 38, 25); c.quadraticCurveTo(41, 22, 45, 22); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(44, 13); c.lineTo(42, 4); c.lineTo(46.5, 7.5); c.lineTo(50, 1.5); c.lineTo(53.500, 7.5); c.lineTo(58, 4); c.lineTo(56.5, 13); c.quadraticCurveTo(50, 10, 44, 13); c.fill(); c.stroke();
  for (const b of [-1, 1]) { c.save(); c.translate(50 + b * 11, 76); c.rotate(-b * 0.45); c.fillRect(-1.8, -4, 3.6, 13); for (const k of [-0.7, 0, 0.7]) { c.save(); c.translate(0, 8); c.rotate(k); c.beginPath(); c.ellipse(0, 4.5, 1.5, 5, 0, 0, 7); c.fill(); c.stroke(); c.restore(); } c.restore(); }
  c.fillStyle = '#222'; c.beginPath(); c.arc(47.5, 18, 1.1, 0, 7); c.fill();
  c.restore();
}
/** Tarcza z godłem: czerwona jak w Sejmie albo brązowa jak w Senacie. */
export const godlo = (tlo: string, ramka: string): CanvasTexture => tekstura(512, 600, (c, w, h) => {
  c.clearRect(0, 0, w, h);
  const obrys = (m: number): void => { c.beginPath(); c.moveTo(m, m); c.lineTo(w - m, m); c.lineTo(w - m, h * 0.86 - m * 0.4); c.quadraticCurveTo(w - m, h * 0.92, w * 0.8, h * 0.92 - m * 0.2); c.quadraticCurveTo(w * 0.58, h * 0.92, w / 2, h - m); c.quadraticCurveTo(w * 0.42, h * 0.92, w * 0.2, h * 0.92 - m * 0.2); c.quadraticCurveTo(m, h * 0.92, m, h * 0.86 - m * 0.4); c.closePath(); };
  obrys(4); c.fillStyle = ramka; c.fill(); obrys(16); c.fillStyle = tlo; c.fill();
  orzel(c, 36, 34, 4.4);
});
/** Pionowa wstęga narodowa: biel z lewej, czerwień z prawej, z miękkimi fałdami. */
export const wstega = (): CanvasTexture => tekstura(256, 1024, (c, w, h) => {
  c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, w / 2, h); c.fillStyle = '#cf1f35'; c.fillRect(w / 2, 0, w / 2, h);
  for (let i = 0; i < 8; i++) { const x = (i * w) / 8; const g = c.createLinearGradient(x, 0, x + w / 8, 0); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(0.35, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.1)'); c.fillStyle = g; c.fillRect(x, 0, w / 8, h); }
});
/** Flaga na drzewcu, zwisająca. */
export const flaga = (ue: boolean): CanvasTexture => tekstura(256, 512, (c, w, h) => {
  if (ue) {
    c.fillStyle = '#1b3f94'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd617';
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; const [x, y] = [w / 2 + Math.sin(a) * 74, h * 0.42 - Math.cos(a) * 118]; c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 6 : 15; const b = (k * Math.PI) / 5; c.lineTo(x + Math.sin(b) * r, y - Math.cos(b) * r); } c.fill(); }
  } else { c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d4213d'; c.beginPath(); c.moveTo(w * 0.52, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * 0.36, h); c.fill(); }
  for (let i = 0; i < 5; i++) { const x = (i * w) / 5; const g = c.createLinearGradient(x, 0, x + w / 5, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(x, 0, w / 5, h); }
});
/** Twarz na głowie: rysunek jest biały, a kolor skóry nadaje postać. */
export const twarz = (): CanvasTexture => tekstura(512, 256, (c, w, h) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  const [x, y] = [w * 0.25, h * 0.5];
  c.translate(x, y); c.scale(1.3, 1.25); c.translate(-x, -y);
  for (const b of [-1, 1]) {
    c.fillStyle = 'rgba(214,90,70,.22)'; c.beginPath(); c.arc(x + b * 26, y + 17, 10, 0, 7); c.fill();
    c.fillStyle = '#fdfdfd'; c.beginPath(); c.ellipse(x + b * 17, y - 3, 7.5, 5, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(50,28,20,.95)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x + b * 17, y - 3, 7.5, 5, 0, Math.PI, 0); c.stroke();
    c.fillStyle = '#33241c'; c.beginPath(); c.arc(x + b * 17, y - 2.6, 4.3, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + b * 17 + 1.3, y - 4, 1.1, 0, 7); c.fill();
    c.strokeStyle = 'rgba(66,42,30,.95)'; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + b * 9, y - 12); c.quadraticCurveTo(x + b * 17, y - 17, x + b * 26, y - 12); c.stroke();
  }
  c.strokeStyle = '#94402f'; c.lineWidth = 3.8; c.beginPath(); c.moveTo(x - 11, y + 27); c.quadraticCurveTo(x, y + 32, x + 11, y + 27); c.stroke();
});
/** Marynarka: klapy, zapięcie i kieszenie. Przód jest na szwie tekstury, więc każda połowa leży na innym jej brzegu. */
export const marynarka = (): CanvasTexture => tekstura(512, 256, (c, w, h) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  c.lineCap = c.lineJoin = 'round';
  for (const b of [1, -1]) {
    c.save(); if (b < 0) { c.translate(w, 0); c.scale(-1, 1); }
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(26, h * 0.3); c.lineTo(40, h * 0.27); c.lineTo(38, h * 0.18); c.lineTo(58, h * 0.1); c.lineTo(30, 0); c.lineTo(0, 0); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(26, h * 0.3); c.lineTo(40, h * 0.27); c.lineTo(38, h * 0.18); c.lineTo(58, h * 0.1); c.stroke();
    c.beginPath(); c.moveTo(1, h * 0.6); c.lineTo(1, h); c.moveTo(44, h * 0.82); c.lineTo(78, h * 0.81); c.stroke();
    c.restore();
  }
  c.fillStyle = 'rgba(0,0,0,.75)'; for (const y of [0.68, 0.8]) { c.beginPath(); c.arc(7, h * y, 4, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,1)'; c.fillRect(w - 62, h * 0.36, 24, 7);
});
/** Kryształowa misa żyrandola. */
export const krysztaly = (): CanvasTexture => tekstura(512, 256, (c, w, h) => {
  c.fillStyle = '#ffe9b0'; c.fillRect(0, 0, w, h);
  const r = los(33);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 14; y++) { c.fillStyle = ['#fffaf0', '#fff0c8', '#f3d58c', '#e2bb66'][Math.floor(r() * 4)]!; c.beginPath(); const [cx, cy] = [(x + (y % 2) / 2) * 8, y * 19]; c.moveTo(cx, cy); c.lineTo(cx + 3.6, cy + 9); c.lineTo(cx, cy + 18); c.lineTo(cx - 3.6, cy + 9); c.fill(); }
});
/** Okno z widokiem na drzewa. */
export const okno = (): CanvasTexture => tekstura(256, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dff0fb'); g.addColorStop(0.7, '#f6fbff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = los(21);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${90 + r() * 50},${130 + r() * 50},${90 + r() * 30},.5)`; c.beginPath(); c.arc(r() * w, h * 0.72 + r() * h * 0.3, 14 + r() * 26, 0, 7); c.fill(); }
  c.fillStyle = '#f4f1e8'; c.fillRect(w / 2 - 5, 0, 10, h); for (const k of [0.25, 0.5, 0.75]) c.fillRect(0, h * k - 4, w, 8); c.strokeStyle = '#f4f1e8'; c.lineWidth = 16; c.strokeRect(0, 0, w, h);
});
/** Tabliczka z nazwą klubu nad sektorem. */
export const etykieta = (tekst: string, kolor: string, napis: string): HTMLCanvasElement => plotno(384, 96, (c, w, h) => {
  c.font = '700 50px "Segoe UI", system-ui, sans-serif';
  const s = Math.min(w - 8, c.measureText(tekst).width + 56);
  c.fillStyle = kolor; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.beginPath(); c.roundRect((w - s) / 2, 10, s, h - 20, 20); c.fill(); c.stroke();
  c.fillStyle = napis; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tekst, w / 2, h / 2 + 3, w - 40);
});
/** Regał: rzędy grzbietów książek i teczek. */
export const regal = (): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(77);
  c.fillStyle = '#3a2417'; c.fillRect(0, 0, w, h);
  for (let p = 0; p < 5; p++) {
    const dol = (p + 1) * (h / 5) - 8;
    for (let x = 8; x < w - 14;) { const [s, wys] = [9 + r() * 15, 58 + r() * 26]; c.fillStyle = ['#7d2a2a', '#28486b', '#2f5a41', '#b08a45', '#5a3d6b', '#d8d0bd', '#3b3f47', '#8c5a33'][Math.floor(r() * 8)]!; if (r() > 0.07) { c.fillRect(x, dol - wys, s, wys); c.fillStyle = 'rgba(255,235,180,.45)'; c.fillRect(x + 1.5, dol - wys * 0.78, s - 3, 3); } x += s + 1; }
    c.fillStyle = '#6b4529'; c.fillRect(0, dol, w, 8);
  }
});
/** Obraz na ścianę: wzgórza, niebo i drzewa. Każde ziarno daje inny pejzaż. */
export const pejzaz = (ziarno: number): CanvasTexture => tekstura(384, 256, (c, w, h) => {
  const r = los(ziarno * 7919);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, ['#8fb4cf', '#d9b08c', '#a7a9b8'][ziarno % 3]!); g.addColorStop(0.65, '#f3e6c8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) { const y = h * (0.5 + i * 0.12); const f = r() * 6; c.fillStyle = ['#8b9d86', '#6f8a63', '#547048', '#3d5532'][i]!; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 12) c.lineTo(x, y + Math.sin(x * 0.012 * (i + 1) + f) * 16 + r() * 3); c.lineTo(w, h); c.fill(); }
  for (let i = 0; i < 26; i++) { const x = r() * w; const y = h * (0.66 + r() * 0.3); c.fillStyle = `rgba(${40 + r() * 40},${70 + r() * 40},35,.75)`; c.beginPath(); c.ellipse(x, y, 5 + r() * 9, 8 + r() * 14, 0, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(90,60,20,.1)'; c.fillRect(0, 0, w, h);
});
/** Kwadratowy szyld: znak i podpis, dla klubów i ministerstw. */
export const szyld = (znak: string, podpis: string, tlo: string, napis: string): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  c.fillStyle = tlo; c.fillRect(0, 0, w, h); c.strokeStyle = napis; c.globalAlpha = 0.5; c.lineWidth = 6; c.strokeRect(16, 16, w - 32, h - 32); c.globalAlpha = 1;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = napis;
  c.font = `800 ${znak.length > 3 ? Math.min(170, 620 / znak.length) : 210}px "Segoe UI", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; c.fillText(znak, w / 2, h * 0.42, w - 70);
  c.font = '600 38px "Segoe UI", system-ui, sans-serif';
  const linie: string[] = [];
  for (const x of podpis.split(' ')) { const o = linie.at(-1); if (o !== undefined && c.measureText(`${o} ${x}`).width < w - 80) linie[linie.length - 1] = `${o} ${x}`; else linie.push(x); }
  linie.slice(0, 3).forEach((x, i) => c.fillText(x, w / 2, h * 0.7 + i * 44, w - 60));
});
/** Biało-czarna szachownica z marmuru na posadzkę holu. */
export const szachownica = (): CanvasTexture => tekstura(512, 512, (c, w) => {
  const r = los(55);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.fillStyle = (i + k) % 2 ? '#8d8478' : '#e6dfd1'; c.fillRect((i * w) / 4, (k * w) / 4, w / 4, w / 4); }
  for (let i = 0; i < 240; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(60,50,40,.12)'; c.lineWidth = 0.6 + r() * 1.6; const [x, y] = [r() * w, r() * w]; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r() * 60 - 30, y + r() * 60 - 30, x + r() * 120 - 60, y + r() * 120 - 60); c.stroke(); }
  c.strokeStyle = 'rgba(50,42,34,.45)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo((i * w) / 4, 0); c.lineTo((i * w) / 4, w); c.moveTo(0, (i * w) / 4); c.lineTo(w, (i * w) / 4); c.stroke(); }
}, [3.2, 3.2]);
/** Elewacja: rząd okien na jasnym tynku. */
export const elewacja = (): CanvasTexture => tekstura(256, 256, (c, w, h) => {
  c.fillStyle = '#ece6d8'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d6cebc'; c.fillRect(0, h - 14, w, 14); c.fillRect(w * 0.28 - 12, h * 0.16 - 10, w * 0.44 + 24, h * 0.62 + 20);
  const g = c.createLinearGradient(0, 40, 0, 200); g.addColorStop(0, '#9fc0d6'); g.addColorStop(1, '#5f7c90'); c.fillStyle = g; c.fillRect(w * 0.28, h * 0.16, w * 0.44, h * 0.62);
  c.strokeStyle = '#f7f4ec'; c.lineWidth = 7; c.strokeRect(w * 0.28, h * 0.16, w * 0.44, h * 0.62); c.beginPath(); c.moveTo(w / 2, h * 0.16); c.lineTo(w / 2, h * 0.78); c.moveTo(w * 0.28, h * 0.4); c.lineTo(w * 0.72, h * 0.4); c.stroke();
}, [3, 3.6]);
/** Posadzka holu: jasny marmur z ciemnym meandrem, który zazębia się jak puzzle. */
export const meander = (): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(17);
  c.fillStyle = '#d9d8cc'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,250,.2)' : 'rgba(110,115,105,.1)'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
  // Płyta w kształcie krótkiego krzyża, przesunięta w co drugim rzędzie
  const plyta = (x: number, y: number): void => {
    const [a, b, z] = [w * 0.25, h * 0.125, w * 0.085];
    c.beginPath();
    for (const [i, [q, v]] of ([[-a, -b], [-a + z, -b], [-a + z, -b - z], [a - z, -b - z], [a - z, -b], [a, -b], [a, b], [a - z, b], [a - z, b + z], [-a + z, b + z], [-a + z, b], [-a, b]] as const).entries()) if (i) c.lineTo(x + q, y + v); else c.moveTo(x + q, y + v);
    c.closePath(); c.stroke();
  };
  c.strokeStyle = '#4d5250'; c.lineWidth = 9; c.lineJoin = 'miter';
  for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) plyta((x + dx) * w, (y + dy) * h);
  c.strokeStyle = 'rgba(90,95,90,.25)'; c.lineWidth = 1.5; c.strokeRect(0, 0, w, h);
}, [2.4, 2.4]);
/** Żłobkowana kolumna z szarobeżowego marmuru. */
export const zlobki = (): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(23);
  const n = 20;
  c.fillStyle = '#b9b09a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.5 ? 'rgba(240,235,215,.16)' : 'rgba(80,70,50,.12)'; c.fillRect(r() * w, r() * h, 2 + r() * 5, 6 + r() * 26); }
  for (let i = 0; i < n; i++) { const x = (i * w) / n; const g = c.createLinearGradient(x, 0, x + w / n, 0); g.addColorStop(0, 'rgba(45,38,25,.55)'); g.addColorStop(0.3, 'rgba(60,50,35,.12)'); g.addColorStop(0.65, 'rgba(255,250,235,.34)'); g.addColorStop(1, 'rgba(45,38,25,.45)'); c.fillStyle = g; c.fillRect(x, 0, w / n + 1, h); }
});
/** Biała ściana podzielona listwami na pola, jak w korytarzach Sejmu. */
export const sztukateria = (tlo: string, pole: string, wys = 4.1): CanvasTexture => tekstura(256, 512, (c, w, h) => {
  c.fillStyle = tlo; c.fillRect(0, 0, w, h);
  const m = h / wys;
  const rama = (y0: number, y1: number): void => {
    const [x, y, s, t] = [w * 0.1, h - y1 * m, w * 0.8, (y1 - y0) * m];
    c.fillStyle = pole; c.fillRect(x, y, s, t);
    c.strokeStyle = 'rgba(120,115,100,.5)'; c.lineWidth = 3; c.strokeRect(x, y, s, t); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2.5; c.strokeRect(x + 3, y + 3, s - 6, t - 6);
  };
  rama(0.22, 0.95); rama(1.2, wys - 0.35);
  c.fillStyle = 'rgba(125,120,105,.4)'; c.fillRect(0, h - 1.09 * m, w, 3); c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(0, h - 1.12 * m, w, 4); c.fillStyle = 'rgba(120,115,100,.35)'; c.fillRect(0, h - 0.13 * m, w, 0.13 * m);
}, [2.3, wys]);
/** Kratka osłaniająca grzejnik. */
export const kratka = (): CanvasTexture => tekstura(128, 128, (c, w, h) => {
  c.fillStyle = '#17150f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a6a48'; c.lineWidth = 3;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.beginPath(); c.arc((i + 0.5) * (w / 4), (k + 1) * (h / 4), w / 8, Math.PI, 0); c.stroke(); }
});
/** Tablica pamiątkowa: rząd rytych linijek zamiast czytelnego tekstu. */
export const tablicaMarmur = (): CanvasTexture => tekstura(256, 384, (c, w, h) => {
  c.fillStyle = '#ebe9df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a9a595'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
  const r = los(41); c.fillStyle = '#a08a4c';
  for (let i = 0; i < 13; i++) { const d = (0.35 + r() * 0.4) * w; const g = i === 4 || i === 5 ? 13 : 6; c.fillRect((w - d) / 2, 60 + i * 22, d, g); }
});
/** Marmurowa posadzka w holu Senatu: jasna krata, a w niej na przemian szare i białe płyty z czarnym paskiem. */
export const marmurSenatu = (): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(67);
  const zyly = (x: number, y: number, s: number, t: number, n: number, k: string): void => { c.save(); c.beginPath(); c.rect(x, y, s, t); c.clip(); for (let i = 0; i < n; i++) { c.strokeStyle = r() > 0.5 ? k : 'rgba(255,255,255,.28)'; c.lineWidth = 0.8 + r() * 3; const q = y + r() * t; c.beginPath(); c.moveTo(x, q); c.bezierCurveTo(x + s * 0.3, q - 22 * r(), x + s * 0.7, q + 26 * r(), x + s, q - 12 + 24 * r()); c.stroke(); } c.restore(); };
  c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) {
    const [x, y] = [(i * w) / 2 + 22, (k * h) / 2 + 22];
    const szara = (i + k) % 2 === 0;
    c.fillStyle = szara ? '#8d929a' : '#dedcd5'; c.fillRect(x, y, w / 2 - 44, h / 2 - 62); zyly(x, y, w / 2 - 44, h / 2 - 62, szara ? 34 : 12, szara ? 'rgba(55,60,70,.3)' : 'rgba(120,120,125,.18)');
    c.fillStyle = '#4a4d52'; c.fillRect(x, y + h / 2 - 54, w / 2 - 44, 9);
  }
  c.strokeStyle = 'rgba(90,90,90,.28)'; c.lineWidth = 1.5; for (const q of [11, w / 2 - 11, w / 2 + 11, w - 11]) { c.beginPath(); c.moveTo(q, 0); c.lineTo(q, h); c.moveTo(0, q); c.lineTo(w, q); c.stroke(); }
}, [2.4, 1.7]);
/** Biała posadzka z szarymi obwódkami i cienkim czarnym wzorem, jak przed Salą Kolumnową. */
export const marmurRamki = (): CanvasTexture => tekstura(512, 256, (c, w, h) => {
  const r = los(71);
  c.fillStyle = '#e9e7e1'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { c.strokeStyle = 'rgba(135,135,140,.16)'; c.lineWidth = 0.8 + r() * 2.4; const y = r() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y - 30 * r(), w * 0.7, y + 30 * r(), w, y); c.stroke(); }
  c.fillStyle = '#a3a5a6'; c.fillRect(0, 0, w, 26);
  c.strokeStyle = '#a3a5a6'; c.lineWidth = 16; c.strokeRect(60, 74, w - 120, h - 118); c.strokeStyle = '#3f4144'; c.lineWidth = 3; c.strokeRect(28, 46, w - 56, h - 64); c.strokeRect(92, 106, w - 184, h - 182);
}, [2.6, 1.3]);
/** Skrzydło z mosiądzu i ażurowego szkła. */
export const azur = (): CanvasTexture => tekstura(256, 512, (c, w, h) => {
  c.fillStyle = '#1d1a14'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#a8894a'; for (const x of [10, 26, w - 34, w - 18]) c.fillRect(x, 0, 6, h); for (const y of [8, 22, h - 30, h - 16]) c.fillRect(0, y, w, 6);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
    const [x, y, s, t] = [44 + i * 57, 44 + k * 72, 52, 66];
    const g = c.createLinearGradient(x, y, x + s, y + t); g.addColorStop(0, '#cfd3d2'); g.addColorStop(1, '#8f9592'); c.fillStyle = g; c.fillRect(x, y, s, t);
    c.strokeStyle = 'rgba(38,36,30,.8)'; c.lineWidth = 2.2;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { c.beginPath(); c.arc(x + a * s, y + b * t, 24, 0, 7); c.save(); c.clip(); c.stroke(); c.restore(); c.beginPath(); c.ellipse(x + s / 2, y + t / 2, 8 + a * 9, 18 + b * 9, (a - b) * 0.8, 0, 7); c.stroke(); }
    c.beginPath(); c.arc(x + s / 2, y + t / 2, 5, 0, 7); c.stroke();
  }
});
/** Ciemny orzeł z brązu, bez tarczy, prosto na białej ścianie. */
export const orzelZBrazu = (): CanvasTexture => tekstura(512, 600, (c, w, h) => {
  c.clearRect(0, 0, w, h); orzel(c, 36, 34, 4.4);
  c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(92,96,92,.94)'); g.addColorStop(1, 'rgba(38,42,40,.94)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
});
/** Metalowe litery na ścianie. */
export const litery = (wiersze: readonly string[], kolor = '#4b4e50'): CanvasTexture => tekstura(1024, 128 * wiersze.length, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.fillStyle = kolor; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 84px Georgia, "Times New Roman", serif';
  wiersze.forEach((x, i) => c.fillText(x, w / 2, (i + 0.5) * 128, w - 24));
});
/** Polerowany marmur w grubych żyłach, na kolumny i fryzy. */
export const marmurZylkowany = (kolor: string, zyla: string, metry: readonly [number, number] = [1.6, 1.6], ziarno = 81): CanvasTexture => tekstura(512, 512, (c, w, h) => {
  const r = los(ziarno);
  c.fillStyle = kolor; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 80, 12 + r() * 40, r() * 3, 0, 7); c.fill(); }
  c.strokeStyle = zyla;
  for (let i = 0; i < 46; i++) { c.lineWidth = 0.7 + r() * 2.2; c.globalAlpha = 0.25 + r() * 0.5; let [x, y] = [r() * w, r() * h]; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += (r() - 0.4) * 110; c.lineTo(x, y); } c.stroke(); }
  c.globalAlpha = 1;
}, metry);
/** Zielonkawy dywan w drobne złote romby. */
export const dywanRomby = (): CanvasTexture => tekstura(256, 256, (c, w, h) => {
  const r = los(91);
  c.fillStyle = '#93ab9c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(30,60,50,.09)'; c.fillRect(r() * w, r() * h, 2, 2); }
  for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]] as const) { c.fillStyle = '#b98f3e'; c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x + 13, y); c.lineTo(x, y + 13); c.lineTo(x - 13, y); c.fill(); c.fillStyle = '#7a5a24'; c.fillRect(x - 3, y - 3, 6, 6); c.fillStyle = 'rgba(120,90,40,.6)'; c.fillRect((x + 64) % w - 2, (y + 64) % h - 2, 4, 4); }
}, [1.1, 1.1]);
/** Kolorowa mozaika z sali szczytów. `jasna`: sufit z białymi listwami, inaczej dywan. */
export const mozaika = (jasna: boolean): CanvasTexture => tekstura(1024, 1024, (c, w) => {
  const r = los(jasna ? 103 : 107);
  const barwy = ['#d92f3a', '#f07f2a', '#f6c52e', '#9cc53b', '#2f9e57', '#35b3c9', '#2a6fc4', '#7b4fa8', '#e85c9a', '#f4e9d8', '#bfe0ea', '#ffffff'];
  const n = jasna ? 22 : 30; const k = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = barwy[Math.floor(r() * barwy.length)]!; c.fillRect(i * k, j * k, k + 1, k + 1); if (r() > 0.55) { c.fillStyle = barwy[Math.floor(r() * barwy.length)]!; c.fillRect(i * k, j * k, r() > 0.5 ? k / 2 : k, k / 2); } }
  c.fillStyle = `rgba(255,255,255,${jasna ? 0.18 : 0.24})`; c.fillRect(0, 0, w, w);
  if (jasna) { c.strokeStyle = 'rgba(250,250,250,.9)'; c.lineWidth = 5; for (let i = -n; i < n * 2; i += 2) { c.beginPath(); c.moveTo(i * k, 0); c.lineTo(i * k + w, w); c.moveTo(i * k, 0); c.lineTo(i * k - w, w); c.stroke(); } }
});
const PI2 = Math.PI * 2;
/** Szklana ściana z czarnych ram i złotych gałązek, z orłem nad drzwiami. */
export const zlotaKrata = (): CanvasTexture => tekstura(1024, 640, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#5a4c3c'); g.addColorStop(0.5, '#cbb78f'); g.addColorStop(1, '#4e4336'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const [kol, wier] = [6, 4]; const [a, b] = [w / kol, (h - 120) / (wier - 1)];
  c.strokeStyle = '#d2a35c'; c.lineCap = 'round';
  for (let i = 0; i < kol; i++) for (let j = 0; j < wier - 1; j++) {
    const [x, y] = [i * a + a / 2, 120 + j * b + b / 2];
    c.lineWidth = 6;
    if ((i + j) % 2) for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * a * 0.22, y - 10, 24, s > 0 ? PI2 / 2 : 0, s > 0 ? PI2 * 1.25 : PI2 * 0.75, s < 0); c.stroke(); c.beginPath(); c.moveTo(x, y + b * 0.36); c.quadraticCurveTo(x + s * 10, y - 20, x + s * a * 0.4, y - b * 0.3); c.stroke(); }
    else { c.beginPath(); c.moveTo(x, y + b * 0.3); c.lineTo(x, y - b * 0.2); c.stroke(); for (const s of [-1, 0, 1]) { c.beginPath(); c.ellipse(x + s * 15, y - b * 0.2, 8, 22, s * 0.5, 0, 7); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.arc(x - 38, y + 4, 26, 0.3, 2.8); c.arc(x + 38, y + 4, 26, 0.3, 2.8); c.stroke(); }
  }
  c.save(); c.translate(w / 2, 62); c.fillStyle = '#d2a35c'; c.beginPath(); c.ellipse(0, 8, 17, 38, 0, 0, 7); c.fill(); c.beginPath(); c.arc(4, -36, 12, 0, 7); c.fill(); c.lineWidth = 7; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(s * 12, -8 + i * 6); c.quadraticCurveTo(s * (56 + i * 6), -52 + i * 12, s * (112 - i * 13), -22 + i * 14); c.stroke(); } c.restore();
  c.fillStyle = '#23262e'; for (let i = 0; i <= kol; i++) c.fillRect(Math.min(w - 14, Math.max(0, i * a - 7)), 0, 14, h); for (let j = 0; j < wier; j++) c.fillRect(0, 112 + j * b, w, 12); c.fillRect(0, 0, w, 14); c.fillRect(0, h - 16, w, 16);
});
/** Białe, podświetlone żaluzje na ścianie sali plenarnej. */
export const zaluzje = (): CanvasTexture => tekstura(128, 128, (c, w, h) => {
  c.fillStyle = '#f2f6fa'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#dfe7ee'); g.addColorStop(1, '#9fadba'); c.fillStyle = g; c.fillRect(0, y, w, 16); }
  c.fillStyle = 'rgba(110,125,140,.75)'; c.fillRect(0, 0, 9, h);
}, [1.5, 0.8]);
/** Rozciągnięta flaga unijna na ścianę. */
export const flagaPozioma = (): CanvasTexture => tekstura(768, 512, (c, w, h) => {
  c.fillStyle = '#123f9b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd400';
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; const [x, y] = [w / 2 + Math.sin(a) * 160, h / 2 - Math.cos(a) * 160]; c.beginPath(); for (let k = 0; k < 10; k++) { const [q, r] = [(k * Math.PI) / 5, k % 2 ? 11 : 28]; c.lineTo(x + Math.sin(q) * r, y - Math.cos(q) * r); } c.fill(); }
});

// ---------- Flagi państw ----------
/** Uproszczone flagi: pasy (poziome `p` albo pionowe `v`), krzyż `k` (kolor, tło, obwódka) i znak `z` na środku lub w rogu. */
type OpisFlagi = { p?: string[]; v?: string[]; k?: [string, string, string?]; z?: ['kolo' | 'gwiazda' | 'polksiezyc' | 'lisc' | 'romb', string, number, number, number]; rog?: string };
const [CZ, NI, BI, ZI, ZO, CR] = ['#d0202f', '#1f4597', '#f7f5f0', '#1f7a45', '#f4c61f', '#1b1b1d'];
export const FLAGI: Record<string, OpisFlagi> = {
  PL: { p: [BI, CZ] }, DE: { p: [CR, CZ, ZO] }, FR: { v: [NI, BI, CZ] }, IT: { v: [ZI, BI, CZ] }, ES: { p: [CZ, ZO, ZO, CZ] }, CZ: { p: [BI, CZ], rog: NI }, SK: { p: [BI, NI, CZ] }, LT: { p: [ZO, ZI, CZ] }, LV: { p: ['#8d2436', '#8d2436', BI, '#8d2436', '#8d2436'] }, EE: { p: ['#2f7fc8', CR, BI] }, HU: { p: [CZ, BI, ZI] }, RO: { v: [NI, ZO, CZ] }, BG: { p: [BI, ZI, CZ] }, AT: { p: [CZ, BI, CZ] }, BE: { v: [CR, ZO, CZ] }, NL: { p: [CZ, BI, NI] }, DK: { k: [BI, CZ] }, SE: { k: [ZO, '#1f6fae'] }, FI: { k: [NI, BI] }, IE: { v: [ZI, BI, '#ea8a2c'] }, PT: { v: [ZI, ZI, CZ, CZ, CZ], z: ['kolo', ZO, 0.4, 0.5, 0.17] }, GR: { p: ['#2f6fc0', BI, '#2f6fc0', BI, '#2f6fc0', BI, '#2f6fc0'] }, HR: { p: [CZ, BI, NI], z: ['romb', CZ, 0.5, 0.45, 0.2] }, SI: { p: [BI, NI, CZ] }, CY: { p: [BI], z: ['kolo', '#d9822b', 0.5, 0.48, 0.18] }, MT: { v: [BI, CZ] }, LU: { p: [CZ, BI, '#35a7dc'] },
  US: { p: [CZ, BI, CZ, BI, CZ, BI, CZ], z: ['gwiazda', BI, 0.2, 0.28, 0.2], rog: 'kanton' }, GB: { k: [CZ, NI, BI] }, UA: { p: ['#2f6fc0', '#f7d21f'] }, NO: { k: [NI, CZ, BI] }, TR: { p: [CZ], z: ['polksiezyc', BI, 0.42, 0.5, 0.24] }, KR: { p: [BI], z: ['kolo', CZ, 0.5, 0.5, 0.22] }, JP: { p: [BI], z: ['kolo', CZ, 0.5, 0.5, 0.27] }, CA: { v: [CZ, BI, BI, CZ], z: ['lisc', CZ, 0.5, 0.5, 0.26] }, CN: { p: [CZ], z: ['gwiazda', ZO, 0.2, 0.3, 0.2] }, IN: { p: ['#ea8a2c', BI, ZI], z: ['kolo', NI, 0.5, 0.5, 0.12] }, IL: { p: [BI, NI, BI, BI, BI, NI, BI], z: ['gwiazda', NI, 0.5, 0.5, 0.17] }, VA: { v: [ZO, BI] }, MD: { v: [NI, ZO, CZ] }, GE: { k: [CZ, BI] }, CH: { p: [CZ], z: ['romb', BI, 0.5, 0.5, 0.01] }, BR: { p: [ZI], z: ['romb', ZO, 0.5, 0.5, 0.4] }, AU: { p: [NI], z: ['gwiazda', BI, 0.7, 0.55, 0.16], rog: 'kanton' }, EG: { p: [CZ, BI, CR] }, SA: { p: [ZI] }, KZ: { p: ['#29a9c5'], z: ['kolo', ZO, 0.5, 0.45, 0.2] },
};
export const flagaPanstwa = (id: string): CanvasTexture => tekstura(384, 256, (c, w, h) => {
  const f = FLAGI[id] ?? { p: ['#8a8f98', BI, '#8a8f98'] };
  (f.p ?? []).forEach((k, i, l) => { c.fillStyle = k; c.fillRect(0, (i * h) / l.length, w, h / l.length + 1); });
  (f.v ?? []).forEach((k, i, l) => { c.fillStyle = k; c.fillRect((i * w) / l.length, 0, w / l.length + 1, h); });
  if (f.k) {
    const [kolor, tlo, obwodka] = f.k;
    const x = id === 'GB' || id === 'GE' ? w / 2 : w * 0.37;
    c.fillStyle = tlo; c.fillRect(0, 0, w, h);
    if (id === 'GB') for (const [k, g] of [[BI, 46], [CZ, 16]] as const) { c.strokeStyle = k; c.lineWidth = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); }
    for (const [k, g] of [...(obwodka ? [[obwodka, 78]] as const : []), [kolor, 46]] as const) { c.fillStyle = k; c.fillRect(x - g / 2, 0, g, h); c.fillRect(0, h / 2 - g / 2, w, g); }
  }
  if (id === 'CH') { c.fillStyle = BI; c.fillRect(w / 2 - 24, h / 2 - 76, 48, 152); c.fillRect(w / 2 - 76, h / 2 - 24, 152, 48); }
  if (f.rog === 'kanton') { c.fillStyle = NI; c.fillRect(0, 0, w * 0.42, h * 0.56); } else if (f.rog) { c.fillStyle = f.rog; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.42, h / 2); c.lineTo(0, h); c.fill(); }
  if (f.z && id !== 'CH') {
    const [co, kolor, a, b, d] = f.z;
    const [x, y, r] = [a * w, b * h, d * h];
    c.fillStyle = kolor; c.beginPath();
    if (co === 'kolo') { c.arc(x, y, r, 0, 7); c.fill(); if (id === 'KR') { c.fillStyle = NI; c.beginPath(); c.arc(x, y, r, 0.3, Math.PI + 0.3); c.fill(); } } else if (co === 'polksiezyc') { c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = f.p![0]!; c.beginPath(); c.arc(x + r * 0.3, y, r * 0.8, 0, 7); c.fill(); } else if (co === 'romb') { c.moveTo(x - r * 1.6, y); c.lineTo(x, y - r); c.lineTo(x + r * 1.6, y); c.lineTo(x, y + r); c.fill(); if (id === 'BR') { c.fillStyle = NI; c.beginPath(); c.arc(x, y, r * 0.5, 0, 7); c.fill(); } } else { const n = co === 'lisc' ? 11 : id === 'IL' ? 6 : 5; for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * (co === 'lisc' ? 0.6 : 0.42) : r; const s = (i * Math.PI) / n; c.lineTo(x + Math.sin(s) * q, y - Math.cos(s) * q); } c.fill(); }
  }
  for (let i = 0; i < 4; i++) { const x = (i * w) / 4; const g = c.createLinearGradient(x, 0, x + w / 4, 0); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(0.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = g; c.fillRect(x, 0, w / 4, h); }
});
/** Telebim: tytuł, wiersze i pasek wyniku. `udzial`: część paska na zielono, reszta na czerwono. */
export interface Telebim { tytul: string; wiersze: readonly string[]; udzial?: number | undefined; tlo?: string }
export const telebim = (t: Telebim): CanvasTexture => tekstura(768, 432, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, t.tlo ?? '#1d3f86'); g.addColorStop(1, '#0f2350'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd617'; c.font = '700 34px "Segoe UI", system-ui, sans-serif'; c.fillText(t.tytul.toLocaleUpperCase('pl'), w / 2, 48, w - 40);
  c.fillStyle = '#fff'; c.font = '600 46px "Segoe UI", system-ui, sans-serif';
  // Długie nazwy łamią się na dwa wiersze
  const l = t.wiersze.flatMap((x) => { if (c.measureText(x).width < w - 60) return [x]; const s = x.split(' '); const n = Math.ceil(s.length / 2); return [s.slice(0, n).join(' '), s.slice(n).join(' ')]; });
  l.forEach((x, i) => c.fillText(x, w / 2, 125 + i * 62, w - 50));
  if (t.udzial !== undefined) { c.fillStyle = '#c93a45'; c.fillRect(60, h - 88, w - 120, 40); c.fillStyle = '#3fa66a'; c.fillRect(60, h - 88, (w - 120) * t.udzial, 40); c.fillStyle = '#fff'; c.fillRect(w / 2 - 2, h - 98, 4, 60); }
});
/** Transparent na płótnie albo tekturze. */
export const transparent = (tekst: string, w = 1024, h = 192, tlo = '#f6f2e6', kolor = '#b01e2c'): CanvasTexture => tekstura(w, h, (c) => {
  c.fillStyle = tlo; c.fillRect(0, 0, w, h); c.fillStyle = kolor; c.textAlign = 'center'; c.textBaseline = 'middle';
  // Tablica na kiju mieści słowa jedno pod drugim, długi transparent jeden wiersz
  const l = h / w > 0.4 ? tekst.split(' ') : [tekst];
  let r = (h * 0.72) / l.length; do { c.font = `900 ${r}px "Arial Narrow", Impact, "Segoe UI", sans-serif`; r -= 4; } while (l.some((x) => c.measureText(x).width > w - 50) && r > 24);
  l.forEach((x, i) => c.fillText(x, w / 2, h * (0.12 + (0.76 * (i + 0.5)) / l.length) + 4, w - 30));
});
