/** Spółki państwowe: kto nimi kieruje, jak sobie radzą i kiedy wybucha afera. Decyduje partia, która prowadzi resort nadzoru. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { losujPolityka } from './osoby.ts';
import { partiaResortu } from './rzad.ts';
import { zastosuj, zmienOcene } from './skutki.ts';
import { nazwaOsoby, ogranicz, partia, zapisz, znajdz, type RodzajZarzadu, type Sprawa, type SpolkaGry, type SpolkiGry, type StanGry, type Swiat } from './stan.ts';
import { szefRzadu } from './ustawy.ts';

const RESORT = 'aktywa';
const TYGODNIE_KONKURSU = 8;
export const nadzorSpolek = (s: StanGry): string => partiaResortu(s, RESORT) || szefRzadu(s);
const typ = (w: Swiat, id: RodzajZarzadu) => znajdz(w.t.spolki.typy, id, 'sposób');
/** Partie komputera wybierają różnie: im lepiej zorganizowany lider, tym rzadziej rozdaje posady. */
const politykaKomputera = (s: StanGry, p: string): RodzajZarzadu => { const u = strumien(s.ziarno, `spolki/${p}/${s.rzad.od}`).ulamek() + (partia(s, p).lider.cechy.kompetencje - 55) / 90; return u < 0.45 ? 'swoi' : u < 0.8 ? 'konkurs' : 'fachowcy'; };
export const politykaSpolek = (s: StanGry): RodzajZarzadu => { const p = nadzorSpolek(s); return p === s.gracz ? s.spolki.polityka : p ? politykaKomputera(s, p) : 'fachowcy'; };

function nowyZarzad(w: Swiat, s: StanGry, id: string, rodzaj: RodzajZarzadu, p: string, start = false): SpolkaGry {
  const t = typ(w, rodzaj);
  const los = strumien(s.ziarno, `zarzad-spolki/${id}/${s.tydzien}`);
  const cel = t.jakosc[0] + (t.jakosc[1] - t.jakosc[0]) * los.ulamek();
  const stary = s.spolki.lista[id];
  return { typ: rodzaj, partia: p, prezes: nazwaOsoby(losujPolityka(w, s.ziarno, `prezes/${id}/${s.tydzien}`, new Set())), od: s.tydzien, wynik: start ? Math.round(0.6 * cel + 22) : stary?.wynik ?? 55, ryzyko: Math.round(100 * (t.ryzyko[0] + (t.ryzyko[1] - t.ryzyko[0]) * los.ulamek())), konkurs: null };
}
const celSpolki = (w: Swiat, s: StanGry, id: string, x: SpolkaGry): number => { const t = typ(w, x.typ); return t.jakosc[0] + (t.jakosc[1] - t.jakosc[0]) * strumien(s.ziarno, `zarzad-spolki/${id}/${x.od}`).ulamek(); };
export function spolkiNaStart(w: Swiat, s: StanGry): SpolkiGry {
  s.spolki = { polityka: 'konkurs', lista: {}, afery: [] };
  const p = nadzorSpolek(s);
  // Na starcie nie wiadomo, kto naprawdę siedzi w zarządach: skład jest losowy i zmyślony
  for (const x of w.t.spolki.lista) { const u = strumien(s.ziarno, `start-spolki/${x.id}`).ulamek(); s.spolki.lista[x.id] = nowyZarzad(w, s, x.id, u < 0.45 ? 'swoi' : u < 0.75 ? 'fachowcy' : 'konkurs', p, true); }
  return s.spolki;
}
export function obsadzSpolke(w: Swiat, s: StanGry, id: string, rodzaj: RodzajZarzadu, kto: string): Odpowiedz {
  if (nadzorSpolek(s) !== kto) return { ok: false, powod: 'Zarządy obsadza partia, która prowadzi nadzór nad spółkami.' };
  if (s.rzad.ustepuje) return { ok: false, powod: 'Rząd po dymisji nie zmienia zarządów.' };
  const x = znajdz(w.t.spolki.lista, id, 'spółka');
  const y = s.spolki.lista[id]!;
  if (y.konkurs) return { ok: false, powod: 'Trwa już konkurs.' };
  if (s.tydzien - y.od < 13 && y.partia === kto) return { ok: false, powod: 'Ten zarząd dopiero zaczął pracę.' };
  if (rodzaj === 'konkurs') { y.konkurs = s.tydzien + TYGODNIE_KONKURSU; if (kto === s.gracz) zapisz(s, 'rzad', `${x.nazwa}: rusza otwarty konkurs na prezesa.`, kto); return { ok: true, opis: 'Konkurs potrwa ok. dwóch miesięcy.' }; }
  s.spolki.lista[id] = nowyZarzad(w, s, id, rodzaj, kto);
  skutekWPartii(s, kto, typ(w, rodzaj).partia * x.waga);
  if (kto === s.gracz) zapisz(s, 'rzad', `${x.nazwa}: nowym szefem zostaje ${s.spolki.lista[id]!.prezes} (${typ(w, rodzaj).nazwa.toLowerCase()}).`, kto);
  return { ok: true, opis: `${x.nazwa}: spółką kieruje teraz ${s.spolki.lista[id]!.prezes}.` };
}
function skutekWPartii(s: StanGry, p: string, ile: number): void {
  for (const f of partia(s, p).frakcje) f.zadowolenie = ogranicz(f.zadowolenie + 0.5 * ile, 0, 100);
  if (ile > 0) zmienOcene(s, p, 'wiarygodnosc', -0.08 * ile);
}
export function politykaKadrowa(s: StanGry, rodzaj: RodzajZarzadu): Odpowiedz {
  if (nadzorSpolek(s) !== s.gracz) return { ok: false, powod: 'Nadzór nad spółkami ma inna partia.' };
  s.spolki.polityka = rodzaj;
  s.spolki.zasadaOd = s.tydzien;
  return { ok: true, opis: 'Resort wymieni zarządy według tej zasady. Zajmie to kilka miesięcy.' };
}
/** Kontrola z opozycji: dzień lidera i szansa, że coś się znajdzie. */
export function kontrolaSpolki(w: Swiat, s: StanGry, id: string, dodaj: (x: Sprawa) => void): Odpowiedz {
  const ja = partia(s, s.gracz);
  const x = s.spolki.lista[id];
  if (!x) return { ok: false, powod: 'Nie ma takiej spółki.' };
  if (x.partia === ja.id) return { ok: false, powod: 'Tę spółkę obsadziliście sami.' };
  if (s.tydzien - (ja.ostatnio[`kontrola/${id}`] ?? -99) < 20) return { ok: false, powod: 'Ta spółka była sprawdzana niedawno.' };
  if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tym tygodniu czasu.' };
  ja.dni -= 1;
  ja.ostatnio[`kontrola/${id}`] = s.tydzien;
  if (strumien(s.ziarno, `kontrola/${id}/${s.tydzien}`).ulamek() > (x.ryzyko / 100) ** 1.5 * 0.7) return { ok: true, opis: 'Dokumenty są w porządku. Kamery odjechały po kwadransie.' };
  afera(w, s, id, dodaj);
  zmienOcene(s, ja.id, 'lider', 1.2);
  return { ok: true, opis: `${s.spolki.afery.at(-1)!.tytul}. Kontrola trafia na pierwsze strony.` };
}
function afera(w: Swiat, s: StanGry, id: string, dodaj: (x: Sprawa) => void): void {
  const x = s.spolki.lista[id]!;
  const d = znajdz(w.t.spolki.lista, id, 'spółka');
  const byly = new Set(s.spolki.afery.slice(-4).map((a) => a.tytul));
  const wolne = w.t.spolki.afery.filter((a) => !byly.has(a.tytul));
  const a = wolne[strumien(s.ziarno, `afera/${id}/${s.tydzien}`).calkowita(wolne.length)]!;
  s.spolki.afery = [...s.spolki.afery, { data: s.data, spolka: id, tytul: a.tytul, partia: x.partia }].slice(-20);
  const skala = 0.6 + 0.2 * d.waga;
  zastosuj(w, s, s.rzad.udzial[x.partia] ? a.skutki : a.skutki.filter((y) => y.co !== 'rzad'), x.partia, a.tytul, skala);
  x.ryzyko = Math.round(x.ryzyko * 0.55);
  zapisz(s, 'rzad', `${d.nazwa}: ${a.tytul.toLowerCase()}. ${a.tekst} Zarząd wskazała partia ${partia(s, x.partia).skrot}.`, x.partia, true);
  if (x.partia === s.gracz && nadzorSpolek(s) === s.gracz) dodaj({
    klucz: `spolka/${id}/${s.tydzien}`, typ: 'spolka', tytul: `${d.nazwa}: ${a.tytul.toLowerCase()}`, termin: s.tydzien + 2, domyslna: 'dymisja', dane: { spolka: id }, tekst: `${a.tekst} Prezesem jest ${x.prezes}. Dziennikarze czekają na decyzję.`,
    opcje: [{ id: 'dymisja', tekst: 'Odwołać zarząd i ogłosić konkurs', opis: 'Przyznajecie się do błędu. Działacze narzekają.' }, { id: 'audyt', tekst: 'Zlecić niezależny audyt', opis: 'Kosztuje trochę spokoju, za to zmniejsza ryzyko kolejnych afer we wszystkich spółkach.' }, { id: 'bron', tekst: 'Bronić prezesa', opis: 'Partia jest zadowolona. Wyborcy mniej, a sprawa może wrócić.' }],
  });
  else if (x.partia !== s.gracz) s.spolki.lista[id] = { ...x, konkurs: x.partia === nadzorSpolek(s) ? s.tydzien + TYGODNIE_KONKURSU : x.konkurs };
}
export function rozstrzygnijSpolke(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const y = s.spolki.lista[String(x.dane['spolka'])];
  if (!y) return { ok: true, opis: 'Ta sprawa jest już nieaktualna.' };
  if (opcja === 'dymisja') { y.konkurs = s.tydzien + TYGODNIE_KONKURSU; y.ryzyko = Math.round(y.ryzyko * 0.5); zmienOcene(s, s.gracz, 'wiarygodnosc', 1.1); skutekWPartii(s, s.gracz, -1); return { ok: true, opis: 'Zarząd odwołany. Prasa pisze o szybkiej reakcji.' }; }
  if (opcja === 'audyt') { for (const z of Object.values(s.spolki.lista)) if (z.partia === s.gracz) z.ryzyko = Math.round(z.ryzyko * 0.7); zmienOcene(s, s.gracz, 'wiarygodnosc', 0.5); skutekWPartii(s, s.gracz, -2); return { ok: true, opis: `Kontrolerzy wchodzą do ${Object.keys(s.spolki.lista).length} spółek. Kilka osób nagle odchodzi na emeryturę.` }; }
  y.ryzyko = ogranicz(y.ryzyko * 1.6, 0, 100);
  zmienOcene(s, s.gracz, 'wiarygodnosc', -1.4); skutekWPartii(s, s.gracz, 2);
  zastosuj(w, s, [{ co: 'antysystem', delta: 0.5 }], s.gracz, 'Obrona prezesa');
  return { ok: true, opis: 'Prezes zostaje. Nikt nie wierzy, że to koniec sprawy.' };
}
export function tydzienSpolek(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  const p = nadzorSpolek(s);
  const plan = politykaSpolek(s);
  let zmiany = 0;
  for (const d of w.t.spolki.lista) {
    const x = s.spolki.lista[d.id]!;
    const los = strumien(s.ziarno, `spolka/${d.id}/${s.tydzien}`);
    if (x.konkurs && x.konkurs <= s.tydzien) {
      if (p && !s.rzad.ustepuje) { s.spolki.lista[d.id] = nowyZarzad(w, s, d.id, 'konkurs', p); if (p === s.gracz) zapisz(s, 'rzad', `${d.nazwa}: konkurs wygrywa ${s.spolki.lista[d.id]!.prezes}.`, p); } else x.konkurs += 4;
      continue;
    }
    x.wynik += 0.035 * (celSpolki(w, s, d.id, x) - x.wynik) + 1.6 * (los.ulamek() - 0.5);
    // Dobrze prowadzona spółka powoli rozwiązuje problem, źle prowadzona go tworzy
    if (s.tydzien % 13 === d.id.length % 13) { const q = s.spoleczenstwo.problemy[d.problem]!; q.poziom = ogranicz(q.poziom - (0.16 * d.waga * (x.wynik - 56)) / 25, 0, 100); }
    // Afera co kilka lat przy ostrożnej obsadzie i mniej więcej dwie na rok przy samych swoich. Media zajmują się jedną naraz
    if (los.ulamek() < 0.00006 * x.ryzyko * (1 + x.ryzyko / 60) * (0.7 + 0.15 * d.waga) && s.tydzien - (s.parlament.wnioski['afera-spolki'] ?? -99) > 12) { s.parlament.wnioski['afera-spolki'] = s.tydzien; afera(w, s, d.id, dodaj); }
    // Po zmianie rządu nowi ludzie przychodzą stopniowo
    if (p && !s.rzad.ustepuje && !x.konkurs && (x.partia !== p || s.tydzien - x.od > 156 || (p === s.gracz && s.spolki.zasadaOd !== undefined && x.od <= s.spolki.zasadaOd && x.typ !== plan)) && los.ulamek() < 0.12 && (p !== s.gracz || s.automat.spolki)) { if (obsadzSpolke(w, s, d.id, plan, p).ok) zmiany++; }
  }
  if (zmiany >= 3 && p !== s.gracz) zapisz(s, 'rzad', `Zmiany w spółkach państwowych: ${zmiany} nowych zarządów w tydzień (${typ(w, plan).nazwa.toLowerCase()}).`, p);
}
export function widokSpolek(w: Swiat, s: StanGry) {
  const p = nadzorSpolek(s);
  const naj = (n: number): string => (n < 25 ? 'małe' : n < 50 ? 'średnie' : 'duże');
  return {
    nadzor: p, moje: p === s.gracz, polityka: politykaSpolek(s), automat: s.automat.spolki, typy: w.t.spolki.typy.map((t) => ({ id: t.id, nazwa: t.nazwa, opis: t.opis })),
    lista: w.t.spolki.lista.map((d) => { const x = s.spolki.lista[d.id]!; return { id: d.id, nazwa: d.nazwa, branza: d.branza, problem: znajdz(w.t.problemy, d.problem, 'problem').nazwa, waga: d.waga, prezes: x.prezes, typ: x.typ, typNazwa: typ(w, x.typ).nazwa, partia: x.partia, tygodni: s.tydzien - x.od, wynik: Math.round(x.wynik), ryzyko: naj(x.ryzyko), konkurs: x.konkurs ? x.konkurs - s.tydzien : null, kontrola: s.tydzien - (partia(s, s.gracz).ostatnio[`kontrola/${d.id}`] ?? -99) >= 20 }; }),
    afery: [...s.spolki.afery].reverse().map((a) => ({ ...a, nazwa: znajdz(w.t.spolki.lista, a.spolka, 'spółka').nazwa })),
  };
}
