/** Komisja śledcza na żywo: skład, świadkowie, pytania i odpowiedzi, a na końcu raport oparty na tym, co udało się ustalić. */
import { dodajDni } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { hareNiemeyer } from '../podzial.ts';
import type { Odpowiedz } from './akcje.ts';
import { losujPolityka, mandaty, osoba, wIzbie, zakoncz } from './osoby.ts';
import { zmienOcene } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Osoba, type Polityk, type Przesluchanie, type RodzajOdpowiedzi, type Sledcza, type Sprawa, type StanGry, type Swiat } from './stan.ts';

/** Ile pytań pada, zanim przewodniczący zakończy posiedzenie. */
export const PYTAN = 5;
const CO_ILE = 3;
type RodzajPytania = Swiat['t']['sledcza']['pytania'][number];

/** Miejsca w komisji według wielkości klubów, a na czele osoba z klubu, który ją powołał. */
export function skladSledczej(w: Swiat, s: StanGry, kto: string, przewodniczy: string): string[] {
  const m = Object.entries(mandaty(s, 0)).filter(([p]) => p !== w.t.kraj.zbiorcza).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, glosy]) => ({ id, glosy }));
  const miejsca = hareNiemeyer(m, w.ustroj<number>(s, 'sledcza.sklad'), { los: strumien(s.ziarno, `sledcza/${s.tydzien}`), protokol: [] });
  const zajeci = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie), ...s.parlament.marszalkowie]);
  return [...miejsca].flatMap(([p, n]) => {
    const l = wIzbie(s, 0).filter((x) => x.partia === p && !zajeci.has(x.o.id) && !x.lider && x.o.id !== przewodniczy).sort((a, b) => b.o.cechy.medialnosc + b.o.cechy.kompetencje - a.o.cechy.medialnosc - a.o.cechy.kompetencje || (a.o.id < b.o.id ? -1 : 1)).map((x) => x.o.id);
    return (p === kto && przewodniczy ? [przewodniczy, ...l] : l).slice(0, n);
  });
}
/** Ile jest w sprawie: wiadomo to dopiero z ustaleń komisji. */
export const wagaSprawy = (s: StanGry, cel: string, problem: string): number => ogranicz(0.35 + 0.3 * normalna(strumien(s.ziarno, `sprawa/${cel}/${problem}/${s.parlament.kadencja}`)) + (s.spoleczenstwo.problemy[problem]!.poziom - 50) / 160, 0.02, 1);

function wezwij(w: Swiat, s: StanGry, k: Sledcza): void {
  const t = w.t.sledcza;
  const los = strumien(s.ziarno, `swiadek/${k.od}/${k.przesluchania.length}`);
  const byli = new Set(k.przesluchania.map((x) => x.osoba ?? x.rola));
  const nr = k.przesluchania.length + 1;
  // Pod koniec prac przychodzi kolej na ludzi, którzy podejmowali decyzje
  const p = partia(s, k.cel);
  const politycy: Polityk[] = nr >= 3 && nr % 2 ? [...s.osoby.filter((o) => o.partia === k.cel && !byli.has(o.id) && (o.izba !== null || Object.values(s.rzad.ministrowie).includes(o.id))).sort((a, b) => b.ambicja + b.cechy.medialnosc - a.ambicja - a.cechy.medialnosc).slice(0, 6), ...(nr >= 7 && !byli.has(p.lider.id) ? [p.lider, p.lider, p.lider] : [])] : [];
  if (politycy.length) {
    const o = politycy[los.calkowita(politycy.length)]!;
    k.przesluchania.push({ nr, data: dodajDni(s.data, 5), tydzien: s.tydzien, rola: o.id === p.lider.id ? `lider partii ${p.skrot}` : `polityk ${p.skrot}`, nazwa: nazwaOsoby(o), osoba: o.id, partia: k.cel, odpornosc: 0.6 * o.cechy.odpornosc + 0.4 * o.cechy.kompetencje, wie: 0.75 + 0.2 * los.ulamek(), obrona: null, rozmowa: [], koniec: false });
    return;
  }
  const wolne = t.role.filter((r) => !byli.has(r.id));
  const r = (wolne.length ? wolne : t.role)[los.calkowita(wolne.length || t.role.length)]!;
  const o = losujPolityka(w, s.ziarno, `swiadek/${k.od}/${nr}`, new Set());
  k.przesluchania.push({ nr, data: dodajDni(s.data, 5), tydzien: s.tydzien, rola: r.nazwa, nazwa: nazwaOsoby(o), osoba: null, partia: null, odpornosc: r.odpornosc, wie: r.wie, obrona: null, rozmowa: [], koniec: false });
}
/** Jedna wymiana zdań. */
function zapytaj(w: Swiat, s: StanGry, k: Sledcza, x: Przesluchanie, pytajacy: { nazwa: string; partia: string; cechy: Polityk['cechy'] }, z: RodzajPytania): void {
  const los = strumien(s.ziarno, `pytanie/${k.od}/${x.nr}/${x.rozmowa.length}`);
  const t = w.t.sledcza;
  const powtorka = x.rozmowa.filter((r) => r.rodzaj === z.id).length;
  const swoj = pytajacy.partia === k.cel;
  const przewaga = (pytajacy.cechy[z.cecha] - x.odpornosc) / 26 + 0.5 * normalna(los) - 0.55 * powtorka + (x.partia === k.cel ? -0.35 : 0) + (x.obrona === 'spokojnie' ? -0.3 : 0);
  const odp: RodzajOdpowiedzi = x.obrona === 'szczerze' ? (przewaga > -0.9 ? 'szczera' : 'wymijajaca') : x.obrona === 'odmowa' ? (przewaga > 1.5 ? 'wymijajaca' : 'odmowa') : x.obrona === 'atak' ? (przewaga > 1.1 ? 'szczera' : 'atak')
    : swoj ? (los.ulamek() < 0.6 ? 'szczera' : 'wymijajaca') : przewaga > 0.35 ? 'szczera' : przewaga > -0.6 ? 'wymijajaca' : z.ryzyko > 0.5 && los.ulamek() < 0.5 ? 'atak' : 'odmowa';
  const teksty = t.odpowiedzi[odp];
  // Szczera odpowiedź przesuwa ustalenia tam, gdzie jest prawda; przyjazne pytania raczej rozmywają sprawę
  const ile = swoj ? -1.2 : odp === 'szczera' ? z.dowody * x.wie * (0.4 + 1.2 * k.wina) : odp === 'wymijajaca' ? 0.3 * z.dowody * x.wie * k.wina : odp === 'atak' ? -0.4 * z.ryzyko * 4 : 0.4;
  k.dowody = ogranicz(k.dowody + 0.42 * ile, 0, 100);
  x.rozmowa.push({ kto: pytajacy.nazwa, partia: pytajacy.partia, rodzaj: z.id, pytanie: z.teksty[los.calkowita(z.teksty.length)]!, odp, odpowiedz: teksty[los.calkowita(teksty.length)]!, dowody: Math.round(4.2 * ile) / 10 });
  s.rozglos[pytajacy.partia] = (s.rozglos[pytajacy.partia] ?? 0) + 0.12 * z.rozglos * (odp === 'szczera' || odp === 'odmowa' ? 1 : -0.6);
  if (odp === 'atak' && !swoj) { zmienOcene(s, pytajacy.partia, 'lider', -0.12 * z.ryzyko); s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.15, 0, 100); }
}
const czlonkowie = (s: StanGry, k: Sledcza): { o: Osoba; partia: string }[] => k.sklad.flatMap((id) => { const o = s.osoby.find((x) => x.id === id && x.izba === 0); return o ? [{ o, partia: o.partia }] : []; });
export const moiSledczy = (s: StanGry): Osoba[] => (s.parlament.sledcza ? czlonkowie(s, s.parlament.sledcza).filter((x) => x.partia === s.gracz).map((x) => x.o) : []);
const pytajacy = (o: Osoba) => ({ nazwa: nazwaOsoby(o), partia: o.partia, cechy: o.cechy });
/** Pytania zadaje reszta komisji. `limit`: ile wymian ma być razem. */
function samo(w: Swiat, s: StanGry, k: Sledcza, x: Przesluchanie, limit: number, bezGracza: boolean): void {
  const lista = czlonkowie(s, k).filter((y) => !bezGracza || y.partia !== s.gracz);
  if (!lista.length) return;
  while (x.rozmowa.length < limit) {
    const los = strumien(s.ziarno, `kto-pyta/${k.od}/${x.nr}/${x.rozmowa.length}`);
    const { o } = lista[(x.rozmowa.length * 3 + los.calkowita(lista.length)) % lista.length]!;
    const z = [...w.t.sledcza.pytania].map((q) => [o.cechy[q.cecha] / 20 + q.dowody / 5 - q.ryzyko - 1.4 * x.rozmowa.filter((r) => r.rodzaj === q.id).length + 1.5 * los.ulamek(), q] as const).sort((a, b) => b[0] - a[0])[0]![1];
    zapytaj(w, s, k, x, pytajacy(o), z);
  }
}
function zakonczPrzesluchanie(s: StanGry, k: Sledcza, x: Przesluchanie): void {
  if (x.koniec) return;
  x.koniec = true;
  const zysk = x.rozmowa.reduce((a, r) => a + r.dowody, 0);
  const odmow = x.rozmowa.filter((r) => r.odp === 'odmowa').length;
  if (x.partia) { zmienOcene(s, x.partia, 'wiarygodnosc', -0.12 * Math.max(0, zysk) - 0.2 * odmow + (x.obrona === 'szczerze' ? 0.9 : 0)); if (x.obrona === 'atak') { zmienOcene(s, x.partia, 'lider', 0.3); s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.6, 0, 100); } }
  s.spoleczenstwo.problemy[k.problem]!.uwaga = ogranicz(s.spoleczenstwo.problemy[k.problem]!.uwaga + 1.5, 0, 100);
  zapisz(s, 'parlament', `Komisja śledcza przesłuchuje: ${x.nazwa} (${x.rola}). ${zysk > 4 ? 'Padają nowe fakty.' : odmow >= 3 ? 'Świadek odmawia odpowiedzi.' : zysk < 1 ? 'Komisja niczego się nie dowiaduje.' : 'Trochę szczegółów, żadnego przełomu.'}`, k.kto);
}
/** Trwające posiedzenie, na którym gracz może zabrać głos albo ustalić linię obrony. */
export const trwajace = (s: StanGry): Przesluchanie | undefined => s.parlament.sledcza?.przesluchania.find((x) => !x.koniec);

export function zadajPytanie(w: Swiat, s: StanGry, rodzaj: string, kto?: string): Odpowiedz {
  const k = s.parlament.sledcza;
  const x = trwajace(s);
  const moi = moiSledczy(s);
  if (!k || !x) return { ok: false, powod: 'Nikt teraz nie zeznaje.' };
  if (!moi.length) return { ok: false, powod: 'Nie macie nikogo w tej komisji.' };
  if (x.rozmowa.length >= PYTAN) return { ok: false, powod: 'Czas na pytania się skończył.' };
  if (x.rozmowa.filter((r) => r.partia === s.gracz).length >= 3) return { ok: false, powod: 'Wasz klub zadał już wszystkie swoje pytania.' };
  const o = moi.find((y) => y.id === kto) ?? moi[0]!;
  zapytaj(w, s, k, x, pytajacy(o), znajdz(w.t.sledcza.pytania, rodzaj, 'pytanie'));
  // Na zmianę pytają pozostali
  if (x.rozmowa.length < PYTAN && x.rozmowa.length % 2 === 0) samo(w, s, k, x, x.rozmowa.length + 1, true);
  if (x.rozmowa.length >= PYTAN) zakonczPrzesluchanie(s, k, x);
  return { ok: true, opis: x.rozmowa.filter((r) => r.partia === s.gracz).at(-1)!.odpowiedz };
}
export function ustalObrone(s: StanGry, obrona: string): Odpowiedz {
  const x = trwajace(s);
  if (!x || x.partia !== s.gracz) return { ok: false, powod: 'Nikt od was nie zeznaje.' };
  if (x.rozmowa.length) return { ok: false, powod: 'Przesłuchanie już się zaczęło.' };
  if (!['szczerze', 'spokojnie', 'odmowa', 'atak'].includes(obrona)) return { ok: false, powod: 'Nie ma takiej linii obrony.' };
  x.obrona = obrona;
  return { ok: true, opis: `${x.nazwa} wie, jak odpowiadać.` };
}
/** Reszta komisji dokańcza przesłuchanie. */
export function dokonczPrzesluchanie(w: Swiat, s: StanGry): Odpowiedz {
  const k = s.parlament.sledcza;
  const x = trwajace(s);
  if (!k || !x) return { ok: false, powod: 'Nikt teraz nie zeznaje.' };
  samo(w, s, k, x, PYTAN, false);
  zakonczPrzesluchanie(s, k, x);
  return { ok: true, opis: 'Przesłuchanie zakończone.' };
}
export function tydzienSledczej(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  const k = s.parlament.sledcza;
  if (!k) return;
  if (trwajace(s)) dokonczPrzesluchanie(w, s);
  if (!osoba(s, k.przewodniczy) || osoba(s, k.przewodniczy)!.o.izba !== 0) k.przewodniczy = czlonkowie(s, k)[0]?.o.id ?? '';
  if (s.tydzien < k.do) {
    s.spoleczenstwo.problemy[k.problem]!.uwaga = ogranicz(s.spoleczenstwo.problemy[k.problem]!.uwaga + 0.4, 0, 100);
    zmienOcene(s, k.cel, 'wiarygodnosc', -0.02 - 0.0011 * k.dowody);
    if (s.tydzien > k.od + 2 && (s.tydzien - k.od) % CO_ILE === 0 && k.do - s.tydzien > 1) wezwij(w, s, k);
    const x = trwajace(s);
    if (!x) return;
    // Kto nie siedzi w komisji i nie zeznaje, ten tylko czyta stenogram
    if (x.partia !== s.gracz) { if (!moiSledczy(s).length) dokonczPrzesluchanie(w, s); return; }
    if (!s.sprawy.some((y) => y.typ === 'sledcza')) dodaj({
      klucz: `sledcza/${k.od}/${x.nr}`, typ: 'sledcza', tytul: `Komisja wzywa: ${x.nazwa}`, termin: s.tydzien + 1, domyslna: 'spokojnie', dane: {},
      tekst: `Przesłuchanie ${x.data}. Komisja bada: ${znajdz(w.t.problemy, k.problem, 'problem').nazwa.toLowerCase()}. Jak odpowiadamy?`, opcje: w.t.sledcza.obrona.map((q) => ({ id: q.id, tekst: q.nazwa, opis: q.opis })),
    });
    return;
  }
  const szef = osoba(s, k.przewodniczy)?.o;
  if (szef) zakoncz(szef, 'przewodniczenie komisji śledczej', s.data);
  const mocny = k.dowody >= 62;
  const sredni = !mocny && k.dowody >= 38;
  if (mocny) { zmienOcene(s, k.cel, 'wiarygodnosc', -3.5); zmienOcene(s, k.cel, 'lider', -2); zmienOcene(s, k.kto, 'lider', 2); } else if (sredni) zmienOcene(s, k.cel, 'wiarygodnosc', -1.2); else { zmienOcene(s, k.kto, 'wiarygodnosc', -2); zmienOcene(s, k.cel, 'wiarygodnosc', 1.5); }
  zapisz(s, 'parlament', `Raport komisji śledczej po ${k.przesluchania.length} przesłuchaniach: ${mocny ? `poważne zaniedbania z czasów, gdy decydowała partia ${partia(s, k.cel).skrot}` : sredni ? 'opisano bałagan i złe decyzje, ale bez jednego winnego' : 'komisja nie ustaliła niczego ważnego, a jej autorzy tłumaczą się z kosztów'}.`, k.kto, true);
  s.parlament.sledcza = null;
}
export function widokSledczej(w: Swiat, s: StanGry) {
  const k = s.parlament.sledcza;
  if (!k) return null;
  const t = w.t.sledcza;
  const x = trwajace(s);
  const moi = moiSledczy(s);
  const { wina: _wina, ...jawne } = k;
  return {
    ...jawne, dowody: Math.round(k.dowody), nazwaProblemu: znajdz(w.t.problemy, k.problem, 'problem').nazwa, zostalo: k.do - s.tydzien, tydzienPracy: s.tydzien - k.od, przewodniczyNazwa: osoba(s, k.przewodniczy) ? nazwaOsoby(osoba(s, k.przewodniczy)!.o) : '',
    sklad: czlonkowie(s, k).map((y) => ({ id: y.o.id, nazwa: nazwaOsoby(y.o), partia: y.partia, szef: y.o.id === k.przewodniczy })),
    trwa: x ? { nr: x.nr, mozeszPytac: moi.length > 0 && x.rozmowa.length < PYTAN && x.rozmowa.filter((r) => r.partia === s.gracz).length < 3, mozeszBronic: x.partia === s.gracz && !x.rozmowa.length } : null,
    moi: moi.map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), cechy: Object.fromEntries(t.pytania.map((p) => [p.id, Math.round(o.cechy[p.cecha])])) })),
    pytania: t.pytania.map((p) => ({ id: p.id, nazwa: p.nazwa, opis: p.opis, cecha: p.cecha })), obrona: t.obrona,
    przesluchania: [...k.przesluchania].reverse().map(({ wie: _wie, ...p }) => ({ ...p, odpornosc: p.odpornosc > 62 ? 'odporny świadek' : p.odpornosc > 48 ? 'spokojny świadek' : 'zdenerwowany świadek' })),
  };
}
