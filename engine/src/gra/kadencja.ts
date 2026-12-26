/** Życie dłuższe niż jedna kampania: nowa kadencja, wybory głowy państwa, komisje śledcze, rozłamy i koniec partii. */
import { frakcjaOsoby } from './frakcje.ts';
import { dodajDni, dodajMiesiace } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { mandaty, obsadzIzbe, osoba, parytet, przenies, zacznij, zakoncz } from './osoby.ts';
import { skrotNazwy, utworzPartie, zmianaLidera } from './partieGry.ts';
import { najlepszaKoalicja, rozpocznijTworzenie, wyborMarszalka } from './rzad.ts';
import { dodajWplyw, faza, udzialyPrawdziwe, zachowajPoparcie, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { dodajSprawe, opcjaSprawy } from './sprawy.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Frakcja, type Partia, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import { dyskontynuacja, izbaPl, NEUTRALNE, szefRzadu } from './ustawy.ts';

// ---------- Parlament ----------

/** Przewodniczący komisji i wicemarszałkowie: podział według wielkości klubów. */
export function obsadzFunkcje(w: Swiat, s: StanGry): void {
  s.parlament.komisje = {};
  for (const izba of [0, 1] as const) {
    const lista = w.t.komisje.filter((k) => k.izba === izba);
    const miejsca = new Map(parytet(s, izba, lista.length, w.t.kraj.zbiorcza));
    for (const k of lista) {
      const kto = [...miejsca].filter(([, n]) => n > 0).map(([p, n]) => {
        const l = w.sklonnosci(p);
        const zainteresowanie = k.problemy.reduce((a, q) => a + (w.t.problemy.find((x) => x.id === q) ? Object.entries(znajdz(w.t.problemy, q, 'problem').grupy).reduce((b, [g, v]) => b + Math.abs(v) * ((l[g] ?? 1) - 1), 0) : 0), 0);
        return [n * 0.4 + zainteresowanie, p] as const;
      }).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))[0]?.[1];
      if (!kto) continue;
      s.parlament.komisje[k.id] = kto;
      miejsca.set(kto, miejsca.get(kto)! - 1);
    }
    obsadzWicemarszalkow(w, s, izba);
  }
}
export const progKlubu = (w: Swiat, s: StanGry, izba: 0 | 1): number => w.ustroj<number>(s, izba === 0 ? 'progi.klub' : 'progi.klubDruga');
/** Kluby i koła: próg liczebności z regulaminów izb. Mniejsze grupy zasiadają bez klubu. */
export function obsadzKluby(w: Swiat, s: StanGry, cicho = false): void {
  const kolo = w.ustroj<number>(s, 'progi.kolo');
  const zajeci = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie), ...s.parlament.marszalkowie]);
  for (const izba of [0, 1] as const) {
    const m = mandaty(s, izba);
    for (const p of s.partie) {
      if (p.id === w.t.kraj.zbiorcza) continue;
      const klucz = `${izba}/${p.id}`;
      const n = m[p.id] ?? 0;
      const teraz = n >= progKlubu(w, s, izba) ? 'klub' as const : n >= kolo ? 'koło' as const : undefined;
      const bylo = s.parlament.grupy[klucz];
      const obecny = s.parlament.przewodniczacy[klucz];
      const szef = obecny ? osoba(s, obecny) : undefined;
      const funkcja = `szef klubu ${p.skrot}`;
      if (teraz !== bylo) {
        if (teraz) s.parlament.grupy[klucz] = teraz; else delete s.parlament.grupy[klucz];
        if (!cicho && (bylo || teraz === 'klub')) zapisz(s, 'parlament', teraz ? (bylo ? `${p.skrot}: ${teraz === 'klub' ? 'koło urosło do klubu' : 'klub zmalał do koła'} (${izbaPl(w, izba).m}, ${n}).` : `Powstaje klub ${p.skrot} (${izbaPl(w, izba).m}, ${n}).`) : `${p.skrot} traci koło parlamentarne: za mało ludzi (${izbaPl(w, izba).m}, ${n}).`, p.id);
      }
      if (szef && szef.partia === p.id && szef.o.izba === izba && teraz) continue;
      if (szef) zakoncz(szef.o, funkcja, s.data);
      delete s.parlament.przewodniczacy[klucz];
      if (!teraz) continue;
      const nowy = s.osoby.filter((o) => o.partia === p.id && o.izba === izba && !zajeci.has(o.id)).sort((a, b) => b.cechy.negocjacje + 0.7 * b.cechy.medialnosc + 0.5 * b.lojalnosc - a.cechy.negocjacje - 0.7 * a.cechy.medialnosc - 0.5 * a.lojalnosc)[0] ?? (p.lider.izba === izba ? p.lider : undefined);
      if (!nowy) continue;
      s.parlament.przewodniczacy[klucz] = nowy.id;
      zacznij(nowy, funkcja, cicho ? s.parlament.od : s.data);
    }
  }
}
export function wyznaczSzefaKlubu(s: StanGry, izba: 0 | 1, kto: string): Odpowiedz {
  const klucz = `${izba}/${s.gracz}`;
  const x = osoba(s, kto);
  if (!s.parlament.grupy[klucz]) return { ok: false, powod: 'Nie macie w tej izbie klubu ani koła.' };
  if (!x || x.partia !== s.gracz || x.o.izba !== izba) return { ok: false, powod: 'Szefem klubu może być tylko ktoś z tego klubu.' };
  if (s.parlament.przewodniczacy[klucz] === kto) return { ok: false, powod: 'Ta osoba już kieruje klubem.' };
  const stary = osoba(s, s.parlament.przewodniczacy[klucz] ?? null);
  const funkcja = `szef klubu ${partia(s, s.gracz).skrot}`;
  if (stary) { zakoncz(stary.o, funkcja, s.data); stary.o.lojalnosc = ogranicz(stary.o.lojalnosc - 10, 0, 100); }
  s.parlament.przewodniczacy[klucz] = kto;
  zacznij(x.o, funkcja, s.data);
  x.o.lojalnosc = ogranicz(x.o.lojalnosc + 8, 0, 100);
  zapisz(s, 'partie', `${nazwaOsoby(x.o)} staje na czele klubu ${partia(s, s.gracz).skrot}.`, s.gracz);
  return { ok: true, opis: `Klubem kieruje teraz ${nazwaOsoby(x.o)}.` };
}
export function obsadzWicemarszalkow(w: Swiat, s: StanGry, izba: 0 | 1): void {
  const prog = progKlubu(w, s, izba);
  const m = mandaty(s, izba);
  s.parlament.wicemarszalkowie[izba] = Object.keys(m).filter((p) => p !== w.t.kraj.zbiorcza && m[p]! >= prog).sort((a, b) => m[b]! - m[a]! || (a < b ? -1 : 1)).slice(0, izba === 0 ? undefined : w.ustroj<number>(s, 'progi.wicemarszalkowieDruga')).flatMap((p) => {
    const o = s.osoby.filter((x) => x.partia === p && x.izba === izba && !s.parlament.marszalkowie.includes(x.id)).sort((a, b) => b.cechy.negocjacje + 0.4 * b.wiek - a.cechy.negocjacje - 0.4 * a.wiek)[0];
    return o ? [o.id] : [];
  });
}

export const TONY = [
  { id: 'wdziecznosc', nazwa: 'Podziękować i uspokoić', opis: 'Dziękuje wyborcom i rywalom. Mniej napięć, lepsze relacje.' },
  { id: 'reka', nazwa: 'Wyciągnąć rękę do innych', opis: 'Zapowiada rozmowy ponad podziałami. Łatwiej o koalicję, twardzi zwolennicy narzekają.' },
  { id: 'triumf', nazwa: 'Ogłosić zwycięstwo', opis: 'Porywa zwolenników. Po słabym wyniku brzmi śmiesznie.' },
  { id: 'walka', nazwa: 'Zapowiedzieć twardą walkę', opis: 'Mobilizuje swoich i zaostrza spór.' },
  { id: 'pokora', nazwa: 'Wziąć winę na siebie', opis: 'Po porażce buduje wiarygodność. Po wygranej dziwi.' },
] as const;
/** Słowa lidera w noc wyborczą. Liczy się, czy pasują do wyniku. */
export function przemow(w: Swiat, s: StanGry, ton: string): Odpowiedz {
  const x = s.wybory.wynik;
  if (!x) return { ok: false, powod: 'Wyników jeszcze nie ma.' };
  if (s.wybory.przemowienie) return { ok: false, powod: 'Przemówienie już się odbyło.' };
  const t = TONY.find((y) => y.id === ton);
  if (!t) return { ok: false, powod: 'Nie ma takiego wyboru.' };
  const ja = partia(s, s.gracz);
  const moje = x.partie[ja.id];
  const poprzednio = s.archiwum.at(-1)?.partie[ja.id]?.procent ?? 100 * (w.t.model.start[ja.id] ?? 0);
  const zysk = (moje?.procentSzacowany ?? 0) - poprzednio;
  const sukces = !!moje?.mandaty && zysk > -0.5;
  s.wybory.przemowienie = ton;
  const relacje = (d: number): void => { for (const p of grajace(w, s)) if (p !== ja) p.relacje[ja.id] = ogranicz((p.relacje[ja.id] ?? 0) + d, -100, 100); };
  const charyzma = ja.lider.cechy.charyzma / 55;
  const ocena = (lider: number, wiarygodnosc: number): void => { zmienOcene(s, ja.id, 'lider', lider * charyzma); zmienOcene(s, ja.id, 'wiarygodnosc', wiarygodnosc); };
  let opis: string;
  switch (t.id) {
    case 'wdziecznosc': relacje(4); s.spoleczenstwo.polaryzacja -= 1.5; ocena(1, 0.5); opis = 'Spokojne wystąpienie. Nawet przeciwnicy biją brawo.'; break;
    case 'reka': relacje(9); ocena(0.6, 0.4); dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: 'Przemówienie po wyborach', partia: ja.id, sila: -0.03 }); opis = 'Telefony od innych partii dzwonią jeszcze tej nocy.'; break;
    case 'triumf': ocena(sukces ? 2.5 : -2, sukces ? 0 : -2); opis = sukces ? 'Sala śpiewa. To zdjęcie obiegnie wszystkie portale.' : 'Internet zestawia te słowa ze słupkami. Wychodzi z tego mem.'; break;
    case 'walka': relacje(-7); s.spoleczenstwo.polaryzacja += 2; dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: 'Przemówienie po wyborach', partia: ja.id, sila: 0.05 }); ocena(1, 0); opis = 'Zwolennicy skandują. Rywale zapamiętają ton.'; break;
    case 'pokora': ocena(sukces ? -0.5 : 1.5, sukces ? 0.3 : 3); opis = sukces ? 'Komentatorzy pytają, za co właściwie te przeprosiny.' : 'Rzadki widok w polityce. Komentatorzy to doceniają.'; break;
  }
  zapisz(s, 'wybory', `Noc wyborcza. ${nazwaOsoby(ja.lider)} przemawia do zwolenników. ${opis}`, ja.id);
  return { ok: true, opis };
}

/** Wybory rozstrzygnięte: nowe izby, pieniądze, stały elektorat i szukanie rządu. */
export function nowaKadencja(w: Swiat, s: StanGry): void {
  const x = s.wybory.wynik!;
  const poprzednie = s.archiwum.at(-1)?.partie;
  s.archiwum.push({
    przed: x.przed,
    kadencja: s.parlament.kadencja + 1, data: x.data, frekwencja: (100 * x.glosyWazne) / x.uprawnieni, premier: nazwaOsoby(osoba(s, s.rzad.premier)?.o ?? partia(s, szefRzadu(s) || s.gracz).lider),
    partie: Object.fromEntries(Object.entries(x.partie).map(([p, y]) => [p, { procent: y.procentSzacowany, mandaty: y.mandaty, drugaIzba: y.drugaIzba }])),
  });
  // Część wyborców zdobytych w kampanii zostaje na stałe, reszta wraca do dawnych przyzwyczajeń
  const bezKampanii = udzialyPrawdziwe(w, { ...s, nastroje: { ...s.nastroje, wplywy: [] } });
  const z = w.t.parametry.zakorzenienie;
  zachowajPoparcie(w, s, () => {
    s.nastroje = { ...s.nastroje, wplywy: [] };
    // Noc wyborcza to prawdziwe badanie: pracownie poznają swój błąd
    for (const p of Object.keys(s.branza)) s.branza[p] = s.branza[p]! * 0.35;
    s.wybory = { data: null, komitety: [], niezarejestrowane: [], bloki: [], pakt: s.wybory.pakt, wynik: null };
    s.porozumienia.parlament = []; s.oferty = s.oferty.filter((o) => o.arena !== 'parlament'); s.rozmowy = s.rozmowy.filter((r) => r.arena !== 'parlament');
  }, (przed) => {
    const cel = Object.fromEntries(Object.entries(przed).map(([p, u]) => [p, Math.max(1e-6, bezKampanii[p]!) ** (1 - z) * Math.max(1e-6, u) ** z]));
    const suma = Object.values(cel).reduce((a, b) => a + b, 0);
    return Object.fromEntries(Object.entries(cel).map(([p, u]) => [p, u / suma]));
  });
  for (const p of s.partie) {
    const y = x.partie[p.id];
    p.kasa += y?.zwrot ?? 0;
    const kara = s.sady.bezSubwencji[p.id];
    if (kara) kara.ile = y?.subwencja ?? 0;
    p.subwencja = kara ? 0 : y?.subwencja ?? 0;
    p.wydatkiKampanii = 0;
    p.podpisy = {};
    p.dni = w.t.parametry.dniLidera;
    // Obietnice z kampanii obowiązują dalej tylko te, które ktoś jeszcze pamięta
    p.obietnice = p.obietnice.slice(-4);
  }
  dyskontynuacja(s);
  s.data = dodajDni(s.data, 14);
  s.dzien = 0;
  const lat = w.ordynacjaList(s).kadencjaLat;
  const stary = s.parlament;
  for (const o of [0, 1] as const) { const m = osoba(s, stary.marszalkowie[o]); if (m) zakoncz(m.o, izbaPl(w, o).marszalek, s.data); }
  s.parlament = { ...stary, kadencja: stary.kadencja + 1, od: s.data, koniec: dodajMiesiace(s.data, 12 * lat), marszalkowie: [null, null], wicemarszalkowie: [[], []], komisje: {}, przewodniczacy: {}, grupy: {}, sledcza: null, absolutorium: null, stanowiska: {}, wnioski: {} };
  s.sprawy = [];
  for (const o of s.osoby) o.zaRzadem = false;
  obsadzIzbe(w, s, 0, Object.fromEntries(Object.entries(x.partie).map(([p, y]) => [p, y.mandaty])), s.data, `k${s.parlament.kadencja}`);
  obsadzIzbe(w, s, 1, Object.fromEntries(Object.entries(x.partie).map(([p, y]) => [p, y.drugaIzba])), s.data, `k${s.parlament.kadencja}`);
  zapisz(s, 'parlament', `Pierwsze posiedzenie: zaczyna się ${s.parlament.kadencja}. kadencja (${izbaPl(w, 0).m} i ${izbaPl(w, 1).m}). Potrwa do ${s.parlament.koniec}.`, undefined, true);
  // Marszałków wybiera nowa większość, zanim powstanie rząd
  const kluby = Object.entries(mandaty(s, 0)).filter(([p]) => p !== w.t.kraj.zbiorcza).sort((a, b) => b[1] - a[1]);
  const k = kluby.map(([p]) => najlepszaKoalicja(w, s, p)).filter((y) => y !== null).sort((a, b) => b.wynik - a.wynik)[0]?.sklad ?? kluby.map(([p]) => p).slice(0, 1);
  if (k.length) {
    wyborMarszalka(w, s, 0, k, k[1] ?? k[0]!);
    const m1 = mandaty(s, 1);
    wyborMarszalka(w, s, 1, k, [...k].sort((a, b) => (m1[b] ?? 0) - (m1[a] ?? 0))[0]!);
  }
  obsadzFunkcje(w, s);
  obsadzKluby(w, s, true);
  rozpocznijTworzenie(w, s, 'Dotychczasowy rząd składa dymisję przed nowym parlamentem.');
  poWyborach(w, s, poprzednie);
}

function poWyborach(w: Swiat, s: StanGry, poprzednie: StanGry['archiwum'][number]['partie'] | undefined): void {
  const wynik = s.archiwum.at(-1)!.partie;
  for (const p of grajace(w, s)) {
    const [teraz, dawniej] = [wynik[p.id]?.procent ?? 0, poprzednie?.[p.id]?.procent ?? 100 * (w.t.model.start[p.id] ?? 0)];
    const porazka = dawniej > 1 && (teraz < 0.68 * dawniej || (!wynik[p.id]?.mandaty && mandatyDawniej(poprzednie, w, p.id) > 0));
    if (p.id === s.gracz) {
      if (porazka) dodajSprawe(s, {
        klucz: `przywodztwo/${s.tydzien}`, typ: 'przywodztwo', tytul: 'Kto odpowie za wynik?', termin: s.tydzien + 3, domyslna: 'trwac', tekst: `Partia miała około ${dawniej.toFixed(0)}% głosów, a teraz ma ${teraz.toFixed(1).replace('.', ',')}%. Działacze żądają rozliczeń.`,
        opcje: [opcjaSprawy('nowy', 'Oddać przywództwo', 'Partię przejmie ktoś z klubu. Prowadzisz ją dalej z nowym liderem.'), opcjaSprawy('rozliczenie', 'Zwołać kongres i wyliczyć błędy', 'Bolesna szczerość. Trochę wiarygodności wróci.'), opcjaSprawy('trwac', 'Nic nie zmieniać', 'Lojalność klubu spadnie.')],
      });
      continue;
    }
    if (porazka && strumien(s.ziarno, `dymisja-lidera/${s.tydzien}/${p.id}`).ulamek() < 0.55) zmianaLidera(w, s, p, `${nazwaOsoby(p.lider)} rezygnuje po porażce wyborczej.`);
    if (teraz < 1 && !wynik[p.id]?.mandaty && p.nowa) { p.wycofana = 'rozwiązana po wyborach'; for (const o of s.osoby) if (o.partia === p.id && o.izba !== null) przenies(w, s, o, w.t.kraj.zbiorcza); zapisz(s, 'partie', `${p.nazwa} kończy działalność.`, p.id); }
  }
}
const mandatyDawniej = (x: StanGry['archiwum'][number]['partie'] | undefined, w: Swiat, id: string): number => x?.[id]?.mandaty ?? w.t.swiat.kluby[w.t.partie.find((p) => p.id === id)?.klub ?? ''] ?? 0;

// ---------- Komisja śledcza ----------

export function powolajSledcza(w: Swiat, s: StanGry, id: string, cel: string, problem: string): Odpowiedz {
  const m = mandaty(s, 0);
  if (!m[id]) return { ok: false, powod: `Nie macie nikogo w ${izbaPl(w, 0).ms}.` };
  if (s.parlament.sledcza) return { ok: false, powod: 'Jedna komisja śledcza już pracuje.' };
  if (faza(s) !== 'przed') return { ok: false, powod: 'W kampanii i tuż po niej nikt nie powoła komisji śledczej.' };
  if (cel === id || cel === w.t.kraj.zbiorcza || !s.partie.some((p) => p.id === cel && p.wycofana === undefined)) return { ok: false, powod: 'Wskaż inną partię.' };
  if (s.tydzien - (s.parlament.wnioski['sledcza'] ?? -99) < 26) return { ok: false, powod: 'Taki wniosek był niedawno.' };
  if ((m[id] ?? 0) < w.ustroj<number>(s, 'progi.projekt')) return { ok: false, powod: `Projekt uchwały musi podpisać ${w.ustroj<number>(s, 'progi.projekt')} ${izbaPl(w, 0).dCzlonkow}.` };
  const pr = znajdz(w.t.problemy, problem, 'problem');
  s.parlament.wnioski['sledcza'] = s.tydzien;
  const klub = (p: string): Stanowisko => {
    const x = p === cel ? -2 : p === id ? 2 : 0.3 - (partia(s, p).relacje[cel] ?? 0) / 45 + (partia(s, p).relacje[id] ?? 0) / 90 + (s.rzad.udzial[p] && s.rzad.udzial[cel] ? -1.4 : 0) + (s.rzad.udzial[p] && !s.rzad.udzial[id] ? -0.5 : 0);
    return { glos: x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje', wynik: x, powody: [{ tekst: x > 0 ? 'Sprawa wymaga wyjaśnienia' : 'To polityczny spektakl', sila: x }] };
  };
  const szef = szefRzadu(s);
  const g = glosuj(w, s, { izba: 0, sprawa: `Komisja śledcza: ${pr.nazwa.toLowerCase()} za rządów ${partia(s, cel).skrot}`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.sledcza'), klub, rzad: szef ? klub(szef) : NEUTRALNE });
  zapiszGlosowanie(s, g);
  if (!g.przyjete) { zapisz(s, 'parlament', `Nie będzie komisji śledczej (${wynikTekst(g)}).`, id, id === s.gracz); return { ok: false, powod: `Wniosek przepadł: ${wynikTekst(g)}.` }; }
  const szefowa = s.osoby.filter((o) => o.partia === id && o.izba === 0).sort((a, b) => b.cechy.medialnosc + b.cechy.kompetencje - a.cechy.medialnosc - a.cechy.kompetencje)[0];
  s.parlament.sledcza = { problem, cel, kto: id, od: s.tydzien, do: s.tydzien + 30, przewodniczy: szefowa?.id ?? '' };
  if (szefowa) zacznij(szefowa, 'przewodniczenie komisji śledczej', s.data);
  partia(s, cel).relacje[id] = ogranicz((partia(s, cel).relacje[id] ?? 0) - 20, -100, 100);
  zapisz(s, 'parlament', `Powstaje komisja śledcza (${pr.nazwa.toLowerCase()}). Zbada decyzje partii ${partia(s, cel).skrot}. ${wynikTekst(g)}.`, id, true);
  return { ok: true, opis: 'Komisja zaczyna pracę. Potrwa ok. 30 tygodni.' };
}
export function tydzienSledczej(s: StanGry): void {
  const k = s.parlament.sledcza;
  if (!k) return;
  const szef = osoba(s, k.przewodniczy)?.o;
  const jakosc = szef ? (0.5 * szef.cechy.kompetencje + 0.5 * szef.cechy.medialnosc) / 55 : 0.8;
  const obrona = partia(s, k.cel).lider.cechy.odpornosc / 55;
  if (s.tydzien < k.do) {
    s.spoleczenstwo.problemy[k.problem]!.uwaga = ogranicz(s.spoleczenstwo.problemy[k.problem]!.uwaga + 0.5, 0, 100);
    zmienOcene(s, k.cel, 'wiarygodnosc', -0.1 * jakosc / obrona);
    if (s.tydzien % 4 === 0) s.rozglos[k.kto] = (s.rozglos[k.kto] ?? 0) + 0.4;
    return;
  }
  const mocny = normalna(strumien(s.ziarno, `raport/${k.od}`)) + 1.4 * (jakosc / obrona - 1) > 0;
  if (szef) zakoncz(szef, 'przewodniczenie komisji śledczej', s.data);
  if (mocny) { zmienOcene(s, k.cel, 'wiarygodnosc', -3); zmienOcene(s, k.cel, 'lider', -2); zmienOcene(s, k.kto, 'lider', 2); } else { zmienOcene(s, k.kto, 'wiarygodnosc', -2); zmienOcene(s, k.cel, 'wiarygodnosc', 1.5); }
  zapisz(s, 'parlament', `Raport komisji śledczej: ${mocny ? `komisja opisuje poważne zaniedbania z czasów, gdy decydowała partia ${partia(s, k.cel).skrot}` : 'komisja nie ustaliła niczego nowego, a jej autorzy tłumaczą się z kosztów'}.`, k.kto, true);
  s.parlament.sledcza = null;
}

// ---------- Rozłamy ----------

/** Partia, która dramatycznie traci, może się podzielić. Dotyczy też partii gracza, ale tam ostrzegają odejścia posłów. */
export function rozlamy(w: Swiat, s: StanGry): void {
  if (s.tydzien % 4 || s.wybory.data || s.partie.filter((p) => p.nowa && p.wycofana === undefined && p.id !== s.gracz).length >= 4) return;
  const sr = srednia(w, s);
  const dawno = s.historia[Math.max(0, s.historia.length - 54)];
  for (const p of grajace(w, s)) {
    const ludzie = s.osoby.filter((o) => o.partia === p.id && o.izba === 0);
    const zla = p.frakcje.find((f) => f.zadowolenie < 16 && f.sila > 0.18);
    if (zla && p.id !== s.gracz && ludzie.length >= 12 && strumien(s.ziarno, `rozlam-frakcji/${s.tydzien}/${p.id}`).ulamek() < w.t.parametry.rozlam) { podziel(w, s, p, ludzie.filter((o) => frakcjaOsoby(p, o.id) === zla).map((o) => o.id), zla); return; }
    if (p.id === s.gracz || ludzie.length < 12 || !dawno?.sondaze[p.id] || (sr[p.id] ?? 0) > 0.66 * dawno.sondaze[p.id]!) continue;
    const los = strumien(s.ziarno, `rozlam/${s.tydzien}/${p.id}`);
    if (los.ulamek() >= w.t.parametry.rozlam) continue;
    podziel(w, s, p, ludzie.sort((a, b) => a.lojalnosc - b.lojalnosc).slice(0, Math.ceil(ludzie.length * 0.3)).map((o) => o.id));
    return;
  }
}
export function podziel(w: Swiat, s: StanGry, p: Partia, ludzie: readonly string[], frakcja?: Frakcja): void {
  const los = strumien(s.ziarno, `nazwa-rozlamu/${s.tydzien}`);
  const stara = { pozycje: [...w.linia(p.linia).pozycje] };
  const [dawna, os] = [w.linia(p.linia), frakcja?.os ? w.t.model.osie.indexOf(frakcja.os) : -1];
  if (os >= 0 && frakcja!.kierunek !== null) stara.pozycje[os] = frakcja!.kierunek;
  const linie = w.t.linie.filter((l) => l.id !== p.linia && !s.partie.some((q) => q.linia === l.id && q.wycofana === undefined)).map((l) => [l.pozycje.reduce((a, x, i) => a + Math.abs(x - stara.pozycje[i]!), 0) + 2 * los.ulamek(), l] as const).sort((a, b) => a[0] - b[0]);
  const linia = linie[0]?.[1] ?? dawna;
  const nazwy = w.t.nazwy.partie[linia.rodzina]!.filter((n) => !s.partie.some((q) => q.nazwa === n));
  const kolory = w.t.nazwy.kolory.filter((k) => !s.partie.some((q) => q.kolor === k));
  const lider = s.osoby.filter((o) => ludzie.includes(o.id)).sort((a, b) => b.ambicja + b.cechy.charyzma - a.ambicja - a.cechy.charyzma)[0];
  if (!nazwy.length || !lider) return;
  const nazwa = nazwy[los.calkowita(nazwy.length)]!;
  s.osoby = s.osoby.filter((o) => o !== lider);
  const { partia: _p, zaRzadem: _z, ...osobaLidera } = lider;
  const id = `rozlam-${s.tydzien}-${p.id}`;
  osobaLidera.kariera.push({ od: s.data, do: s.data, funkcja: `odejście z partii ${p.skrot} i założenie własnej` });
  const q = utworzPartie(w, s, { id, nazwa, skrot: skrotNazwy(nazwa, s.partie), kolor: kolory[0] ?? '#667788', linia: linia.id, lider: osobaLidera, rozped: 45, styl: 'terenowy', region: lider.region });
  for (const o of s.osoby) if (ludzie.includes(o.id)) przenies(w, s, o, id);
  q.relacje[p.id] = p.relacje[id] = -45;
  if (frakcja) p.frakcje = p.frakcje.filter((f) => f !== frakcja);
  for (const v of Object.keys(p.struktury)) { q.struktury[v] = Math.round(p.struktury[v]! * 0.25); p.struktury[v] = Math.round(p.struktury[v]! * 0.8); }
  q.czlonkowie = Math.round(p.czlonkowie * 0.2); p.czlonkowie -= q.czlonkowie;
  zmienOcene(s, p.id, 'lider', -2);
  zapisz(s, 'partie', `Rozłam w partii ${p.nazwa}. Powstaje ${nazwa}, prowadzi ją ${nazwaOsoby(q.lider)}.`, id, true);
}
