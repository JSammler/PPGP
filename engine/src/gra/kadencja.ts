/** Życie dłuższe niż jedna kampania: nowa kadencja, wybory głowy państwa, komisje śledcze, rozłamy i koniec partii. */
import { obsadzKancelarie } from './kancelaria.ts';
import { dniWolneWOknie, dodajDni, dodajMiesiace, niedziela, oknoZwykle } from '../kalendarz.ts';
import { normalna, strumien } from '../losowosc.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { drugaTura, pierwszaTura, type Kandydat } from '../wybory.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { mandaty, obsadzIzbe, osoba, parytet, przenies, zacznij, zakoncz } from './osoby.ts';
import { skrotNazwy, utworzPartie, zmianaLidera } from './partieGry.ts';
import { najlepszaKoalicja, rozpocznijTworzenie, wyborMarszalka } from './rzad.ts';
import { dodajWplyw, faza, udzialyPrawdziwe, zachowajPoparcie, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { dodajSprawe, opcjaSprawy } from './sprawy.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Partia, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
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
    s.porozumienia = []; s.oferty = [];
  }, (przed) => {
    const cel = Object.fromEntries(Object.entries(przed).map(([p, u]) => [p, Math.max(1e-6, bezKampanii[p]!) ** (1 - z) * Math.max(1e-6, u) ** z]));
    const suma = Object.values(cel).reduce((a, b) => a + b, 0);
    return Object.fromEntries(Object.entries(cel).map(([p, u]) => [p, u / suma]));
  });
  for (const p of s.partie) {
    const y = x.partie[p.id];
    p.kasa += y?.zwrot ?? 0;
    p.subwencja = y?.subwencja ?? 0;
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

// ---------- Głowa państwa ----------

/** Zapowiedź, kandydaci, głosowanie i objęcie urzędu. */
export function tydzienGlowy(w: Swiat, s: StanGry): void {
  const g = s.glowa;
  const { umieralnosc } = w.t.swiat;
  if (s.tydzien % 52 === 0) g.wiek++;
  if (!g.wybory && strumien(s.ziarno, `glowa/${s.tydzien}`).ulamek() < umieralnosc[Math.min(umieralnosc.length - 1, Math.floor(g.wiek / 5))]! / 52) {
    zapisz(s, 'wybory', `Umiera ${w.t.kraj.ustroj.glowa} ${nazwaOsoby(g)}. Obowiązki przejmuje ${izbaPl(w, 0).marszalek}, a wybory odbędą się w ciągu dwóch miesięcy.`, undefined, true);
    zapowiedz(w, s, dodajDni(s.data, 63 - new Date(s.data).getUTCDay()));
    g.do = dodajDni(s.data, 90);
    return;
  }
  const o = ordynacjaTypu(w.reguly(s).wybory, w.t.kraj.ustroj.wyboryGlowy, s.data, 'dwie-tury');
  if (!g.wybory) {
    const okno = oknoZwykle(o, g.do);
    if (s.data < dodajDni(okno.od, -140)) return;
    const dni = dniWolneWOknie(okno, w.t.dniWolne).filter(niedziela);
    zapowiedz(w, s, dni[strumien(s.ziarno, `termin-glowy/${g.do}`).calkowita(dni.length)]!);
    return;
  }
  if (s.data >= g.wybory.data) wyboryGlowy(w, s);
}
function zapowiedz(w: Swiat, s: StanGry, data: string): void {
  const { glowa, wyboryGlowy } = w.t.kraj.ustroj;
  s.glowa.wybory = { data, kandydaci: {}, poparcia: {} };
  zapisz(s, 'wybory', w.ustroj<string>(s, 'ustroj.wyborGlowy') === 'powszechny' ? `Wybory, których stawką jest urząd „${glowa}”, odbędą się ${data}.` : `Nową osobę na urząd „${glowa}” wybiorą połączone izby ${data}.`, undefined, true);
  if (s.partie.every((p) => p.id !== s.gracz)) return;
  const ja = partia(s, s.gracz);
  const sr = srednia(w, s);
  const maks = ordynacjaTypu(w.reguly(s).wybory, wyboryGlowy, s.data, 'dwie-tury').maksKadencji ?? 99;
  const obecna = s.glowa.partia === ja.id && s.glowa.kadencja < maks;
  if (obecna) { s.glowa.wybory.kandydaci[ja.id] = s.glowa.id; return; }
  const inny = s.osoby.find((o) => o.id === s.samorzad.doGlowy && o.partia === ja.id && o.wiek >= 35) ?? s.osoby.filter((o) => o.partia === ja.id && o.wiek >= 35).sort((a, b) => b.cechy.charyzma + b.cechy.medialnosc - a.cechy.charyzma - a.cechy.medialnosc)[0];
  const sojusznik = grajace(w, s).filter((p) => p !== ja && (sr[p.id] ?? 0) > (sr[ja.id] ?? 0)).sort((a, b) => roznicaPogladow(w, s, ja.id, a.id) - roznicaPogladow(w, s, ja.id, b.id))[0];
  dodajSprawe(s, {
    klucz: `glowa/${data}`, typ: 'glowa', tytul: `Kogo wystawiamy? Urząd: ${glowa}`, termin: s.tydzien + 6, domyslna: inny ? 'inny' : 'nikt', dane: { inny: inny?.id ?? '', sojusznik: sojusznik?.id ?? '' }, tekst: `Głosowanie ${data}. Kampania kandydata pokaże partię całemu krajowi, ale słaby wynik zostanie zapamiętany.`,
    opcje: [
      ...(ja.lider.wiek >= 35 ? [opcjaSprawy('lider', `Kandyduje ${nazwaOsoby(ja.lider)}`, 'Najbardziej znana twarz. Po wygranej partia będzie potrzebować nowego lidera.')] : []),
      ...(inny ? [opcjaSprawy('inny', `Kandyduje ${nazwaOsoby(inny)}`, `Charyzma ${inny.cechy.charyzma}, medialność ${inny.cechy.medialnosc}.`)] : []),
      ...(sojusznik ? [opcjaSprawy('poprzyj', `Poprzeć kandydata ${sojusznik.skrot}`, 'Lepsze relacje i mniej kosztów.')] : []), opcjaSprawy('nikt', 'Nie wystawiać nikogo', 'Partia znika z rozmów na kilka miesięcy.'),
    ],
  });
}
function wyboryGlowy(w: Swiat, s: StanGry): void {
  const g = s.glowa;
  const { glowa, wyboryGlowy: typ } = w.t.kraj.ustroj;
  const o = ordynacjaTypu(w.reguly(s).wybory, typ, s.data, 'dwie-tury');
  const prawda = udzialyPrawdziwe(w, s);
  const plan = g.wybory!;
  const maks = o.maksKadencji ?? 99;
  const szukaj = (id: string) => (id === g.id ? { o: g, partia: g.partia } : osoba(s, id));
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz || plan.poparcia[p.id] || !p.zarejestrowana || (srednia(w, s)[p.id] ?? 0) < 0.02) continue;
    if (g.partia === p.id && g.kadencja < maks) { plan.kandydaci[p.id] = g.id; continue; }
    const najlepszy = [p.lider, ...s.osoby.filter((x) => x.partia === p.id)].filter((x) => x.wiek >= 35).sort((a, b) => b.cechy.charyzma + b.cechy.medialnosc + (b === p.lider ? 12 : 0) - a.cechy.charyzma - a.cechy.medialnosc - (a === p.lider ? 12 : 0))[0];
    if (najlepszy) plan.kandydaci[p.id] = najlepszy.id;
  }
  const lista = Object.entries(plan.kandydaci).flatMap(([p, id]) => { const x = szukaj(id); return x ? [{ p, id, o: x.o }] : []; });
  const sila = (x: (typeof lista)[number]): number => (x.o.cechy.charyzma + x.o.cechy.medialnosc - 116) / 75 + (x.id === g.id ? 0.35 : 0) + 0.16 * normalna(strumien(s.ziarno, `kampania-glowy/${plan.data}/${x.p}`));
  const los = { los: strumien(s.ziarno, `glowa-remis/${plan.data}`), protokol: [] };
  const tury: Record<string, number>[] = [];
  let kto: string | undefined;
  if (w.ustroj<string>(s, 'ustroj.wyborGlowy') !== 'powszechny') {
    // Wybór przez połączone izby: kluby popierają najbliższego kandydata, bez większości odpada najsłabszy
    const [a, b] = [mandaty(s, 0), mandaty(s, 1)];
    let zostali = [...lista];
    while (!kto && zostali.length) {
      const glosy: Record<string, number> = Object.fromEntries(zostali.map((x) => [x.p, 0]));
      for (const p of s.partie) { const ile = (a[p.id] ?? 0) + (b[p.id] ?? 0); const wybor = zostali.map((x) => [x.p === p.id ? -9 : roznicaPogladow(w, s, p.id, x.p) - (p.relacje[x.p] ?? 0) / 60, x.p] as const).sort((q, r) => q[0] - r[0])[0]!; glosy[wybor[1]]! += ile; }
      const razem = Object.values(glosy).reduce((q, r) => q + r, 0) || 1;
      tury.push(Object.fromEntries(Object.entries(glosy).map(([p, n]) => [p, (100 * n) / razem])));
      const naj = Object.entries(glosy).sort((q, r) => r[1] - q[1])[0]!;
      if (naj[1] * 2 > razem || zostali.length === 1) kto = naj[0];
      else { const odpada = Object.entries(glosy).sort((q, r) => q[1] - r[1])[0]![0]; zostali = zostali.filter((x) => x.p !== odpada); }
    }
  } else if (lista.length) {
    // Wyborcy każdej partii głosują głównie na jej kandydata, a pozbawieni własnego wybierają najbliższego
    const rozdziel = (kand: typeof lista): Kandydat[] => {
      const g2: Record<string, number> = Object.fromEntries(kand.map((x) => [x.p, 0]));
      for (const p of s.partie) {
        const u = prawda[p.id] ?? 0;
        const wagi = kand.map((x) => Math.exp(sila(x) * 1.3 + (x.p === p.id ? 3.4 : plan.poparcia[p.id] === x.p ? 1.4 : 0) - 1.5 * roznicaPogladow(w, s, p.id, x.p) + 1.1 * Math.sqrt(prawda[x.p] ?? 0) + (p.relacje[x.p] ?? 0) / 110));
        const razem = wagi.reduce((q, r) => q + r, 0);
        kand.forEach((x, i) => (g2[x.p]! += (u * wagi[i]!) / razem));
      }
      return kand.map((x) => ({ id: x.p, glosy: Math.round(g2[x.p]! * 2e7) }));
    };
    const procent = (k: readonly Kandydat[]): Record<string, number> => { const q = k.reduce((x, y) => x + y.glosy, 0) || 1; return Object.fromEntries(k.map((x) => [x.id, (100 * x.glosy) / q])); };
    const pierwsza = rozdziel(lista);
    tury.push(procent(pierwsza));
    const r = pierwszaTura(o, pierwsza, los);
    if (r.typ === 'wybrany') kto = r.kto;
    else if (r.typ === 'druga-tura') { const druga = rozdziel(lista.filter((x) => r.finalisci.includes(x.p))); tury.push(procent(druga)); const d = drugaTura(druga, los); if (d.typ === 'wybrany') kto = d.kto; }
  }
  const zwyciezca = lista.find((x) => x.p === kto) ?? lista[0];
  const opisTury = (t: Record<string, number>): string => Object.entries(t).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([p, x]) => `${partia(s, p).skrot} ${x.toFixed(1).replace('.', ',')}%`).join(', ');
  const lat = o.kadencjaLat;
  const od = g.do > s.data ? g.do : s.data;
  if (!zwyciezca) { g.do = dodajMiesiace(g.do, 3); delete g.wybory; return; }
  zapisz(s, 'wybory', `Wybory, urząd „${glowa}”: wygrywa ${nazwaOsoby(zwyciezca.o)} (${partia(s, zwyciezca.p).skrot}). ${tury.map((t, i) => `${tury.length > 1 ? `Tura ${i + 1}: ` : ''}${opisTury(t)}`).join('. ')}.`, zwyciezca.p, true);
  for (const x of lista) { const u = tury[0]![x.p]! / 100; const r = u - (prawda[x.p] ?? 0); zmienOcene(s, x.p, 'lider', ogranicz(r * 25, -3, 3)); dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Wybory głowy państwa', partia: x.p, sila: ogranicz(0.6 * r, -0.05, 0.08) + (x.p === kto ? 0.06 : 0) }); const q = partia(s, x.p); q.znajomosc = ogranicz(q.znajomosc + 25 * (1 - q.znajomosc / 100), 0, 100); }
  const poprzednia = zwyciezca.id === g.id;
  const nowa = JSON.parse(JSON.stringify(zwyciezca.o)) as StanGry['glowa'];
  s.glowa = { ...nowa, izba: null, partia: zwyciezca.p, do: dodajMiesiace(od, 12 * lat), kadencja: poprzednia ? g.kadencja + 1 : 1, ostatnie: { data: plan.data, tury, kandydaci: Object.fromEntries(lista.map((x) => [x.p, nazwaOsoby(x.o)])) }, kancelaria: poprzednia ? g.kancelaria : {} };
  delete s.glowa.wybory;
  if (poprzednia) return;
  zacznij(s.glowa, glowa, od);
  obsadzKancelarie(w, s);
  const p = partia(s, zwyciezca.p);
  if (p.lider.id === zwyciezca.id) { zmianaLidera(w, s, p, `${nazwaOsoby(p.lider)} obejmuje najwyższy urząd i oddaje partię.`, false); if (s.rzad.premier === zwyciezca.id) s.rzad.premier = p.lider.id; } else s.osoby = s.osoby.filter((x) => x.id !== zwyciezca.id);
}

// ---------- Rozłamy ----------

/** Partia, która dramatycznie traci, może się podzielić. Dotyczy też partii gracza, ale tam ostrzegają odejścia posłów. */
export function rozlamy(w: Swiat, s: StanGry): void {
  if (s.tydzien % 4 || s.wybory.data || s.partie.filter((p) => p.nowa && p.wycofana === undefined && p.id !== s.gracz).length >= 4) return;
  const sr = srednia(w, s);
  const dawno = s.historia[Math.max(0, s.historia.length - 54)];
  for (const p of grajace(w, s)) {
    const ludzie = s.osoby.filter((o) => o.partia === p.id && o.izba === 0);
    if (p.id === s.gracz || ludzie.length < 12 || !dawno?.sondaze[p.id] || (sr[p.id] ?? 0) > 0.66 * dawno.sondaze[p.id]!) continue;
    const los = strumien(s.ziarno, `rozlam/${s.tydzien}/${p.id}`);
    if (los.ulamek() >= w.t.parametry.rozlam) continue;
    podziel(w, s, p, ludzie.sort((a, b) => a.lojalnosc - b.lojalnosc).slice(0, Math.ceil(ludzie.length * 0.3)).map((o) => o.id));
    return;
  }
}
function podziel(w: Swiat, s: StanGry, p: Partia, ludzie: readonly string[]): void {
  const los = strumien(s.ziarno, `nazwa-rozlamu/${s.tydzien}`);
  const stara = w.linia(p.linia);
  const linie = w.t.linie.filter((l) => l.id !== p.linia && !s.partie.some((q) => q.linia === l.id && q.wycofana === undefined)).map((l) => [l.pozycje.reduce((a, x, i) => a + Math.abs(x - stara.pozycje[i]!), 0) + 2 * los.ulamek(), l] as const).sort((a, b) => a[0] - b[0]);
  const linia = linie[0]?.[1] ?? stara;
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
  for (const v of Object.keys(p.struktury)) { q.struktury[v] = Math.round(p.struktury[v]! * 0.25); p.struktury[v] = Math.round(p.struktury[v]! * 0.8); }
  q.czlonkowie = Math.round(p.czlonkowie * 0.2); p.czlonkowie -= q.czlonkowie;
  zmienOcene(s, p.id, 'lider', -2);
  zapisz(s, 'partie', `Rozłam w partii ${p.nazwa}. Powstaje ${nazwa}, prowadzi ją ${nazwaOsoby(q.lider)}.`, id, true);
}
