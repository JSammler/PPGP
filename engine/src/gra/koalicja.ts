/** Negocjacje koalicyjne po wyborach: oferty i kontroferty, czerwone linie i pilnowanie podpisanej umowy. Reguły są te same, gdy gracz składa rząd i gdy jest do niego zapraszany. */
import type { Odpowiedz } from './akcje.ts';
import { mandaty } from './osoby.ts';
import { checKoalicji, chcianaTeka, czerwoneLinie, podzialTek, postulatyPartii, wiekszoscIzby, zebranySklad, type Chec } from './rzad.ts';
import { zmienOcene } from './skutki.ts';
import { ogranicz, partia, zapisz, znajdz, type Proces, type Przydzial, type StanGry, type Swiat } from './stan.ts';
import { ocenaDruku } from './ustawy.ts';

const CIERPLIWOSC = 3;
const nazwyTek = (w: Swiat, t: readonly string[]): string => t.map((x) => znajdz(w.t.resorty, x, 'resort').nazwa.replace(/^Ministerstwo /, '')).join(', ');
const nazwyProgramow = (w: Swiat, t: readonly string[]): string => t.map((x) => znajdz(w.t.programy, x, 'program').nazwa).join(', ');
/** Umowa jednym zdaniem: do historii rozmów i kroniki. */
export const opisUmowy = (w: Swiat, o: Przydzial): string => [
  o.teki.length ? `ministerstwa: ${nazwyTek(w, o.teki)}` : 'bez ministerstw', o.postulaty.length ? `postulaty: ${nazwyProgramow(w, o.postulaty)}` : 'bez postulatów',
  ...(o.marszalek ? ['fotel marszałka'] : []), ...(o.sumienie ? ['wolne głosowania w sprawach światopoglądowych'] : []), ...(o.rezygnacje?.length ? [`rząd nie ruszy: ${nazwyProgramow(w, o.rezygnacje)}`] : []),
].join('; ');
const zajeteTeki = (p: Proces, bez: string): Set<string> => new Set(Object.entries(p.oferty).filter(([id]) => p.odpowiedzi[id] && id !== bez).flatMap(([, o]) => o.teki));
/** Fotel marszałka jest jeden. */
const zajetyMarszalek = (p: Proces, bez: string): boolean => Object.entries(p.oferty).some(([id, o]) => p.odpowiedzi[id] && id !== bez && o.marszalek);
const wagaTek = (w: Swiat, t: readonly string[]): number => t.reduce((a, r) => a + znajdz(w.t.resorty, r, 'resort').waga, 0);

/** Od czego partner zaczyna: trochę więcej, niż wynika z liczby mandatów. */
export function zadaniaPoczatkowe(w: Swiat, s: StanGry, partner: string): Przydzial {
  const p = s.rzad.proces!;
  const sklad = [...zebranySklad(s).filter((x) => x !== partner), partner];
  const zajete = zajeteTeki(p, partner);
  const nalezne = podzialTek(w, s, sklad)[partner]!;
  const teki = nalezne.filter((r) => !zajete.has(r));
  const kolejka = w.t.resorty.filter((r) => !zajete.has(r.id) && !teki.includes(r.id)).sort((a, b) => chcianaTeka(w, partner, b.id) - chcianaTeka(w, partner, a.id) || (a.id < b.id ? -1 : 1));
  // Zamiast ministerstw obiecanych już komuś innemu chcą równie wielu innych
  while (teki.length < nalezne.length && kolejka.length) teki.push(kolejka.shift()!.id);
  const dodatkowa = kolejka[0];
  const linie = czerwoneLinie(w, s, partner, p.kandydat!);
  return { teki: dodatkowa ? [...teki, dodatkowa.id] : teki, postulaty: postulatyPartii(w, s, partner, 4), ...(zajetyMarszalek(p, partner) ? {} : { marszalek: true }), ...(linie.length ? { rezygnacje: linie } : {}), sumienie: true };
}
/** Najtańsza zmiana oferty gracza, na którą partner by się zgodził; null: nic z tego nie będzie. */
function kontroferta(w: Swiat, s: StanGry, partner: string, sklad: readonly string[], o: Przydzial): Przydzial | null {
  const p = s.rzad.proces!;
  const chce = zadaniaPoczatkowe(w, s, partner);
  const x: Przydzial = { ...o, teki: [...o.teki], postulaty: [...o.postulaty], rezygnacje: [...(o.rezygnacje ?? [])] };
  const dobra = (): boolean => checKoalicji(w, s, partner, sklad, x).wynik > 0.05;
  const kroki: (() => boolean)[] = [
    () => { const t = chce.postulaty.find((y) => !x.postulaty.includes(y)); if (t) x.postulaty.push(t); return !!t; },
    () => { const t = (chce.rezygnacje ?? []).find((y) => !x.rezygnacje!.includes(y)); if (t) x.rezygnacje!.push(t); return !!t; },
    () => { const zajete = zajeteTeki(p, partner); const t = [...w.t.resorty].filter((r) => !zajete.has(r.id) && !x.teki.includes(r.id)).sort((a, b) => chcianaTeka(w, partner, b.id) - chcianaTeka(w, partner, a.id) || (a.id < b.id ? -1 : 1))[0]; if (t && x.teki.length <= chce.teki.length) { x.teki.push(t.id); return true; } return false; },
    () => { if (x.marszalek || !chce.marszalek) return false; x.marszalek = true; return true; },
    () => { if (x.sumienie) return false; x.sumienie = true; return true; },
  ];
  for (let i = 0, puste = 0; !dobra(); i++) { if (kroki[i % kroki.length]!()) puste = 0; else if (++puste > kroki.length) return null; }
  return x;
}

/** Zaprasza klub do stołu. Partner kładzie swoje żądania. */
export function otworzRozmowy(w: Swiat, s: StanGry, partner: string): Odpowiedz & { powody?: Chec['powody'] } {
  const p = s.rzad.proces;
  if (!p || p.kandydat !== s.gracz) return { ok: false, powod: 'Teraz nie Ty tworzysz rząd.' };
  if (partner === s.gracz || !mandaty(s, 0)[partner] || partner === w.t.kraj.zbiorcza) return { ok: false, powod: 'Wybierz klub, z którym chcesz rozmawiać.' };
  if (p.odpowiedzi[partner]) return { ok: false, powod: 'Ta partia już się zgodziła.' };
  const r = (p.rozmowy ??= {});
  if (r[partner]) return r[partner].cierpliwosc > 0 ? { ok: false, powod: 'Te rozmowy już trwają.' } : { ok: false, powod: 'Zerwali rozmowy i w tym kroku nie wrócą do stołu.' };
  const sklad = [...zebranySklad(s), partner];
  const zadania = zadaniaPoczatkowe(w, s, partner);
  const c = checKoalicji(w, s, partner, sklad, zadania);
  if (c.wynik <= 0) { r[partner] = { runda: 0, cierpliwosc: 0, propozycja: zadania, historia: [{ kto: partner, tekst: 'Z Wami do rządu nie wejdziemy, bez względu na ofertę.' }] }; return { ok: false, powod: `${partia(s, partner).nazwa} odmawia rozmów.`, powody: c.powody }; }
  r[partner] = { runda: 0, cierpliwosc: CIERPLIWOSC, propozycja: zadania, historia: [{ kto: partner, tekst: `Na początek chcą: ${opisUmowy(w, zadania)}.` }] };
  return { ok: true, opis: `${partia(s, partner).nazwa} siada do stołu i kładzie listę żądań.`, powody: c.powody };
}
/** Oferta gracza, który tworzy rząd. Odmowa kosztuje cierpliwość i kończy się kontrofertą. */
export function zaprosDoRzadu(w: Swiat, s: StanGry, partner: string, oferta: Przydzial): Odpowiedz & { powody?: Chec['powody'] } {
  const p = s.rzad.proces;
  if (!p || p.kandydat !== s.gracz) return { ok: false, powod: 'Teraz nie Ty tworzysz rząd.' };
  if (!p.rozmowy?.[partner]) { const o = otworzRozmowy(w, s, partner); if (!o.ok) return o; }
  if (p.odpowiedzi[partner]) return { ok: false, powod: 'Ta partia już się zgodziła.' };
  const r = p.rozmowy![partner]!;
  if (r.cierpliwosc <= 0) return { ok: false, powod: 'Zerwali rozmowy i w tym kroku nie wrócą do stołu.' };
  oferta.teki.forEach((t) => znajdz(w.t.resorty, t, 'resort'));
  [...oferta.postulaty, ...(oferta.rezygnacje ?? [])].forEach((t) => znajdz(w.t.programy, t, 'program'));
  const zajete = zajeteTeki(p, partner);
  if (oferta.teki.some((t) => zajete.has(t))) return { ok: false, powod: 'Jedno z tych ministerstw jest już obiecane komuś innemu.' };
  if (oferta.marszalek && zajetyMarszalek(p, partner)) return { ok: false, powod: 'Fotel marszałka jest już obiecany komuś innemu.' };
  const sklad = [...zebranySklad(s), partner];
  const sprzeciw = sklad.slice(1, -1).find((id) => checKoalicji(w, s, id, sklad, p.oferty[id]).wynik < -0.5);
  if (sprzeciw) return { ok: false, powod: `${partia(s, sprzeciw).nazwa} nie wejdzie do rządu z ${partia(s, partner).skrot}. Trzeba wybrać.` };
  const c = checKoalicji(w, s, partner, sklad, oferta);
  r.historia.push({ kto: s.gracz, tekst: `Dajemy: ${opisUmowy(w, oferta)}.` });
  r.runda += 1;
  if (c.wynik > 0) return podpisz(w, s, p, partner, oferta, c.powody);
  // Obraźliwa oferta zużywa cierpliwość szybciej
  r.cierpliwosc -= c.wynik < -1 ? 2 : 1;
  const k = kontroferta(w, s, partner, sklad, oferta);
  if (r.cierpliwosc <= 0 || !k) {
    r.cierpliwosc = 0;
    r.historia.push({ kto: partner, tekst: 'Wstają od stołu.' });
    const q = partia(s, partner); q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) - 6, -100, 100);
    return { ok: false, powod: `${q.nazwa} zrywa rozmowy.`, powody: c.powody };
  }
  r.propozycja = k;
  r.historia.push({ kto: partner, tekst: `Odrzucają. Podpiszą, jeśli dostaną: ${opisUmowy(w, k)}.` });
  return { ok: false, powod: `${partia(s, partner).nazwa} odrzuca tę ofertę i kładzie własną.`, powody: c.powody };
}
function podpisz(w: Swiat, s: StanGry, p: Proces, partner: string, o: Przydzial, powody: Chec['powody']): Odpowiedz & { powody?: Chec['powody'] } {
  p.oferty[partner] = o;
  p.odpowiedzi[partner] = true;
  p.rozmowy?.[partner]?.historia.push({ kto: partner, tekst: 'Podpisane.' });
  zapisz(s, 'rzad', `Umowa koalicyjna ${partia(s, p.kandydat!).skrot} i ${partia(s, partner).skrot}. ${partia(s, partner).skrot} dostaje: ${opisUmowy(w, o)}.`, partner, true);
  return { ok: true, opis: `${partia(s, partner).nazwa} wchodzi do koalicji.`, powody };
}
/** Zgoda na to, co druga strona ostatnio położyła na stole. */
export function przyjmijZadania(w: Swiat, s: StanGry, partner: string): Odpowiedz & { powody?: Chec['powody'] } {
  const r = s.rzad.proces?.rozmowy?.[partner];
  if (!r || r.cierpliwosc <= 0) return { ok: false, powod: 'Nie ma czego przyjąć.' };
  return zaprosDoRzadu(w, s, partner, r.propozycja);
}

// ---------- Gdy to nas zapraszają ----------

/** Ile oferta kosztuje partię premiera. */
function koszt(w: Swiat, s: StanGry, szef: string, ja: string, o: Przydzial): number {
  const m = mandaty(s, 0);
  const sklad = [...new Set([szef, ...Object.keys(s.rzad.proces!.oferty), ja])];
  const nalezne = wagaTek(w, w.t.resorty.map((r) => r.id)) * 0.9 * ((m[ja] ?? 0) / Math.max(1, sklad.reduce((a, p) => a + (m[p] ?? 0), 0)));
  const wobec = (id: string): number => ocenaDruku(w, s, { rodzaj: 'program', tresc: [id], skala: 1, kto: ja, tryb: 'poselski' }, szef).wynik;
  const obiecane = new Set(partia(s, szef).obietnice.map((x) => x.program));
  return 1.3 * (wagaTek(w, o.teki) / Math.max(2, nalezne)) + o.postulaty.reduce((a, id) => a + 0.12 + 0.22 * Math.max(0, -wobec(id)), 0) + (o.marszalek ? 0.35 : 0) + (o.sumienie ? 0.12 : 0) + (o.rezygnacje ?? []).reduce((a, id) => a + (obiecane.has(id) ? 0.4 : 0.14), 0);
}
/** Ile premier dołoży ponad pierwszą ofertę: zależy od tego, czy bez nas ma większość, i od umiejętności lidera. */
function luz(s: StanGry, szef: string, ja: string): number {
  const p = s.rzad.proces!;
  const m = mandaty(s, 0);
  const bezNas = [szef, ...Object.keys(p.oferty).filter((x) => x !== ja)].reduce((a, x) => a + (m[x] ?? 0), 0);
  return 0.12 + 0.2 * (p.krok - 1) + (bezNas < wiekszoscIzby(s) ? 0.28 : 0) + (partia(s, ja).lider.cechy.negocjacje - 50) / 180 + ((partia(s, szef).relacje[ja] ?? 0)) / 450;
}
export function negocjujZaproszenie(w: Swiat, s: StanGry, chcemy: Przydzial): Odpowiedz {
  const p = s.rzad.proces;
  const ja = s.gracz;
  const o = p?.oferty[ja];
  if (!p?.kandydat || p.kandydat === ja || !o || p.odpowiedzi[ja] !== undefined) return { ok: false, powod: 'Ta oferta jest już nieaktualna.' };
  chcemy.teki.forEach((t) => znajdz(w.t.resorty, t, 'resort'));
  [...chcemy.postulaty, ...(chcemy.rezygnacje ?? [])].forEach((t) => znajdz(w.t.programy, t, 'program'));
  const szef = partia(s, p.kandydat);
  const r = ((p.rozmowy ??= {})[ja] ??= { runda: 0, cierpliwosc: CIERPLIWOSC, propozycja: o, limit: koszt(w, s, szef.id, ja, o) + luz(s, szef.id, ja), historia: [{ kto: szef.id, tekst: `Proponują: ${opisUmowy(w, o)}.` }] });
  if (r.cierpliwosc <= 0) return { ok: false, powod: 'Kolejnych ustępstw nie będzie. Oferta leży na stole: tak albo nie.' };
  r.runda += 1;
  r.historia.push({ kto: ja, tekst: `Chcemy: ${opisUmowy(w, chcemy)}.` });
  const limit = r.limit!;
  if (koszt(w, s, szef.id, ja, chcemy) <= limit) {
    p.oferty[ja] = chcemy;
    r.propozycja = chcemy;
    podpisz(w, s, p, ja, chcemy, []);
    return { ok: true, opis: `${szef.nazwa} przyjmuje Wasze warunki. Umowa podpisana, czas na wotum zaufania.` };
  }
  r.cierpliwosc -= koszt(w, s, szef.id, ja, chcemy) > limit + 1.2 ? 2 : 1;
  // Ucinają najdroższe żądania, aż oferta zmieści się w ich granicy
  const x: Przydzial = { ...chcemy, teki: [...chcemy.teki], postulaty: [...chcemy.postulaty], rezygnacje: [...(chcemy.rezygnacje ?? [])] };
  while (koszt(w, s, szef.id, ja, x) > limit) {
    const bez: Przydzial[] = [...x.teki.map((t) => ({ ...x, teki: x.teki.filter((y) => y !== t) })), ...x.postulaty.map((t) => ({ ...x, postulaty: x.postulaty.filter((y) => y !== t) })), ...x.rezygnacje!.map((t) => ({ ...x, rezygnacje: x.rezygnacje!.filter((y) => y !== t) })), ...(x.marszalek ? [{ ...x, marszalek: false }] : []), ...(x.sumienie ? [{ ...x, sumienie: false }] : [])];
    if (!bez.length) break;
    Object.assign(x, bez.map((y) => [koszt(w, s, szef.id, ja, y), y] as const).sort((a, b) => a[0] - b[0])[0]![1]);
  }
  r.propozycja = x;
  p.oferty[ja] = x;
  r.historia.push({ kto: szef.id, tekst: `Za dużo. ${r.cierpliwosc > 0 ? 'Dadzą' : 'Ostatnie słowo'}: ${opisUmowy(w, x)}.` });
  return { ok: true, opis: `${szef.nazwa} odpowiada kontrofertą.` };
}

// ---------- Po podpisaniu ----------

/** Partie, którym obiecano, że rząd nie ruszy tego programu. */
export const zakazaneUmowa = (s: StanGry, program: string, kto: string): string[] => (s.rzad.udzial[kto] ? Object.entries(s.rzad.umowa).filter(([p, u]) => p !== kto && s.rzad.udzial[p] && u.rezygnacje?.includes(program)).map(([p]) => p) : []);
/** Partia rządząca wnosi to, z czego w umowie zrezygnowała. */
export function sprawdzUmowe(w: Swiat, s: StanGry, kto: string, program: string): void {
  for (const id of zakazaneUmowa(s, program, kto)) {
    const q = partia(s, id);
    if (s.rzad.zadowolenie[id] !== undefined) s.rzad.zadowolenie[id] = ogranicz(s.rzad.zadowolenie[id]! - 22, 0, 100);
    q.relacje[kto] = ogranicz((q.relacje[kto] ?? 0) - 18, -100, 100);
    zmienOcene(s, kto, 'wiarygodnosc', -1.5);
    zapisz(s, 'rzad', `${q.nazwa}: „${znajdz(w.t.programy, program, 'program').nazwa}” to złamanie umowy koalicyjnej.`, id, true);
  }
}
/** Obietnica fotela marszałka dotyczy pierwszej izby. */
export const marszalekZUmowy = (s: StanGry): string | undefined => Object.entries(s.rzad.umowa).find(([p, u]) => u.marszalek && s.rzad.udzial[p])?.[0];
