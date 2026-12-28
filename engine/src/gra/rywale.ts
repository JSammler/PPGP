/** Plany partii komputera na najbliższe miesiące. Gracz widzi ślady, może plan rozpracować i mu przeszkodzić. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { nazwaOsoby, grajace, ogranicz, partia, zapisz, znajdz, type Partia, type StanGry, type Swiat } from './stan.ts';
import type { PlanRywala } from './stanOpowiesci.ts';
import { mandaty, przenies } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { faza, najblizszyRywal, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { ludzieGry, zmienWiez } from './wiezi.ts';

const wzor = (w: Swiat, id: string) => znajdz(w.t.charaktery.plany, id, 'plan');
function nowyPlan(w: Swiat, s: StanGry, p: Partia): void {
  const los = strumien(s.ziarno, `plan/${s.tydzien}/${p.id}`);
  const l = ludzieGry(s);
  const poprzedni = l.planyMinione.findLast((x) => x.partia === p.id)?.plan;
  const wagi = w.t.charaktery.plany.filter((x) => x.id !== poprzedni && !(x.id === 'rozliczenie' && s.rzad.udzial[p.id])).map((x) => [x.style.includes(p.styl) ? 2.2 : 0.7, x] as const);
  let r = los.ulamek() * wagi.reduce((a, [v]) => a + v, 0);
  const z = (wagi.find(([v]) => (r -= v) < 0) ?? wagi[0])?.[1];
  if (!z) return;
  // Najczęściej biorą na cel najbliższego rywala, czasem kogoś z tego samego obozu, komu się powodzi
  const inni = grajace(w, s).filter((q) => q.id !== p.id && (z.id !== 'podkup' || (mandaty(s, 0)[q.id] ?? 0) > 3));
  const cel = z.celem ? (los.ulamek() < 0.65 ? najblizszyRywal(w, s, p.id) : inni[los.calkowita(Math.max(1, inni.length))]?.id ?? null) : null;
  if (z.celem && (!cel || !inni.some((q) => q.id === cel))) return;
  l.plany[p.id] = { id: z.id, cel, od: s.tydzien, do: s.tydzien + z.tygodni + los.calkowita(9), postep: 0, odkryty: false };
}
export function tydzienRywali(w: Swiat, s: StanGry): void {
  if (faza(s) === 'po') return;
  const l = ludzieGry(s);
  for (const id of Object.keys(l.plany)) if (id === s.gracz || partia(s, id).wycofana !== undefined) delete l.plany[id];
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz) continue;
    const x = l.plany[p.id];
    if (!x) { if (strumien(s.ziarno, `przerwa/${s.tydzien}/${p.id}`).ulamek() < 0.12) nowyPlan(w, s, p); continue; }
    if (x.cel && partia(s, x.cel).wycofana !== undefined) { delete l.plany[p.id]; continue; }
    const los = strumien(s.ziarno, `krok/${s.tydzien}/${p.id}`);
    x.postep = ogranicz(x.postep + ((0.55 + p.lider.cechy.kompetencje / 110 + 0.5 * (los.ulamek() - 0.5)) * 100) / (x.do - x.od), 0, 100);
    if (x.id === 'wojna' && x.cel && s.tydzien % 3 === 0) { pchnij(s, x.cel, -1.6, `Ataki: ${p.skrot}`); p.relacje[x.cel] = ogranicz((p.relacje[x.cel] ?? 0) - 1, -100, 100); }
    if (x.id === 'sojusz' && x.cel) { p.relacje[x.cel] = ogranicz((p.relacje[x.cel] ?? 0) + 0.5, -100, 100); const c = partia(s, x.cel); c.relacje[p.id] = ogranicz((c.relacje[p.id] ?? 0) + 0.4, -100, 100); }
    if (s.tydzien >= x.do) koniecPlanu(w, s, p, x);
  }
}
function koniecPlanu(w: Swiat, s: StanGry, p: Partia, x: PlanRywala): void {
  const l = ludzieGry(s);
  const z = wzor(w, x.id);
  const los = strumien(s.ziarno, `koniecPlanu/${s.tydzien}/${p.id}`);
  let udany = los.ulamek() < ogranicz(x.postep / 135 - (x.skontrowany ? 0.3 : 0), 0.05, 0.85);
  const cel = x.cel ? partia(s, x.cel) : null;
  let dopisek = '';
  if (x.id === 'podkup' && cel && udany) {
    const kto = s.osoby.filter((o) => o.partia === cel.id && o.izba !== null && o.lojalnosc < 58).sort((a, b) => a.lojalnosc - b.lojalnosc)[0];
    if (kto) { przenies(w, s, kto, p.id); zmienWiez(s, kto.id, cel.lider.id, -30, 'odejście do konkurencji'); dopisek = ` ${nazwaOsoby(kto)} przechodzi z ${cel.skrot} do ${p.skrot}.`; } else udany = false;
  }
  if (x.id === 'rozlam' && cel && udany) for (const f of cel.frakcje) f.zadowolenie = ogranicz(f.zadowolenie - 9, 0, 100);
  if (x.id === 'wojna' && cel) { pchnij(s, cel.id, udany ? -9 : 5, `Koniec wojny z ${p.skrot}`); zmienWiez(s, p.lider.id, cel.lider.id, -22, 'kampania nienawiści między partiami'); }
  if (x.id === 'sojusz' && cel) zmienWiez(s, p.lider.id, cel.lider.id, udany ? 25 : -12, udany ? 'miesiące cichych rozmów' : 'przeciek o cichych rozmowach');
  zastosuj(w, s, udany ? z.skutki : z.kara, p.id, z.nazwa, 1, 0.5);
  if ((srednia(w, s)[p.id] ?? 0) > 0.04 || cel?.id === s.gracz) zapisz(s, 'partie', `${p.nazwa}: ${z.nazwa.toLowerCase()}${cel ? ` (cel: ${cel.skrot})` : ''}. ${udany ? z.udany : z.nieudany}${dopisek}`, p.id, cel?.id === s.gracz);
  l.planyMinione = [...l.planyMinione, { partia: p.id, plan: z.id, udany, data: s.data }].slice(-30);
  delete l.plany[p.id];
}
/** Dzień pracy ludzi lidera: rozmowy, prasa, dawni znajomi. Zwykle wystarcza, żeby poznać plan. */
export function rozpracujRywala(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const ja = partia(s, s.gracz);
  const x = ludzieGry(s).plany[id];
  if (id === s.gracz || !grajace(w, s).some((p) => p.id === id)) return { ok: false, powod: 'Wybierz inną partię.' };
  if (x?.odkryty) return { ok: false, powod: 'Ten plan już znacie.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  ja.dni -= 1;
  if (!x) return { ok: true, opis: 'Sztab wraca z niczym: ta partia żyje dziś z dnia na dzień.' };
  if (strumien(s.ziarno, `rozpracuj/${s.tydzien}/${id}/${ja.dni}`).ulamek() > 0.45 + ja.lider.cechy.negocjacje / 180 + 0.08 * ja.zaplecze.eksperci) return { ok: true, opis: 'Na razie same plotki. Warto spróbować jeszcze raz.' };
  x.odkryty = true;
  const z = wzor(w, x.id);
  return { ok: true, opis: `Wiemy: ${z.nazwa.toLowerCase()}. ${z.opis}${x.cel ? ` Cel: ${partia(s, x.cel).skrot}.` : ''}` };
}
export function skontrujRywala(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const ja = partia(s, s.gracz);
  const x = ludzieGry(s).plany[id];
  if (!x?.odkryty) return { ok: false, powod: 'Najpierw trzeba poznać ich plan.' };
  if (x.skontrowany) return { ok: false, powod: 'Już im przeszkadzamy.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  ja.dni -= 1; x.skontrowany = true; x.postep *= 0.6;
  zmienWiez(s, ja.lider.id, partia(s, id).lider.id, -10, 'pokrzyżowane plany');
  pchnij(s, s.gracz, 2, 'O krok przed konkurencją');
  return { ok: true, opis: `Uprzedzamy ich ruch: ${wzor(w, x.id).nazwa.toLowerCase()} traci rozpęd, zanim na dobre się zacznie.` };
}
export function widokRywali(w: Swiat, s: StanGry) {
  return grajace(w, s).filter((p) => p.id !== s.gracz).map((p) => {
    const x = s.ludzie?.plany[p.id];
    const z = x && wzor(w, x.id);
    return {
      partia: p.id, styl: p.styl, slad: x && z && s.tydzien - x.od > 3 ? z.slad : null, przeszly: (s.ludzie?.planyMinione ?? []).filter((q) => q.partia === p.id).slice(-3).reverse().map((q) => ({ nazwa: wzor(w, q.plan).nazwa, udany: q.udany, data: q.data })),
      plan: x?.odkryty && z ? { nazwa: z.nazwa, opis: z.opis, cel: x.cel, postep: Math.round(x.postep), tygodni: x.do - s.tydzien, skontrowany: !!x.skontrowany } : null,
    };
  });
}
