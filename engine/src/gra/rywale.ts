/** Plany partii komputera na najbliższe miesiące. Tym, które celują w gracza, przeszkadza sztab. */
import { strumien } from '../losowosc.ts';
import { nazwaOsoby, grajace, ogranicz, partia, zapisz, znajdz, type Partia, type StanGry, type Swiat, type ZmianaSladu } from './stan.ts';
import type { PlanRywala } from './stanOpowiesci.ts';
import { mandaty, przenies } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { faza, najblizszyRywal, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { zmianyPoDecyzji } from './slady.ts';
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
  sztabPilnuje(w, s);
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
  if (cel?.id === s.gracz && x.skontrowany) raport(s, `${p.nazwa}: ${z.nazwa.toLowerCase()}`, udany ? 'Mimo naszych starań dopięli swego' : 'Udało się ich zatrzymać', `${udany ? z.udany : z.nieudany}${dopisek}`);
  l.planyMinione = [...l.planyMinione, { partia: p.id, plan: z.id, udany, data: s.data }].slice(-30);
  delete l.plany[p.id];
}
/** Sztab zostawia raport na biurku, wśród spraw załatwionych bez lidera. */
const raport = (s: StanGry, tytul: string, wybor: string, opis: string, zmiany: ZmianaSladu[] = []): void => { s.zalatwione = [...(s.zalatwione ?? []), { tydzien: s.tydzien, data: s.data, tytul, wybor, opis, zmiany }].slice(-60); };
/** Sztab sam pilnuje planów wymierzonych w partię gracza: szuka śladów i przeszkadza. Lider nie traci na to czasu. */
function sztabPilnuje(w: Swiat, s: StanGry): void {
  const ja = partia(s, s.gracz);
  if (ja.wycofana !== undefined) return;
  for (const [id, x] of Object.entries(ludzieGry(s).plany)) {
    if (x.cel !== s.gracz || x.skontrowany || s.tydzien - x.od <= 3) continue;
    // Lepszy negocjator i eksperci szybciej dowiadują się, co się szykuje
    if (!x.odkryty && strumien(s.ziarno, `sztabPilnuje/${s.tydzien}/${id}`).ulamek() > 0.05 + ja.lider.cechy.negocjacje / 1200 + 0.015 * ja.zaplecze.eksperci) continue;
    const przed = JSON.parse(JSON.stringify(s)) as StanGry;
    przed.ludnosc = s.ludnosc; przed.sondaze = s.sondaze;
    const on = partia(s, id);
    x.odkryty = true; x.skontrowany = true; x.postep *= 0.6;
    zmienWiez(s, ja.lider.id, on.lider.id, -10, 'pokrzyżowane plany');
    pchnij(s, s.gracz, 2, 'O krok przed konkurencją');
    const z = wzor(w, x.id);
    raport(s, `${on.nazwa} szykowała coś przeciwko nam`, 'Sztab im przeszkadza', `${z.nazwa}. ${z.opis} Uprzedziliśmy ich ruch, więc trudniej będzie im to dokończyć.`, zmianyPoDecyzji(w, przed, s).slice(0, 5));
  }
}
/** Ślady cudzych planów: plotki do sejmowego bufetu. */
export function widokRywali(w: Swiat, s: StanGry) {
  return grajace(w, s).filter((p) => p.id !== s.gracz).flatMap((p) => {
    const x = s.ludzie?.plany[p.id];
    return x && s.tydzien - x.od > 3 ? [{ partia: p.id, slad: wzor(w, x.id).slad }] : [];
  });
}
