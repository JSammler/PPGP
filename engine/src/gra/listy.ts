/** Wspólne listy na trzech arenach: rozmowy o miejscach, jedynkach, pieniądzach i nazwie, a po wyborach podział mandatów. */
import { dystrybuanta } from '../nastroje.ts';
import { dodajMiesiace } from '../kalendarz.ts';
import { strumien } from '../losowosc.ts';
import { hareNiemeyer } from '../podzial.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { liczbaRegulyPartii, type Odpowiedz } from './akcje.ts';
import { faza } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, ogranicz, partia, zapisz, type Arena, type Porozumienie, type RozmowyListy, type StanGry, type Swiat, type WarunkiListy } from './stan.ts';
import { terminKampanii } from './kampania.ts';

export const ARENY: readonly Arena[] = ['parlament', 'samorzad', 'unia'];
export const MAKS_CZLONKOW = 4;
export const dataAreny = (s: StanGry, a: Arena): string | null => (a === 'parlament' ? s.wybory.data : a === 'samorzad' ? s.samorzad.data : s.unia.dataWyborow);
const doWyborow = (s: StanGry, a: Arena): number => { const d = dataAreny(s, a); return d ? Math.round((Date.parse(d) - Date.parse(s.data)) / 86_400_000) : 999; };
/** Ile dni zostało na zgłoszenie wspólnej listy; 999, gdy wyborów jeszcze nie zarządzono. */
export const dniNaListy = (w: Swiat, s: StanGry, a: Arena): number => { const d = doWyborow(s, a); return d === 999 ? 999 : d - (a === 'parlament' ? terminKampanii(w, s, 'kampania.komitetDni') : liczbaRegulyPartii(w, s, 'kampania.komitetDni')); };
/** Progi na danej arenie, w procentach. */
export function progiAreny(w: Swiat, s: StanGry, a: Arena): { komitet: number; koalicja: number } {
  const r = w.reguly(s).wybory;
  const { komitet, koalicja } = a === 'parlament' ? w.ordynacjaList(s).prog : a === 'samorzad' ? ordynacjaTypu(r, w.t.samorzad.rodzaje.region.ordynacja, s.data, 'listy-w-okregach').prog : ordynacjaTypu(r, w.t.unia.ordynacja, s.data, 'listy-krajowe').prog;
  return { komitet, koalicja };
}
export const porozumienie = (s: StanGry, a: Arena, id: string): Porozumienie | undefined => s.porozumienia[a].find((k) => k.czlonkowie.includes(id));

/** Nazwa do wyników: koalicja „A/B” albo „Nazwa (A, B)”; wspólna lista jednej partii „Gospodarz (A, B)”. */
export function nazwaListy(s: StanGry, k: Pick<Porozumienie, 'forma' | 'czlonkowie' | 'gospodarz' | 'wlasna'>): string {
  const skroty = k.czlonkowie.map((x) => partia(s, x).skrot);
  if (k.forma === 'lista') return `${partia(s, k.gospodarz).nazwa} (${skroty.join(', ')})`;
  return k.wlasna ? `${k.wlasna} (${skroty.join(', ')})` : skroty.join('/');
}
export const skrotListy = (s: StanGry, k: Pick<Porozumienie, 'forma' | 'czlonkowie' | 'gospodarz' | 'wlasna'>): string => (k.forma === 'koalicja' && k.wlasna && k.wlasna.length <= 16 ? k.wlasna : k.czlonkowie.map((x) => partia(s, x).skrot).join('/'));

export interface Ocena { zgoda: boolean; wynik: number; powody: { tekst: string; za: boolean }[] }
/** Ocena wspólnej listy oczami partii `oczami`. Zna tylko sondaże, dlatego może się pomylić. */
export function ocenPropozycje(w: Swiat, s: StanGry, a: string, b: string, forma: 'koalicja' | 'lista', oczami: string, arena: Arena = 'parlament'): Ocena {
  const sr = srednia(w, s);
  const prog = progiAreny(w, s, arena);
  const inny = oczami === a ? b : a;
  const [moje, jego] = [sr[oczami] ?? 0, sr[inny] ?? 0];
  // W małych okręgach lokalnych liczy się nie próg z ustawy, tylko to, ile trzeba na jeden mandat
  const maly = arena === 'samorzad' ? w.t.parametry.progNaturalny : 0;
  const wejscie = (x: number, p: number): number => dystrybuanta(Math.log(Math.max(x, 1e-3) / (Math.max(p, maly) / 100)) / 0.2);
  const samodzielnie = wejscie(moje, prog.komitet);
  const roznica = roznicaPogladow(w, s, a, b);
  const wspolnie = wejscie((moje + jego) * (1 - 0.05 * roznica), forma === 'koalicja' ? prog.koalicja : prog.komitet);
  const relacja = partia(s, oczami).relacje[inny] ?? 0;
  const p = partia(s, inny).lider.cechy.negocjacje;
  const gosc = moje < jego && forma === 'lista';
  const powody: Ocena['powody'] = [];
  const dodaj = (x: number, tak: string, nie: string): number => { if (Math.abs(x) > 0.04) powody.push({ tekst: x > 0 ? tak : nie, za: x > 0 }); return x; };
  const wynik = dodaj(1.6 * (wspolnie - samodzielnie), arena === 'samorzad' ? 'Razem łatwiej o mandaty w małych okręgach' : 'Razem łatwiej przekroczyć próg', 'Samodzielnie szansa na mandaty jest większa')
    + dodaj(moje > 0 ? 0.6 * Math.min(0.5, jego / Math.max(moje, 0.01)) - 0.05 : 0, 'Partner wnosi sporo głosów', 'Partner wnosi za mało głosów')
    + dodaj(0.35 - 0.38 * roznica, 'Programy są podobne', 'Programy za bardzo się różnią')
    + dodaj(relacja / 120, 'Dobre relacje', 'Złe relacje')
    + dodaj((p - 55) / 200, 'Przekonujący rozmówca', 'Słaby rozmówca')
    + (gosc ? dodaj(-0.12, '', 'Utrata własnego szyldu') : 0);
  return { zgoda: wynik > PROG_ZGODY, wynik, powody };
}
const PROG_ZGODY = 0.25;

export function przeszkodaPorozumienia(w: Swiat, s: StanGry, a: string, b: string, arena: Arena = 'parlament'): string | null {
  const [x, y] = [partia(s, a), partia(s, b)];
  if (arena === 'parlament' && faza(s) === 'po') return 'Wybory już się odbyły.';
  if (a === b || y.wycofana !== undefined || b === w.t.kraj.zbiorcza) return 'Z tym ugrupowaniem nie da się rozmawiać.';
  if (!x.zarejestrowana || !y.zarejestrowana) return `${!x.zarejestrowana ? x.nazwa : y.nazwa} nie jest jeszcze zarejestrowaną partią.`;
  const [ka, kb] = [porozumienie(s, arena, a), porozumienie(s, arena, b)];
  if (ka && ka === kb) return 'Macie już wspólną listę.';
  if (ka && kb) return 'Partia może być tylko w jednym komitecie, a obie strony mają już swój.';
  if ((ka ?? kb)?.czlonkowie.length === MAKS_CZLONKOW) return 'Ta wspólna lista ma już czterech partnerów i więcej nie przyjmie.';
  if (dniNaListy(w, s, arena) <= 0) return 'Minął termin zgłaszania komitetów.';
  const koniec = arena === 'samorzad' ? s.samorzad.koniec : arena === 'unia' ? s.unia.koniec : null;
  if (koniec && !dataAreny(s, arena) && s.data < dodajMiesiace(koniec, -12)) return 'Do tych wyborów jest jeszcze ponad rok. Nikt nie chce się dziś wiązać.';
  // Obecni członkowie listy też mają głos
  const nowy = ka ? b : a;
  const weto = (ka ?? kb)?.czlonkowie.find((m) => m !== a && m !== b && m !== s.gracz && (roznicaPogladow(w, s, m, nowy) > 1.75 || (partia(s, m).relacje[nowy] ?? 0) < -40));
  return weto ? `Na tej liście jest już ${partia(s, weto).nazwa}, a ona nie zgadza się na nowego partnera.` : null;
}

/** Partie, z którymi gracz ma już wspólną listę. */
export const naLiscieZ = (s: StanGry, arena: Arena): string[] => porozumienie(s, arena, s.gracz)?.czlonkowie.filter((x) => x !== s.gracz) ?? [];

/** Ilu głosów wspólnej listy spodziewa się każda strona. */
const waga = (sr: Readonly<Record<string, number>>, kto: readonly string[]): number => kto.reduce((a, x) => a + (sr[x] ?? 0), 0);
/** Uczciwa część dla strony `b`, w procentach: według sondaży. */
export function uczciwaCzesc(w: Swiat, s: StanGry, arena: Arena, a: string, b: string): number {
  const sr = srednia(w, s);
  const [x, y] = [a, b].map((id) => waga(sr, porozumienie(s, arena, id)?.czlonkowie ?? [id])) as [number, number];
  return x + y > 0 ? (100 * y) / (x + y) : 50;
}
const suma = (x: Readonly<Record<string, number>>): number => Object.values(x).reduce((a, b) => a + b, 0) || 1;
/** Podpisanie umowy. `warunki` mówią, ile dostaje strona `b`; wewnątrz każdej strony zostają jej wcześniejsze proporcje. */
export function podpisz(w: Swiat, s: StanGry, a: string, b: string, forma: 'koalicja' | 'lista', arena: Arena = 'parlament', warunki?: WarunkiListy): Porozumienie {
  const sr = srednia(w, s);
  const [ka, kb] = [porozumienie(s, arena, a), porozumienie(s, arena, b)];
  const fair = uczciwaCzesc(w, s, arena, a, b);
  const x = warunki ?? { udzial: fair, jedynki: fair, subwencja: fair, nazwa: '' };
  // Kto dołącza do gotowej listy, przyjmuje jej formę
  forma = (ka ?? kb)?.forma ?? forma;
  const strony = [[ka?.czlonkowie ?? [a], ka, (n: number) => 100 - n], [kb?.czlonkowie ?? [b], kb, (n: number) => n]] as const;
  const dziel = (co: 'udzialy' | 'jedynki' | 'subwencja', ile: number): Record<string, number> => Object.fromEntries(strony.flatMap(([kto, k, czesc]) => { const r = k?.[co]; const razem = r ? suma(r) : 1; return kto.map((id): [string, number] => [id, (czesc(ile) / 100) * (r ? r[id]! / razem : 1)]); }));
  const czlonkowie = [...strony[0][0], ...strony[1][0]].sort((p, q) => (sr[q] ?? 0) - (sr[p] ?? 0) || (p < q ? -1 : 1));
  const nazwa = (warunki?.nazwa || ka?.wlasna || kb?.wlasna || '').trim().slice(0, 40);
  const k: Porozumienie = { forma, czlonkowie, gospodarz: czlonkowie[0]!, nazwa: '', udzialy: dziel('udzialy', x.udzial), jedynki: dziel('jedynki', x.jedynki), subwencja: dziel('subwencja', x.subwencja), ...(forma === 'koalicja' && nazwa ? { wlasna: nazwa } : {}) };
  k.nazwa = nazwaListy(s, k);
  s.porozumienia[arena] = [...s.porozumienia[arena].filter((y) => y !== ka && y !== kb), k];
  s.oferty = s.oferty.filter((o) => o.arena !== arena || !czlonkowie.includes(o.od));
  s.rozmowy = s.rozmowy.filter((r) => r.arena !== arena || !czlonkowie.includes(r.partner));
  for (const [p, q] of [[a, b], [b, a]] as const) { const z = partia(s, p); z.relacje[q] = ogranicz((z.relacje[q] ?? 0) + 8, -100, 100); }
  zapisz(s, arena === 'parlament' ? 'partie' : arena === 'samorzad' ? 'samorzad' : 'unia', `${forma === 'lista' ? 'Wspólna lista' : 'Koalicja wyborcza'} (${NAZWY_AREN[arena]}): ${k.nazwa}. Podział miejsc: ${czlonkowie.map((id) => `${partia(s, id).skrot} ${Math.round(100 * k.udzialy[id]!)}%`).join(', ')}.`, czlonkowie.includes(s.gracz) ? s.gracz : a, true);
  return k;
}
export const NAZWY_AREN: Readonly<Record<Arena, string>> = { parlament: 'wybory parlamentarne', samorzad: 'wybory samorządowe', unia: 'wybory europejskie' };

/** Mandaty jednej listy między jej partie: umowa o miejscach, jedynki i głosy, które każdy naprawdę przyniósł. Listy są otwarte, więc umowa nie przesądza wszystkiego. */
export function mandatyWLiscie(w: Swiat, k: Porozumienie | undefined, czlonkowie: readonly string[], glosy: (id: string) => number, mandaty: number, ziarno: string, klucz: string): Map<string, number> {
  const razem = czlonkowie.reduce((a, id) => a + glosy(id), 0) || 1;
  const { umowaMiejsca: m, umowaJedynki: j } = w.t.parametry;
  return hareNiemeyer(czlonkowie.map((id) => ({ id, glosy: Math.max(1, Math.round(1e6 * (k ? m * k.udzialy[id]! + j * k.jedynki[id]! + (1 - m - j) * (glosy(id) / razem) : glosy(id) / razem))) })), mandaty, { los: strumien(ziarno, klucz), protokol: [] });
}

/** Strata partii na wspólnej liście: szyld jest mniej widoczny, a część wyborców nie lubi partnera. */
export function karaListy(w: Swiat, s: StanGry, arena: Arena, id: string): number {
  const k = porozumienie(s, arena, id);
  if (!k) return 0;
  const inni = k.czlonkowie.filter((x) => x !== id);
  return (w.t.parametry.karaKoalicji + (w.t.parametry.karaRoznicy * inni.reduce((a, x) => a + roznicaPogladow(w, s, id, x), 0)) / inni.length) * (id === k.gospodarz ? 0.5 : 1);
}

// ---------- Rozmowy ----------

const CIERPLIWOSC = 4;
const MARGINES = [0.35, 0.2, 0.08, 0];
const MIN_CZESC = 0.65;
/** Jak strona `partner` widzi konkretne warunki. */
function ocenaWarunkow(w: Swiat, s: StanGry, r: Pick<RozmowyListy, 'arena' | 'partner' | 'forma'>, x: WarunkiListy): { wynik: number; polityka: Ocena; fair: number } {
  const fair = uczciwaCzesc(w, s, r.arena, s.gracz, r.partner);
  const polityka = ocenPropozycje(w, s, s.gracz, r.partner, r.forma, r.partner, r.arena);
  // Sama nazwa niewiele kosztuje, ale mniejszy partner lubi, gdy koalicja nie nazywa się tak jak większy
  const nazwa = r.forma === 'koalicja' && x.nazwa && !x.nazwa.toLowerCase().includes(partia(s, s.gracz).nazwa.toLowerCase()) ? 0.05 : 0;
  // Mała partia też nie odda szyldu za bezcen
  return {
    fair, polityka,
    wynik: (polityka.wynik > 0 ? polityka.wynik * Math.min(1, x.udzial / Math.max(1, MIN_CZESC * fair)) : polityka.wynik) + 0.05 * (x.udzial - fair) + 0.012 * (x.jedynki - fair) + 0.012 * (x.subwencja - fair) + nazwa,
  };
}
function kontrpropozycja(w: Swiat, s: StanGry, r: RozmowyListy, x: WarunkiListy): WarunkiListy | null {
  const { fair } = ocenaWarunkow(w, s, r, x);
  x = { ...x, udzial: Math.max(x.udzial, Math.ceil(MIN_CZESC * fair)) };
  const { wynik } = ocenaWarunkow(w, s, r, x);
  const brakuje = PROG_ZGODY + MARGINES[Math.min(MARGINES.length - 1, r.runda)]! - wynik;
  // Część braków partner nadrabia jedynkami i pieniędzmi, resztę miejscami
  const j = ogranicz(Math.round(x.jedynki + brakuje * 12), 0, 95);
  const su = ogranicz(Math.round(x.subwencja + brakuje * 12), 0, 95);
  const u = ogranicz(Math.round(x.udzial + (brakuje - 0.012 * (j - x.jedynki) - 0.012 * (su - x.subwencja)) / 0.05), 2, 95);
  return u > Math.max(fair * 1.6, fair + 14) ? null : { udzial: Math.max(u, Math.ceil(x.udzial)), jedynki: j, subwencja: su, nazwa: x.nazwa };
}
/** Rozpoczęcie rozmów. Pierwsze spotkanie zajmuje dzień lidera; kolejne rundy prowadzi już ten sam zespół. */
export function rozpocznijRozmowy(w: Swiat, s: StanGry, partner: string, forma: 'koalicja' | 'lista', arena: Arena): Odpowiedz & { powody?: Ocena['powody'] } {
  const nie = przeszkodaPorozumienia(w, s, s.gracz, partner, arena);
  if (nie) return { ok: false, powod: nie };
  if (s.rozmowy.some((r) => r.arena === arena && r.partner === partner)) return { ok: false, powod: 'Te rozmowy już trwają.' };
  forma = porozumienie(s, arena, s.gracz)?.forma ?? porozumienie(s, arena, partner)?.forma ?? forma;
  const p = partia(s, s.gracz);
  const klucz = `negocjacje/${arena}/${partner}`;
  if (s.tydzien - (p.ostatnio[klucz] ?? -99) < 3) return { ok: false, powod: 'Rozmowy niedawno się rozbiły. Wróć do nich za kilka tygodni.' };
  if (p.dni < 1) return { ok: false, powod: 'Pierwsze spotkanie wymaga jednego dnia lidera.' };
  p.dni -= 1;
  const q = partia(s, partner);
  const o = ocenPropozycje(w, s, s.gracz, partner, forma, partner, arena);
  if (o.wynik < -0.35) { p.ostatnio[klucz] = s.tydzien; return { ok: false, powod: `${q.nazwa} odmawia rozmów o wspólnej liście.`, powody: o.powody }; }
  const fair = Math.round(uczciwaCzesc(w, s, arena, s.gracz, partner));
  const r: RozmowyListy = { arena, partner, forma, runda: 0, cierpliwosc: CIERPLIWOSC, propozycja: null, termin: s.tydzien + 4, historia: [] };
  r.propozycja = kontrpropozycja(w, s, r, { udzial: fair, jedynki: fair, subwencja: fair, nazwa: '' }) ?? { udzial: Math.min(95, fair + 12), jedynki: Math.min(95, fair + 10), subwencja: Math.min(95, fair + 10), nazwa: '' };
  r.historia.push({ kto: partner, tekst: `Na początek chcą ${r.propozycja.udzial}% miejsc, ${r.propozycja.jedynki}% jedynek i ${r.propozycja.subwencja}% pieniędzy.` });
  s.rozmowy.push(r);
  return { ok: true, opis: `${q.nazwa} siada do stołu.`, powody: o.powody };
}
const znajdzRozmowy = (s: StanGry, arena: Arena, partner: string): RozmowyListy | undefined => s.rozmowy.find((r) => r.arena === arena && r.partner === partner);
const zapiszSkale = (x: WarunkiListy): WarunkiListy => ({ udzial: ogranicz(Math.round(Number(x.udzial) || 0), 0, 100), jedynki: ogranicz(Math.round(Number(x.jedynki) || 0), 0, 100), subwencja: ogranicz(Math.round(Number(x.subwencja) || 0), 0, 100), nazwa: String(x.nazwa ?? '').replace(/[<>()/]/g, '').trim().slice(0, 40) });
/** Nasza propozycja. Partner się zgadza, odpowiada własną albo wstaje od stołu. */
export function zaproponujWarunki(w: Swiat, s: StanGry, arena: Arena, partner: string, warunki: WarunkiListy): Odpowiedz {
  const r = znajdzRozmowy(s, arena, partner);
  if (!r) return { ok: false, powod: 'Z tą partią nie toczą się teraz rozmowy.' };
  const nie = przeszkodaPorozumienia(w, s, s.gracz, partner, arena);
  if (nie) { s.rozmowy = s.rozmowy.filter((x) => x !== r); return { ok: false, powod: nie }; }
  const x = zapiszSkale(warunki);
  const q = partia(s, partner);
  const o = ocenaWarunkow(w, s, r, x);
  r.historia.push({ kto: s.gracz, tekst: `Dajemy ${x.udzial}% miejsc, ${x.jedynki}% jedynek i ${x.subwencja}% pieniędzy${x.nazwa ? `, nazwa „${x.nazwa}”` : ''}.` });
  if (o.wynik >= PROG_ZGODY) { podpisz(w, s, s.gracz, partner, r.forma, arena, x); return { ok: true, opis: `Umowa podpisana. ${q.nazwa} przyjmuje Wasze warunki.` }; }
  const obraza = o.wynik < PROG_ZGODY - 0.75;
  r.runda += 1;
  r.cierpliwosc -= obraza ? 2 : 1;
  const k = kontrpropozycja(w, s, r, x);
  if (r.cierpliwosc <= 0 || !k) {
    s.rozmowy = s.rozmowy.filter((y) => y !== r);
    partia(s, s.gracz).ostatnio[`negocjacje/${arena}/${partner}`] = s.tydzien;
    q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - (obraza ? 8 : 4), -100, 100);
    return { ok: false, powod: `${q.nazwa} wstaje od stołu. ${obraza ? 'Ostatnią propozycję uznali za obraźliwą.' : 'Nie widzą szans na porozumienie.'}` };
  }
  // Partner nigdy nie żąda więcej, niż żądał przed chwilą
  const b = r.propozycja;
  r.propozycja = b ? { udzial: Math.min(b.udzial, k.udzial), jedynki: Math.min(b.jedynki, k.jedynki), subwencja: Math.min(b.subwencja, k.subwencja), nazwa: x.nazwa } : k;
  r.historia.push({ kto: partner, tekst: `${obraza ? 'To za mało, żeby w ogóle rozmawiać. ' : ''}Zgodzą się na ${r.propozycja.udzial}% miejsc, ${r.propozycja.jedynki}% jedynek i ${r.propozycja.subwencja}% pieniędzy.` });
  return { ok: true, opis: `${q.nazwa} odpowiada własną propozycją.${r.cierpliwosc === 1 ? ' To już ich ostatnie słowo.' : ''}` };
}
export function przyjmijWarunki(w: Swiat, s: StanGry, arena: Arena, partner: string, nazwa = ''): Odpowiedz {
  const r = znajdzRozmowy(s, arena, partner);
  if (!r?.propozycja) return { ok: false, powod: 'Nie ma czego przyjąć.' };
  const nie = przeszkodaPorozumienia(w, s, s.gracz, partner, arena);
  if (nie) return { ok: false, powod: nie };
  const k = podpisz(w, s, s.gracz, partner, r.forma, arena, zapiszSkale({ ...r.propozycja, nazwa: nazwa || r.propozycja.nazwa }));
  return { ok: true, opis: `Umowa podpisana: ${k.nazwa}.` };
}
export function zakonczRozmowy(s: StanGry, arena: Arena, partner: string): Odpowiedz {
  const r = znajdzRozmowy(s, arena, partner);
  if (!r) return { ok: false, powod: 'Z tą partią nie toczą się teraz rozmowy.' };
  s.rozmowy = s.rozmowy.filter((x) => x !== r);
  partia(s, s.gracz).ostatnio[`negocjacje/${arena}/${partner}`] = s.tydzien;
  return { ok: true, opis: 'Rozmowy zakończone bez umowy.' };
}
/** Odpowiedź gracza na propozycję innej partii: podpisać, targować się albo odmówić. */
export function odpowiedzNaOferte(w: Swiat, s: StanGry, od: string, arena: Arena, co: 'tak' | 'nie' | 'negocjuj'): Odpowiedz {
  const o = s.oferty.find((x) => x.od === od && x.arena === arena);
  if (!o) return { ok: false, powod: 'Ta propozycja jest już nieaktualna.' };
  const bez = (): void => { s.oferty = s.oferty.filter((x) => x !== o); };
  const q = partia(s, od);
  if (co === 'nie') { bez(); if (naLiscieZ(s, arena).length) q.ostatnio[`odmowa/${arena}`] = s.tydzien; q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - 5, -100, 100); return { ok: true, opis: naLiscieZ(s, arena).length ? `${q.nazwa} nie dołączy do Waszej listy.` : `${q.nazwa} szuka partnera gdzie indziej.` }; }
  const nie = przeszkodaPorozumienia(w, s, s.gracz, od, arena);
  if (nie) return { ok: false, powod: nie };
  if (co === 'tak') { bez(); const k = podpisz(w, s, s.gracz, od, o.forma, arena, o.warunki); return { ok: true, opis: `Umowa podpisana: ${k.nazwa}.` }; }
  bez();
  s.rozmowy = s.rozmowy.filter((r) => !(r.arena === arena && r.partner === od));
  s.rozmowy.push({ arena, partner: od, forma: o.forma, runda: 1, cierpliwosc: CIERPLIWOSC, propozycja: o.warunki, termin: s.tydzien + 4, historia: [{ kto: od, tekst: `Proponują ${o.warunki.udzial}% miejsc dla siebie, ${o.warunki.jedynki}% jedynek i ${o.warunki.subwencja}% pieniędzy.` }] });
  return { ok: true, opis: `Rozmowy otwarte. Warunki ustalicie na ekranie „Wybory”.` };
}
/** Wyjście ze wspólnej listy przed terminem zgłoszenia komitetów. */
export function zerwij(w: Swiat, s: StanGry, id: string, arena: Arena = 'parlament'): Odpowiedz {
  const k = porozumienie(s, arena, id);
  if (!k) return { ok: false, powod: 'Nie macie wspólnej listy.' };
  if (dniNaListy(w, s, arena) <= 0) return { ok: false, powod: 'Komitet jest już zgłoszony.' };
  usunZListy(s, arena, id);
  for (const x of k.czlonkowie) if (x !== id) { const q = partia(s, x); q.relacje[id] = ogranicz((q.relacje[id] ?? 0) - 40, -100, 100); }
  const o = s.nastroje.oceny[id]!;
  s.nastroje = { ...s.nastroje, oceny: { ...s.nastroje.oceny, [id]: { ...o, wiarygodnosc: o.wiarygodnosc - 5 } } };
  zapisz(s, 'partie', `${partia(s, id).nazwa} zrywa umowę o wspólnej liście (${NAZWY_AREN[arena]}).`, id, true);
  return { ok: true, opis: 'Umowa zerwana. Dotychczasowi partnerzy tego nie zapomną.' };
}
/** Partia znika z listy; pozostali dzielą jej miejsca proporcjonalnie. */
export function usunZListy(s: StanGry, arena: Arena, id: string): void {
  const k = porozumienie(s, arena, id);
  if (!k) return;
  const czlonkowie = k.czlonkowie.filter((x) => x !== id);
  s.porozumienia[arena] = s.porozumienia[arena].filter((x) => x !== k);
  if (czlonkowie.length < 2) return;
  const bez = (r: Record<string, number>): Record<string, number> => { const razem = suma(Object.fromEntries(czlonkowie.map((x) => [x, r[x]!]))); return Object.fromEntries(czlonkowie.map((x) => [x, r[x]! / razem])); };
  const n: Porozumienie = { ...k, czlonkowie, gospodarz: czlonkowie[0]!, udzialy: bez(k.udzialy), jedynki: bez(k.jedynki), subwencja: bez(k.subwencja) };
  n.nazwa = nazwaListy(s, n);
  s.porozumienia[arena].push(n);
}

/** Partie komputera szukają partnerów na każdej arenie, gdy zbliża się termin. Graczowi składają konkretną propozycję. */
export function szukajPartnerow(w: Swiat, s: StanGry, id: string): void {
  const p = partia(s, id);
  if (!p.zarejestrowana) return;
  const sr = srednia(w, s);
  for (const arena of ARENY) {
    const zostalo = dniNaListy(w, s, arena);
    if (zostalo <= 0 || zostalo === 999 || porozumienie(s, arena, id)) continue;
    // Do rad i do Brukseli warto łączyć siły także wtedy, gdy sam próg nie jest zagrożony
    if ((sr[id] ?? 0) > (arena === 'samorzad' ? 0.1 : 0.06) || strumien(s.ziarno, `szukaj/${arena}/${s.tydzien}/${id}`).ulamek() > 0.4) continue;
    const kandydaci = grajace(w, s).filter((q) => q.id !== id && przeszkodaPorozumienia(w, s, id, q.id, arena) === null && roznicaPogladow(w, s, id, q.id) < 1.4).sort((a, b) => roznicaPogladow(w, s, id, a.id) - roznicaPogladow(w, s, id, b.id) || (a.id < b.id ? -1 : 1));
    szukanie: for (const q of kandydaci) for (const forma of ['lista', 'koalicja'] as const) {
      const lista = porozumienie(s, arena, q.id);
      if (lista && lista.forma !== forma) continue;
      const moja = ocenPropozycje(w, s, id, q.id, forma, id, arena);
      if (!moja.zgoda) continue;
      // Do listy, na której jest gracz, nikt nie wejdzie bez jego podpisu, nawet gdy partner już się zgadza
      if (lista?.czlonkowie.includes(s.gracz) || q.id === s.gracz) {
        if (q.id !== s.gracz && !ocenPropozycje(w, s, id, q.id, forma, q.id, arena).zgoda) continue;
        if (lista && s.tydzien - (p.ostatnio[`odmowa/${arena}`] ?? -99) < 40) continue;
        if (s.oferty.some((o) => o.od === id && o.arena === arena) || s.rozmowy.some((r) => r.partner === id && r.arena === arena) || s.tydzien - (p.ostatnio[`oferta/${arena}`] ?? -99) < 5) continue;
        p.ostatnio[`oferta/${arena}`] = s.tydzien;
        // Kto bardziej potrzebuje umowy, ten prosi o mniej
        const fair = uczciwaCzesc(w, s, arena, s.gracz, id);
        const x = Math.round(ogranicz(fair + 6 - 10 * (moja.wynik - PROG_ZGODY), 2, 95));
        s.oferty.push({ od: id, arena, forma, termin: s.tydzien + 3, warunki: { udzial: x, jedynki: x, subwencja: x, nazwa: '' } });
        break szukanie;
      }
      if (ocenPropozycje(w, s, id, q.id, forma, q.id, arena).zgoda) { podpisz(w, s, id, q.id, forma, arena); break szukanie; }
    }
  }
}
export function tydzienRozmow(w: Swiat, s: StanGry): void {
  s.oferty = s.oferty.filter((x) => x.termin > s.tydzien && przeszkodaPorozumienia(w, s, s.gracz, x.od, x.arena) === null);
  s.rozmowy = s.rozmowy.filter((r) => r.termin > s.tydzien && dniNaListy(w, s, r.arena) > 0 && partia(s, r.partner).wycofana === undefined);
}
