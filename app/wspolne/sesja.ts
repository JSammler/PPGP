/**
 * Jedyne wejście z interfejsu do gry. Interfejs dostaje widok partii gracza, nigdy pełny stan.
 * Ten sam kod działa w aplikacji (zapisy w SQLite) i w przeglądarce (zapisy w localStorage).
 */
import {
  glosujUE, kampaniaPE, lokomotywy, negocjujUE, podzialFunduszy, sciagnij, sprawozdanieUE, stanowiskoUE, ustepstwoUE, widokAktu, widokUnii, zabiegajOStanowisko, zalozGrupe, zaprosDelegacje, zmienGrupe, type SposobUE,
  bledyNowejPartii, katalogProjektow, losujPolityka, mapaSondazowa, nazwaOsoby, nieufnoscMinistra, nowaGra, ocenaPakietu, odpowiedzNaOferte, odwolajMarszalka, partia, podajSieDoDymisji, powodPauzy, powolajSledcza, prognozaGracza,
  potrzeba, prosbaOZaufanie, przekonaj, przemow, rozstrzygnijSprawe, samorozwiazanie, slowniki, turaGracza, uruchomProgram, ustawPakt, ustawPriorytet, wezKredyt, WERSJA_STANU, widok, widokLudzi, widokOsoby, widokParlamentu, widokRzadu, widokUstroju, wieczorWyborczy, przeniesZapis, zapiszSlad, zmianyPoDecyzji, type ZmianaSladu, rozmowaZNaczelnym, liniaRzecznika, ustawGrafik, widokProjektow, zacznijInwestycje, dotujProjekt, glosWSprawieBudowy, widokDelegacji, zadanieDelegacji, type LiniaRzecznika, type Grafik,
  kandydatNaSzefa, odwolajSzefa, powolajNamiestnika, ustawBezKoalicji, ustawKampanie, ustawKierunek, wezPodOpieke, widokJednostki, widokSamorzadu,
  szefRzadu, glosujTeraz, ocenaBudzetu, transmisja, widokBudzetu, widokMownicy, widokPosiedzenia, wyglosExpose, wystap, zlozBudzet, type Budzet, type Wystapienie,
  glosyNaSali, inicjatywa, odpowiedzNaZaczepke, rozmowaPrzyStole, widokRozmowcy, ulozProgram, audiencja, widokAudiencji, powolajDoZarzadu, przygotujDebate, wyznaczSzefaKlubu, wniesProjekt, wotumNieufnosci, wycofaj, wyjdzZKoalicji, wykonaj, wymienMinistra, zlozSkarge, poprosOPytanie, audyt, przyjmijPostulat, rozmowaZFrakcja, zmienZaplecze, type RodzajZaplecza, widokSadow, otworzRozmowy, przyjmijZadania, negocjujZaproszenie, odpowiedzRzadowi, type Przydzial, przyjmijWarunki, rozpocznijRozmowy, zakonczRozmowy, zaproponujWarunki, ustawTemat, ustawRegiony, wyjazd, wystawKandydata, prawybory, zbiorkaPodpisow, poziomKampaniiGlowy, prosOPoparcie, widokWyborow, wieczorOgolny, type Arena, type WarunkiListy, type RodzajKampanii, zaprosDoRzadu, zdecyduj, zerwij, type Druk, type Glos, type NowyProjekt, type Odpowiedz, type Sposob, type Slowniki, type StanGry, type Start, type Swiat,
} from '../../engine/src/index.ts';
import {
  TEMPA, type Tempo, obejrzanaUroczystosc, uroczystosc, podpiszDokument, filmKadencji, historiaPartii, listaRaportow, oddajWladze, odpowiedzWStudiu, przeplywyRegionow, raport, rozpracujRywala, rozwiazKolo, ruchWKomisji, skontrujRywala, ustawBastion, ustawCelownik, ustawKanal,
  widokKomisji, widokReform, widokSlow, wybierzNastepce, wybierzSprawozdawce, zadanieNastepcy, zalozKolo, zmienSzyld, type RodzajRaportu,
} from '../../engine/src/index.ts';

import { dokonczPrzesluchanie, kampaniaReferendum, kontrolaSpolki, mianujAmbasadora, naborDyplomatow, najwazniejsi, obsadzSpolke, odprawa, politykaKadrowa, prosbaOPodpis, dodajSprawe, przeszkodaKandydata, ruchWyscigu, spotkanieZOrganizacja, stanowiskoReferendum, targujPoprawke, ustalObrone, widokBilansu, widokDyplomacji, widokKryzysu, widokOrganizacji, widokPoprawek, widokReferendow, widokSledczej, widokSpolek, widokWyscigu, wniesReferendum, wyslijAkt, zadajPytanie, zaplanujWizyte, zglosPoprawke, zglosSedziego, zwolajKongres, type Automat, type Dyplomacja, type Referendum, type RodzajZarzadu, type ProgramWizyty, type Wizyta, type ZdanieReferendum } from '../../engine/src/index.ts';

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
async function spakuj(tekst: string): Promise<string> {
  const b = await przezStrumien(new TextEncoder().encode(tekst), new CompressionStream('gzip'));
  let x = '';
  for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(x);
}
async function rozpakuj(b64: string): Promise<string> {
  return new TextDecoder().decode(await przezStrumien(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), new DecompressionStream('gzip')));
}

export class Sesja {
  readonly w: Swiat;
  readonly magazyn: Magazyn;
  private s: StanGry | null = null;
  constructor(w: Swiat, magazyn: Magazyn) { this.w = w; this.magazyn = magazyn; }

  private get stan(): StanGry { if (!this.s) throw new Error('Najpierw rozpocznij albo wczytaj grę.'); return this.s; }
  /** Zmiana na kopii: gdy coś pójdzie źle w połowie, gra zostaje w poprzednim stanie. */
  private zmien<T>(f: (s: StanGry) => T, co = ''): T {
    const przed = this.stan;
    const kopia = JSON.parse(JSON.stringify(przed)) as StanGry;
    // Pamięć podręczna modelu i średniej rozpoznaje dane po tablicach
    kopia.ludnosc.uprawnieni = przed.ludnosc.uprawnieni;
    kopia.ludnosc.sklad = przed.ludnosc.sklad;
    kopia.sondaze = przed.sondaze;
    const x = f(kopia);
    this.s = kopia;
    this.zmiany = [];
    // Skutek mierzymy, zamiast go zapowiadać: gracz widzi, co naprawdę drgnęło po decyzji
    const opis = typeof x === 'string' ? x : (x as Partial<Odpowiedz> | undefined)?.ok ? (x as { opis: string }).opis : null;
    if (opis !== null) { this.zmiany = zmianyPoDecyzji(this.w, przed, kopia); zapiszSlad(this.w, kopia, co, opis, this.zmiany); }
    return x;
  }
  private zmiany: ZmianaSladu[] = [];
  /** Głosowania z ostatniego polecenia, których gracz jeszcze nie widział: interfejs pokazuje je na sali. */
  private widziane = 0;
  private noweGlosowania(): { id: number; ludzie: boolean }[] {
    const p = this.stan.parlament;
    const l = [...p.glosowania.map((g) => ({ id: g.id, ludzie: true })), ...p.druki.flatMap((d) => d.glosowania.map((g) => ({ id: g.id, ludzie: false })))].filter((g) => g.id > this.widziane).sort((a, b) => a.id - b.id);
    this.widziane = p.numer;
    return l;
  }
  private po(odpowiedz: Odpowiedz & { powody?: { tekst: string; za: boolean }[] }) { return { odpowiedz, zmiany: odpowiedz.ok ? this.zmiany : [], nowe: this.noweGlosowania(), widok: widok(this.w, this.stan) }; }
  private tytulWydarzenia(klucz: string): string { const a = this.stan.aktywne.find((x) => x.klucz === klucz); return this.w.t.wydarzenia.find((x) => x.id === a?.id)?.tytul ?? ''; }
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
    this.widziane = this.s.parlament.numer;
    await this.utrwal(AUTOZAPIS, 'Zapis automatyczny');
    return { widok: widok(this.w, this.stan) };
  }
  async widok() { return widok(this.w, this.stan); }
  async tura() {
    const przed = this.stan;
    const x = turaGracza(this.w, przed);
    this.s = x.stan;
    await this.utrwal(AUTOZAPIS, 'Zapis automatyczny');
    return { powod: powodPauzy(this.w, przed, this.stan), tur: x.krokow, nowe: this.noweGlosowania(), widok: widok(this.w, this.stan) };
  }
  async akcja(d: { id: string; cel?: string }) { return this.po(this.zmien((s) => wykonaj(this.w, s, s.gracz, d.id, d.cel), this.w.t.akcje.find((a) => a.id === d.id)?.nazwa)); }
  async decyzja(d: { klucz: string; opcja: number }) { return this.po({ ok: true, opis: this.zmien((s) => zdecyduj(this.w, s, d.klucz, d.opcja), this.tytulWydarzenia(d.klucz)) }); }
  async kredyt(d: { zl: number }) { return this.po(this.zmien((s) => wezKredyt(this.w, s, s.gracz, d.zl))); }
  async lista(d: { partner: string; forma: 'koalicja' | 'lista'; arena: Arena }) { return this.po(this.zmien((s) => rozpocznijRozmowy(this.w, s, d.partner, d.forma, d.arena))); }
  async warunki(d: { partner: string; arena: Arena; warunki: WarunkiListy }) { return this.po(this.zmien((s) => zaproponujWarunki(this.w, s, d.arena, d.partner, d.warunki))); }
  async przyjmijWarunki(d: { partner: string; arena: Arena; nazwa: string }) { return this.po(this.zmien((s) => przyjmijWarunki(this.w, s, d.arena, d.partner, d.nazwa))); }
  async zakonczRozmowy(d: { partner: string; arena: Arena }) { return this.po(this.zmien((s) => zakonczRozmowy(s, d.arena, d.partner))); }
  async oferta(d: { od: string; arena: Arena; co: 'tak' | 'nie' | 'negocjuj' }) { return this.po(this.zmien((s) => odpowiedzNaOferte(this.w, s, d.od, d.arena, d.co))); }
  async zerwij(d: { arena: Arena }) { return this.po(this.zmien((s) => zerwij(this.w, s, s.gracz, d.arena))); }
  async temat(d: { rodzaj: RodzajKampanii; temat: string }) { return this.po(this.zmien((s) => ustawTemat(this.w, s, d.rodzaj, d.temat))); }
  async regionyKampanii(d: { rodzaj: RodzajKampanii; regiony: string[] }) { return this.po(this.zmien((s) => ustawRegiony(this.w, s, d.rodzaj, d.regiony))); }
  async wyjazd(d: { rodzaj: RodzajKampanii; woj: string }) { return this.po(this.zmien((s) => wyjazd(this.w, s, d.rodzaj, d.woj))); }
  async kandydatGlowy(d: { kto: string | null }) { return this.po(this.zmien((s) => wystawKandydata(this.w, s, d.kto))); }
  async prawybory() { return this.po(this.zmien((s) => prawybory(this.w, s))); }
  async podpisyGlowy() { return this.po(this.zmien((s) => zbiorkaPodpisow(this.w, s))); }
  async kampaniaGlowy(d: { poziom: number }) { return this.po(this.zmien((s) => poziomKampaniiGlowy(s, d.poziom))); }
  async poparcieGlowy(d: { partia: string; sposob: 'program' | 'obietnica' }) { return this.po(this.zmien((s) => prosOPoparcie(this.w, s, d.partia, d.sposob))); }
  async wieczorObejrzany(d: { id: string }) { return this.po(this.zmien((s) => { s.wieczory = s.wieczory.filter((x) => x !== d.id); return { ok: true as const, opis: '' }; })); }
  async uroczystosc(d: { numer: number }) { return uroczystosc(this.w, this.stan, d.numer); }
  async uroczystoscObejrzana(d: { numer: number }) { return this.po(this.zmien((s) => { obejrzanaUroczystosc(s, d.numer); return { ok: true as const, opis: '' }; })); }
  async sady() { return widokSadow(this.w, this.stan); }
  async skargaTK(d: { program: string }) { return this.po(this.zmien((s) => zlozSkarge(this.w, s, s.gracz, d.program))); }
  async prosbaTK(d: { druk: number }) { return this.po(this.zmien((s) => poprosOPytanie(s, d.druk))); }
  async frakcja(d: { id: string; co: 'rozmowa' | 'postulat' }) { return this.po(this.zmien((s) => (d.co === 'rozmowa' ? rozmowaZFrakcja : przyjmijPostulat)(this.w, s, d.id))); }
  async zaplecze(d: { id: RodzajZaplecza; o: 1 | -1 }) { return this.po(this.zmien((s) => zmienZaplecze(this.w, s, s.gracz, d.id, d.o))); }
  async audyt() { return this.po(this.zmien((s) => audyt(s))); }
  async wybory() { return widokWyborow(this.w, this.stan); }
  async wieczorOgolny(d: { id: string }) { return wieczorOgolny(this.w, this.stan, d.id); }
  async pakt(d: { zgoda: boolean }) { return this.po(this.zmien((s) => ustawPakt(s, d.zgoda))); }
  async program(d: { id: string }) { return this.po(this.zmien((s) => uruchomProgram(this.w, s, s.gracz, d.id))); }
  async sprawa(d: { klucz: string; opcja: string }) { return this.po(this.zmien((s) => rozstrzygnijSprawe(this.w, s, d.klucz, d.opcja), this.stan.sprawy.find((x) => x.klucz === d.klucz)?.tytul)); }
  async plan(d: { id: string; budzet: number | null; lider: boolean }) {
    if (!this.w.t.plany.some((p) => p.id === d.id)) throw new Error('Nie ma takiego planu.');
    return this.po(this.zmien((s) => { s.plan = { id: d.id, budzet: d.budzet === null ? null : Math.max(0, Math.min(5_000_000, Math.round(Number(d.budzet) || 0))), lider: !!d.lider }; return { ok: true as const, opis: d.id === 'brak' ? 'Sztab czeka na polecenia. Nic nie zrobi sam.' : 'Sztab zna zadanie. Raport zobaczysz po zakończeniu tury.' }; }));
  }
  async projekt(d: NowyProjekt) { return this.po(this.zmien((s) => wniesProjekt(this.w, s, s.gracz, d), 'Projekt ustawy')); }
  async stanowisko(d: { druk: number; glos: Glos | 'wolne' | null }) {
    return this.po(this.zmien((s) => { if (d.glos) s.parlament.stanowiska[d.druk] = d.glos; else delete s.parlament.stanowiska[d.druk]; return { ok: true as const, opis: d.glos ? 'Klub zna decyzję kierownictwa.' : 'Klub zagłosuje tak, jak radzi jego szef.' }; }));
  }
  async dyscyplina(d: { poziom: 0 | 1 | 2 }) { return this.po(this.zmien((s) => { s.parlament.dyscyplina = d.poziom; return { ok: true as const, opis: ['Klub głosuje swobodnie. Posłowie są zadowoleni, wyniki mniej pewne.', 'Zwykła dyscyplina.', 'Za wyłamanie się grożą kary. Mniej buntów, mniej lojalności.'][d.poziom]! }; })); }
  async przekonaj(d: { druk: number; klub: string; sposob: Sposob; cel?: 'za' | 'przeciw' }) { return this.po(this.zmien((s) => przekonaj(this.w, s, s.gracz, d.druk, d.klub, d.sposob, d.cel))); }
  async ruchKomisji(d: { druk: number; ruch: string }) { return this.po(this.zmien((s) => ruchWKomisji(this.w, s, d), 'Ruch w komisji')); }
  async sprawozdawca(d: { druk: number; osoba: string }) { return this.po(this.zmien((s) => wybierzSprawozdawce(s, d))); }
  async komisja(d: { druk: number }) { return widokKomisji(this.w, this.stan, d.druk); }
  // ---------- Strategia i ludzie ----------
  async bastion(d: { woj: string | null }) { return this.po(this.zmien((s) => ustawBastion(this.w, s, d.woj), 'Bastion')); }
  async celownik(d: { partia: string | null }) { return this.po(this.zmien((s) => ustawCelownik(this.w, s, d.partia), 'Elektorat na celowniku')); }
  async szyld(d: { nazwa: string; skrot: string; kolor: string }) { return this.po(this.zmien((s) => zmienSzyld(this.w, s, d), 'Zmiana nazwy')); }
  async kolo(d: { partia: string | null }) { return this.po(this.zmien((s) => (d.partia ? zalozKolo(this.w, s, d.partia) : rozwiazKolo(s)), 'Wspólne koło')); }
  async kanal(d: { poziom?: number; ton?: string }) { return this.po(this.zmien((s) => ustawKanal(s, d), 'Kanał partii')); }
  async nastepca(d: { co: 'wybierz' | 'zadanie' | 'oddaj'; id?: string | null }) { return this.po(this.zmien((s) => (d.co === 'wybierz' ? wybierzNastepce(s, d.id ?? null) : d.co === 'zadanie' ? zadanieNastepcy(s, d.id ?? '') : oddajWladze(this.w, s)), 'Następca')); }
  async rywal(d: { partia: string; co: 'rozpracuj' | 'skontruj' }) { return this.po(this.zmien((s) => (d.co === 'rozpracuj' ? rozpracujRywala : skontrujRywala)(this.w, s, d.partia), 'Rywale')); }
  async podpis(d: { id: string; kreski: string | null; sam?: boolean }) { return this.po(this.zmien((s) => podpiszDokument(s, d), 'Podpis')); }
  async studio(d: { pytanie: string; odpowiedz: string; ostatnie: boolean }) { return this.po(this.zmien((s) => odpowiedzWStudiu(this.w, s, d), 'Studio wyborcze')); }
  async tempoGry(d: { tempo: Tempo }) {
    return this.po(this.zmien((s) => {
      if (!TEMPA.includes(d.tempo)) return { ok: false as const, powod: 'Nie ma takiego ustawienia.' };
      s.tempo = d.tempo; delete s.szybko;
      return { ok: true as const, opis: { wazne: 'Trafiają do Ciebie tylko sprawy najważniejsze. Resztę załatwia sztab.', zwykle: 'Na biurko trafiają do trzech spraw naraz. Drobiazgi załatwia sztab.', wszystko: 'Decydujesz o wszystkim, a tura trwa do najbliższego posiedzenia.' }[d.tempo] };
    }));
  }
  async samouczek(d: { krok: number | null }) { return this.po(this.zmien((s) => { s.samouczek = d.krok; return { ok: true as const, opis: '' }; })); }
  // ---------- Raporty i archiwum ----------
  async raporty() { return listaRaportow(this.w, this.stan); }
  async raport(d: { rodzaj: RodzajRaportu; numer: number }) { return raport(this.w, this.stan, d); }
  async film(d: { rodzaj: 'rok' | 'kadencja'; numer: number }) { return filmKadencji(this.w, this.stan, d); }
  async historiaPartii() { return historiaPartii(this.w, this.stan); }
  async slowa() { return widokSlow(this.stan); }
  async reformy() { return widokReform(this.w, this.stan); }
  async wedrowka(d: { id?: string }) { return przeplywyRegionow(this.w, this.stan, d.id); }
  async wycofaj(d: { druk: number }) { return this.po(this.zmien((s) => wycofaj(s, s.gracz, d.druk))); }
  async zapros(d: { partner: string; oferta: Przydzial }) { return this.po(this.zmien((s) => zaprosDoRzadu(this.w, s, d.partner, d.oferta))); }
  async doStolu(d: { partner: string }) { return this.po(this.zmien((s) => otworzRozmowy(this.w, s, d.partner))); }
  async przyjmijZadania(d: { partner: string }) { return this.po(this.zmien((s) => przyjmijZadania(this.w, s, d.partner))); }
  async negocjujRzad(d: { chcemy: Przydzial }) { return this.po(this.zmien((s) => negocjujZaproszenie(this.w, s, d.chcemy))); }
  async odpowiedzRzad(d: { tak: boolean }) { return this.po(this.zmien((s) => { const o = odpowiedzRzadowi(s, d.tak); if (o.ok) s.sprawy = s.sprawy.filter((x) => x.typ !== 'oferta-rzadu'); return o; })); }
  async nieufnosc(d: { kandydat: string }) { return this.po(this.zmien((s) => wotumNieufnosci(this.w, s, s.gracz, d.kandydat))); }
  async odwolajMinistra(d: { resort: string }) { return this.po(this.zmien((s) => nieufnoscMinistra(this.w, s, s.gracz, d.resort))); }
  async minister(d: { resort: string; kto: string }) { return this.po(this.zmien((s) => wymienMinistra(this.w, s, s.gracz, d.resort, d.kto))); }
  async priorytet(d: { resort: string; problem: string }) { return this.po(this.zmien((s) => ustawPriorytet(this.w, s, s.gracz, d.resort, d.problem))); }
  async rzadowe(d: { co: 'zaufanie' | 'dymisja' | 'wyjscie' | 'skrocenie' }) {
    const f = { zaufanie: prosbaOZaufanie, dymisja: podajSieDoDymisji, wyjscie: wyjdzZKoalicji, skrocenie: samorozwiazanie }[d.co];
    return this.po(this.zmien((s) => f(this.w, s, s.gracz)));
  }
  async marszalek(d: { kandydat: string }) { return this.po(this.zmien((s) => odwolajMarszalka(this.w, s, s.gracz, d.kandydat))); }
  async sledcza(d: { cel: string; problem: string }) { return this.po(this.zmien((s) => powolajSledcza(this.w, s, s.gracz, d.cel, d.problem))); }
  async przemow(d: { ton: string }) { return this.po(this.zmien((s) => przemow(this.w, s, d.ton))); }
  async zarzad(d: { funkcja: string; kto: string }) { return this.po(this.zmien((s) => powolajDoZarzadu(s, s.gracz, d.funkcja, d.kto))); }
  async szefKlubu(d: { izba: 0 | 1; kto: string }) { return this.po(this.zmien((s) => wyznaczSzefaKlubu(s, d.izba, d.kto))); }
  async probaDebaty() { return this.po(this.zmien((s) => przygotujDebate(s, s.gracz))); }
  async inicjatywa(d: { id: string; partner: string }) { return this.po(this.zmien((s) => inicjatywa(this.w, s, d.id, d.partner))); }
  async opieka(d: { id: string; tak: boolean }) { return this.po(this.zmien((s) => wezPodOpieke(this.w, s, d.id, d.tak))); }
  async kierunekSamorzadu(d: { id: string; kierunek: string }) { return this.po(this.zmien((s) => ustawKierunek(this.w, s, d.id, d.kierunek))); }
  async kandydatSamorzadu(d: { id: string; kto: string | null }) { return this.po(this.zmien((s) => kandydatNaSzefa(this.w, s, d.id, d.kto))); }
  async odwolanieSamorzadu(d: { id: string; sposob: 'rada' | 'podpisy' }) { return this.po(this.zmien((s) => odwolajSzefa(this.w, s, d.id, s.gracz, d.sposob))); }
  async kampaniaSamorzadowa(d: { poziom: number }) { return this.po(this.zmien((s) => ustawKampanie(s, d.poziom))); }
  async bezKoalicji(d: { partia: string; zakaz: boolean }) { return this.po(this.zmien((s) => ustawBezKoalicji(s, d.partia, d.zakaz))); }
  async wojewoda(d: { woj: string; kto: string }) { return this.po(this.zmien((s) => powolajNamiestnika(this.w, s, d.woj, d.kto))); }
  async glosujTeraz(d: { klucz: string }) { return this.po(this.zmien((s) => glosujTeraz(this.w, s, d.klucz))); }
  async stanowiskoSali(d: { klucz: string; glos: Glos | 'wolne' | null }) {
    return this.po(this.zmien((s) => { if (d.glos) s.parlament.stanowiska[d.klucz] = d.glos; else delete s.parlament.stanowiska[d.klucz]; return { ok: true as const, opis: d.glos ? 'Klub zna decyzję kierownictwa.' : 'Klub zagłosuje tak, jak radzi jego szef.' }; }));
  }
  async przyStole(d: { osoba: string; temat: string }) { return this.po(this.zmien((s) => rozmowaPrzyStole(this.w, s, d.osoba, d.temat), 'Rozmowa przy obiedzie')); }
  async zaczepka(d: { klucz: string; opcja: string }) { return this.po(this.zmien((s) => odpowiedzNaZaczepke(this.w, s, d.klucz, d.opcja), 'Rozmowa na korytarzu')); }
  async audiencja(d: { druk: number; cel: 'podpis' | 'weto' }) { return this.po(this.zmien((s) => audiencja(this.w, s, d.druk, d.cel), 'Audiencja')); }
  async audiencje() { return widokAudiencji(this.w, this.stan); }
  async rozmowca(d: { id: string }) { return widokRozmowcy(this.w, this.stan, d.id); }
  async rozmowaZNaczelnym(d: { medium: string }) { return this.po(this.zmien((s) => rozmowaZNaczelnym(this.w, s, d.medium), 'Rozmowa z naczelnym')); }
  async liniaRzecznika(d: { linia: LiniaRzecznika }) { return this.po(this.zmien((s) => liniaRzecznika(s, d.linia))); }
  async grafik(d: { grafik: Grafik }) { return this.po(this.zmien((s) => ustawGrafik(s, d.grafik))); }
  async projekty() { return widokProjektow(this.w, this.stan); }
  async inwestycja(d: { miejsce: string; wzor: string }) { return this.po(this.zmien((s) => zacznijInwestycje(this.w, s, d.miejsce, d.wzor, s.gracz), 'Nowa inwestycja')); }
  async dotacja(d: { nr: number }) { return this.po(this.zmien((s) => dotujProjekt(this.w, s, d.nr), 'Dotacja z Unii')); }
  async glosBudowa(d: { nr: number; glos: 'za' | 'przeciw' }) { return this.po(this.zmien((s) => glosWSprawieBudowy(this.w, s, d.nr, d.glos), 'Głos w sprawie budowy')); }
  async delegacja() { return widokDelegacji(this.w, this.stan); }
  async zadanieDelegacji(d: { zadanie: string }) { return this.po(this.zmien((s) => zadanieDelegacji(this.w, s, d.zadanie))); }
  async wystap(d: Wystapienie) { return this.po(this.zmien((s) => wystap(this.w, s, s.gracz, d), 'Wystąpienie w Sejmie')); }
  async expose(d: { priorytety: string[]; ton: string }) { return this.po(this.zmien((s) => (s.rzad.proces?.kandydat === s.gracz ? wyglosExpose(this.w, s, d.priorytety, d.ton) : { ok: false as const, powod: 'Teraz nie Ty tworzysz rząd.' }))); }
  async zlozBudzet(d: Pick<Budzet, 'deficyt' | 'wiecej' | 'mniej' | 'suwaki'>) { return this.po(this.zmien((s) => (szefRzadu(s) === s.gracz ? zlozBudzet(this.w, s, d) : { ok: false as const, powod: 'Projekt budżetu składa szef rządu.' }))); }
  async posiedzenie() { return widokPosiedzenia(this.w, this.stan); }
  async transmisja(d: { id: number }) { return transmisja(this.w, this.stan, d.id); }
  async mownica() { return widokMownicy(this.w, this.stan); }
  async budzet() { return widokBudzetu(this.w, this.stan); }
  async ocenaBudzetu(d: Omit<Budzet, 'przedlozony'>) { return ocenaBudzetu(this.w, this.stan, d); }
  async glosujUE(d: { nr: number }) { return this.po(this.zmien((s) => glosujUE(this.w, s, d.nr))); }
  async stanowiskoUE(d: { nr: number; gdzie: 'kraj' | 'poslowie'; glos: Glos | null }) { return this.po(this.zmien((s) => stanowiskoUE(this.w, s, d.nr, d.gdzie, d.glos))); }
  async negocjujUE(d: { nr: number; kraj: string; sposob: SposobUE }) { return this.po(this.zmien((s) => negocjujUE(this.w, s, d.nr, d.kraj, d.sposob))); }
  async ustepstwoUE(d: { nr: number }) { return this.po(this.zmien((s) => ustepstwoUE(this.w, s, d.nr))); }
  async sprawozdanieUE(d: { nr: number; kierunek: -1 | 0 | 1 }) { return this.po(this.zmien((s) => sprawozdanieUE(this.w, s, d.nr, d.kierunek))); }
  async stanowiskoPE(d: { id: string }) { return this.po(this.zmien((s) => zabiegajOStanowisko(this.w, s, d.id))); }
  async grupaPE(d: { grupa: string }) { return this.po(this.zmien((s) => zmienGrupe(this.w, s, d.grupa))); }
  async zaprosPE(d: { kraj: string; grupa: string }) { return this.po(this.zmien((s) => zaprosDelegacje(this.w, s, d.kraj, d.grupa))); }
  async zalozPE(d: { nazwa: string }) { return this.po(this.zmien((s) => zalozGrupe(this.w, s, d.nazwa))); }
  async sciagnijUE(d: { id: string }) { return this.po(this.zmien((s) => sciagnij(this.w, s, d.id))); }
  async lokomotywa(d: { id: string; tak: boolean }) { return this.po(this.zmien((s) => lokomotywy(s, d.id, d.tak))); }
  async kampaniaUE(d: { poziom: number }) { return this.po(this.zmien((s) => kampaniaPE(s, d.poziom))); }
  async podzialUE(d: { podzial: string }) { return this.po(this.zmien((s) => podzialFunduszy(s, d.podzial))); }
  async unia() { return widokUnii(this.w, this.stan); }
  async uniaAkt(d: { nr: number }) { return widokAktu(this.w, this.stan, d.nr); }
  async samorzad() { return widokSamorzadu(this.w, this.stan); }
  async samorzadJednostka(d: { id: string }) { return widokJednostki(this.w, this.stan, d.id); }
  async glosy(d: { id: number }) { return glosyNaSali(this.w, this.stan, d.id); }
  async parlament() { return widokParlamentu(this.w, this.stan); }
  async katalog(d: { rodzaj: Druk['rodzaj'] }) { return katalogProjektow(this.w, this.stan, d.rodzaj); }
  async pakiet(d: NowyProjekt) { return ocenaPakietu(this.w, this.stan, d); }
  async ustroj() { return widokUstroju(this.w, this.stan); }
  async rzad() { return widokRzadu(this.w, this.stan); }
  async ludzie(d: { partia?: string }) { return widokLudzi(this.w, this.stan, d.partia); }
  async osoba(d: { id: string }) { return widokOsoby(this.w, this.stan, d.id); }
  async mapa() { return { partie: this.w.model(this.stan).partie, udzialy: mapaSondazowa(this.w, this.stan) }; }
  async prognoza() { return prognozaGracza(this.w, this.stan); }
  async wieczor() { return wieczorWyborczy(this.w, this.stan); }

  async zapisy() { return this.magazyn.lista(); }
  async zapisz(d: { nazwa: string }) { await this.utrwal(crypto.randomUUID(), d.nazwa.trim().slice(0, 60) || 'Bez nazwy'); return this.magazyn.lista(); }
  async usunZapis(d: { id: string }) { await this.magazyn.usun(d.id); return this.magazyn.lista(); }
  // ---------- Moduły wersji 0.9 ----------
  async odprawa() { return odprawa(this.w, this.stan); }
  async przyjmijRady() { return this.po(this.zmien((s) => { const l = odprawa(this.w, s).punkty.filter((p) => !p.nasz); for (const p of l) delete s.parlament.stanowiska[p.stanowiskoKlucz]; return { ok: true as const, opis: 'Klub zagłosuje tak, jak radzi jego szef.' }; })); }
  async automat(d: { co: Automat; tak: boolean }) { return this.po(this.zmien((s) => { s.automat[d.co] = !!d.tak; return { ok: true as const, opis: d.tak ? 'Zajmie się tym sztab. Wyniki zobaczysz w raporcie.' : 'Od teraz decydujesz osobiście.' }; })); }
  async poprawki(d: { druk: number }) { return widokPoprawek(this.w, this.stan, d.druk); }
  async zglosPoprawke(d: { druk: number; wzor: string }) { return this.po(this.zmien((s) => zglosPoprawke(this.w, s, s.gracz, d.druk, d.wzor))); }
  async targujPoprawke(d: { druk: number; nr: number; klub: string; sposob: 'rozmowa' | 'glosy' }) { return this.po(this.zmien((s) => targujPoprawke(this.w, s, d.druk, d.nr, d.klub, d.sposob))); }
  async referenda() { return widokReferendow(this.w, this.stan); }
  async wniesReferendum(d: { pytanie: string; droga: Referendum['droga'] }) { return this.po(this.zmien((s) => wniesReferendum(this.w, s, s.gracz, d.pytanie, d.droga))); }
  async stanowiskoReferendum(d: { zdanie: ZdanieReferendum }) { return this.po(this.zmien((s) => stanowiskoReferendum(this.w, s, d.zdanie))); }
  async kampaniaReferendum(d: { poziom: number }) { return this.po(this.zmien((s) => kampaniaReferendum(s, d.poziom))); }
  async wyscig(d: { partia?: string }) { return widokWyscigu(this.w, this.stan, d.partia); }
  async kongres(d: { odchodzi: boolean }) { return this.po(this.zmien((s) => zwolajKongres(this.w, s, d.odchodzi))); }
  async ruchWyscigu(d: { ruch: 'wskaz' | 'objazd' | 'debata'; id: string }) { return this.po(this.zmien((s) => ruchWyscigu(s, d.ruch, d.id))); }
  async komisjaSledcza() { return widokSledczej(this.w, this.stan); }
  async zadajPytanie(d: { rodzaj: string; kto?: string }) { return this.po(this.zmien((s) => zadajPytanie(this.w, s, d.rodzaj, d.kto))); }
  async obrona(d: { obrona: string }) { return this.po(this.zmien((s) => ustalObrone(s, d.obrona))); }
  async dokonczPrzesluchanie() { return this.po(this.zmien((s) => dokonczPrzesluchanie(this.w, s))); }
  async spolki() { return widokSpolek(this.w, this.stan); }
  async obsadzSpolke(d: { id: string; rodzaj: RodzajZarzadu }) { return this.po(this.zmien((s) => obsadzSpolke(this.w, s, d.id, d.rodzaj, s.gracz))); }
  async politykaSpolek(d: { rodzaj: RodzajZarzadu }) { return this.po(this.zmien((s) => politykaKadrowa(s, d.rodzaj))); }
  async kontrolaSpolki(d: { id: string }) { return this.po(this.zmien((s) => kontrolaSpolki(this.w, s, d.id, (x) => dodajSprawe(s, x)))); }
  async organizacje() { return widokOrganizacji(this.w, this.stan); }
  async spotkanieOrg(d: { id: string; sposob: 'rozmowa' | 'obietnica' }) { return this.po(this.zmien((s) => spotkanieZOrganizacja(this.w, s, d.id, d.sposob))); }
  async kryzys() { return widokKryzysu(this.w, this.stan); }
  async dyplomacja() { return widokDyplomacji(this.w, this.stan); }
  async ambasador(d: { placowka: string; ktory: number }) { return this.po(this.zmien((s) => mianujAmbasadora(this.w, s, d.placowka, d.ktory, (x) => dodajSprawe(s, x)))); }
  async naborDyplomatow(d: { nabor: Dyplomacja['nabor'] }) { return this.po(this.zmien((s) => naborDyplomatow(s, d.nabor))); }
  async programWizyty(d: { nr: number; program: ProgramWizyty }) { return this.po(this.zmien((s) => ulozProgram(this.w, s, d.nr, d.program))); }
  async wizyta(d: { panstwo: string; kto: Wizyta['kto']; temat: string }) { return this.po(this.zmien((s) => zaplanujWizyte(this.w, s, d.panstwo, d.kto, d.temat))); }
  async akt(d: { wzor: string }) { return this.po(this.zmien((s) => wyslijAkt(this.w, s, d.wzor, (x) => dodajSprawe(s, x)))); }
  async prosbaOPodpis(d: { nr: number }) { return this.po(this.zmien((s) => prosbaOPodpis(s, d.nr))); }
  async kandydatTK() { const s = this.stan; const y = s.trybunal.wybor; return y ? { tygodni: y.termin - s.tydzien, kandydaci: y.kandydaci.map((k) => ({ kto: k.kto, profil: this.w.t.sady.trybunal.profile.find((p) => p.id === k.profil)!.nazwa })), przeszkoda: przeszkodaKandydata(this.w, s, s.gracz), profile: this.w.t.sady.trybunal.profile.map((p) => ({ id: p.id, nazwa: p.nazwa, opis: p.opis })) } : null; }
  async zglosTK(d: { profil: string }) { return this.po(this.zmien((s) => zglosSedziego(this.w, s, s.gracz, d.profil))); }
  async najwazniejsi() { return najwazniejsi(this.w, this.stan); }
  async bilans() { return widokBilansu(this.w, this.stan); }
  async wczytaj(d: { id: string }) {
    const x = await this.magazyn.wczytaj(d.id);
    if (!x) throw new Error('Nie ma takiego zapisu.');
    return this.otworz(JSON.parse(await rozpakuj(x)) as StanGry);
  }
  /** Zapis jako tekst do pliku. Dzięki temu grę da się przenieść do innej przeglądarki albo nowszej wersji. */
  async doPliku(d: { id: string }) {
    const x = await this.magazyn.wczytaj(d.id);
    if (!x) throw new Error('Nie ma takiego zapisu.');
    return x;
  }
  async zPliku(d: { dane: string }) {
    let s: StanGry;
    try { s = JSON.parse(await rozpakuj(d.dane.trim())) as StanGry; } catch { throw new Error('To nie jest plik z zapisem gry.'); }
    const x = this.otworz(s);
    await this.utrwal('plik', 'Wczytany z pliku');
    return x;
  }
  private otworz(s: StanGry) {
    if (!s?.partie || !s.parlament) throw new Error('To nie jest plik z zapisem gry.');
    przeniesZapis(s);
    if (s.wersja !== WERSJA_STANU) throw new Error(`Zapis pochodzi z innej wersji gry (${s.wersja}, a potrzebna jest ${WERSJA_STANU}).`);
    // Do 1.5 próg zapisywał się jako „przeciw + 1”; stare głosowania pokazujemy z poprawnym
    for (const g of [...s.parlament.glosowania, ...s.parlament.druki.flatMap((d) => d.glosowania)]) if (!g.kandydaci && (g.wiekszosc.typ === 'zwykla' || g.wiekszosc.typ === 'bezwzgledna')) g.potrzeba = potrzeba(g.wiekszosc, g.za, g.przeciw, g.wstrzymalo, 0);
    this.s = s;
    this.widziane = s.parlament.numer;
    return { widok: widok(this.w, s) };
  }
}

export const METODY = [
  'slowniki', 'losujLidera', 'sprawdzPartie', 'nowa', 'widok', 'tura', 'akcja', 'decyzja', 'kredyt', 'lista', 'oferta', 'zerwij', 'pakt', 'program', 'warunki', 'przyjmijWarunki', 'zakonczRozmowy', 'temat', 'regionyKampanii', 'wyjazd', 'kandydatGlowy', 'prawybory', 'podpisyGlowy', 'kampaniaGlowy', 'poparcieGlowy', 'wieczorObejrzany', 'uroczystosc', 'uroczystoscObejrzana', 'wybory', 'wieczorOgolny',
  'przyStole', 'zaczepka', 'rozmowca', 'programWizyty', 'audiencja', 'audiencje', 'rozmowaZNaczelnym', 'liniaRzecznika', 'grafik', 'projekty', 'inwestycja', 'dotacja', 'glosBudowa', 'delegacja', 'zadanieDelegacji', 'sprawa', 'plan', 'projekt', 'stanowisko', 'dyscyplina', 'przekonaj', 'ruchKomisji', 'sprawozdawca', 'komisja', 'bastion', 'celownik', 'szyld', 'kolo', 'kanal', 'nastepca', 'rywal', 'studio', 'podpis', 'tempoGry', 'samouczek', 'raporty', 'raport', 'film', 'historiaPartii', 'slowa', 'reformy', 'wedrowka', 'wycofaj', 'sady', 'skargaTK', 'prosbaTK', 'audyt', 'frakcja', 'zaplecze', 'zapros', 'doStolu', 'przyjmijZadania', 'negocjujRzad', 'odpowiedzRzad', 'nieufnosc', 'odwolajMinistra', 'minister', 'priorytet', 'rzadowe', 'marszalek', 'sledcza', 'przemow', 'zarzad', 'szefKlubu', 'probaDebaty', 'inicjatywa', 'glosy', 'opieka', 'kierunekSamorzadu', 'kandydatSamorzadu', 'odwolanieSamorzadu', 'kampaniaSamorzadowa', 'bezKoalicji', 'wojewoda', 'samorzad', 'samorzadJednostka',
  'glosujUE', 'stanowiskoUE', 'negocjujUE', 'ustepstwoUE', 'sprawozdanieUE', 'stanowiskoPE', 'grupaPE', 'zaprosPE', 'zalozPE', 'sciagnijUE', 'lokomotywa', 'kampaniaUE', 'podzialUE', 'unia', 'uniaAkt',
  'glosujTeraz', 'stanowiskoSali', 'wystap', 'expose', 'zlozBudzet', 'posiedzenie', 'transmisja', 'mownica', 'budzet', 'ocenaBudzetu',
  'odprawa', 'przyjmijRady', 'automat', 'poprawki', 'zglosPoprawke', 'targujPoprawke', 'referenda', 'wniesReferendum', 'stanowiskoReferendum', 'kampaniaReferendum', 'wyscig', 'kongres', 'ruchWyscigu', 'komisjaSledcza', 'zadajPytanie', 'obrona', 'dokonczPrzesluchanie', 'spolki', 'obsadzSpolke', 'politykaSpolek', 'kontrolaSpolki', 'organizacje', 'spotkanieOrg', 'kryzys', 'dyplomacja', 'ambasador', 'naborDyplomatow', 'wizyta', 'akt', 'prosbaOPodpis', 'kandydatTK', 'zglosTK', 'najwazniejsi', 'bilans',
  'parlament', 'katalog', 'pakiet', 'ustroj', 'rzad', 'ludzie', 'osoba', 'mapa', 'prognoza', 'wieczor', 'zapisy', 'zapisz', 'usunZapis', 'wczytaj', 'doPliku', 'zPliku',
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
