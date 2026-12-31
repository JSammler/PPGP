/** Spacer z pierwszej osoby: Sejm i Senat, Pałac, kancelaria premiera, Parlament Europejski, urzędy marszałkowskie, ambasady i telewizja. Otwiera się tylko na życzenie gracza. */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type PointerEvent as Dotyk, type ReactNode } from 'react';
import type { Widok, WidokJednostki, WidokParlamentu, WidokUnii } from '../../../engine/src/index.ts';
import { Gra, Kropka, naKolorze, Okno, uzyjDanych, uzyjGry, uzyjPartii, uzyjStron, type Ekran, type Kontekst, type Odp } from '../czesci.tsx';
import { zagraj } from '../dzwiek.ts';
import { GLOS, tempo } from '../format.ts';
import { KOLOR_BEZ_PARTII, Okno3D, pamiec, ulozSale } from '../Sala3D.tsx';
import { gmach, ministerstwo, plac, type Cel, type PokojKlubu, type Strefa } from '../scena3d/budynki.ts';
import { centrala, holSenatu, salaKolumnowa, stolowka } from '../scena3d/miejsca.ts';
import { ambasada, europarlament, kancelaria, palacPrezydencki, salaSzczytow, urzadMarszalkowski } from '../scena3d/urzedy.ts';
import { studio } from '../scena3d/studio.ts';
import type { Telebim } from '../scena3d/tekstury.ts';
import type { Figura, Miejsce } from '../scena3d/ludzie.ts';
import { silnik, type Silnik } from '../scena3d/silnik.ts';
import type { Punkt, Teren } from '../scena3d/teren.ts';
import { dzialacz } from '../postac.tsx';
import { Audiencja } from './Audiencja.tsx';
import { Mownica } from './Mownica.tsx';
import { Biblioteka, Biurko, Bufet, Dziennikarze, Karty, Klub, Komisja, Konferencja, KonferencjaMarszalka, Marszalek, Minister, PrzyStole, Relacja, Sekretariat, sprawyKlubu, wystepuje, type Gosc } from './Pokoje.tsx';
import { Debaty } from './Media.tsx';
import { gdzieGosc, goscV, MIEJSCE_ZACZEPKI, PowitanieGoscia, RozmowaSprawa, RozmowaZaczepka, toSzczyt } from './Rozmowy.tsx';
import { GabinetAmbasadora, PodpisaneUstawy, PosiedzenieRzadu, SalaRozmow, Sejmik, WyborAmbasady, WyborSejmiku } from './Urzedy.tsx';

/** Gdzie stoi gracz. Zostaje na czas głosowania i uroczystości, a po nowej turze spacer zaczyna się od wejścia. */
let gdzie: { gra: string; strefa: string; punkt: Punkt | null } | null = null;
/** Kto siedzi przy którym stoliku. Scena zostaje w pamięci dłużej niż ten ekran, więc lista też. */
let stoliki: Record<string, Gosc[]> = {};
/** Miejsca poznanych stref, żeby po wyjściu z pokoju stanąć przy jego drzwiach. */
const znane: Record<string, readonly Cel[]> = {};
/** Dokąd prowadzą drzwi i przy którym miejscu się wtedy staje. Pozostałe pokoje wychodzą na główny hol. */
const ZA_DRZWIAMI: Record<string, readonly [string, string]> = { senat: ['przedsenat', 'senat'], komisja: ['gmach', 'komisje'], radaue: ['europarlament', 'szczyty'] };
const DRZWI = /^(sejm|senat|przedsenat|kolumnowa|stolowka|komisje|galeria|wyjscie|wyjazd|gmach|auto|szczyty|ministerstwo\/.*)$/;
const PI = Math.PI;
const cel = (id: string, nazwa: string, akcja: string, x: number, z: number, stan: Punkt, zasieg = 2.2): Cel => ({ id, nazwa, akcja, x, z, stan, zasieg });
/** Co można zrobić na salach. */
const CELE_SAL: Record<string, readonly Cel[]> = {
  sejm: [cel('lawa', 'Ławy poselskie', 'Usiądź w swojej ławie', 0, 5.6, { x: 0, z: 4.6, kat: 0 }, 2.6), cel('mownica', 'Mównica', 'Zabierz głos', 0, 0.2, { x: 0, z: 1.2, kat: PI }), cel('drzwi', 'Wyjście z sali', 'Wróć do kuluarów', 21.9, -0.75, { x: 20.6, z: -0.75, kat: PI / 2 }), cel('drzwi', 'Drugie wyjście', 'Wróć do kuluarów', -21.9, -0.75, { x: -20.6, z: -0.75, kat: -PI / 2 })],
  senat: [cel('lawa', 'Ławy senatorskie', 'Usiądź na sali', 0, 3.4, { x: 0, z: 2.4, kat: 0 }), cel('mownica', 'Mównica', 'Zabierz głos', 0, -1.2, { x: 0, z: -0.6, kat: PI }, 1.8), cel('drzwi', 'Wyjście z sali', 'Wróć do holu Senatu', -9, -2.6, { x: -7.6, z: -2.5, kat: -PI / 2 })],
  galeria: [cel('obserwuj', 'Balustrada', 'Obejrzyj obrady z góry', -5.5, 20.4, { x: -5.52, z: 20.62, kat: 2.92 }, 2.6), cel('drzwi', 'Wyjście z galerii', 'Zejdź do holu', -11.7, 22, { x: -11.2, z: 21.2, kat: -0.5 }, 1.9)],
  komisja: [cel('stol', 'Stół komisji', 'Zajrzyj w dokumenty', 0, 0, { x: 3.6, z: -2.6, kat: -PI / 4 }, 4), cel('drzwi', 'Wyjście', 'Wróć na korytarz', 99, 99, { x: 0, z: 0, kat: 0 }, 1.8)],
};
interface Miejscowka { teren: Teren; cele: readonly Cel[]; napisy: Strefa['napisy']; wejscie: Punkt }

/** Dane miejsc spoza parlamentu, wczytywane tylko tam, gdzie są potrzebne. */
interface Dane { unia: WidokUnii | undefined; sejmik: WidokJednostki | undefined; ambasador: { nazwa: string } | null; strona: (partie: readonly string[]) => number; /** Kraj gościa. */ gosc: string | null }
const OCHRONA: Record<string, string> = { prezydent: 'Służba Ochrony Państwa', kancelaria: 'Służba Ochrony Państwa', ambasada: 'ochrona ambasady' };
/** Kto gdzie stoi i siedzi. Wybór zależy od tury, więc w kuluarach co posiedzenie stoi kto inny. */
function obsada(s: Strefa, strefa: string, v: Widok, p: WidokParlamentu, kolor: (p: string) => string, ministrowie: Widok['panstwo']['ministrowie'], resort: string | undefined, dane: Dane) {
  const ludzie: Figura[] = [];
  const trasy: Record<string, Strefa['trasy'][number]> = {};
  const uzyci = new Set([v.moja.lider.id]);
  type Ktos = { id: string; nazwa: string; partia: string; plec: 'k' | 'm'; wiek: number };
  const postaw = (x: Ktos | null | undefined, m: Miejsce | undefined, rola: string, teczka = false): boolean => { if (!x || !m || uzyci.has(x.id)) return false; uzyci.add(x.id); ludzie.push({ ...x, kolor: kolor(x.partia), miejsce: m, rola, glosuje: false, teczka }); return true; };
  const obcy = (n: number, rola: string, barwa: string, m: Miejsce | undefined): string => { const x = dzialacz(n, `${v.ziarno}/${strefa}/${rola}`); const id = `gosc/${rola}/${n}`; if (m) ludzie.push({ ...x, id, nazwa: '', partia: 'gosc', kolor: barwa, miejsce: m, rola, glosuje: false }); return id; };
  s.miejsca['straz']?.forEach((m, i) => obcy(i, OCHRONA[strefa] ?? 'Straż Marszałkowska', '#1f2a44', m));
  const P = v.panstwo;
  // Kto czeka na lidera, ten staje na miejscu przed wszystkimi innymi
  const z = v.zaczepka;
  const mz = s.miejsca['zaczepka']?.[0];
  if (z && mz) { if (z.kto) postaw(z.kto, mz, 'chce porozmawiać'); else { obcy(77, z.medium ?? 'dziennikarz', '#7a2f3a', mz); ludzie.at(-1)!.mikrofon = true; } }
  if (dane.gosc) obcy(55, `przywódca: ${dane.gosc}`, '#27324a', s.miejsca['gosc']?.[0]);
  s.miejsca['protest']?.forEach((m, i) => obcy(i, 'protestuje', ['#5b6677', '#7b5a48', '#4e6b5a', '#8a7a4a', '#6b4a63', '#a33a3a', '#3f5f8a'][i % 7]!, m));
  if (['gmach', 'plac', 'kolumnowa', 'stolowka', 'przedsenat'].includes(strefa)) {
    const posly = p.izby.flatMap((i) => i.sala);
    // Wspólna funkcja: szefowie i liderzy trafiają do swoich pokoi, reszta do kuluarów
    if (strefa === 'gmach') {
      // Marszałek, który właśnie ma konferencję, nie siedzi u siebie
      if (!wystepuje(v, 0)) postaw(P.marszalkowie[0]!.osoba, s.miejsca['marszalek0']?.[0], P.marszalkowie[0]!.izba); else if (P.marszalkowie[0]!.osoba) uzyci.add(P.marszalkowie[0]!.osoba.id);
      const sztab = v.zarzad.funkcje.find((f) => f.id === 'sztab')?.osoba;
      const nasz = posly.find((x) => x.partia === v.gracz && x.id !== v.moja.lider.id);
      if (sztab) postaw({ ...sztab, partia: v.gracz }, s.miejsca['biurko']?.[3], 'szef sztabu', true); else postaw(nasz, s.miejsca['biurko']?.[3], 'klub', true);
      for (const [k, m] of Object.entries(s.miejsca)) {
        if (!k.startsWith('klub/')) continue;
        const id = k.slice(5);
        const szef = p.izby.flatMap((i) => i.kluby.filter((x) => x.partia === id && x.szef).map((x) => x.szef!))[0];
        let n = postaw(szef, m[0], 'szef klubu') ? 1 : 0;
        for (const x of posly.filter((y) => y.partia === id).sort((a, b) => tempo(a.id + v.tydzien) - tempo(b.id + v.tydzien))) { if (n >= 5) break; if (postaw(x, m[n], '')) n++; }
      }
    }
    if (strefa === 'kolumnowa' || strefa === 'przedsenat') { const x = P.marszalkowie[strefa === 'kolumnowa' ? 0 : 1]!; postaw(x.osoba, s.miejsca['mowca']?.[0] ?? s.miejsca['marszalek1']?.[0], x.izba); }
    s.miejsca['dziennikarze']?.forEach((m, i) => obcy(i, 'dziennikarz sejmowy', ['#2d3138', '#3b4048', '#8a5a34', '#4f5d73', '#7a4a52', '#5d6b52'][i % 6]!, m));
    s.miejsca['operatorzy']?.forEach((m, i) => obcy(i, 'operator kamery', ['#2d3138', '#3b4048', '#31353a'][i % 3]!, m));
    s.miejsca['reporterzy']?.forEach((m, i) => { obcy(i, 'reporter na żywo', ['#4b5340', '#7a2f3a'][i % 2]!, m); ludzie.at(-1)!.mikrofon = true; });
    // W Senacie spotyka się senatorów
    const reszta = (strefa === 'przedsenat' ? p.izby[1]!.sala : posly).filter((x) => !uzyci.has(x.id)).sort((a, b) => tempo(`${v.tydzien}${a.id}`) - tempo(`${v.tydzien}${b.id}`));
    if (strefa === 'stolowka') {
      s.miejsca['bufet']!.forEach((m, i) => obcy(i, 'obsługa stołówki', '#e9e4d8', m));
      stoliki = {};
      // Przy stoliku siedzą ludzie z trzech różnych partii, o ile izba na to pozwala. Kto lubi zjeść, ten bywa tu częściej
      for (const [k, m] of Object.entries(s.miejsca)) {
        if (!k.startsWith('stolik/')) continue;
        const razem: Ktos[] = [];
        for (const miejsce of m) { const i = Math.max(0, reszta.findIndex((x) => x.partia !== v.gracz && !razem.some((y) => y.partia === x.partia))); const [x] = reszta.splice(i, 1); if (x && postaw(x, miejsce, 'przy obiedzie')) razem.push(x); }
        stoliki[k] = razem.map(({ id, nazwa, partia }) => ({ id, nazwa, partia }));
      }
    }
    if (strefa === 'kolumnowa') {
      s.miejsca['prezydium']!.forEach((m) => postaw(reszta.shift(), m, 'prezydium'));
      s.miejsca['goscie']!.forEach((m, i) => { if (tempo(`gosc${i * 7}/${v.tydzien}`) < 0.35) return; if (i % 3) obcy(i, 'gość wysłuchania', ['#5b6677', '#7b5a48', '#4e6b5a', '#8a7a4a', '#6b4a63'][i % 5]!, m); else postaw(reszta.shift(), m, ''); });
      s.miejsca['stol']!.forEach((m, i) => obcy(i, 'wolontariuszka organizacji', '#3f7a6a', m));
    }
    // Rozmawiają ze sobą ludzie z różnych stron, bo kolejność jest losowa
    for (const m of [...(s.miejsca['kuluary'] ?? []), ...(s.miejsca['kolejka'] ?? []), ...(s.miejsca['czytelnia'] ?? []), ...(s.miejsca['doradcy'] ?? [])]) postaw(reszta.shift(), m, '');
    s.trasy.forEach((t, i) => { const x = reszta.shift(); const [a, b] = t; if (x && postaw(x, { x: a![0], y: s.teren.y(a![0], a![1]), z: a![1], kat: Math.atan2(b![0] - a![0], b![1] - a![1]), siedzi: false }, '', i % 2 === 0)) trasy[x.id] = t; });
  } else {
    if (strefa === 'prezydent') { postaw(P.glowa, s.miejsca['glowa']?.[0], P.glowa.tytul); P.kancelaria.forEach((x, i) => postaw({ ...x, partia: '' }, s.miejsca['kancelaria']?.[i], x.stanowisko)); }
    else if (strefa === 'centrala') {
      const f = v.zarzad.funkcje.flatMap((x) => (x.osoba ? [{ ...x.osoba, partia: v.gracz, rola: x.nazwa, id0: x.id }] : []));
      postaw(f.find((x) => x.id0 === 'rzecznik'), s.miejsca['rzecznik']?.[0], 'rzecznik');
      let n = 1; for (const x of f) if (postaw(x, s.miejsca['zarzad']?.[n], x.rola)) n++;
      // Po klęsce przy biurkach zostaje jedna osoba, a wolontariat wraca do domów
      const pusto = v.poWyborach === 'porazka'; s.miejsca['sztab']?.slice(0, pusto ? 1 : undefined).forEach((m, i) => obcy(i, pusto ? 'pakuje kartony' : 'sztab', ['#5b6677', '#7b5a48', '#4e6b5a'][i % 3]!, m)); if (!pusto) s.miejsca['wolontariusze']?.forEach((m, i) => obcy(i, 'wolontariat', kolor(v.gracz), m));
    } else if (strefa === 'studio') {
      obcy(0, 'prowadzi program', '#7a2f4a', s.miejsca['prowadzaca']![0]); obcy(0, 'komentuje sondaże', '#3b4a68', s.miejsca['rozmowca']![0]);
      s.miejsca['operatorzy']!.forEach((m, i) => obcy(i, 'operator kamery', '#2d3138', m)); s.miejsca['rezyser']!.forEach((m, i) => obcy(i, 'reżyserka', '#4a4f5c', m)); obcy(0, 'makijaż i fryzury', '#6a4a5c', s.miejsca['wizaz']![0]);
      s.miejsca['widownia']!.forEach((m, i) => { if (tempo(`widownia${i}/${v.tydzien}`) > 0.3) obcy(i, 'publiczność', ['#5b6677', '#7b5a48', '#4e6b5a', '#8a7a4a', '#6b4a63'][i % 5]!, m); });
      // Rywale przychodzą obejrzeć mównice dopiero w tygodniu debaty
      const d = debataWkrotce(v);
      if (d && (Date.parse(d.data) - Date.parse(v.data)) / 86_400_000 <= 7) d.uczestnicy.forEach((u, i) => { if (u.partia === v.gracz || u.nieobecny) return; const g = dzialacz(0, u.osoba); postaw({ id: u.osoba, nazwa: u.nazwa, partia: u.partia, plec: v.partie.find((x) => x.id === u.partia)?.plecLidera ?? g.plec, wiek: g.wiek }, s.miejsca['debata']![i], 'przed debatą'); });
    } else if (strefa === 'kancelaria') { postaw(P.szef, s.miejsca['rada']?.[0], 'szef rządu'); obcy(0, 'szef kancelarii', '#3a4152', s.miejsca['premier']?.[3]); ministrowie.forEach((m, i) => postaw(m, s.miejsca['rada']?.[i + 1], m.resort)); }
    else if (strefa === 'europarlament' && dane.unia) {
      const u = dane.unia;
      const lawy = [...s.miejsca['lawy']!];
      // Znani posłowie z kraju siedzą z przodu, przy miejscu, do którego podchodzi gracz
      for (const o of u.osoby.filter((x) => x.funkcja === 'posel')) { const i = lawy.reduce((a, m, k) => (Math.hypot(m.x, m.z - 5.4) < Math.hypot(lawy[a]!.x, lawy[a]!.z - 5.4) ? k : a), 0); const { plec, wiek } = dzialacz(0, o.id); postaw({ ...o, plec, wiek }, lawy[i], 'poseł do Parlamentu Europejskiego'); lawy.splice(i, 1); }
      // Od lewej do prawej, patrząc z prezydium
      lawy.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
      const grupy = u.pe.grupy.filter((g) => g.mandaty).sort((a, b) => a.miejsce - b.miejsce);
      let [suma, n] = [0, 0];
      for (const g of grupy) { suma += g.mandaty; const koniec = Math.round((suma / u.pe.razem) * lawy.length); for (; n < koniec; n++) if (tempo(`pe${n}/${v.tydzien}`) > 0.1) obcy(n, `grupa ${g.skrot}`, g.kolor, lawy[n]); }
      s.miejsca['prezydium']!.forEach((m, i) => obcy(i, i ? 'prezydium' : 'prowadzi obrady', '#2d3550', m)); s.miejsca['komisja']!.forEach((m, i) => obcy(i, m.x < 0 ? 'Komisja Europejska' : 'Rada Unii', ['#3b4a68', '#5a4a5c', '#4a5a52'][i % 3]!, m)); obcy(0, 'przemawia', grupy[v.tydzien % grupy.length]!.kolor, s.miejsca['mowca']![0]);
    } else if (strefa === 'radaue' && dane.unia) {
      const u = dane.unia;
      const l = s.miejsca['stol']!;
      const barwa = (id: string): string => u.pe.grupy.find((g) => g.id === id)?.kolor ?? '#4a4f5c';
      // Nasz szef rządu ma pierwsze miejsce, a dalej siedzą pozostali w kolejności z listy państw
      const kraje = u.panstwa.filter((x) => x.id !== u.kraj);
      postaw(P.szef, l[0], 'szef rządu'); kraje.forEach((x, i) => obcy(i, `przywódca: ${x.nazwa}`, barwa(x.grupa), l[i + 1])); obcy(98, 'prowadzi obrady Rady', '#2d3550', l[kraje.length + 1]); obcy(99, 'szefostwo Komisji', '#5a4a5c', l[kraje.length + 2]);
      s.miejsca['komisja']!.forEach((m, i) => obcy(i, 'Komisja Europejska', '#3b4a68', m)); s.miejsca['tlumacze']!.forEach((m, i) => obcy(i, 'doradca', ['#39465a', '#5a4a3f', '#3f5148'][i % 3]!, m));
    } else if (strefa === 'sejmik' && dane.sejmik) {
      const j = dane.sejmik;
      const lawy = [...s.miejsca['radni']!].sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
      let n = 0; for (const x of [...j.sklad].sort((a, b) => dane.strona([a.partia]) - dane.strona([b.partia]))) for (let i = 0; i < x.ile; i++, n++) { obcy(n, `radny lub radna, ${partiaNapis(v, x.partia)}`, kolor(x.partia), lawy[n]); }
      if (j.szef) { const g = dzialacz(0, j.szef.nazwa); postaw({ id: j.szef.osoba ?? `szef/${j.id}`, nazwa: j.szef.nazwa, partia: j.szef.partia, plec: g.plec, wiek: j.szef.wiek }, s.miejsca['marszalek']![0], j.funkcja); }
      s.miejsca['prezydium']!.forEach((m, i) => obcy(i, 'prezydium sejmiku', '#3a4152', m)); obcy(0, 'interesant', '#7b5a48', s.miejsca['goscie']![0]); obcy(0, 'recepcja', '#5a4a6c', s.miejsca['recepcja']![0]);
    } else if (strefa === 'ambasada') {
      if (dane.ambasador) { const g = dzialacz(0, dane.ambasador.nazwa); postaw({ id: 'ambasador', nazwa: dane.ambasador.nazwa, partia: '', plec: g.plec, wiek: Math.max(38, g.wiek) }, s.miejsca['ambasador']![0], 'szef placówki'); } else obcy(0, 'chargé d’affaires', '#3a4152', s.miejsca['ambasador']![0]);
      s.miejsca['rozmowy']!.forEach((m, i) => { if (i % 3 !== 2) obcy(i, i % 2 ? 'dyplomata gospodarzy' : 'nasz dyplomata', ['#39465a', '#6a3a42', '#4a4f5c', '#5a4a3f'][i % 4]!, m); });
    }
    else { postaw(ministrowie.find((m) => m.resort === resort), s.miejsca['minister']?.[0], resort ?? ''); obcy(1, 'dyrektor departamentu', '#4a4f5c', s.miejsca['minister']?.[1]); obcy(0, 'sekretariat', '#6a4a5c', s.miejsca['sekretariat']?.[0]); }
    s.miejsca['kuluary']?.forEach((m, i) => obcy(i, 'urzędnik', ['#39465a', '#5a4a3f', '#3f5148'][i % 3]!, m));
    s.trasy.forEach((t, i) => { const [a, b] = t; trasy[obcy(i, strefa === 'centrala' ? 'sztab w biegu' : 'asystent', '#46424f', { x: a![0], y: 0, z: a![1], kat: Math.atan2(b![0] - a![0], b![1] - a![1]), siedzi: false })] = t; });
  }
  return { ludzie, trasy };
}

const debataWkrotce = (v: Widok): Widok['debaty'][number] | undefined => v.debaty.findLast((d) => !d.odbyta && d.uczestnicy.length > 0);
const skrotRedakcji = (n: string): string => n.split(/\s+/).map((q) => q[0]).join('').toLocaleUpperCase('pl').slice(0, 3);
const proc = (x: number): string => `${x.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%`;
/** Co widać na ekranach: ostatnie głosowanie, temat szczytu, sondaż albo zapowiedź debaty. Zawsze to, co jest w grze. */
const telebimyUE = (u: WidokUnii): Telebim[] => {
  const a = [...u.akty, ...u.dawne].find((x) => x.pe);
  const razem = u.pe.grupy.filter((g) => g.mandaty).sort((x, y) => y.mandaty - x.mandaty);
  return [a?.pe ? { tytul: 'Wynik głosowania', wiersze: [a.nazwa, `${a.pe.za} za, ${a.pe.przeciw} przeciw`], udzial: a.pe.za / Math.max(1, a.pe.za + a.pe.przeciw) } : { tytul: 'Parlament Europejski', wiersze: ['Dziś bez głosowań', `${u.pe.razem} miejsc`] }, { tytul: 'Największe grupy', wiersze: razem.slice(0, 4).map((g) => `${g.skrot}: ${g.mandaty}`) }];
};
const telebimySzczytu = (u: WidokUnii): Telebim[] => {
  const o = u.szczyty.at(0);
  const t = u.szczyt;
  return [{ tytul: 'Rada Europejska', wiersze: t ? [t.temat, t.runda ? `Runda ${Math.min(3, t.runda)} z 3` : 'Początek rozmów'] : ['Następny szczyt', 'jest w przygotowaniu'] }, o ? { tytul: 'Ostatni szczyt', wiersze: [o.temat, o.weto ? 'bez zgody' : `nasz cel: ${o.wynik} na 100`], udzial: o.weto ? 0 : o.wynik / 100 } : { tytul: 'Rada Europejska', wiersze: [`${u.panstwa.length} państw przy stole`] }];
};
const wStudiu = (v: Widok): Telebim => { const d = debataWkrotce(v); return d ? { tytul: 'Debata wyborcza', wiersze: [d.nazwa, d.data.split('-').reverse().join('.')], tlo: '#7a1f36' } : { tytul: 'Sondaż tygodnia', wiersze: [...v.partie].filter((x) => !x.zbiorcza && x.wycofana === null).sort((a, b) => b.sondaz - a.sondaz).slice(0, 4).map((x) => `${x.skrot}  ${proc(x.sondaz)}`) }; };
const partiaNapis = (v: Widok, id: string): string => v.partie.find((x) => x.id === id)?.skrot ?? 'lokalny komitet';
/** Plan piętra widziany z góry. Kółka przenoszą od razu na miejsce. */
function Plan({ m, idzDo, strzalka }: { m: Miejscowka; idzDo: (c: Cel) => void; strzalka: (e: SVGGElement | null) => void }) {
  const sciany = m.teren.przeszkody.filter((p) => p.sciana);
  const [x0, x1, z0, z1] = [Math.min(...sciany.map((p) => p.x0), ...m.cele.map((c) => c.x)) - 5.5, Math.max(...sciany.map((p) => p.x1), ...m.cele.map((c) => c.x)) + 5.5, Math.min(...sciany.map((p) => p.z0), ...m.cele.map((c) => c.z)) - 1.5, Math.max(...sciany.map((p) => p.z1), ...m.cele.map((c) => c.z)) + 1.5];
  const r = (x1 - x0) / 90;
  return <svg className="plan-pietra" viewBox={`${x0} ${z0} ${x1 - x0} ${z1 - z0}`} aria-hidden>
    {m.teren.przeszkody.map((p, i) => <rect key={i} x={p.x0} y={p.z0} width={p.x1 - p.x0} height={p.z1 - p.z0} className={p.sciana ? 'sciana' : 'mebel'} />)}
    {m.napisy.map((n) => <text key={n.tekst + n.x} x={n.x} y={n.z} fontSize={Math.min(1.5, Math.max(0.75, 5.6 / Math.max(4, n.tekst.length)) + 0.35)} textAnchor="middle">{n.tekst}</text>)}
    {m.cele.map((c) => <circle key={c.nazwa} cx={c.x} cy={c.z} r={Math.max(0.55, r)} onClick={() => idzDo(c)}><title>{c.nazwa}</title></circle>)}
    <g ref={strzalka}><path d={`M0 ${-r * 1.7}L${r} ${r * 1.2}L0 ${r * 0.6}L${-r} ${r * 1.2}Z`} /></g></svg>;
}
/** Drążek pod kciuk: tylko na ekranach dotykowych. */
function Drazek({ s, rusza }: { s: Silnik; rusza: () => void }) {
  const galka = useRef<HTMLSpanElement>(null);
  const palec = useRef<number | null>(null);
  const rusz = (e: Dotyk<HTMLDivElement>): void => {
    if (palec.current !== e.pointerId) return;
    const b = e.currentTarget.getBoundingClientRect();
    let [x, y] = [(e.clientX - b.left - b.width / 2) / (b.width * 0.36), (e.clientY - b.top - b.height / 2) / (b.height * 0.36)];
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    galka.current!.style.transform = `translate(${x * b.width * 0.3}px, ${y * b.height * 0.3}px)`;
    s.ster(d < 0.12 ? 0 : x, d < 0.12 ? 0 : -y);
  };
  const pusc = (e: Dotyk<HTMLDivElement>): void => { if (palec.current !== e.pointerId) return; palec.current = null; galka.current!.style.transform = ''; s.ster(0, 0); };
  return <div className="drazek" aria-hidden onPointerDown={(e) => { rusza(); palec.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); rusz(e); }} onPointerMove={rusz} onPointerUp={pusc} onPointerCancel={pusc}><span ref={galka} /></div>;
}

/** Bieżąca zaczepka w oknie miejsca. Czyta świeży stan, więc po odpowiedzi znika. */
function Zatrzymany({ rodzaj }: { rodzaj?: 'rada' | 'protest' }) {
  const { v } = uzyjGry();
  const z = v.zaczepka;
  if (z && (!rodzaj || z.rodzaj === rodzaj)) return <RozmowaZaczepka z={z} />;
  return rodzaj ? null : <p>Rozmowa skończona. Każde idzie w swoją stronę.</p>;
}
/** Treść jest funkcją, żeby po każdym poleceniu pokazywała świeży stan parlamentu. */
interface Panel { tytul: string; tresc: (p: WidokParlamentu) => ReactNode }
let ostatniStart: object | null = null;
export function Swiat({ start, zamknij, ekrany }: { /** Nowy obiekt przy każdym wyjściu z biura. Po powrocie z sali głosowań zostaje stary, więc gracz stoi tam, gdzie stał. */ start: { dokad?: string | undefined }; zamknij: () => void; /** Zwykłe ekrany gry, które można otworzyć bez wychodzenia z budynku. */ ekrany: Readonly<Record<Ekran, ComponentType<{ start?: string }>>> }) {
  const gra = uzyjGry();
  const { v, sl, naSale, osoba } = gra;
  const partia = uzyjPartii();
  const p = uzyjDanych('parlament');
  const s = silnik();
  const klucz = `${v.ziarno}/${v.tydzien}/${v.dzien}`;
  if (gdzie?.gra !== klucz) gdzie = { gra: klucz, strefa: 'gmach', punkt: null };
  if (start !== ostatniStart) { ostatniStart = start; if (start.dokad && !(start.dokad === 'gmach' && gdzie.strefa === 'gmach')) gdzie = { gra: klucz, strefa: start.dokad, punkt: null }; else if (/^(ambasada|sejmik)/.test(gdzie.strefa)) gdzie = { gra: klucz, strefa: 'gmach', punkt: null }; }
  const [strefa, ustawStrefe] = useState(gdzie.strefa);
  const [miejsce, ustawMiejsce] = useState<Miejscowka | null>(null);
  const [bliski, ustawBliski] = useState<Cel | null>(null);
  const [panel, ustawPanel] = useState<Panel | null>(null);
  const [odp, ustawOdp] = useState<Odp | null>(null);
  const [plan, ustawPlan] = useState(false);
  const [wybrana, ustawWybrana] = useState<string | null>(null);
  const [prosto, ustawProsto] = useState(false);
  const [podroz, ustawPodroz] = useState<string | null>(null);
  const [ruszyl, ustawRuszyl] = useState(false);
  const strzalka = useRef<SVGGElement>(null);
  const cele = useRef<readonly Cel[]>([]);
  const teren = useRef<Teren | null>(null);
  const kolor = (x: string): string => partia(x)?.kolor ?? KOLOR_BEZ_PARTII;
  const poslowie = !!p?.izby.some((i) => i.kluby.some((k) => k.partia === v.gracz && k.ile > 0));
  const [rodzaj, ktory] = strefa.split('/') as [string, string | undefined];
  const resort = rodzaj === 'min' ? sl.resorty.find((r) => r.id === ktory) : undefined;
  const strona = uzyjStron();
  const unia = uzyjDanych('unia');
  const dyplomacja = uzyjDanych('dyplomacja');
  const sejmik = uzyjDanych('samorzadJednostka', { id: rodzaj === 'sejmik' ? ktory! : '14' });
  const placowka = rodzaj === 'ambasada' ? dyplomacja?.placowki.find((x) => x.id === ktory) : undefined;
  /** Zanim dane dojdą, w tle zostaje poprzednie miejsce. */
  const saDane = goscV(v) && gdzieGosc(v)[0] === rodzaj ? !!dyplomacja : rodzaj === 'europarlament' || rodzaj === 'radaue' ? !!unia : rodzaj === 'sejmik' ? !!sejmik : rodzaj === 'ambasada' ? !!placowka : true;
  const komisje = p?.izby.flatMap((i) => i.komisje.filter((k) => k.sala.length)) ?? [];
  const komisja = rodzaj === 'komisja' ? komisje.find((k) => k.id === ktory) : undefined;
  const moja = partia(v.gracz)!;
  const kluby = useMemo<PokojKlubu[]>(() => [...new Set((p?.izby ?? []).flatMap((i) => i.kluby.filter((k) => k.grupa).map((k) => k.partia)))].filter((id) => id !== v.gracz).flatMap((id) => { const x = partia(id); return x && !x.zbiorcza ? [{ id, skrot: x.skrot, nazwa: x.nazwa, kolor: x.kolor }] : []; }), [p, v.partie]);
  const stacja = useMemo(() => [...sl.media].filter((m) => /telewizja/.test(m.typ)).sort((a, b) => b.zasieg - a.zasieg)[v.tydzien % 2] ?? sl.media[0]!, [sl.media, v.tydzien]);
  const wizyta = goscV(v);
  const uGoscia = !!wizyta && gdzieGosc(v)[0] === rodzaj;
  const krajGoscia = wizyta ? dyplomacja?.placowki.find((x) => x.id === wizyta.panstwo)?.nazwa : undefined;
  /** Rozmówca, który już poszedł, i gość, który skończył rozmowy, nie czekają dalej. */
  const czeka = useRef({ zaczepka: false, gosc: false });
  czeka.current = { zaczepka: !!v.zaczepka, gosc: uGoscia };
  const aktywny = (c: Cel): boolean => (c.id === 'zaczepka' ? czeka.current.zaczepka : c.id === 'gosc' ? czeka.current.gosc : true);
  const nazwaStrefy = rodzaj === 'studio' ? stacja.nazwa : rodzaj === 'gmach' ? 'Gmach Sejmu i Senatu' : rodzaj === 'plac' ? 'Plac przed Sejmem' : rodzaj === 'kancelaria' ? 'Kancelaria premiera' : rodzaj === 'sejm' ? 'Sala posiedzeń Sejmu' : rodzaj === 'senat' ? 'Sala posiedzeń Senatu' : rodzaj === 'galeria' ? 'Galeria dla gości' : rodzaj === 'kolumnowa' ? 'Sala Kolumnowa' : rodzaj === 'stolowka' ? 'Stołówka sejmowa' : rodzaj === 'przedsenat' ? 'Hol Senatu' : rodzaj === 'prezydent' ? 'Pałac Prezydencki' : rodzaj === 'centrala' ? `Centrala partii ${moja.nazwa}` : rodzaj === 'europarlament' ? 'Parlament Europejski' : rodzaj === 'radaue' ? 'Sala szczytów Rady Europejskiej' : rodzaj === 'sejmik' ? `Urząd marszałkowski: ${sejmik?.nazwa ?? ''}` : rodzaj === 'ambasada' ? `${placowka?.organizacja ? 'Przedstawicielstwo' : 'Ambasada'} RP: ${placowka?.stolica ?? ''}` : resort?.nazwa ?? komisja?.nazwa ?? '';

  const zapisz = (x: Punkt): void => {
    gdzie!.punkt = x;
    strzalka.current?.setAttribute('transform', `translate(${x.x} ${x.z}) rotate(${180 - (x.kat * 180) / PI})`);
    // Najbliższe miejsce, z lekką przewagą tego, na które gracz patrzy
    let [naj, ocena] = [null as Cel | null, Infinity];
    const pietro = teren.current?.y(x.x, x.z) ?? 0;
    for (const c of cele.current) {
      if (!aktywny(c)) continue;
      // Z galerii nie otwiera się drzwi, które są piętro niżej
      if (teren.current && Math.abs(teren.current.y(c.stan.x, c.stan.z) - pietro) > 1.4) continue;
      const [dx, dz] = [c.x - x.x, c.z - x.z];
      const d = Math.hypot(dx, dz);
      const o = d - (d > 0.01 ? (dx * Math.sin(x.kat) + dz * Math.cos(x.kat)) / d : 0) * 0.6;
      if (d <= c.zasieg && o < ocena) [naj, ocena] = [c, o];
    }
    ustawBliski(naj);
  };
  const zaloz = (sil: Silnik): void => {
    if (!saDane) { sil.stoj(); return; }
    let m: Miejscowka;
    if (['sejm', 'senat', 'galeria', 'komisja'].includes(rodzaj)) {
      const izba = rodzaj === 'komisja' ? null : rodzaj === 'senat' ? 1 : 0;
      ulozSale(sil, v, partia, komisja?.sala ?? p!.izby[izba ?? 0]!.sala, izba, { bez: v.moja.lider.id });
      const w = sil.pokoj!;
      const x = rodzaj === 'galeria' ? w.galeriaSpacer! : w.spacer!;
      if (izba !== null) sil.tablica([['Na sali', String(p!.izby[izba]!.sala.length)], ['Głosowań dziś', String(v.posiedzenie.filter((y) => y.izba === izba && !y.komisja).length)]], p!.izby[izba]!.m);
      m = { ...x, napisy: [], cele: CELE_SAL[rodzaj]!.map((c) => (c.x === 99 ? { ...c, x: x.wejscie.x + 0.6, z: x.wejscie.z - 0.6, stan: { ...x.wejscie, kat: x.wejscie.kat + PI } } : c)) };
    } else {
      const redakcje = [...sl.media].sort((a, b) => b.zasieg - a.zasieg).slice(0, 7).map((y, i) => ({ skrot: skrotRedakcji(y.nazwa), kolor: ['#1f4fa3', '#c4202f', '#0f7a5a', '#d9861a', '#5a2d82', '#1c1f26', '#0c86b0'][i]! }));
      const gosc3d = uGoscia && wizyta ? { panstwo: wizyta.panstwo, kraj: krajGoscia ?? wizyta.panstwo, akcja: 'Przywitaj się i porozmawiaj' } : null;
      const x = sil.pokazStrefe(`${strefa}/${klucz}/${kluby.map((k) => k.id).join()}`, () => (rodzaj === 'plac' ? plac({ protest: v.protesty[0] ?? null, zima: /-(12|01|02)-/.test(v.data) }) : rodzaj === 'studio' ? studio({ nazwa: stacja.nazwa, skrot: skrotRedakcji(stacja.nazwa), kolor: '#1f4fa3' }, (debataWkrotce(v)?.uczestnicy ?? []).map((u) => ({ skrot: partia(u.partia)?.skrot ?? '', kolor: kolor(u.partia) })), wStudiu(v)) : rodzaj === 'kancelaria' ? kancelaria(sl.resorty, gosc3d) : rodzaj === 'europarlament' ? europarlament(330, telebimyUE(unia!)) : rodzaj === 'radaue' ? salaSzczytow(unia!.panstwa.length + 2, telebimySzczytu(unia!)) : rodzaj === 'sejmik' ? urzadMarszalkowski(sejmik!.nazwa.toLocaleUpperCase('pl'), sejmik!.sklad.reduce((a, y) => a + y.ile, 0)) : rodzaj === 'ambasada' ? ambasada(placowka!.stolica, placowka!.organizacja ? 'PRZEDSTAWICIELSTWO RP' : 'AMBASADA RP') : rodzaj === 'kolumnowa' ? salaKolumnowa(redakcje, wystepuje(v, 0)) : rodzaj === 'przedsenat' ? holSenatu(redakcje, wystepuje(v, 1)) : rodzaj === 'prezydent' ? palacPrezydencki(v.panstwo.glowa.tytul.toLocaleUpperCase('pl'), gosc3d) : rodzaj === 'centrala' ? centrala(moja, naKolorze(moja.kolor), redakcje, { jak: v.poWyborach, gosc: gosc3d }) : rodzaj === 'stolowka' ? stolowka() : resort ? ministerstwo(resort.id, resort.nazwa) : gmach({ kluby, moje: { id: moja.id, skrot: moja.skrot, nazwa: moja.nazwa, kolor: moja.kolor }, mojeBiuro: poslowie ? 'Twoje biuro' : 'Pokój gościnny partii', marszalek: 'MARSZAŁEK SEJMU', redakcje, choinka: /-12-|-01-0[1-6]/.test(v.data), zaczepka: v.zaczepka && MIEJSCE_ZACZEPKI[v.zaczepka.rodzaj][0] === 'gmach' ? v.zaczepka.tytul : null })),
        (st) => obsada(st, rodzaj, v, p!, kolor, v.panstwo.ministrowie, resort?.nazwa, { unia, sejmik, ambasador: placowka?.ambasador ?? null, strona, gosc: gosc3d?.kraj ?? null }));
      m = x;
    }
    cele.current = m.cele; teren.current = m.teren; znane[strefa] = m.cele;
    sil.naKrok = (x) => { if (gdzie!.strefa === strefa) zapisz(x); };
    sil.naOszczednie = () => ustawProsto(true);
    ustawMiejsce(m);
    sil.zacznijSpacer(m.teren, gdzie!.punkt ?? m.wejscie);
  };
  const przejdz = useCallback((n: string, punkt: Punkt | null = null, opis?: string): void => {
    ustawPanel(null); ustawPlan(false); ustawWybrana(null); ustawBliski(null);
    const wejdz = (): void => { gdzie = { ...gdzie!, strefa: n, punkt }; ustawMiejsce(null); ustawStrefe(n); ustawPodroz(null); };
    if (opis) { ustawPodroz(opis); setTimeout(wejdz, 1100); } else wejdz();
  }, []);
  const zaDrzwi = (): void => { const [n, id] = rodzaj === 'min' ? ['kancelaria', `ministerstwo/${ktory}`] : ZA_DRZWIAMI[rodzaj] ?? ['gmach', rodzaj]; przejdz(n, znane[n]?.find((c) => c.id === id)?.stan ?? null); };
  const pokaz = (tytul: string, tresc: Panel['tresc']): void => { s?.stoj(); ustawOdp(null); ustawPlan(false); ustawWybrana(null); ustawPanel({ tytul, tresc }); };
  const otworz = useCallback((e: Ekran, start?: string): void => { const E = ekrany[e]; ustawOdp(null); ustawPanel({ tytul: '', tresc: () => <E key={e} {...(start ? { start } : {})} /> }); }, [ekrany]);
  const naObrady = (rola: 'lawa' | 'galeria', izba: 0 | 1): void => { pamiec.rola = rola; pamiec.siedzi = null; pamiec.pelny = true; naSale([], izba); };
  const wejscieNaSale = (izba: 0 | 1): void => {
    if (poslowie) return przejdz(izba ? 'senat' : 'sejm');
    pokaz('Straż Marszałkowska', () => <><p>„Na salę wchodzą tylko posłowie i senatorowie. Dla gości jest galeria, stamtąd wszystko widać, a nikt nie każe głosować.”</p><p className="drobne">Twoja partia nie ma teraz mandatu w Sejmie ani w Senacie.</p><p className="przyciski lewo"><button type="button" className="glowny" onClick={() => przejdz('galeria')}>Idź na galerię</button></p></>);
  };
  const cel1 = (c: Cel): void => {
    if (podroz || !p) return;
    const [co, id] = c.id.split('/') as [string, string | undefined];
    const dzis = (izba: 0 | 1): number => v.posiedzenie.filter((x) => x.izba === izba).length;
    switch (co) {
      case 'sejm': return wejscieNaSale(0);
      case 'senat': return wejscieNaSale(1);
      case 'galeria': case 'kolumnowa': case 'stolowka': case 'przedsenat': return przejdz(co);
      case 'konferencja0': case 'konferencja1': { const izba = co === 'konferencja0' ? 0 : 1; return pokaz(izba ? 'Konferencje w Senacie' : 'Konferencje w Sali Kolumnowej', (q) => <KonferencjaMarszalka p={q} izba={izba} otworz={otworz} />); }
      case 'zaczepka': return v.zaczepka ? pokaz(v.zaczepka.tytul, () => <Zatrzymany />) : undefined;
      case 'gosc': return wizyta ? pokaz(`Gość: ${krajGoscia ?? ''}`, () => <PowitanieGoscia panstwo={wizyta.panstwo} kraj={krajGoscia ?? ''} />) : undefined;
      case 'protest': { const x = v.protesty[0]; return pokaz(x ? `Protest: ${x.kto}` : 'Protest', () => <><Zatrzymany rodzaj="protest" />{x && <p className="drobne">{x.powod}</p>}<p className="przyciski lewo"><button type="button" onClick={() => otworz('organizacje')}>Kto protestuje i czego chce</button><button type="button" onClick={() => otworz('parlament', 'obrady')}>Ustawy w toku</button></p></>); }
      case 'wywiad': return pokaz(c.nazwa, () => <><p>„Trzy, dwa…” Czerwona lampka zapala się nad obiektywem.</p>{v.wiadomosci.length > 0 && <><h3>O to dziś zapytają</h3><ul className="punkty">{v.wiadomosci.slice(0, 3).map((x, i) => <li key={i}>{x.tekst}</li>)}</ul></>}<Karty id={['wywiad', 'spot']} /></>);
      case 'debata': return pokaz('Debaty', () => <Debaty />);
      case 'rezyserka': return otworz('media', 'serwisy');
      case 'garderoba': return pokaz(c.nazwa, () => <><p>Puder, światło, trzy głębokie oddechy. Tu można jeszcze poćwiczyć.</p><Karty id={['szkolenie_mediow', 'szkolenie']} /></>);
      case 'biblioteka': return pokaz(c.nazwa, (q) => <Biblioteka p={q} otworz={otworz} />);
      case 'audiencja': return pokaz(`Audiencja: ${v.panstwo.glowa.nazwa}`, () => <Audiencja />);
      case 'kancelariaGlowy': return otworz('rzad', 'dyplomacja');
      case 'zarzad': return otworz('narada');
      case 'sztab': return otworz('dzialania');
      case 'teren': return otworz('mapa');
      case 'prasa': return otworz('media');
      case 'stolik': { const l = stoliki[c.id] ?? []; return pokaz(c.nazwa, () => <PrzyStole ludzie={l} />); }
      case 'narada': return otworz('narada');
      case 'wysluchanie': return otworz('organizacje');
      case 'wyjscie': return przejdz('plac');
      case 'gmach': return przejdz('gmach');
      case 'drzwi': return zaDrzwi();
      case 'komisje': return pokaz('Sale komisji', () => <ul className="wybor-miejsc">{komisje.map((k) => <li key={k.id}><button type="button" onClick={() => przejdz(`komisja/${k.id}`)}><b>{k.nazwa}</b><small>{p.izby[0]!.komisje.includes(k) ? 'Sejm' : 'Senat'}{k.partia ? `, przewodniczy ${partia(k.partia)?.skrot}` : ''}</small></button></li>)}</ul>);
      case 'auto': case 'wyjazd': {
        const inne = ([['prezydent', 'Pałac Prezydencki', v.panstwo.glowa.nazwa, 'Jedziemy Krakowskim Przedmieściem…'], ['kancelaria', 'Kancelaria premiera', `${v.panstwo.szef?.nazwa ?? 'bez szefa rządu'}, posiedzenia rządu i ministerstwa`, 'Jedziemy Alejami Ujazdowskimi…'], ['centrala', 'Centrala partii', 'sztab, zarząd i biuro prasowe', 'Wracamy do swoich…'], ['studio', 'Studio telewizyjne', 'wywiady, debaty i reżyserka', 'Jedziemy do telewizji…'], ['europarlament', 'Parlament Europejski', 'nasza delegacja, Komisja i szczyty', 'Lecimy do Strasburga…']] as const).filter(([x]) => x !== rodzaj);
        const sejmiki = (): void => pokaz('Do którego województwa?', () => <WyborSejmiku jedz={(x, n) => przejdz(`sejmik/${x}`, null, `Jedziemy: ${n}…`)} />);
        const ambasady = (): void => pokaz('Do której ambasady?', () => <WyborAmbasady jedz={(x, n) => przejdz(`ambasada/${x}`, null, `Lecimy: ${n}…`)} />);
        return pokaz(co === 'auto' ? 'Dokąd jedziemy?' : 'Wychodzisz. Dokąd dalej?', () => <ul className="wybor-miejsc">{co === 'wyjazd' && <li><button type="button" onClick={() => przejdz('plac', { x: 3, z: 15.6, kat: PI }, 'Wracamy na Wiejską…')}><b>Plac przed Sejmem</b><small>Sejm i Senat</small></button></li>}
          {inne.map(([x, nazwa, opis, droga]) => <li key={x}><button type="button" onClick={() => przejdz(x, null, droga)}><b>{nazwa}</b><small>{opis}</small></button></li>)}
          <li><button type="button" onClick={sejmiki}><b>Urząd marszałkowski</b><small>sejmik wybranego województwa</small></button></li><li><button type="button" onClick={ambasady}><b>Ambasada</b><small>program wizyty i stosunki z państwem</small></button></li></ul>);
      }
      case 'biurko': return pokaz(c.nazwa, () => <Biurko otworz={otworz} />);
      case 'marszalek0': case 'marszalek1': { const izba = co === 'marszalek0' ? 0 : 1; return pokaz(c.nazwa, (q) => <Marszalek p={q} izba={izba} otworz={otworz} naSale={() => { ustawPanel(null); wejscieNaSale(izba); }} />); }
      case 'klub': return pokaz(c.nazwa, (q) => <Klub p={q} id={id!} otworz={otworz} />);
      case 'dziennikarze': return pokaz(c.nazwa, () => <Dziennikarze otworz={otworz} />);
      case 'konferencja': return pokaz(c.nazwa, () => <Konferencja />);
      case 'relacja': return pokaz(c.nazwa, () => <Relacja />);
      case 'bufet': return pokaz(c.nazwa, (q) => <Bufet p={q} otworz={otworz} />);
      case 'premier': return otworz('rzad', 'koalicja');
      case 'rada': return pokaz('Posiedzenie rządu', (q) => <><Zatrzymany rodzaj="rada" /><PosiedzenieRzadu p={q} otworz={otworz} /></>);
      case 'ministerstwo': return przejdz(`min/${id}`);
      case 'podpisy': return pokaz(c.nazwa, (q) => <PodpisaneUstawy p={q} otworz={otworz} />);
      case 'delegacja': return otworz('unia', 'delegacja');
      case 'aktyUE': case 'rozmowyUE': return otworz('unia', 'akty');
      case 'grupyUE': return otworz('unia', 'parlament');
      case 'komisjaUE': return otworz('unia', 'przeglad');
      case 'szczyt': return v.sprawy.some(toSzczyt) ? pokaz('Szczyt Rady Europejskiej', () => <RozmowaSprawa pasuje={toSzczyt} koniec={<><p>Tłumacze zdejmują słuchawki, a przywódcy zbierają teczki. Obrady zakończone.</p><p className="przyciski lewo"><button type="button" onClick={() => otworz('unia', 'panstwa')}>Stosunki z państwami</button></p></>} />) : otworz('unia', 'panstwa');
      case 'szczyty': return przejdz('radaue');
      case 'sejmik': case 'marszalekWoj': return pokaz(c.nazwa, () => <Sejmik id={ktory!} czesc={co === 'sejmik' ? 'rada' : 'urzad'} otworz={otworz} />);
      case 'budowy': return otworz('samorzad', 'budowy');
      case 'program': return pokaz('Program wizyty', () => <SalaRozmow kraj={ktory!} />);
      case 'ambasador': return pokaz(nazwaStrefy, () => <GabinetAmbasadora kraj={ktory!} />);
      case 'minister': return pokaz(resort!.nazwa, () => <Minister resort={resort!.id} otworz={otworz} />);
      case 'sekretariat': return pokaz(`Sekretariat: ${resort!.nazwa}`, () => <Sekretariat resort={resort!.id} />);
      case 'mownica': return pokaz('Mównica', () => <Mownica />);
      case 'stol': return pokaz(komisja!.nazwa, (q) => <Komisja p={q} id={komisja!.id} otworz={otworz} />);
      case 'lawa': case 'obserwuj': {
        const izba = rodzaj === 'senat' ? 1 : 0;
        if (dzis(izba)) return naObrady(co === 'lawa' ? 'lawa' : 'galeria', izba);
        const druga = dzis(izba ? 0 : 1);
        return pokaz('Dziś bez głosowań', () => <p>{izba ? 'Senat' : 'Sejm'} nad niczym teraz nie głosuje. {druga ? `Głosowania ma dziś ${izba ? 'Sejm' : 'Senat'}.` : 'Projekty dojrzewają w komisjach, a posłowie w bufecie.'}</p>);
      }
    }
  };
  const dzialaj = (): void => { if (bliski && aktywny(bliski)) { zagraj('papier'); cel1(bliski); } };
  const skok = (c: Cel): void => {
    if (!miejsce || !s) return;
    ustawPlan(false); ustawRuszyl(true);
    s.zacznijSpacer(miejsce.teren, DRZWI.test(c.id) ? { ...c.stan, kat: c.stan.kat + PI } : c.stan);
  };

  // Klawisze: chodzenie trafia do silnika, a działanie i plan do Reacta
  const akcje = useRef({ dzialaj, plan: (): void => undefined });
  akcje.current = { dzialaj, plan: () => { s?.stoj(); ustawPlan((x) => !x); } };
  useEffect(() => {
    if (!s) return;
    const CHOD = /^(Key[WASDQ]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/;
    const f = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input, select, textarea')) return;
      if (CHOD.test(e.code)) { s.klawisz(e.code, true); if (!e.code.startsWith('Shift')) { e.preventDefault(); ustawRuszyl(true); } } else if (e.repeat) return;
      else if (e.code === 'KeyE') { e.preventDefault(); akcje.current.dzialaj(); } else if (e.code === 'KeyM') { e.preventDefault(); akcje.current.plan(); }
    };
    const g = (e: KeyboardEvent): void => s.klawisz(e.code, false);
    const stoj = (): void => s.stoj();
    window.addEventListener('keydown', f); window.addEventListener('keyup', g); window.addEventListener('blur', stoj);
    return () => { window.removeEventListener('keydown', f); window.removeEventListener('keyup', g); window.removeEventListener('blur', stoj); };
  }, [s]);
  // Podpowiedź znika sama, także gdy gracz tylko się rozgląda
  useEffect(() => { const t = setTimeout(() => ustawRuszyl(true), 12_000); return () => clearTimeout(t); }, []);
  const wyjdz = useCallback((): void => { if (plan) ustawPlan(false); else zamknij(); }, [plan, zamknij]);
  // Odpowiedź na polecenie widać w otwartym oknie, bo zwykły komunikat zostałby pod nim
  const kontekst = useMemo<Kontekst>(() => ({ ...gra, idz: (e) => (e === 'pulpit' ? ustawPanel(null) : otworz(e)), rob: (async (m, ...d) => { const o = await gra.rob(m, ...d); ustawOdp(o.ok && (m === 'decyzja' || m === 'sprawa') ? null : o); return o; }) as Kontekst['rob'] }), [gra, otworz]);

  if (!s) return <main className="wieczor"><p>To urządzenie nie wyświetla grafiki 3D. Wszystko, co można załatwić w Sejmie, jest też w zwykłym menu.</p><button type="button" className="glowny" onClick={zamknij}>Wróć do biura</button></main>;
  if (!p) return <main className="swiat-czeka" aria-busy>Otwieramy drzwi…</main>;
  const w = wybrana === null ? undefined : s.figura(wybrana);
  const zdanie = (f: Figura): string => {
    if (f.partia === 'gosc' || !partia(f.partia)) return '';
    const x = sprawyKlubu(p, f.partia)[0];
    if (!x) return '„Na razie spokój. Proszę się tym nie martwić, to nie potrwa długo.”';
    if (f.partia === v.gracz) return `„Czekamy, co zrobimy z projektem «${x.d.nazwa}».”`;
    return x.x.niepewny && !x.x.umowa ? `„«${x.d.nazwa}»? U nas w klubie jeszcze się o to kłócą.”` : `„W sprawie «${x.d.nazwa}» nasz klub ${x.x.glos === 'za' ? 'będzie za' : x.x.glos === 'przeciw' ? 'będzie przeciw' : GLOS[x.x.glos]}.”`;
  };
  return <main className="swiat"><Okno3D gotowe={zaloz} zmiana={[strefa, saDane, prosto, klucz, kluby.length]} opis={`${nazwaStrefy}, spacer z pierwszej osoby. Klawisze W, A, S, D poruszają, strzałki w bok obracają, E wykonuje działanie, M otwiera plan z listą miejsc.`} pelny bezPelnego ustawPelny={wyjdz} naWybor={(id) => ustawWybrana(id)}
    dymek={(id) => { const f = s.figura(id); return f && <>{f.nazwa && <b>{f.nazwa}</b>}<span>{partia(f.partia) && <><Kropka kolor={f.kolor} />{partia(f.partia)!.skrot}{f.rola && ', '}</>}{f.rola}</span></>; }}
    sterowanie={<div className="miejsca-kamery"><button type="button" onClick={wyjdz}>← Wróć do biura</button><button type="button" aria-pressed={plan} onClick={() => akcje.current.plan()}>Plan i miejsca <kbd>M</kbd></button></div>}>
    <h1 className="nazwa-strefy" key={strefa}>{nazwaStrefy}</h1>
    {!ruszyl && !panel && <p className="podpowiedz-ruchu"><span className="mysz"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> chodzenie, <kbd>Shift</kbd> szybciej, przeciągnij obraz, żeby się rozejrzeć</span><span className="palce">Drążek: chodzenie. Przeciągnij obraz, żeby się rozejrzeć.</span></p>}
    {bliski && aktywny(bliski) && !panel && !plan && !podroz && <button type="button" className="glowny akcja-swiata" onClick={dzialaj}><small>{bliski.nazwa}</small>{bliski.akcja} <kbd>E</kbd></button>}
    {w && !panel && <div className="wybrana-osoba" style={{ borderColor: w.kolor }}><button type="button" className="cichy" aria-label="Zamknij" onClick={() => ustawWybrana(null)}>✕</button><b>{w.nazwa || w.rola}</b><span>{partia(w.partia) && <><Kropka kolor={w.kolor} />{partia(w.partia)!.skrot}</>}{w.nazwa && w.rola && `, ${w.rola}`}</span>{zdanie(w) && <em>{zdanie(w)}</em>}
      <div className="wiersz">{partia(w.partia) && <button type="button" onClick={() => osoba(w.id)}>Życiorys</button>}{rodzaj === 'stolowka' && w.partia !== 'gosc' && <button type="button" onClick={() => pokaz('Rozmowa przy obiedzie', () => <PrzyStole ludzie={[w]} />)}>Zagadaj</button>}{kluby.some((k) => k.id === w.partia) && <button type="button" style={{ background: w.kolor, color: naKolorze(w.kolor) }} onClick={() => pokaz(partia(w.partia)!.nazwa, (q) => <Klub p={q} id={w.partia} otworz={otworz} />)}>Porozmawiaj o głosowaniach</button>}</div></div>}
    {plan && miejsce && <section className="plan-swiata" aria-label="Plan i lista miejsc"><header><h2>{nazwaStrefy}</h2><button type="button" className="cichy" aria-label="Zamknij plan" onClick={() => ustawPlan(false)}>✕</button></header>
      {miejsce.napisy.length > 0 && <Plan m={miejsce} idzDo={skok} strzalka={(e) => { strzalka.current = e; if (e && gdzie?.punkt) e.setAttribute('transform', `translate(${gdzie.punkt.x} ${gdzie.punkt.z}) rotate(${180 - (gdzie.punkt.kat * 180) / PI})`); }} />}
      <p className="drobne">Wybierz miejsce, a staniesz przy nim od razu.</p><div className="lista-miejsc">{miejsce.cele.filter(aktywny).map((c) => <button key={c.nazwa} type="button" onClick={() => skok(c)}>{c.nazwa}</button>)}</div></section>}
    {!panel && !plan && <Drazek s={s} rusza={() => ustawRuszyl(true)} />}
    {podroz && <div className="podroz" role="status">{podroz}</div>}
  </Okno3D>
    {panel && <Gra.Provider value={kontekst}><Okno tytul={panel.tytul} szerokie zamknij={() => { ustawPanel(null); ustawOdp(null); s.plotno.focus(); }}><div className="pokoj-tresc">{odp && <div className={`komunikat ${odp.ok ? '' : 'zly'}`} role="status"><div><p>{odp.tekst}</p>{odp.powody && <ul>{odp.powody.map((x) => <li key={x.tekst}>{x.za ? '＋' : '−'} {x.tekst}</li>)}</ul>}</div></div>}{panel.tresc(p)}</div></Okno></Gra.Provider>}
  </main>;
}
