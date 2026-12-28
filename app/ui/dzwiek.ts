/** Dźwięki syntezowane w przeglądarce: bez plików i z wyłącznikiem w ustawieniach. */
let ctx: AudioContext | null = null;
export type Dzwiek = 'dzingiel' | 'laska' | 'gwar' | 'oklaski' | 'papier' | 'sukces' | 'alarm';
const wlaczony = (): boolean => document.documentElement.dataset['dzwiek'] === 'true';
function ton(a: AudioContext, f: number, od: number, ile: number, sila = 0.12, typ: OscillatorType = 'triangle'): void {
  const [o, g] = [a.createOscillator(), a.createGain()];
  o.type = typ; o.frequency.value = f; o.connect(g).connect(a.destination);
  const t = a.currentTime + od;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(sila, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ile);
  o.start(t); o.stop(t + ile + 0.05);
}
/** Szum przepuszczony przez filtr: z niego powstaje gwar, oklaski i szelest papieru. */
function szum(a: AudioContext, ile: number, f: number, q: number, sila: number, fala: (t: number) => number): void {
  const b = a.createBuffer(1, Math.floor(a.sampleRate * ile), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * fala(i / a.sampleRate);
  const [s, k, g] = [a.createBufferSource(), a.createBiquadFilter(), a.createGain()];
  s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; g.gain.value = sila;
  s.connect(k).connect(g).connect(a.destination); s.start();
}
export function zagraj(co: Dzwiek): void {
  if (!wlaczony()) return;
  try {
    const a = (ctx ??= new AudioContext());
    if (a.state === 'suspended') void a.resume();
    if (co === 'dzingiel') [392, 523, 659, 784, 659, 1047].forEach((f, i) => { ton(a, f, i * 0.13, i === 5 ? 1.4 : 0.35); if (i === 5) { ton(a, f / 2, i * 0.13, 1.4); ton(a, f * 0.75, i * 0.13, 1.4, 0.07); } });
    else if (co === 'laska') [0, 0.34, 0.68].forEach((t) => { ton(a, 110, t, 0.16, 0.3, 'square'); ton(a, 82, t, 0.22, 0.25, 'sine'); });
    else if (co === 'gwar') szum(a, 2.4, 480, 0.7, 0.16, (t) => Math.min(1, t * 2, (2.4 - t) * 1.5) * (0.6 + 0.4 * Math.sin(t * 21) * Math.sin(t * 13)));
    else if (co === 'oklaski') szum(a, 2.2, 1900, 0.5, 0.2, (t) => Math.min(1, t * 4, (2.2 - t) * 1.2) * (Math.random() > 0.93 ? 1 : 0.12));
    else if (co === 'papier') szum(a, 0.22, 3800, 0.8, 0.1, (t) => Math.sin((Math.PI * t) / 0.22));
    else if (co === 'sukces') [523, 659, 784, 1047].forEach((f, i) => ton(a, f, i * 0.09, 0.5));
    else [330, 262].forEach((f, i) => ton(a, f, i * 0.2, 0.4, 0.12, 'sine'));
  } catch { /* brak karty dźwiękowej nie może zatrzymać gry */ }
}
