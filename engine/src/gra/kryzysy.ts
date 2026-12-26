/** Długie kryzysy: kilka etapów po kilka tygodni, decyzje rządu i ocena na końcu. Bez decyzji premiera działa sztab kryzysowy. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { dodajWplyw, faza, zastosuj, zmienOcene } from './skutki.ts';
import { ogranicz, partia, zapisz, znajdz, type Kryzys, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import { szefRzadu } from './ustawy.ts';

type Dodaj = (x: Sprawa) => void;
export const wzorKryzysu = (w: Swiat, id: string) => znajdz(w.t.kryzysy.lista, id, 'kryzys');
/** Średnio jeden kryzys na tyle tygodni. */
const CO_ILE = 42;
/** Jak premier dobiera decyzje: im bardziej kompetentny, tym częściej wybiera skuteczne zamiast wygodnych. */
function wybierz(w: Swiat, s: StanGry, k: Kryzys, kompetencje: number) {
  const e = wzorKryzysu(w, k.id).etapy[k.etap]!;
  const los = strumien(s.ziarno, `sztab/${k.id}/${k.od}/${k.etap}`);
  return [...e.opcje].map((o) => [o.opanowanie * (kompetencje / 55) + 13 * los.ulamek(), o] as const).sort((a, b) => b[0] - a[0])[0]![1];
}
function wykonaj(w: Swiat, s: StanGry, k: Kryzys, opcja: string, kto: 'rzad' | 'sztab' | 'gracz'): string {
  const e = wzorKryzysu(w, k.id).etapy[k.etap]!;
  const o = znajdz(e.opcje, opcja, 'decyzja');
  const szef = szefRzadu(s) || s.gracz;
  k.opanowanie = ogranicz(k.opanowanie + o.opanowanie, 0, 100);
  k.decyzja = true;
  k.historia.push({ etap: e.nazwa, opcja: o.id, kto, tekst: o.tekst });
  zastosuj(w, s, o.skutki, szef, `${wzorKryzysu(w, k.id).nazwa}: ${o.tekst}`);
  return o.opis;
}
export function zacznijKryzys(w: Swiat, s: StanGry, id: string, dodaj: Dodaj): void {
  const z = wzorKryzysu(w, id);
  const los = strumien(s.ziarno, `kryzys/${id}/${s.tydzien}`);
  s.kryzys = { id, od: s.tydzien, data: s.data, etap: 0, termin: s.tydzien + z.etapy[0]!.tygodni, opanowanie: 30, regiony: [...z.regiony[los.calkowita(z.regiony.length)]!], historia: [], opozycja: null, decyzja: false };
  const q = s.spoleczenstwo.problemy[z.problem]!;
  q.uwaga = ogranicz(q.uwaga + 14, 0, 100);
  q.poziom = ogranicz(q.poziom + 2, 0, 100);
  zapisz(s, 'wydarzenie', `${z.nazwa}. ${z.opis}`, undefined, true);
  karta(w, s, dodaj);
  if (szefRzadu(s) !== s.gracz) dodaj({
    klucz: `opozycja/${id}/${s.tydzien}`, typ: 'kryzys-opozycja', tytul: `${z.nazwa}: co robi partia?`, termin: s.tydzien + 2, domyslna: 'pomoc', dane: {}, tekst: `${z.opis} ${s.rzad.udzial[s.gracz] ? 'Akcją kieruje premier z innej partii.' : 'Za akcję odpowiada rząd.'} Ludzie patrzą, jak zachowają się wszyscy.`,
    opcje: w.t.kryzysy.opozycja.map((o) => ({ id: o.id, tekst: o.tekst, opis: o.opis })),
  });
}
function karta(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const k = s.kryzys!;
  if (szefRzadu(s) !== s.gracz || k.decyzja) return;
  const z = wzorKryzysu(w, k.id);
  const e = z.etapy[k.etap]!;
  dodaj({
    klucz: `kryzys/${k.id}/${k.od}/${k.etap}`, typ: 'kryzys', tytul: `${z.nazwa}: ${e.nazwa.toLowerCase()}`, termin: s.tydzien + 1, domyslna: 'sztab', dane: { etap: k.etap }, tekst: `${e.opis}${k.regiony.length ? ` Najtrudniej jest tu: ${k.regiony.map((r) => znajdz(w.t.swiat.wojewodztwa, r, 'region').nazwa).join(', ')}.` : ''}`,
    opcje: [...e.opcje.map((o) => ({ id: o.id, tekst: o.tekst, opis: o.opis })), { id: 'sztab', tekst: 'Zdaj się na sztab kryzysowy', opis: 'Fachowcy wybiorą rozsądne wyjście, ale nikt nie zapamięta lidera.' }],
  });
}
export function rozstrzygnijKryzys(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const k = s.kryzys;
  if (!k) return { ok: true, opis: 'Kryzys już się skończył.' };
  if (x.typ === 'kryzys-opozycja') {
    const o = znajdz(w.t.kryzysy.opozycja, opcja, 'decyzja');
    k.opozycja = opcja;
    k.opanowanie = ogranicz(k.opanowanie + o.opanowanie, 0, 100);
    zastosuj(w, s, o.skutki, s.gracz, wzorKryzysu(w, k.id).nazwa);
    return { ok: true, opis: o.opis };
  }
  if (k.decyzja || Number(x.dane['etap']) !== k.etap) return { ok: true, opis: 'Sytuacja poszła już dalej.' };
  if (opcja === 'sztab') { const o = wybierz(w, s, k, 62); wykonaj(w, s, k, o.id, 'sztab'); k.opanowanie = Math.max(0, k.opanowanie - 3); return { ok: true, opis: `Sztab decyduje: ${o.tekst.toLowerCase()}. ${o.opis}` }; }
  const opis = wykonaj(w, s, k, opcja, 'gracz');
  zmienOcene(s, s.gracz, 'lider', 0.35);
  return { ok: true, opis };
}
export function tydzienKryzysu(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const k = s.kryzys;
  const los = strumien(s.ziarno, `kryzys-tydzien/${s.tydzien}`);
  if (!k) {
    const ostatni = s.kryzysy.at(-1);
    if (s.tydzien < 8 || (ostatni && Date.parse(s.data) - Date.parse(ostatni.koniec) < 100 * 86_400_000) || faza(s) !== 'przed' || s.rzad.ustepuje || los.ulamek() > 1 / CO_ILE * 1.5) return;
    const m = Number(s.data.slice(5, 7));
    const mozna = w.t.kryzysy.lista.filter((z) => z.miesiace.includes(m) && !s.kryzysy.slice(-4).some((y) => y.id === z.id));
    let r = los.ulamek() * mozna.reduce((a, z) => a + z.szansa, 0);
    const z = mozna.find((y) => (r -= y.szansa) < 0);
    if (z) zacznijKryzys(w, s, z.id, dodaj);
    return;
  }
  const z = wzorKryzysu(w, k.id);
  const szef = szefRzadu(s);
  const p = partia(s, szef || s.gracz);
  if (!k.decyzja && (szef !== s.gracz || !s.sprawy.some((x) => x.typ === 'kryzys'))) { const o = wybierz(w, s, k, szef === s.gracz ? 62 : p.lider.cechy.kompetencje); const kto = szef === s.gracz ? 'sztab' : 'rzad'; wykonaj(w, s, k, o.id, kto); zapisz(s, 'wydarzenie', `${z.nazwa}, ${z.etapy[k.etap]!.nazwa.toLowerCase()}. ${kto === 'rzad' ? 'Rząd' : 'Sztab kryzysowy'} decyduje: ${o.tekst.toLowerCase()}.`, szef || undefined); }
  // Źle opanowany kryzys kosztuje co tydzień
  const zle = (55 - k.opanowanie) / 55;
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 0.3 * zle, -50, 50) };
  const q = s.spoleczenstwo.problemy[z.problem]!;
  q.uwaga = ogranicz(q.uwaga + 1.6, 0, 100);
  q.poziom = ogranicz(q.poziom + 0.35 * zle, 0, 100);
  if (k.regiony.length) { const i = w.t.swiat.wojewodztwa.map((v) => v.id); for (const r of k.regiony) { const n = i.indexOf(r); if (n >= 0) q.regiony[n] = ogranicz(q.regiony[n]! + 0.8 * Math.max(0, zle), -20, 25); } if (szef) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: z.nazwa, partia: szef, sila: -0.02 * zle, jednostki: k.regiony.flatMap((r) => (w.jednostkiWoj.get(r) ?? []).map((n) => w.t.model.jednostki[n]!.id)) }); }
  if (s.tydzien < k.termin) return;
  if (k.etap + 1 < z.etapy.length) {
    k.etap++; k.decyzja = false; k.termin = s.tydzien + z.etapy[k.etap]!.tygodni;
    s.sprawy = s.sprawy.filter((x) => x.typ !== 'kryzys');
    zapisz(s, 'wydarzenie', `${z.nazwa}: ${z.etapy[k.etap]!.nazwa.toLowerCase()}. ${z.etapy[k.etap]!.opis}`, undefined, true);
    karta(w, s, dodaj);
    return;
  }
  const dobrze = k.opanowanie - 58;
  if (szef) { zmienOcene(s, szef, 'lider', dobrze / 9); zmienOcene(s, szef, 'wiarygodnosc', dobrze / 12); }
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + dobrze / 11, -50, 50) };
  q.poziom = ogranicz(q.poziom - dobrze / 14, 0, 100);
  if (k.opozycja === 'atak') zmienOcene(s, s.gracz, 'lider', dobrze > 0 ? -1.5 : 1.5);
  if (k.opozycja === 'pytania') zmienOcene(s, s.gracz, 'lider', dobrze > 0 ? 0.2 : 1.2);
  if (k.opozycja === 'pomoc') zmienOcene(s, s.gracz, 'wiarygodnosc', 0.8);
  s.sprawy = s.sprawy.filter((x) => x.typ !== 'kryzys' && x.typ !== 'kryzys-opozycja');
  s.kryzysy = [...s.kryzysy, { id: k.id, data: k.data, koniec: s.data, opanowanie: Math.round(k.opanowanie), szef, historia: k.historia }].slice(-20);
  zapisz(s, 'wydarzenie', `${z.nazwa}: koniec kryzysu. ${dobrze > 14 ? 'Państwo zdało egzamin.' : dobrze > -8 ? 'Bywało różnie, ale najgorsze minęło.' : 'Ludzie zapamiętają chaos i spóźnioną pomoc.'}`, szef || undefined, true);
  s.kryzys = null;
}
export function widokKryzysu(w: Swiat, s: StanGry) {
  const k = s.kryzys;
  const regiony = (r: readonly string[]): string[] => r.map((x) => znajdz(w.t.swiat.wojewodztwa, x, 'region').nazwa);
  return {
    trwa: k ? { nazwa: wzorKryzysu(w, k.id).nazwa, opis: wzorKryzysu(w, k.id).opis, etapy: wzorKryzysu(w, k.id).etapy.map((e, i) => ({ nazwa: e.nazwa, opis: i <= k.etap ? e.opis : '', stan: i < k.etap ? 'za' as const : i === k.etap ? 'teraz' as const : 'przed' as const, decyzja: k.historia.find((h) => h.etap === e.nazwa) ?? null })), opanowanie: Math.round(k.opanowanie), zostalo: Math.max(0, k.termin - s.tydzien), regiony: regiony(k.regiony), kieruje: szefRzadu(s), czeka: s.sprawy.find((x) => x.typ === 'kryzys' || x.typ === 'kryzys-opozycja')?.klucz ?? null } : null,
    minione: [...s.kryzysy].reverse().map((x) => ({ ...x, nazwa: wzorKryzysu(w, x.id).nazwa })),
  };
}
