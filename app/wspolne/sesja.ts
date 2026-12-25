/**
 * Jedyne wejście z interfejsu do gry. Interfejs dostaje widok partii gracza, nigdy pełny stan.
 * Ten sam kod działa w aplikacji (zapisy w SQLite) i w przeglądarce (zapisy w localStorage).
 */
import {
  bledyNowejPartii, losujPolityka, mapaSondazowa, nazwaOsoby, nowaGra, odpowiedzNaOferte, partia, powodPauzy, prognozaGracza, przewin, slowniki, tura, uruchomProgram, ustawPakt, wezKredyt, WERSJA_STANU, widok, wieczorWyborczy, wykonaj,
  zaproponujListe, zdecyduj, zerwij, type Odpowiedz, type Slowniki, type StanGry, type Start, type Swiat,
} from '../../engine/src/index.ts';

export interface OpisZapisu { id: string; nazwa: string; zapisano: string; data: string; partia: string; kolor: string; koniec: boolean; wersja: number }
export interface Magazyn {
  lista(): Promise<OpisZapisu[]>;
  zapisz(opis: OpisZapisu, stan: string): Promise<void>;
  wczytaj(id: string): Promise<string | null>;
  usun(id: string): Promise<void>;
}
export const AUTOZAPIS = 'auto';

async function przezStrumien(dane: Uint8Array<ArrayBuffer>, s: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([dane]).stream().pipeThrough(s)).arrayBuffer());
}
export async function spakuj(tekst: string): Promise<string> {
  const b = await przezStrumien(new TextEncoder().encode(tekst), new CompressionStream('gzip'));
  let x = '';
  for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(x);
}
export async function rozpakuj(b64: string): Promise<string> {
  return new TextDecoder().decode(await przezStrumien(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), new DecompressionStream('gzip')));
}

export class Sesja {
  readonly w: Swiat;
  readonly magazyn: Magazyn;
  private s: StanGry | null = null;
  constructor(w: Swiat, magazyn: Magazyn) { this.w = w; this.magazyn = magazyn; }

  private get stan(): StanGry { if (!this.s) throw new Error('Najpierw rozpocznij albo wczytaj grę.'); return this.s; }
  /** Zmiana na kopii: gdy coś pójdzie źle w połowie, gra zostaje w poprzednim stanie. */
  private zmien<T>(f: (s: StanGry) => T): T {
    const przed = this.stan;
    const kopia = JSON.parse(JSON.stringify(przed)) as StanGry;
    // Pamięć podręczna modelu i średniej rozpoznaje dane po tablicach
    kopia.ludnosc.uprawnieni = przed.ludnosc.uprawnieni;
    kopia.ludnosc.sklad = przed.ludnosc.sklad;
    kopia.sondaze = przed.sondaze;
    const x = f(kopia);
    this.s = kopia;
    return x;
  }
  private po(odpowiedz: Odpowiedz & { powody?: { tekst: string; za: boolean }[] }) { return { odpowiedz, widok: widok(this.w, this.stan) }; }
  private async utrwal(id: string, nazwa: string): Promise<void> {
    const s = this.stan;
    const p = partia(s, s.gracz);
    await this.magazyn.zapisz({ id, nazwa, zapisano: new Date().toISOString(), data: s.data, partia: p.nazwa, kolor: p.kolor, koniec: s.wybory.wynik !== null, wersja: WERSJA_STANU }, await spakuj(JSON.stringify(s)));
  }

  async slowniki(): Promise<Slowniki> { return slowniki(this.w); }
  async losujLidera(d: { ziarno: string }) { const p = losujPolityka(this.w, d.ziarno, 'gracz', new Set()); return { ...p, nazwa: nazwaOsoby(p) }; }
  async sprawdzPartie(d: Extract<Start, { rodzaj: 'nowa' }>['partia']): Promise<string[]> { return bledyNowejPartii(this.w, this.w.t.partie, d); }
  async nowa(d: { ziarno: string; start: Start }) {
    this.s = nowaGra(this.w, d.ziarno, d.start);
    await this.utrwal(AUTOZAPIS, 'Zapis automatyczny');
    return { widok: widok(this.w, this.stan) };
  }
  async widok() { return widok(this.w, this.stan); }
  async tura() {
    const przed = this.stan;
    this.s = tura(this.w, przed, { wyjasniaj: true });
    await this.utrwal(AUTOZAPIS, 'Zapis automatyczny');
    return { powod: powodPauzy(this.w, przed, this.stan), tur: 1, widok: widok(this.w, this.stan) };
  }
  async przewin() {
    const x = przewin(this.w, this.stan);
    this.s = x.stan;
    await this.utrwal(AUTOZAPIS, 'Zapis automatyczny');
    return { powod: x.powod, tur: x.tur, widok: widok(this.w, this.stan) };
  }
  async akcja(d: { id: string; cel?: string }) { return this.po(this.zmien((s) => wykonaj(this.w, s, s.gracz, d.id, d.cel))); }
  async decyzja(d: { klucz: string; opcja: number }) { return this.po({ ok: true, opis: this.zmien((s) => zdecyduj(this.w, s, d.klucz, d.opcja)) }); }
  async kredyt(d: { zl: number }) { return this.po(this.zmien((s) => wezKredyt(this.w, s, s.gracz, d.zl))); }
  async lista(d: { partner: string; forma: 'koalicja' | 'lista' }) { return this.po(this.zmien((s) => zaproponujListe(this.w, s, s.gracz, d.partner, d.forma))); }
  async oferta(d: { od: string; przyjmij: boolean }) { return this.po(this.zmien((s) => odpowiedzNaOferte(this.w, s, d.od, d.przyjmij))); }
  async zerwij() { return this.po(this.zmien((s) => zerwij(this.w, s, s.gracz))); }
  async pakt(d: { zgoda: boolean }) { return this.po(this.zmien((s) => ustawPakt(s, d.zgoda))); }
  async program(d: { id: string }) { return this.po(this.zmien((s) => uruchomProgram(this.w, s, s.gracz, d.id))); }
  async mapa() { return { partie: this.w.model(this.stan).partie, udzialy: mapaSondazowa(this.w, this.stan) }; }
  async prognoza() { return prognozaGracza(this.w, this.stan); }
  async wieczor() { return wieczorWyborczy(this.w, this.stan); }

  async zapisy() { return this.magazyn.lista(); }
  async zapisz(d: { nazwa: string }) { await this.utrwal(crypto.randomUUID(), d.nazwa.trim().slice(0, 60) || 'Bez nazwy'); return this.magazyn.lista(); }
  async usunZapis(d: { id: string }) { await this.magazyn.usun(d.id); return this.magazyn.lista(); }
  async wczytaj(d: { id: string }) {
    const x = await this.magazyn.wczytaj(d.id);
    if (!x) throw new Error('Nie ma takiego zapisu.');
    const s = JSON.parse(await rozpakuj(x)) as StanGry;
    if (s.wersja !== WERSJA_STANU) throw new Error(`Zapis pochodzi z innej wersji gry (${s.wersja}, a potrzebna jest ${WERSJA_STANU}).`);
    this.s = s;
    return { widok: widok(this.w, s) };
  }
}

export const METODY = [
  'slowniki', 'losujLidera', 'sprawdzPartie', 'nowa', 'widok', 'tura', 'przewin', 'akcja', 'decyzja', 'kredyt', 'lista', 'oferta', 'zerwij', 'pakt', 'program', 'mapa', 'prognoza', 'wieczor', 'zapisy', 'zapisz', 'usunZapis', 'wczytaj',
] as const satisfies readonly (keyof Sesja)[];
export type Metoda = (typeof METODY)[number];
export type Argument<M extends Metoda> = Parameters<Sesja[M]>[0];
export type Wynik<M extends Metoda> = Awaited<ReturnType<Sesja[M]>>;

/** Wołania z interfejsu idą po kolei i tylko do metod z listy. */
export function obsluga(sesja: Sesja): (metoda: string, dane: unknown) => Promise<{ ok: true; wynik: unknown } | { ok: false; blad: string }> {
  let kolejka: Promise<unknown> = Promise.resolve();
  return (metoda, dane) => {
    const x = kolejka.then(async () => {
      if (!(METODY as readonly string[]).includes(metoda)) return { ok: false as const, blad: `Nieznane polecenie: ${metoda}` };
      try { return { ok: true as const, wynik: await (sesja[metoda as Metoda] as (d: unknown) => Promise<unknown>).call(sesja, dane) }; } catch (e) { return { ok: false as const, blad: e instanceof Error ? e.message : String(e) }; }
    });
    kolejka = x;
    return x;
  };
}
