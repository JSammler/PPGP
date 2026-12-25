/** Sondaże w grze: kto bada, kiedy, i jedyna wiedza o poparciu, z której korzystają gracz, komputer i media. */
import { policzPoparcie, type Poparcie } from '../elektorat.ts';
import { skutkiLacznie, type Nastroje } from '../nastroje.ts';
import { normalna, strumien } from '../losowosc.ts';
import { naLogarytm, przeprowadzSondaz, sredniaSondazy, type Sondaz } from '../sondaze.ts';
import { nastrojeZeStanu } from './spoleczenstwo.ts';
import type { StanGry, Swiat } from './stan.ts';

const pamiec = new WeakMap<readonly Sondaz[], { tydzien: number; x: Record<string, number> }>();
/** Średnia sondaży; partii, której nikt jeszcze nie badał, brak albo ma zero. */
export function srednia(w: Swiat, s: StanGry): Record<string, number> {
  // Waga sondażu spada z wiekiem, więc średnia zmienia się co tydzień także bez nowych badań
  let p = pamiec.get(s.sondaze);
  if (p?.tydzien !== s.tydzien) pamiec.set(s.sondaze, (p = { tydzien: s.tydzien, x: sredniaSondazy(w.model(s), s.sondaze, s.tydzien, s.wybory.data ? 1.5 : 3) ?? {} }));
  return p.x;
}

export const prawdziwePoparcie = (w: Swiat, s: StanGry, n: Nastroje = nastrojeZeStanu(w, s)): Poparcie => {
  const m = w.model(s);
  return policzPoparcie(m, skutkiLacznie(m, n), w.t.kraj.listy);
};

export function bladPracowni(w: Swiat, s: Pick<StanGry, 'ziarno'>, id: string): number {
  const { bladSondazyZnanych, bladSondazyGranica: g } = w.t.parametry;
  const start = w.t.model.start[id];
  // Partię, którą pracownie badały już w kilku wyborach, mierzą lepiej niż całkiem nową. Ucięty ogon: błąd większy niż kiedykolwiek w danych się nie zdarza
  return Math.max(-g, Math.min(g, normalna(strumien(s.ziarno, `sondaze/branza/start/${id}`)))) * naLogarytm(start === undefined ? w.t.model.bledy.kraj : bladSondazyZnanych, start ?? 0.03);
}
/** Im bliżej głosowania, tym więcej osób wie, na kogo zagłosuje, więc wspólny błąd pracowni maleje. */
export const zbieznosc = (w: Swiat, s: StanGry): number => {
  if (!s.wybory.data || s.wybory.wynik) return 1;
  const tygodni = (Date.parse(s.wybory.data) - Date.parse(s.data)) / 604_800_000;
  return 1 - w.t.parametry.sondazeZbieznosc * Math.max(0, 1 - tygodni / 8);
};

export function publikujSondaze(w: Swiat, s: StanGry, poparcie: Poparcie, szansa: number, powod = ''): void {
  const m = w.model(s);
  const z = zbieznosc(w, s);
  const branza = m.partie.map((p) => z * (s.branza[p] ?? 0));
  const nowe = w.t.pracownie.filter((p) => strumien(s.ziarno, `sondaze/termin/${s.tydzien}/${powod}/${p.id}`).ulamek() < szansa)
    .map((p) => przeprowadzSondaz(m, poparcie, p, { ziarno: s.ziarno, tydzien: s.tydzien, branza, powod }));
  if (nowe.length) s.sondaze = [...s.sondaze.filter((x) => !nowe.some((n) => n.pracownia === x.pracownia && n.tydzien === x.tydzien)), ...nowe];
}

/** Badanie zamówione przez partię: większa próba, bez stałego odchylenia pracowni, ale ze wspólnym błędem branży. */
export function badanieWewnetrzne(w: Swiat, s: StanGry, id: string, wojewodztwo?: string): Sondaz {
  const m = w.model(s);
  return przeprowadzSondaz(m, prawdziwePoparcie(w, s), { id: 'wewnetrzny', nazwa: 'Badanie własne', proba: 2000, koszt: 0, odchylenie: {} }, {
    ziarno: s.ziarno, tydzien: s.tydzien, branza: m.partie.map((p) => zbieznosc(w, s) * (s.branza[p] ?? 0)), powod: `${id}/${s.dzien}/${s.wewnetrzne.length}`,
    ...(wojewodztwo ? { jednostki: w.jednostkiWoj.get(wojewodztwo)!.map((d) => m.dane.jednostki[d]!.id) } : {}),
  });
}
