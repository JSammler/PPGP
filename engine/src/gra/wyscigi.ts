/** Kongres wybierający lidera i prawybory kandydata: ten sam kilkutygodniowy wyścig w każdej partii. */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { frakcjaOsoby } from './frakcje.ts';
import { DNI_ZGLOSZEN, doGlosowania, mozeKandydowac, wystawKandydata, oglos } from './glowa.ts';
import { osoba } from './osoby.ts';
import { zmianaLidera } from './partieGry.ts';
import { dodajWplyw, faza, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Partia, type Polityk, type Sprawa, type StanGry, type Swiat, type Wyscig } from './stan.ts';

export const TYGODNIE_WYSCIGU = 6;
/** Co tyle tygodni partia zwołuje zwykły kongres: przyjęta czteroletnia kadencja władz. */
export const KADENCJA_WLADZ = 208;
type Dodaj = (x: Sprawa) => void;
const ludzie = (s: StanGry, p: Partia): Polityk[] => [p.lider, ...s.osoby.filter((o) => o.partia === p.id)];
/** Przewodniczący ma w rękach struktury i delegatów, dopóki partia jest zadowolona. */
const przewagaUrzedu = (p: Partia): number => ogranicz((p.frakcje.length ? zadowolenieSkrzydel(p) : 50) / 25 - 0.4, 0, 2.4);
const sila = (p: Partia, o: Polityk, rodzaj: Wyscig['rodzaj']): number => (o.cechy.charyzma + (rodzaj === 'glowa' ? 0.7 : 0.4) * o.cechy.medialnosc + 0.35 * o.ambicja + 0.3 * o.cechy.negocjacje) / 24 + (o.id === p.lider.id ? (rodzaj === 'lider' ? przewagaUrzedu(p) : 0.6) : 0) + (Object.values(p.zarzad).includes(o.id) ? 0.25 : 0);
const naUdzialy = (x: { id: string; frakcja: string | null; y: number }[]): Wyscig['kandydaci'] => {
  const e = x.map((k) => Math.exp(k.y));
  const suma = e.reduce((a, b) => a + b, 0);
  return x.map((k, i) => ({ id: k.id, frakcja: k.frakcja, poparcie: (100 * e[i]!) / suma }));
};
/** Skrzydło głosuje na swojego człowieka, a bez niego na tego, kto wyrósł w tym samym środowisku. */
const glosFrakcji = (p: Partia, k: Wyscig['kandydaci'][number]): number => p.frakcje.filter((f) => f.lider === k.id || f.id === k.frakcja).reduce((a, f) => a + f.sila * (f.lider === k.id ? 1.5 : 0.8), 0);

/** `bez`: osoba, która nie staje do wyborów (zwykle odchodzący lider). */
export function zacznijWyscig(w: Swiat, s: StanGry, p: Partia, rodzaj: Wyscig['rodzaj'], powod: string, bez: string | null = null): boolean {
  if (s.wyscigi[p.id]) return false;
  const lista = ludzie(s, p).filter((o) => o.id !== bez && (rodzaj === 'lider' || mozeKandydowac(w, s, o.id) === null)).map((o) => ({ o, y: sila(p, o, rodzaj) + (p.frakcje.some((f) => f.lider === o.id) ? 0.5 : 0) + (rodzaj === 'glowa' && o.id === s.samorzad.doGlowy ? 0.8 : 0) + 0.35 * normalna(strumien(o.id, `start/${s.tydzien}`)) })).sort((a, b) => b.y - a.y || (a.o.id < b.o.id ? -1 : 1));
  const wybrani = lista.slice(0, 4);
  const lider = lista.find((x) => x.o.id === p.lider.id);
  if (rodzaj === 'lider' && lider && !wybrani.includes(lider)) wybrani[wybrani.length - 1] = lider;
  if (wybrani.length < 2) return false;
  const kandydaci = naUdzialy(wybrani.map(({ o, y }) => { const f = p.frakcje.find((x) => x.lider === o.id) ?? frakcjaOsoby(p, o.id); return { id: o.id, frakcja: f?.id ?? null, y: y + (f ? f.sila : 0) }; }));
  const tygodni = rodzaj === 'glowa' ? Math.min(TYGODNIE_WYSCIGU, Math.floor((doGlosowania(s) - DNI_ZGLOSZEN - 14) / 7)) : TYGODNIE_WYSCIGU;
  if (tygodni < 2) return false;
  s.wyscigi[p.id] = { rodzaj, powod, od: s.tydzien, termin: s.tydzien + tygodni, kandydaci, wskazany: null, debata: false, historia: [{ tydzien: s.tydzien, poparcie: Object.fromEntries(kandydaci.map((k) => [k.id, k.poparcie])) }] };
  const imiona = kandydaci.map((k) => nazwaOsoby(osoba(s, k.id)!.o));
  zapisz(s, 'partie', `${p.nazwa} ${rodzaj === 'lider' ? 'zwołuje kongres i wybiera przywództwo' : 'ogłasza prawybory'}. ${powod} Startują: ${imiona.join(', ')}.`, p.id, true);
  if (rodzaj === 'lider') p.ostatnio['kongres'] = s.tydzien;
  return true;
}
function przesun(k: Wyscig, id: string, o: number): void {
  k.kandydaci = naUdzialy(k.kandydaci.map((x) => ({ ...x, y: Math.log(Math.max(0.5, x.poparcie)) + (x.id === id ? o : 0) })));
}

export function tydzienWyscigow(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  for (const p of grajace(w, s)) {
    const k = s.wyscigi[p.id];
    if (!k) { samoczynnie(w, s, p, dodaj); continue; }
    k.kandydaci = k.kandydaci.filter((x) => osoba(s, x.id)?.partia === p.id);
    if (!k.kandydaci.length || (k.rodzaj === 'glowa' && (!s.glowa.wybory || s.glowa.wybory.zamkniete))) { delete s.wyscigi[p.id]; continue; }
    const los = strumien(s.ziarno, `wyscig/${s.tydzien}/${p.id}`);
    const debata = s.tydzien === k.termin - 2 || k.debata;
    k.debata = false;
    k.kandydaci = naUdzialy(k.kandydaci.map((x) => {
      const o = osoba(s, x.id)!.o;
      const wystep = debata ? 0.5 * normalna(los) + (o.cechy.charyzma + o.cechy.kompetencje - 110) / 90 : 0;
      return { ...x, y: 0.96 * Math.log(Math.max(0.5, x.poparcie)) + 0.09 * sila(p, o, k.rodzaj) + 0.22 * glosFrakcji(p, x) + 0.17 * normalna(los) + (k.wskazany === x.id ? 0.13 : 0) + wystep };
    }));
    k.historia.push({ tydzien: s.tydzien, poparcie: Object.fromEntries(k.kandydaci.map((x) => [x.id, Math.round(10 * x.poparcie) / 10])) });
    if (debata) { const naj = [...k.kandydaci].sort((a, b) => b.poparcie - (k.historia.at(-2)?.poparcie[b.id] ?? 0) - a.poparcie + (k.historia.at(-2)?.poparcie[a.id] ?? 0))[0]!; zapisz(s, 'partie', `Debata w partii ${p.skrot}. Najwięcej zyskuje ${nazwaOsoby(osoba(s, naj.id)!.o)}.`, p.id); s.rozglos[p.id] = (s.rozglos[p.id] ?? 0) + 0.8; }
    if (s.tydzien >= k.termin) rozstrzygnij(w, s, p, k);
  }
}
function rozstrzygnij(w: Swiat, s: StanGry, p: Partia, k: Wyscig): void {
  delete s.wyscigi[p.id];
  let runda = [...k.kandydaci].sort((a, b) => b.poparcie - a.poparcie);
  const pierwsza = runda;
  if (runda[0]!.poparcie <= 50 && runda.length > 2) {
    // Druga tura: głosy odpadłych idą głównie za skrzydłami
    const [a, b] = [runda[0]!, runda[1]!];
    const reszta = 100 - a.poparcie - b.poparcie;
    const [x, y] = [a, b].map((q) => 0.4 + glosFrakcji(p, q) + (k.wskazany === q.id ? 0.15 : 0) + 0.3 * strumien(s.ziarno, `dogrywka/${s.tydzien}/${p.id}/${q.id}`).ulamek()) as [number, number];
    runda = [{ ...a, poparcie: a.poparcie + (reszta * x) / (x + y) }, { ...b, poparcie: b.poparcie + (reszta * y) / (x + y) }].sort((q, z) => z.poparcie - q.poparcie);
  }
  const naj = runda[0]!;
  const zw = osoba(s, naj.id)!.o;
  const wynik = `${naj.poparcie.toFixed(0)}% głosów${runda.length < pierwsza.length ? ' w drugiej turze' : ''}`;
  for (const x of pierwsza) if (x.id !== naj.id) {
    const f = p.frakcje.find((q) => q.id === x.frakcja);
    if (f && f.id !== naj.frakcja) f.zadowolenie = ogranicz(f.zadowolenie - x.poparcie / 9, 0, 100);
    const o = s.osoby.find((q) => q.id === x.id);
    if (o) o.lojalnosc = ogranicz(o.lojalnosc - 6, 0, 100);
  }
  const f = p.frakcje.find((q) => q.id === naj.frakcja);
  if (f) f.zadowolenie = ogranicz(f.zadowolenie + 14, 0, 100);
  // Otwarty spór mobilizuje działaczy, ale zacięty dzieli partię
  const zacieta = naj.poparcie < 56;
  dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: k.rodzaj === 'lider' ? 'Kongres partii' : 'Prawybory', partia: p.id, sila: zacieta ? 0.015 : 0.045 });
  s.rozglos[p.id] = (s.rozglos[p.id] ?? 0) + 1;
  if (k.rodzaj === 'glowa') {
    zapisz(s, 'partie', `Prawybory w partii ${p.skrot} wygrywa ${nazwaOsoby(zw)}: ${wynik}.`, p.id, true);
    if (p.id === s.gracz) wystawKandydata(w, s, naj.id); else oglos(w, s, p.id, naj.id);
    return;
  }
  if (naj.id === p.lider.id) {
    zmienOcene(s, p.id, 'lider', zacieta ? 0.5 : 2);
    zapisz(s, 'partie', `Kongres partii ${p.skrot}: ${nazwaOsoby(zw)} zachowuje przywództwo (${wynik}).`, p.id, true);
  } else zmianaLidera(w, s, p, `Kongres zdecydował: ${wynik}.`, true, naj.id);
  if (k.wskazany && k.wskazany !== naj.id && p.id === s.gracz && k.wskazany !== p.lider.id) for (const o of s.osoby) if (o.partia === p.id && o.id === naj.id) o.lojalnosc = ogranicz(o.lojalnosc - 10, 0, 100);
}
const zadowolenieSkrzydel = (p: Partia): number => p.frakcje.reduce((a, f) => a + f.sila * f.zadowolenie, 0);
/** Kongres zwołany bez woli lidera: minęła kadencja władz albo partia się buntuje. */
function samoczynnie(w: Swiat, s: StanGry, p: Partia, dodaj: Dodaj): void {
  if (s.tydzien % 4 !== 2 || faza(s) !== 'przed' || s.glowa.wybory || (s.wybory.data ?? null) || Date.parse(s.parlament.koniec) - Date.parse(s.data) < 200 * 86_400_000) return;
  p.ostatnio['kongres'] ??= s.tydzien - strumien(p.id, 'kongres').calkowita(150);
  const dawno = s.tydzien - p.ostatnio['kongres'];
  const oc = s.nastroje.oceny[p.id]?.lider ?? 0;
  const zle = zadowolenieSkrzydel(p) < 33 && oc < -4 && dawno > 40;
  if (!zle && dawno < KADENCJA_WLADZ) return;
  const powod = zle ? 'Delegaci nie chcą dłużej czekać na zmianę.' : 'Kończy się kadencja władz.';
  if (p.id !== s.gracz) { zacznijWyscig(w, s, p, 'lider', powod); return; }
  p.ostatnio['kongres'] = zle ? s.tydzien - KADENCJA_WLADZ + 60 : s.tydzien - KADENCJA_WLADZ + 8;
  if (s.sprawy.some((x) => x.typ === 'przywodztwo')) return;
  dodaj(kartaKongresu(s, p, zle ? 'Partia żąda kongresu' : 'Czas na kongres', powod, 'kongres', !zle));
}
export function kartaKongresu(s: StanGry, p: Partia, tytul: string, tekst: string, domyslna: string, moznaCzekac = true): Sprawa {
  return {
    klucz: `przywodztwo/${s.tydzien}`, typ: 'przywodztwo', tytul, tekst: `${tekst} Lider: ${nazwaOsoby(p.lider)}. Po zmianie prowadzisz partię dalej, z nową osobą na czele.`, termin: s.tydzien + 3, domyslna, dane: {},
    opcje: [
      { id: 'kongres', tekst: 'Kongres, a lider staje do wyborów', opis: `Sześć tygodni wewnętrznej kampanii. Wygrana wzmacnia, przegrana oddaje partię.` }, { id: 'nowy', tekst: 'Kongres bez dotychczasowego lidera', opis: 'Otwarte wybory następcy. Możesz kogoś wskazać.' },
      ...(moznaCzekac ? [{ id: 'trwac', tekst: 'Jeszcze nie teraz', opis: 'Klub traci cierpliwość, a temat wróci.' }] : []),
    ],
  };
}
export function rozstrzygnijPrzywodztwo(w: Swiat, s: StanGry, opcja: string): Odpowiedz {
  const p = partia(s, s.gracz);
  if (opcja === 'trwac') { for (const o of s.osoby) if (o.partia === p.id) o.lojalnosc = ogranicz(o.lojalnosc - 8, 0, 100); return { ok: true, opis: 'Nic się nie zmienia. W klubie szepczą.' }; }
  if (!zacznijWyscig(w, s, p, 'lider', opcja === 'nowy' ? `${nazwaOsoby(p.lider)} nie staje do wyborów.` : '', opcja === 'nowy' ? p.lider.id : null)) return { ok: false, powod: 'Partia ma za mało ludzi albo już trwa wewnętrzne głosowanie.' };
  if (opcja !== 'nowy') s.wyscigi[p.id]!.wskazany = p.lider.id;
  zmienOcene(s, p.id, 'wiarygodnosc', 1);
  return { ok: true, opis: 'Kampania w partii potrwa sześć tygodni. Śledź ją na ekranie partii.' };
}
/** Lider sam zwołuje kongres. */
export function zwolajKongres(w: Swiat, s: StanGry, odchodzi: boolean): Odpowiedz {
  const p = partia(s, s.gracz);
  if (s.wyscigi[p.id]) return { ok: false, powod: 'W partii już trwa wewnętrzne głosowanie.' };
  if (faza(s) !== 'przed') return { ok: false, powod: 'W kampanii nikt nie zwołuje kongresu.' };
  if (s.tydzien - (p.ostatnio['kongresGracza'] ?? -99) < 26) return { ok: false, powod: 'Ostatni kongres był niedawno.' };
  const x = rozstrzygnijPrzywodztwo(w, s, odchodzi ? 'nowy' : 'kongres');
  if (x.ok) p.ostatnio['kongresGracza'] = s.tydzien;
  return x;
}
export function ruchWyscigu(s: StanGry, ruch: string, id: string): Odpowiedz {
  const p = partia(s, s.gracz);
  const k = s.wyscigi[p.id];
  if (!k) return { ok: false, powod: 'W partii nie trwa żadne głosowanie.' };
  if (ruch === 'wskaz') {
    if (!k.kandydaci.some((x) => x.id === id)) { k.wskazany = null; return { ok: true, opis: 'Kierownictwo zachowuje neutralność.' }; }
    k.wskazany = id;
    return { ok: true, opis: `Kierownictwo popiera kandydaturę: ${nazwaOsoby(osoba(s, id)!.o)}.` };
  }
  if (!k.wskazany && ruch === 'objazd') return { ok: false, powod: 'Najpierw zdecyduj, kogo popierasz.' };
  if (p.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.' };
  if (ruch === 'debata') {
    if (s.tydzien - (p.ostatnio['debataWPartii'] ?? -9) < 3) return { ok: false, powod: 'Kolejna debata dopiero za kilka tygodni.' };
    p.ostatnio['debataWPartii'] = s.tydzien;
    p.dni -= 1; k.debata = true;
    return { ok: true, opis: 'Debata odbędzie się w najbliższych dniach. Może wszystko zmienić.' };
  }
  if (ruch !== 'objazd') return { ok: false, powod: 'Nie ma takiej możliwości.' };
  p.dni -= 1;
  przesun(k, k.wskazany!, 0.12 + (p.lider.cechy.charyzma + p.lider.cechy.negocjacje) / 900);
  return { ok: true, opis: 'Dzień rozmów z delegatami. Poparcie wskazanej osoby rośnie.' };
}
export function prawybory(w: Swiat, s: StanGry): Odpowiedz {
  const p = partia(s, s.gracz);
  if (!s.glowa.wybory) return { ok: false, powod: 'Tych wyborów nie ma jeszcze w kalendarzu.' };
  if (s.glowa.wybory.zamkniete) return { ok: false, powod: 'Zgłoszenia są już zamknięte.' };
  if (s.wyscigi[p.id]) return { ok: false, powod: 'W partii już trwa wewnętrzne głosowanie.' };
  if (!zacznijWyscig(w, s, p, 'glowa', '')) return { ok: false, powod: 'Zostało za mało czasu albo za mało chętnych.' };
  s.sprawy = s.sprawy.filter((x) => x.typ !== 'glowa');
  for (const o of s.osoby) if (o.partia === p.id) o.lojalnosc = ogranicz(o.lojalnosc + 2, 0, 100);
  return { ok: true, opis: `Prawybory ruszyły. Wynik poznamy za ${s.wyscigi[p.id]!.termin - s.tydzien} tyg.` };
}
/** Duże partie komputera, które mają kilku mocnych ludzi, też pytają członków. */
export const wolaPrawybory = (w: Swiat, s: StanGry, p: Partia): boolean => (srednia(w, s)[p.id] ?? 0) > 0.1 && strumien(s.ziarno, `chce-prawyborow/${s.glowa.wybory?.data}/${p.id}`).ulamek() < 0.4 && zacznijWyscig(w, s, p, 'glowa', '');

export function widokWyscigu(w: Swiat, s: StanGry, id = s.gracz) {
  const p = partia(s, id);
  const k = s.wyscigi[id];
  return {
    lider: nazwaOsoby(p.lider), zadowolenie: Math.round(zadowolenieSkrzydel(p)), ostatni: p.ostatnio['kongres'] !== undefined && p.ostatnio['kongres'] >= 0 ? p.ostatnio['kongres'] : null,
    trwa: k ? {
      rodzaj: k.rodzaj, powod: k.powod, zostalo: k.termin - s.tydzien, wskazany: k.wskazany, historia: k.historia,
      kandydaci: [...k.kandydaci].sort((a, b) => b.poparcie - a.poparcie).map((x) => { const o = osoba(s, x.id)!.o; return { id: x.id, nazwa: nazwaOsoby(o), wiek: o.wiek, charyzma: Math.round(o.cechy.charyzma), kompetencje: Math.round(o.cechy.kompetencje), medialnosc: Math.round(o.cechy.medialnosc), poparcie: Math.round(x.poparcie), frakcja: x.frakcja ? znajdz(w.t.frakcje, x.frakcja, 'frakcja').nazwa : '', jestLiderem: x.id === p.lider.id, frakcje: p.frakcje.filter((f) => f.lider === x.id).map((f) => znajdz(w.t.frakcje, f.id, 'frakcja').nazwa) }; }),
    } : null,
    inne: Object.entries(s.wyscigi).filter(([q]) => q !== id).map(([q, x]) => ({ partia: q, rodzaj: x.rodzaj, zostalo: x.termin - s.tydzien, prowadzi: nazwaOsoby(osoba(s, [...x.kandydaci].sort((a, b) => b.poparcie - a.poparcie)[0]!.id)?.o ?? p.lider) })),
  };
}
