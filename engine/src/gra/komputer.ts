/** Partie prowadzone przez komputer. Znają tylko sondaże, własną kasę i jawne informacje, tak jak gracz. */
import { zakazaneUmowa } from './koalicja.ts';
import { strumien } from '../losowosc.ts';
import { kosztAkcji, progPodpisow, przeszkoda, swiezosc, wykonaj } from './akcje.ts';
import { szukajPartnerow } from './listy.ts';
import { powolajSledcza } from './kadencja.ts';
import { grafikPartii, mnoznikGrafiku } from './grafik.ts';
import { mandaty } from './osoby.ts';
import { dniDoWyborow, faza, najblizszyRywal } from './skutki.ts';
import { CECHY, grajace, partia, wielkoscStruktur, zapisz, znajdz, type Partia, type StanGry, type Swiat, type WpisRaportu } from './stan.ts';
import type { Akcja } from './tresc.ts';
import { kosztProgramow, nieufnoscMinistra, postulatyPartii, programyRzadu, uruchomProgram } from './rzad.ts';
import { omylnosc } from './wydarzenia.ts';
import { budzetProgramow, obowiazuje, ocenaDruku, przeszkodaProjektu, SKALA_KOMPROMISU, szefRzadu, wniesProjekt } from './ustawy.ts';

/** Skłonności stylu: mnożniki zainteresowania działaniem. */
const STYLE: Record<string, Record<string, number>> = {
  wyrachowany: { spot: 1.3, temat: 1.2, obietnica: 1.2, atak: 0.7 },
  ofensywny: { atak: 1.8, objazd: 1.2, wywiad: 1.1 },
  internetowy: { internet: 2.2, wywiad: 1.2, spot: 0.5 },
  terenowy: { objazd: 1.8, struktury: 1.5, plakaty: 1.3, atak: 0.4 },
  radykalny: { internet: 1.6, atak: 1.5, objazd: 1.2 },
};

/** Plan zmienia skłonności: mnożnik 0 wyłącza działanie, brak wpisu zostawia zwykłą chęć. */
interface Zlecenie { mnozniki: Readonly<Record<string, number>>; budzet: number | null; lider: boolean; /** Która część tygodnia: w kampanii codziennej sztab pracuje partiami. */ czesc?: number }
export function ruchKomputera(w: Swiat, s: StanGry, p: Partia, zlecenie?: Zlecenie): WpisRaportu[] {
  const wpisy: WpisRaportu[] = [];
  const los = strumien(s.ziarno, `komputer/${s.tydzien}/${p.id}${zlecenie?.czesc ? `/${s.dzien}` : ''}`);
  const kampania = faza(s) === 'kampania';
  const dni = dniDoWyborow(s);
  // Oszczędza na kampanię, a w kampanii rozkłada pieniądze na pozostałe tygodnie
  const zKasy = Math.max(0, Math.min(p.kasa, budzetSztabu(s, p)));
  let zostalo = zlecenie?.budzet !== null && zlecenie?.budzet !== undefined ? Math.min(zlecenie.budzet, Math.max(0, p.kasa)) : zKasy;
  zostalo *= zlecenie?.czesc ?? 1;
  // Rzadkie duże wydatki (spot, konwencja) nie mieszczą się w tygodniowej racji: sztab odkłada na nie i wydaje z zapasu
  const zapas = kampania || p.kasa < 5_000_000 ? 0 : p.kasa * 0.12;
  const wagaWoj = w.t.swiat.wojewodztwa.map((v) => {
    const ludzie = w.jednostkiWoj.get(v.id)!.reduce((a, d) => a + s.ludnosc.uprawnieni[d]!, 0);
    return ludzie * (20 + p.struktury[v.id]!);
  });
  const losujWoj = (): string => {
    let r = los.ulamek() * wagaWoj.reduce((a, b) => a + b, 0);
    return w.t.swiat.wojewodztwa[Math.max(0, wagaWoj.findIndex((x) => (r -= x) < 0))]!.id;
  };
  const poz = s.nastroje.pozycje[p.id]!;
  const cele = {
    wojewodztwo: losujWoj, zasieg: () => 'kraj',
    // Lider ćwiczy to, co ma najsłabsze
    cecha: () => [...CECHY].map((c) => [p.lider.cechy[c] + 12 * los.ulamek(), c] as const).sort((a, b) => a[0] - b[0])[0]![1],
    medium: () => [...w.t.media].map((m) => [m.zasieg * (1.2 + 0.6 * los.ulamek()) * Math.exp(-(m.pozycje ? poz.reduce((a, x, o) => a + Math.abs(x - m.pozycje![o]!), 0) / poz.length : 1.2) / 2), m.id] as const).sort((a, b) => b[0] - a[0])[0]![1],
    partia: () => najblizszyRywal(w, s, p.id) ?? '',
    problem: () => w.t.problemy.map((x) => [(s.rzad.udzial[p.id] ? -1 : 1) * s.spoleczenstwo.problemy[x.id]!.poziom * x.winaRzadu + 40 * los.ulamek(), x.id] as const).sort((a, b) => b[0] - a[0])[0]![1],
    program: () => w.t.programy.filter((x) => !x.ue && !p.obietnice.some((o) => o.program === x.id)).map((x) => [s.spoleczenstwo.problemy[x.problem]!.uwaga / 20 - Math.abs(x.kierunek - poz[w.t.model.osie.indexOf(x.os)]!) - Math.max(0, x.kosztMld) / 15 + los.ulamek(), x.id] as const).sort((a, b) => b[0] - a[0])[0]?.[1] ?? '',
  };
  const chec = (id: string): number => {
    const struktury = Object.values(p.struktury).reduce((a, b) => a + b, 0) / w.t.swiat.wojewodztwa.length;
    switch (id) {
      case 'podpisy': return !p.zarejestrowana ? (p.wniosek === null ? 99 : 0) : brakPodpisow(w, s, p) ? 50 : 0;
      case 'objazd': return 1.2;
      case 'konwencja': return kampania ? 2 : p.kasa > 6_000_000 ? 0.5 : 0.1;
      case 'spot': return kampania ? 1.4 : 0.15;
      case 'internet': return kampania ? 1.3 : 0.5;
      case 'plakaty': return kampania ? 0.8 : 0.15;
      case 'wywiad': return 1;
      case 'atak': return kampania ? 0.9 : 0.3;
      case 'mobilizacja': return kampania && dni < 35 ? 2.2 : 0;
      case 'struktury': return struktury < 45 ? 1.3 : 0.4;
      case 'werbunek': return (kampania ? 0.2 : 0.9) * swiezosc(w, p, id);
      case 'darowizny': return (p.kasa < 1_500_000 ? 3.4 : 0.9) * swiezosc(w, p, id);
      case 'temat': return 0.7;
      case 'obietnica': return p.obietnice.length < 4 ? 0.9 : 0.05;
      case 'szkolenie': {
        // Trening co kilka tygodni, częściej u słabszych; w kampanii nie ma na to czasu
        const luka = s.tydzien - (p.ostatnio['szkolenie'] ?? -4);
        return kampania || luka < 9 ? 0 : 1.5 * Math.max(0.25, (90 - Object.values(p.lider.cechy).reduce((a, b) => a + b, 0) / CECHY.length) / 30);
      }
      case 'badanie': return zlecenie && s.tydzien - (p.ostatnio['badanie'] ?? -99) >= (kampania ? 3 : 9) ? 0.7 : 0;
      default: return w.t.akcje.find((a) => a.id === id)?.chec?.[kampania ? 'kampania' : 'zwykla'] ?? 0;
    }
  };
  const styl = zlecenie ? {} : STYLE[p.styl] ?? {};
  const dostepne = (a: Akcja): number => (a.id === 'podpisy' ? p.kasa : DUZE.has(a.id) ? Math.max(zostalo, zapas) : zostalo);
  const powtorki: Record<string, number> = {};
  // W kampanii codziennej sztab pamięta, co zrobił już wcześniej w tym samym tygodniu
  const raport = zlecenie ? s.raporty.at(-1) : undefined;
  if (raport?.tydzien === s.tydzien) for (const x of raport.wpisy) powtorki[x.akcja] = (powtorki[x.akcja] ?? 0) + 1;
  for (let krok = 0; krok < 9; krok++) {
    const mozliwe = w.t.akcje.filter((a) => (!zlecenie || zlecenie.lider || a.dni === 0) && kosztAkcji(w, s, p, a) <= dostepne(a) && przeszkoda(w, s, p, a) === null)
      .map((a) => [chec(a.id) * (zlecenie?.mnozniki[a.id] ?? 1) * (styl[a.id] ?? 1) * (0.4 + 1.2 * los.ulamek()) * (a.id === 'podpisy' ? 1 : 0.6 ** (powtorki[a.id] ?? 0)), a] as const).filter(([v]) => v > 0.15).sort((a, b) => b[0] - a[0]);
    const a = mozliwe[0]?.[1];
    if (!a) break;
    const cel = a.cel && a.cel in cele ? cele[a.cel as keyof typeof cele]() : undefined;
    const koszt = kosztAkcji(w, s, p, a);
    const o = wykonaj(w, s, p.id, a.id, cel);
    if (!o.ok) break;
    zostalo = Math.max(0, zostalo - koszt);
    powtorki[a.id] = (powtorki[a.id] ?? 0) + 1;
    wpisy.push({ akcja: a.id, nazwa: a.nazwa, kto: a.dni > 0 ? 'lider' : 'sztab', dni: a.dni, koszt, opis: o.opis, ...(cel ? { cel } : {}) });
  }
  if (p.id !== s.gracz) szukajPartnerow(w, s, p.id);
  return wpisy;
}
const DUZE = new Set(['spot', 'konwencja', 'internet', 'mobilizacja', 'atak']);
/** Rozsądny wydatek na tydzień: przed kampanią większość zostaje na koncie, w kampanii pieniądze mają się skończyć w dniu wyborów. */
export const budzetSztabu = (s: StanGry, p: Partia): number => (faza(s) === 'kampania' ? (p.kasa / Math.max(1, dniDoWyborow(s) / 7)) * 1.4 : Math.max(0, p.kasa - 1_200_000) * 0.035 + Math.min(130_000, 25_000 + 0.07 * Math.max(0, p.kasa)));
export function brakPodpisow(w: Swiat, s: StanGry, p: Partia): boolean {
  const mam = [...w.okregi(s).keys()].filter((o) => (p.podpisy[o] ?? 0) >= progPodpisow(w, s)).length;
  return mam < w.okregi(s).size;
}

/** Stałe zlecenie: sztab planuje też to, czego gracz nie zrobił sam, i zostawia z tego raport. */
export function ruchSztabu(w: Swiat, s: StanGry, czesc = 1): void {
  const plan = w.t.plany.find((x) => x.id === s.plan.id);
  const p = partia(s, s.gracz);
  if (!plan || !Object.keys(plan.chec).length || faza(s) === 'po') return;
  const wpisy = ruchKomputera(w, s, p, { mnozniki: Object.fromEntries(w.t.akcje.map((a) => [a.id, (plan.chec[a.id] ?? 1) * mnoznikGrafiku(grafikPartii(s, p), a.id)])), budzet: s.plan.budzet, lider: s.plan.lider, ...(czesc < 1 ? { czesc } : {}) });
  const ostatni = s.raporty.at(-1);
  // Dni kampanii składają się na jeden raport tygodniowy
  if (ostatni && ostatni.tydzien === s.tydzien) ostatni.wpisy.push(...wpisy);
  else s.raporty = [...s.raporty, { tydzien: s.tydzien, data: s.data, wpisy, kasa: p.kasa, czlonkowie: p.czlonkowie, struktury: Math.round(10 * wielkoscStruktur(p)) / 10 }].slice(-26);
}

/** Projekty partii komputerowych: rząd realizuje umowę i odpowiada na problemy, opozycja pokazuje własny program. */
export function ruchParlamentu(w: Swiat, s: StanGry): void {
  if (faza(s) === 'po') return;
  const m = mandaty(s, 0);
  const szef = szefRzadu(s);
  const los = strumien(s.ziarno, `parlament/${s.tydzien}`);
  const kampania = faza(s) === 'kampania';
  if (szef && szef !== s.gracz && s.rzad.udzial[szef] && !s.rzad.ustepuje && s.tydzien % (kampania ? 8 : 4) === 3) {
    // Szef rządu nie zapomina o projektach koalicjantów
    const kolej = Object.keys(s.rzad.udzial).filter((p) => p !== s.gracz);
    const kto = los.ulamek() < 0.6 ? szef : kolej[los.calkowita(kolej.length)]!;
    const wybor = programyRzadu(w, s, kto).filter((x) => x.przeszkoda === null).map((x) => {
      const d = w.program(x.id);
      const pr = s.spoleczenstwo.problemy[d.problem]!;
      const o = ocenaDruku(w, s, { rodzaj: 'program', tresc: [x.id], skala: 1, kto, tryb: 'poselski' }, kto).wynik - 3;
      return [(pr.uwaga * pr.poziom) / 1500 + 0.9 * o + (s.rzad.postulaty.some((q) => q.program === x.id && !q.spelniony) ? 1.8 : 0) - (zakazaneUmowa(s, x.id, kto).length ? 3 : 0) - Math.max(0, d.kosztMld) / 14 - 0.5 * x.przeciw.length - (d.tryb === 'ustawa' && !s.rzad.udzial[s.glowa.partia] && zdanieGlowy(w, s, x.id, kto, 1) < -0.35 ? 1.2 : 0) + 0.7 * omylnosc(w, s, kto) * los.ulamek(), x.id] as const;
    }).sort((a, b) => b[0] - a[0])[0];
    if (!kompromis(w, s, szef) && wybor && wybor[0] > 0) uruchomProgram(w, s, kto, wybor[1]);
  }
  if (kampania && dniDoWyborow(s) < 60) return;
  for (const p of grajace(w, s)) {
    if (p.id === s.gracz) continue;
    const u = strumien(s.ziarno, `projekt/${s.tydzien}/${p.id}`);
    const wRzadzie = !!s.rzad.udzial[p.id];
    if (u.ulamek() < (wRzadzie ? 0.02 : 0.055)) {
      const program = postulatyPartii(w, s, p.id, 6)[u.calkowita(6)];
      if (program && w.program(program).tryb === 'ustawa') {
        const poselski = wniesProjekt(w, s, p.id, { rodzaj: 'program', tresc: [program], tryb: 'poselski' });
        if (!poselski.ok && !m[p.id] && u.ulamek() < 0.15) wniesProjekt(w, s, p.id, { rodzaj: 'program', tresc: [program], tryb: 'obywatelski' });
      }
    } else if (u.ulamek() < 0.007) uchylCudze(w, s, p.id);
    else if (u.ulamek() < 0.008) zmienZasady(w, s, p.id, u.ulamek());
    else if (!wRzadzie && !kampania && u.ulamek() < 0.012 && !s.rzad.ustepuje) {
      const naj = Object.keys(s.rzad.ministrowie).map((r) => [znajdz(w.t.resorty, r, 'resort').problemy.reduce((a, q) => a + s.spoleczenstwo.problemy[q]!.poziom - znajdz(w.t.problemy, q, 'problem').start, 0) + 6 * u.ulamek(), r] as const).sort((a, b) => b[0] - a[0])[0];
      if (naj) nieufnoscMinistra(w, s, p.id, naj[1]);
    } else if (wRzadzie && p.id === szef && !kampania && !s.parlament.sledcza && s.tydzien - s.rzad.od < 60 && s.parlament.kadencja > w.t.kraj.kadencja && u.ulamek() < 0.03) {
      const cel = grajace(w, s).filter((q) => !s.rzad.udzial[q.id] && m[q.id] && (p.relacje[q.id] ?? 0) < -15).sort((a, b) => m[b.id]! - m[a.id]!)[0];
      if (cel) powolajSledcza(w, s, p.id, cel.id, w.t.problemy[u.calkowita(w.t.problemy.length)]!.id);
    }
  }
}
const zdanieGlowy = (w: Swiat, s: StanGry, program: string, kto: string, skala: number): number => ocenaDruku(w, s, { rodzaj: 'program', tresc: [program], skala, kto, tryb: 'rzadowy' }, s.glowa.partia).wynik + 0.35;
/** Po wecie rząd wraca z ustawą tylko raz, w łagodniejszej wersji, i tylko wtedy, gdy głowa państwa ma szansę ją podpisać. */
function kompromis(w: Swiat, s: StanGry, szef: string): boolean {
  for (const [klucz, p] of Object.entries(s.parlament.porazki ?? {})) {
    const [rodzaj, id] = klucz.split('/') as [string, string];
    if (rodzaj !== 'program' || p.etap !== 'zawetowany' || p.glowa !== s.glowa.id || s.rzad.programy.some((x) => x.id === id)) continue;
    const n = { rodzaj: 'program' as const, tresc: [id], skala: SKALA_KOMPROMISU, tryb: 'rzadowy' as const };
    if (zdanieGlowy(w, s, id, szef, SKALA_KOMPROMISU) < -0.2 || kosztProgramow(w, s) + SKALA_KOMPROMISU * w.program(id).kosztMld > budzetProgramow(w, s)) continue;
    if (Object.keys(s.rzad.udzial).some((q) => ocenaDruku(w, s, { ...n, kto: szef }, q).wynik < 0)) continue;
    if (!wniesProjekt(w, s, szef, n).ok) continue;
    s.parlament.wnioski['rm'] = s.tydzien;
    zapisz(s, 'parlament', `Po wecie rząd wraca z łagodniejszą wersją ustawy „${w.program(id).nazwa}”.`, szef, true);
    return true;
  }
  return false;
}
/** Rządzący cofają ustawy poprzedników, które im najbardziej przeszkadzają. */
function uchylCudze(w: Swiat, s: StanGry, id: string): void {
  const x = s.rzad.programy.map((t) => [ocenaDruku(w, s, { rodzaj: 'uchylenie', tresc: [t.id], skala: 1, kto: id, tryb: 'obywatelski' }, id).wynik, t.id] as const).sort((a, b) => b[0] - a[0])[0];
  if (x && x[0] > 3.6) wniesProjekt(w, s, id, { rodzaj: 'uchylenie', tresc: [x[1]], tryb: s.rzad.udzial[id] ? 'rzadowy' : 'poselski' });
}
/** Zmiana ustroju: gdy jest korzystna i ma szanse, a czasem tylko po to, żeby pokazać program. */
function zmienZasady(w: Swiat, s: StanGry, id: string, u: number): void {
  const wybor = w.t.ustroj.filter((z) => !obowiazuje(w, s, z)).map((z) => {
    const rodzaj = z.droga === 'ustawa' ? 'ustroj' as const : 'konstytucja' as const;
    const p = { rodzaj, tresc: [z.id], tryb: 'poselski' as const };
    return [ocenaDruku(w, s, { ...p, skala: 1, kto: id }, id).wynik - 3 + (przeszkodaProjektu(w, s, id, p) === null ? 0 : -99), p] as const;
  }).filter(([x]) => x > 0.9).sort((a, b) => b[0] - a[0]);
  const x = wybor[Math.floor(u * Math.min(4, wybor.length))];
  if (x) wniesProjekt(w, s, id, x[1]);
}
