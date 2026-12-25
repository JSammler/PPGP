/** Samorządy oczami gracza: lista wszystkich jednostek i szczegóły jednej. Oceny mieszkańców są lokalnymi badaniami, więc są jawne. */
import { FUNKCJE_ZARZADU } from './zarzad.ts';
import { KAMPANIE, kierujeGracz, kierunkiJednostki, kosztPodpisow, MAKS_OPIEKA, maWiekszosc, mozeStartowac, nazwaJednostki, opisJednostki, przeszkodaOdwolania, razem, stanSamorzadow, urzadKrajowy, zaOdwolaniem } from './samorzad.ts';
import { naUrzedzieLokalnym } from './osoby.ts';
import { poziomRegionu } from './spoleczenstwo.ts';
import { nazwaOsoby, znajdz, type StanGry, type Swiat } from './stan.ts';
import { szefRzadu } from './ustawy.ts';

export function widokSamorzadu(w: Swiat, s: StanGry) {
  const [x, t] = [s.samorzad, w.t.samorzad];
  return {
    koniec: x.koniec, data: x.data, indeks: Math.round(1000 * (x.indeks - 1)) / 10, opieka: x.opieka, maksOpieka: MAKS_OPIEKA, kampania: x.kampania, kampanie: KAMPANIE.map((k) => ({ nazwa: k.nazwa, zl: k.zl })), bezKoalicji: x.bezKoalicji, wyniki: x.wyniki,
    rodzaje: Object.fromEntries(Object.entries(t.rodzaje).map(([id, r]) => [id, { nazwa: r.nazwa, mnoga: r.mnoga, rada: r.rada, szefD: r.szefD, tura: r.tura }])) as Record<'region' | 'powiat' | 'miasto', { nazwa: string; mnoga: string; rada: string; szefD: string; tura: boolean }>,
    stan: stanSamorzadow(w, s),
    jednostki: t.jednostki.map((d) => {
      const j = x.jednostki[d.id]!;
      return { id: d.id, rodzaj: d.rodzaj, nazwa: nazwaJednostki(w, d.id), woj: d.woj, szef: j.szef ? { nazwa: nazwaOsoby(j.szef), partia: j.szef.partia, ...(j.szef.osoba ? { osoba: j.szef.osoba } : {}) } : null, zarzad: j.zarzad, moje: j.sklad[s.gracz] ?? 0, razem: razem(j.sklad), ocena: Math.round(j.ocena), dlug: Math.round(j.dlug), naprawczy: j.naprawczy > s.tydzien, wiekszosc: maWiekszosc(j), termin: x.terminy.find((q) => q.id === d.id)?.typ ?? null };
    }),
    terminy: x.terminy.map((q) => ({ typ: q.typ, id: q.id, nazwa: nazwaJednostki(w, q.id), data: q.data })),
    namiestnicy: w.t.swiat.wojewodztwa.map((v) => ({ woj: v.id, nazwa: v.nazwa, kto: x.namiestnicy[v.id] ?? null })),
    powoluje: szefRzadu(s) === s.gracz && !s.rzad.ustepuje,
    /** Znani ludzie partii bez urzędu w kraju i w terenie. */
    ludzie: s.osoby.filter((o) => o.partia === s.gracz && !naUrzedzieLokalnym(s, o.id) && !urzadKrajowy(s, o.id))
      .map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), mandat: o.izba !== null, funkcja: FUNKCJE_ZARZADU.find((f) => s.partie.find((p) => p.id === s.gracz)!.zarzad[f.id] === o.id)?.nazwa ?? null, sila: Math.round((o.cechy.medialnosc + o.cechy.kompetencje) / 2), region: o.region })).sort((a, b) => b.sila - a.sila),
  };
}
export type WidokSamorzadu = ReturnType<typeof widokSamorzadu>;

export function widokJednostki(w: Swiat, s: StanGry, id: string) {
  const d = opisJednostki(w, id);
  const [x, j, r] = [s.samorzad, s.samorzad.jednostki[id]!, w.t.samorzad.rodzaje[d.rodzaj]];
  const woj = w.t.swiat.wojewodztwa.findIndex((v) => v.id === d.woj);
  const g = j.szef && j.szef.partia !== s.gracz && j.sklad[s.gracz] ? zaOdwolaniem(w, s, id, s.gracz) : null;
  return {
    id, nazwa: nazwaJednostki(w, id), rodzaj: d.rodzaj, rada: r.rada, funkcja: j.szef ? r.szef[j.szef.plec === 'k' ? 0 : 1] : r.szef[1], szefD: r.szefD, wybieraniPrzezLudzi: r.tura, ludnosc: d.ludnosc,
    sklad: Object.entries(j.sklad).sort((a, b) => b[1] - a[1]).map(([partia, ile]) => ({ partia, ile, rzadzi: j.zarzad.includes(partia) })), wiekszosc: maWiekszosc(j), potrzeba: Math.floor(razem(j.sklad) / 2) + 1, zarzad: j.zarzad,
    szef: j.szef ? { nazwa: nazwaOsoby(j.szef), wiek: j.szef.wiek, partia: j.szef.partia, kadencje: j.szef.kadencje, kompetencje: j.szef.kompetencje, osoba: j.szef.osoba ?? null, ostatniaKadencja: r.tura && !mozeStartowac(w, s, j.szef) } : null,
    namiestnik: x.namiestnicy[d.woj] ?? null, ocena: Math.round(j.ocena), kierunek: j.kierunek, kierunki: kierunkiJednostki(w, id).map((k) => ({ id: k.id, nazwa: k.nazwa, opis: k.opis, koszt: k.koszt, ocena: k.ocena, problemy: Object.entries(k.problemy).map(([p, e]) => ({ nazwa: znajdz(w.t.problemy, p, 'problem').nazwa, sila: e })) })),
    budzet: { dochody: Math.round(d.dochody * x.indeks), wydatki: Math.round(d.wydatki * x.indeks * (1 + znajdz(w.t.samorzad.kierunki, j.kierunek, 'kierunek').koszt / 100)), inwestycje: Math.round(100 * d.inwestycje), dlug: Math.round(j.dlug), naprawczy: j.naprawczy > s.tydzien ? j.naprawczy - s.tydzien : null, izba: j.izba },
    problemy: w.t.problemy.map((p) => ({ nazwa: p.nazwa, poziom: Math.round(poziomRegionu(w, s, p.id, woj)), kraj: Math.round(s.spoleczenstwo.problemy[p.id]!.poziom) })).sort((a, b) => b.poziom - b.kraj - (a.poziom - a.kraj)).slice(0, 5),
    opieka: x.opieka.includes(id), kieruje: kierujeGracz(s, id), mozeOpieka: j.szef?.partia === s.gracz || j.zarzad.includes(s.gracz), kandydat: x.kandydaci[id] ?? null,
    odwolanie: { rada: przeszkodaOdwolania(w, s, id, s.gracz, 'rada'), podpisy: r.tura ? przeszkodaOdwolania(w, s, id, s.gracz, 'podpisy') : null, koszt: r.tura ? kosztPodpisow(w, s, id) : 0, prognoza: g ? { za: g.glosy, potrzeba: g.potrzeba } : null },
    termin: x.terminy.filter((q) => q.id === id).map((q) => ({ typ: q.typ, data: q.data }))[0] ?? null, historia: [...(x.historia[id] ?? [])].reverse(),
  };
}
export type WidokJednostki = ReturnType<typeof widokJednostki>;
