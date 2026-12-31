/** npm run gra -- [--ziarno x] [--gier n] [--partia id] [--nowa]. Rozgrywa całe gry bez człowieka: do sprawdzania balansu i błędów. */
import { readFileSync } from 'node:fs';
import {
  CECHY, dniDoWyborow, faza, grajace, kosztProgramow, losujPolityka, nowaGra, prawdziwePoparcie, przebiegTury, rozstrzygnijSprawe, srednia, Swiat, Tresc, udzialy, wielkoscStruktur, zdecyduj, znajdz, type StanGry, type Start,
} from '../src/index.ts';
import { csv } from './dane.ts';

const json = (s: string): unknown => JSON.parse(readFileSync(new URL(`../../${s}`, import.meta.url), 'utf8'));

export const wczytajTresc = (id = 'pl'): Tresc => Tresc.parse(surowaTresc(id));
const unia = (t: unknown): object => { const { grupy, ...dane } = json('data/processed/model/ue.json') as { grupy: unknown }; return { ...(t as object), ...dane, pozycjeGrup: grupy }; };
/** Treść prosto z plików, przed sprawdzeniem. */
export function surowaTresc(id = 'pl') {
  type Kraj = { nazwa: string; start: string; rzad: Record<string, number>; reguly: string; regulyPartii: string; regulyUstroju: string; ustroj: unknown; dniWolne: string; parametry: string; pracownie: string; gra: { okregiZ: string } & Record<string, string> };
  const kraj = json(`content/${id}/country.json`) as Kraj;
  const { okregiZ, ...gra } = kraj.gra;
  const paczka = (x: string): unknown => json(`content/${id}/${x}`);
  const g = (x: string): unknown => paczka(`gra/${x}.json`);
  return {
    kraj: {
      nazwa: kraj.nazwa, start: kraj.start, rzad: kraj.rzad, ustroj: kraj.ustroj, ...gra,
      okregi: Object.fromEntries(csv('wybory/okregi').filter((o) => o['wybory'] === okregiZ).map((o) => [o['okreg']!, { mandaty: Number(o['mandaty']), nazwa: `Okręg nr ${o['okreg']}` }])),
    },
    reguly: paczka(kraj.reguly), regulyPartii: paczka(kraj.regulyPartii), regulyUstroju: paczka(kraj.regulyUstroju), dniWolne: paczka(kraj.dniWolne), model: json('data/processed/model/model.json'), parametryModelu: paczka(kraj.parametry),
    pracownie: (paczka(kraj.pracownie) as { pracownie: unknown }).pracownie, swiat: json('data/processed/model/swiat.json'), osie: g('osie'), linie: g('linie'), partie: (g('partie') as { partie: unknown }).partie,
    problemy: g('problemy'), grupy: g('grupy'), fale: g('trendy'), programy: g('programy'), akcje: g('akcje'), media: g('media'), wydarzenia: g('wydarzenia'), wiesci: g('wiesci'), sady: g('sady'), frakcje: g('frakcje'), zaplecze: g('zaplecze'), naglowki: g('naglowki'), nazwy: g('nazwy'), przeszlosci: g('przeszlosci'), resorty: g('resorty'), komisje: g('komisje'), ustroj: g('ustroj'), zyciorysy: g('zyciorysy'), plany: g('plany'), zarzad: g('zarzad'), kampanie: g('kampanie'), historia: json('data/processed/model/historia.json'), interakcje: g('interakcje'), debaty: g('debaty'), wystapienia: g('wystapienia'), samorzad: { ...(g('samorzad') as object), jednostki: json('data/processed/model/samorzad.json') }, unia: unia(g('unia')), parametry: g('parametry'),
    poprawki: g('poprawki'), referenda: g('referenda'), sledcza: g('sledcza'), spolki: g('spolki'), organizacje: g('organizacje'), kryzysy: g('kryzysy'), dyplomacja: g('dyplomacja'), urzedy: g('urzedy'), wstrzasy: g('wstrzasy'), charaktery: g('charaktery'), fabuly: g('fabuly'), epoki: g('epoki'), studio: g('studio'), scenariusze: g('scenariusze'), osiagniecia: g('osiagniecia'), projekty: g('projekty'), delegacja: g('delegacja'),
  };
}

/** Zastępuje człowieka: gra jak komputer. `bierny` niczego nie robi, poza kończeniem tury. */
export function graj(w: Swiat, s: StanGry, o: { bierny?: boolean; kadencje?: number; naTydzien?: (s: StanGry) => void } = {}): StanGry {
  const cel = s.archiwum.length + (o.kadencje ?? 1) - 1;
  for (let i = 0; faza(s) !== 'po' || s.archiwum.length < cel; i++) {
    if (i > 400 * (o.kadencje ?? 1)) throw new Error('Gra się nie kończy');
    if (!o.bierny) {
      for (const a of [...s.aktywne]) zdecyduj(w, s, a.klucz, (i + a.klucz.length) % znajdz(w.t.wydarzenia, a.id, 'wydarzenie').opcje.length);
      for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
    }
    przebiegTury(w, s);
    if (s.dzien === 0) o.naTydzien?.(s);
  }
  return s;
}
export const startNowej = (w: Swiat, ziarno: string, linia = 'centryzm'): Start => {
  const los = losujPolityka(w, ziarno, 'gracz', new Set());
  const lider = { ...los, cechy: Object.fromEntries(CECHY.map((c) => [c, 55])) as typeof los.cechy };
  return { rodzaj: 'nowa', partia: { nazwa: 'Partia Próbna', skrot: 'PP', kolor: '#7b2d8b', linia, lider, region: w.t.swiat.wojewodztwa[0]!.id } };
};

if (import.meta.main) {
  const arg = process.argv.slice(2);
  const wez = (n: string): string | undefined => { const i = arg.indexOf(n); return i < 0 ? undefined : arg[i + 1]; };
  const w = new Swiat(wczytajTresc());
  const ziarno = wez('--ziarno') ?? '1';
  const gier = Number(wez('--gier') ?? 1);
  const start = (z: string): Start => (arg.includes('--nowa') ? startNowej(w, z, wez('--linia') ?? 'centryzm') : { rodzaj: 'istniejaca', partia: wez('--partia') ?? 'psl' });
  const pkt = (x: number): string => (100 * x).toFixed(1);
  if (gier === 1) {
    const s = nowaGra(w, ziarno, start(ziarno));
    const t0 = performance.now();
    graj(w, s, { bierny: arg.includes('--bierny'), kadencje: Number(wez('--kadencje') ?? 1) });
    console.table(s.archiwum.map((a) => ({ data: a.data, frekwencja: a.frekwencja.toFixed(1), premier: a.premier, ...Object.fromEntries(Object.entries(a.partie).map(([p, x]) => [p, `${x.procent.toFixed(1)} (${x.mandaty}/${x.drugaIzba})`])) })));
    console.log(s.kronika.map((k) => `${k.data} [${k.rodzaj}] ${k.tekst}`).join('\n'));
    console.table(s.wybory.wynik!.komitety.map((k) => ({ ...k, procent: k.procent.toFixed(2) })));
    console.table(grajace(w, s).map((p) => ({ partia: p.skrot, kasa: Math.round(p.kasa), czlonkowie: p.czlonkowie, struktury: Math.round(wielkoscStruktur(p)), znajomosc: Math.round(p.znajomosc), wydatki: p.wydatkiKampanii, ...s.wybory.wynik!.partie[p.id] })));
    console.log({ bloki: s.wybory.bloki, problemy: Object.fromEntries(Object.entries(s.spoleczenstwo.problemy).map(([k, v]) => [k, `${v.poziom.toFixed(0)}/${v.uwaga.toFixed(0)}`])), grupy: s.spoleczenstwo.grupy, makro: s.spoleczenstwo.makro, anty: s.spoleczenstwo.antysystem, rzad: s.nastroje.ocenaRzadu, koszt: kosztProgramow(w, s), ms: Math.round(performance.now() - t0) });
  } else {
    const zmiany = new Map<string, number[]>();
    const wyniki = new Map<string, number[]>();
    let [nowe, czas] = [0, 0];
    for (let i = 0; i < gier; i++) {
      const s = nowaGra(w, `${ziarno}/${i}`, start(`${ziarno}/${i}`));
      const u0 = udzialy(w.model(s), prawdziwePoparcie(w, s).glosy);
      const p0 = w.model(s).partie;
      const t0 = performance.now();
      let koniec: number[] = u0;
      let p1 = p0;
      graj(w, s, { bierny: arg.includes('--bierny'), naTydzien: (x) => { if (dniDoWyborow(x) < 9000 && dniDoWyborow(x) > 60) { koniec = udzialy(w.model(x), prawdziwePoparcie(w, x).glosy); p1 = w.model(x).partie; } } });
      czas += performance.now() - t0;
      nowe += s.partie.filter((p) => p.nowa && p.id !== s.gracz).length;
      p1.forEach((p, k) => { const l = zmiany.get(p) ?? zmiany.set(p, []).get(p)!; if (!p.startsWith('ruch')) l.push(100 * (koniec[k]! - (u0[p0.indexOf(p)] ?? 0))); });
      for (const [p, x] of Object.entries(s.wybory.wynik!.partie)) { const kl = p.startsWith('ruch') ? 'nowe ruchy' : p; (wyniki.get(kl) ?? wyniki.set(kl, []).get(kl)!).push(x.procentSzacowany); }
      if (srednia(w, s) === undefined) throw new Error();
    }
    const st = (x: readonly number[]) => { const s = [...x].sort((a, b) => a - b); const sr = x.reduce((a, b) => a + b, 0) / x.length; return { srednia: sr.toFixed(2), odch: Math.sqrt(x.reduce((a, b) => a + (b - sr) ** 2, 0) / x.length).toFixed(2), min: s[0]?.toFixed(1), max: s.at(-1)?.toFixed(1), n: x.length }; };
    console.log(`${gier} gier, ${Math.round(czas / gier)} ms na grę, nowych partii komputera: ${(nowe / gier).toFixed(2)}. Zmiana prawdziwego poparcia (pkt) w ok. 32 tygodnie:`);
    console.table(Object.fromEntries([...zmiany].map(([k, v]) => [k, st(v)])));
    console.log(`Wynik wyborów, % (w wspólnych listach: wkład partii). Skala: ${pkt(1)}%`);
    console.table(Object.fromEntries([...wyniki].map(([k, v]) => [k, st(v)])));
  }
}
