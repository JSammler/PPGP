/** Działania partii. Gracz i komputer korzystają z tych samych funkcji, kosztów i ograniczeń. */
import { wplywEkspertow } from './frakcje.ts';
import { normalna, strumien } from '../losowosc.ts';
import { regula } from '../reguly.ts';
import { stosunekRedakcji } from './media.ts';
import { pchnij } from './rozped.ts';
import { dodajWplyw, faza, zastosuj, zmienOcene } from './skutki.ts';
import { badanieWewnetrzne, srednia } from './sondazeGry.ts';
import { CECHY, mld, ogranicz, partia, wielkoscStruktur, zapisz, znajdz, type Cecha, type Partia, type StanGry, type Swiat } from './stan.ts';
import type { Akcja } from './tresc.ts';
import { wplywZarzadu } from './zarzad.ts';

export type Odpowiedz = { ok: true; opis: string } | { ok: false; powod: string };
/** Wydatki liczone do limitu komitetu, gdy trwa kampania. */
const KAMPANIJNE = new Set(['objazd', 'konwencja', 'spot', 'internet', 'plakaty', 'atak', 'mobilizacja', 'temat']);

export const liczbaRegulyPartii = (w: Swiat, s: StanGry, id: string): number => regula(w.t.regulyPartii, id, s.data).wartosc as number;

/** Ustawowy limit wydatków komitetu, przy założeniu list i kandydatów w całym kraju. */
export function limitWydatkow(w: Swiat, s: StanGry): number {
  const uprawnieni = s.ludnosc.uprawnieni.reduce((a, b) => a + b, 0);
  return uprawnieni * (liczbaRegulyPartii(w, s, 'kampania.limitListyNaWyborce') + liczbaRegulyPartii(w, s, 'kampania.limitOkregiNaWyborce'));
}

/** Mała partia robi mniejszą kampanię: mniej spotów, mniejsza sala, kilka powiatów zamiast całego kraju. Pełną cenę płaci partia od 15% wzwyż. */
const skalaKosztow = (w: Swiat, s: StanGry, p: Partia): number => 0.2 + 0.8 * Math.min(1, (srednia(w, s)[p.id] ?? 0) / 0.15);
export const kosztAkcji = (w: Swiat, s: StanGry, p: Partia, a: Akcja): number => Math.ceil((a.koszt * skalaKosztow(w, s, p)) / 1000) * 1000;

/** null = można; tekst = dlaczego nie. */
export function przeszkoda(w: Swiat, s: StanGry, p: Partia, a: Akcja): string | null {
  if (faza(s) === 'po') return 'Trwa noc wyborcza.';
  if (p.dni < a.dni) return `Lider ma już tylko ${Math.max(0, p.dni)} dni w tej turze.`;
  if (p.sztab < a.sztab) return 'Sztab nie ma już wolnych rąk w tej turze.';
  const koszt = kosztAkcji(w, s, p, a);
  if (koszt > 0 && p.kasa < koszt) return 'Za mało pieniędzy.';
  const ostatnio = p.ostatnio[a.id];
  if (a.odstep && ostatnio !== undefined && s.tydzien - ostatnio < a.odstep) return `Można powtórzyć za ${a.odstep - (s.tydzien - ostatnio)} tyg.`;
  if (faza(s) === 'kampania' && KAMPANIJNE.has(a.id) && p.wydatkiKampanii + koszt > limitWydatkow(w, s)) return 'Przekroczysz ustawowy limit wydatków na kampanię.';
  if (a.id === 'podpisy' && p.zarejestrowana && faza(s) !== 'kampania') return 'Podpisy pod listami wolno zbierać dopiero po zarządzeniu wyborów.';
  if (a.id === 'podpisy' && !p.zarejestrowana && p.wniosek !== null) return 'Wniosek o rejestrację jest już w sądzie.';
  return null;
}

/** Zebrane podpisy z jednego działania sztabu. */
export const podpisyZAkcji = (w: Swiat, p: Partia): number => w.t.parametry.podpisyAkcja + w.t.parametry.podpisyStruktury * wielkoscStruktur(p);

/** Ile podpisów potrzebuje lista w jednym okręgu. */
export const progPodpisow = (w: Swiat, s: StanGry): number => w.ordynacjaList(s).podpisy.liczba;

export function dodajPodpisy(w: Swiat, s: StanGry, p: Partia, ile: number): void {
  // Najpierw tam, gdzie są ludzie: proporcjonalnie do wielkości okręgu i struktur, z pominięciem okręgów, które mają już zapas
  const cel = progPodpisow(w, s) * 1.12;
  const wagi = [...w.okregi(s)].map(([o, mandaty]) => {
    const woj = w.t.model.jednostki.find((j) => j.okreg === o && j.woj)!.woj;
    return [o, (p.podpisy[o] ?? 0) >= cel ? 0 : mandaty * (8 + p.struktury[woj]!)] as const;
  });
  const razem = wagi.reduce((a, [, x]) => a + x, 0);
  if (razem) for (const [o, x] of wagi) p.podpisy[o] = (p.podpisy[o] ?? 0) + Math.round((ile * x) / razem);
}

/** Ile zostaje ze skuteczności, gdy tę samą prośbę słyszą ci sami ludzie. */
export const swiezosc = (w: Swiat, p: Partia, id: string): number => 1 / (1 + w.t.parametry.znuzenie * (p.wysilek?.[id] ?? 0));
export function wykonaj(w: Swiat, s: StanGry, id: string, akcjaId: string, cel?: string): Odpowiedz {
  const p = partia(s, id);
  const a = znajdz(w.t.akcje, akcjaId, 'akcja');
  const nie = przeszkoda(w, s, p, a);
  if (nie) return { ok: false, powod: nie };
  if (a.cel && !cel) return { ok: false, powod: 'Wybierz, czego dotyczy działanie.' };
  const koszt = kosztAkcji(w, s, p, a);
  const los = strumien(s.ziarno, `akcja/${s.tydzien}/${s.dzien}/${id}/${akcjaId}/${cel ?? ''}/${p.dni}/${p.sztab}`);
  const cecha = a.cecha ? p.lider.cechy[a.cecha as Cecha] : 50;
  // Działania bez lidera prowadzi sztab, a obietnice i tematy przygotowuje rada programowa
  const zarzad = a.id === 'obietnica' || a.id === 'temat' ? wplywZarzadu(s, p, 'program') * wplywEkspertow(p) : a.dni === 0 ? wplywZarzadu(s, p, 'sztab') : 1;
  const jakosc = Math.max(0.3, (0.6 + cecha / 125) * zarzad * (1 + 0.2 * normalna(los)));
  const terenWoj = (woj: string): number => 0.5 + p.struktury[woj]! / 100;
  const nazwaWoj = (woj: string): string => znajdz(w.t.swiat.wojewodztwa, woj, 'województwo').nazwa;
  const poznaj = (x: number): void => { p.znajomosc = ogranicz(p.znajomosc + x * (1 - p.znajomosc / 100), 0, 100); };
  const kampania = (sila: number, o: { jednostki?: readonly string[]; wiek?: readonly number[]; kto?: string } = {}): void =>
    dodajWplyw(w, s, { przyczyna: 'kampania', opis: a.nazwa, partia: o.kto ?? id, sila, ...(o.jednostki ? { jednostki: o.jednostki } : {}) }, o.wiek);
  const wSkaliKraju = (x: string): string => (jakosc > 1.15 ? `${x} Wyszło lepiej niż zwykle.` : jakosc < 0.8 ? `${x} Efekt jest słabszy, niż liczył sztab.` : x);
  let opis = '';

  switch (a.id) {
    case 'objazd': case 'plakaty': {
      const j = w.jednostkiWoj.get(cel!);
      if (!j) return { ok: false, powod: 'Nie ma takiego województwa.' };
      kampania(a.efekt * jakosc * terenWoj(cel!), { jednostki: j.map((d) => w.t.model.jednostki[d]!.id) });
      poznaj((a.id === 'objazd' ? 12 : 5) * jakosc * (j.reduce((q, d) => q + s.ludnosc.uprawnieni[d]!, 0) / s.ludnosc.uprawnieni.reduce((q, x) => q + x, 0)));
      if (a.id === 'objazd') p.struktury[cel!] = ogranicz(p.struktury[cel!]! + 0.8, 0, 100);
      s.rozglos[id] = (s.rozglos[id] ?? 0) + 0.2;
      opis = wSkaliKraju(`${a.nazwa}: woj. ${nazwaWoj(cel!)}.`);
      break;
    }
    case 'konwencja': case 'spot': case 'internet':
      kampania(a.efekt * jakosc, a.wiek ? { wiek: a.wiek } : {});
      poznaj({ konwencja: 3, spot: 3, internet: 1.5 }[a.id] * jakosc);
      if (a.id === 'konwencja') { dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: a.nazwa, partia: id, sila: 0.03 }); pchnij(s, id, 7 * jakosc, a.nazwa); s.rozglos[id] = (s.rozglos[id] ?? 0) + 1.2 * jakosc; }
      opis = wSkaliKraju(`${a.nazwa} za nami.`);
      break;
    case 'wywiad': {
      const m = znajdz(w.t.media, cel!, 'medium');
      const szansa = ogranicz(0.62 + (cecha - 50) / 130 - (m.ostrosc - 0.5) * 0.4 + stosunekRedakcji(s, m.id, id) / 350, 0.15, 0.95);
      const dobrze = los.ulamek() < szansa;
      // Trzeci wywiad w tym samym tygodniu to już powtórka: mało kto słucha jeszcze raz tego samego
      const ktory = Math.floor(p.ostatnio['wywiadyTygodnia'] ?? -1) === s.tydzien ? Math.round(10 * ((p.ostatnio['wywiadyTygodnia'] ?? 0) % 1)) : 0;
      p.ostatnio['wywiadyTygodnia'] = s.tydzien + Math.min(9, ktory + 1) / 10;
      const swieze = dobrze ? 0.6 ** ktory : 1;
      kampania(a.efekt * (dobrze ? jakosc : -0.7) * (0.5 + 2 * m.zasieg) * swieze, { wiek: m.wiek });
      poznaj(3 * m.zasieg);
      zmienOcene(s, id, 'lider', dobrze ? 0.6 : -1);
      s.rozglos[id] = (s.rozglos[id] ?? 0) + (dobrze ? 0.8 * swieze : -1);
      pchnij(s, id, dobrze ? (2 + 5 * m.zasieg) * swieze : -3, `Wywiad: ${m.nazwa}`);
      opis = dobrze ? `${m.nazwa}: rozmowa wypadła dobrze.` : `${m.nazwa}: jedno pytanie wytrąciło lidera z równowagi i o nim się mówi.`;
      break;
    }
    case 'atak': {
      const r = s.partie.find((x) => x.id === cel);
      if (!r || r.id === id || r.wycofana !== undefined) return { ok: false, powod: 'Wybierz inną partię.' };
      const obrona = r.lider.cechy.odpornosc / 100;
      kampania(-a.efekt * jakosc * (1.3 - obrona) * 1.2, { kto: r.id });
      kampania(-a.efekt * 0.35);
      s.spoleczenstwo.polaryzacja = ogranicz(s.spoleczenstwo.polaryzacja + 0.12, 0, 100);
      s.spoleczenstwo.antysystem = ogranicz(s.spoleczenstwo.antysystem + 0.06, 0, 100);
      r.relacje[id] = ogranicz((r.relacje[id] ?? 0) - 12, -100, 100);
      opis = `Kampania przeciw ${r.skrot} ruszyła. Część wyborców nie lubi takiego tonu, a ${r.skrot} to zapamięta.`;
      break;
    }
    case 'mobilizacja':
      dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: a.nazwa, partia: id, sila: a.efekt * jakosc * (0.5 + wielkoscStruktur(p) / 100) });
      opis = wSkaliKraju('Wolontariusze dzwonią i pukają do drzwi.');
      break;
    case 'struktury':
      if (p.struktury[cel!] === undefined) return { ok: false, powod: 'Nie ma takiego województwa.' };
      p.struktury[cel!] = ogranicz(p.struktury[cel!]! + a.efekt * jakosc * 1.15 * (1.02 - p.struktury[cel!]! / 100), 0, 100);
      p.czlonkowie += Math.round(40 * jakosc);
      opis = `Nowe koła i biura: woj. ${nazwaWoj(cel!)}.`;
      break;
    case 'werbunek': {
      const nowi = Math.round(((p.nowa ? 70 : 30) + 0.35 * Math.sqrt(p.czlonkowie) + 4 * (srednia(w, s)[id] ?? 0) * 100) * jakosc * swiezosc(w, p, a.id));
      p.czlonkowie += nowi;
      opis = `Do partii przystąpiło ${nowi} osób.${swiezosc(w, p, a.id) < 0.5 ? ' Chętni już się zapisali, warto poczekać.' : ''}`;
      break;
    }
    case 'darowizny': {
      const zl = Math.round((w.t.parametry.darowiznyAkcja * jakosc * swiezosc(w, p, a.id) * Math.sqrt(0.4 + (srednia(w, s)[id] ?? 0) * 12)) / 1000) * 1000;
      p.kasa += zl;
      opis = `Zebrano ${zl.toLocaleString('pl-PL')} zł od obywateli.${swiezosc(w, p, a.id) < 0.5 ? ' Darczyńcy są zmęczeni prośbami.' : ''}`;
      break;
    }
    case 'temat': {
      const x = s.spoleczenstwo.problemy[cel!];
      if (!x) return { ok: false, powod: 'Nie ma takiego problemu.' };
      x.uwaga = ogranicz(x.uwaga + a.efekt * jakosc, 0, 100);
      s.rozglos[id] = (s.rozglos[id] ?? 0) + 0.5;
      opis = `Media częściej mówią o temacie: ${znajdz(w.t.problemy, cel!, 'problem').nazwa}.`;
      break;
    }
    case 'korekta': {
      const o = w.t.model.osie.indexOf(cel!.slice(0, -1));
      if (o < 0) return { ok: false, powod: 'Nie ma takiej osi.' };
      const poz = [...s.nastroje.pozycje[id]!];
      const nowa = ogranicz(poz[o]! + (cel!.endsWith('+') ? a.efekt : -a.efekt), 1, 7);
      if (nowa === poz[o]) return { ok: false, powod: 'Stanowisko jest już na skraju skali.' };
      poz[o] = nowa;
      s.nastroje = { ...s.nastroje, pozycje: { ...s.nastroje.pozycje, [id]: poz } };
      const twarda = w.linia(p.linia).stanowcze.includes(w.t.model.osie[o]!);
      zmienOcene(s, id, 'wiarygodnosc', twarda ? -4 : -1.5);
      if (twarda) dodajWplyw(w, s, { przyczyna: 'mobilizacja', opis: 'Rozczarowanie zmianą programu', partia: id, sila: -0.05 });
      opis = twarda ? 'Zmiana dotyczy sprawy najważniejszej dla partii. Działacze są wzburzeni.' : 'Nowe stanowisko przyjęte przez zarząd.';
      zapisz(s, 'partie', `${p.nazwa} zmienia stanowisko programowe.`, id);
      break;
    }
    case 'badanie':
      if (cel !== 'kraj' && !w.jednostkiWoj.has(cel!)) return { ok: false, powod: 'Nie ma takiego obszaru.' };
      s.wewnetrzne = [...s.wewnetrzne, badanieWewnetrzne(w, s, id, cel === 'kraj' ? undefined : cel)];
      opis = 'Wyniki są w zakładce Sondaże.';
      break;
    case 'podpisy': {
      const ile = Math.round(podpisyZAkcji(w, p) * w.t.parametry.podpisyWazne * jakosc);
      if (p.zarejestrowana) dodajPodpisy(w, s, p, ile);
      else p.podpisyPartii += ile;
      opis = `Zebrano ${ile.toLocaleString('pl-PL')} ważnych podpisów.`;
      break;
    }
    case 'szkolenie':
      if (!(CECHY as readonly string[]).includes(cel!)) return { ok: false, powod: 'Nie ma takiej cechy.' };
      p.lider.cechy[cel as Cecha] = ogranicz(Math.round(p.lider.cechy[cel as Cecha] + a.efekt * (1.4 - p.lider.cechy[cel as Cecha] / 100) + 0.3), 0, 100);
      opis = 'Trening zakończony.';
      break;
    case 'obietnica': {
      const pr = w.t.programy.find((x) => x.id === cel && !x.ue);
      if (!pr) return { ok: false, powod: 'Nie ma takiego programu.' };
      if (p.obietnice.some((o) => o.program === cel)) return { ok: false, powod: 'To już jest w Twoim programie.' };
      p.obietnice.push({ program: pr.id, tydzien: s.tydzien });
      const uwaga = s.spoleczenstwo.problemy[pr.problem]!.uwaga / 30;
      kampania(a.efekt * jakosc * Math.min(1.8, uwaga));
      const koszt = kosztObietnic(w, p);
      const zaDuzo = koszt - w.t.parametry.budzetNaProgramy;
      if (zaDuzo > 0) zmienOcene(s, id, 'wiarygodnosc', -Math.min(6, 1 + zaDuzo / 8));
      opis = zaDuzo > 0 ? `Obietnica złożona. Ekonomiści liczą: razem już ${mld(koszt)} mld zł rocznie. Wiarygodność spada.` : `Obietnica złożona. Koszt programu: ${mld(koszt)} mld zł rocznie.`;
      zapisz(s, 'partie', `${p.nazwa} obiecuje: ${pr.nazwa}.`, id);
      break;
    }
    default: {
      if (!a.wyniki) throw new Error(`Działanie bez obsługi: ${a.id}`);
      const wynik = los.ulamek() < ogranicz(a.wyniki.szansa + 0.35 * (jakosc - 1), 0.1, 0.96) ? a.wyniki.udany : a.wyniki.nieudany;
      zastosuj(w, s, wynik.skutki, id, a.nazwa);
      opis = wynik.opis;
    }
  }
  p.kasa -= koszt;
  p.dni -= a.dni;
  p.sztab -= a.sztab;
  p.ostatnio[a.id] = s.tydzien;
  if (a.id === 'werbunek' || a.id === 'darowizny') (p.wysilek ??= {})[a.id] = (p.wysilek[a.id] ?? 0) + 1;
  if (faza(s) === 'kampania' && KAMPANIJNE.has(a.id)) p.wydatkiKampanii += koszt;
  return { ok: true, opis };
}
export const kosztObietnic = (w: Swiat, p: Partia): number => p.obietnice.reduce((q, o) => q + w.program(o.program).kosztMld, 0);

/** Kredyt w banku pod zastaw przyszłej subwencji. */
export function wezKredyt(w: Swiat, s: StanGry, id: string, zl: number): Odpowiedz {
  const p = partia(s, id);
  const max = maksKredyt(w, s, p);
  if (!(zl > 0) || zl > max) return { ok: false, powod: max > 0 ? `Bank pożyczy najwyżej ${Math.round(max).toLocaleString('pl-PL')} zł.` : 'Bank odmawia: partia nie ma pewnych dochodów.' };
  p.kasa += zl;
  p.kredyt += zl;
  return { ok: true, opis: 'Kredyt wypłacony. Odsetki to 9% rocznie.' };
}
export function maksKredyt(w: Swiat, s: StanGry, p: Partia): number {
  const poparcie = srednia(w, s)[p.id] ?? 0;
  return Math.max(0, p.subwencja * 0.8 + (poparcie > 0.04 ? poparcie * 40_000_000 : 0) - p.kredyt);
}
