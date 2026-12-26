/** Ekran „Wybory”: kalendarz, wspólne listy na każdej arenie, kampanie i archiwum wyników. */
import { dodajDni } from '../kalendarz.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { dniMiedzy, MAKS_REGIONOW, POZIOMY_GLOWY, wartoscTematu, dataKampanii } from './kampanie.ts';
import { mozeKandydowac, potrzebnePodpisy, szukajKandydata, zgloszeni } from './glowa.ts';
import { ARENY, dataAreny, dniNaListy, naLiscieZ, NAZWY_AREN, ocenPropozycje, porozumienie, progiAreny, przeszkodaPorozumienia, uczciwaCzesc } from './listy.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, partia, type RodzajKampanii, type StanGry, type Swiat } from './stan.ts';
import { KAMPANIE } from './samorzad.ts';
import { KAMPANIE_PE } from './unia.ts';
import { listyAreny, NAZWY_WYBOROW } from './wyniki.ts';

const zaokr = (x: number, n = 1): number => Math.round(x * 10 ** n) / 10 ** n;
const tempo = (x: number): { tekst: string; znak: -1 | 0 | 1 } => (x > 0.06 ? { tekst: 'Kampania nabiera rozpędu', znak: 1 } : x > 0.015 ? { tekst: 'Idzie trochę lepiej, niż zakładał sztab', znak: 1 } : x > -0.015 ? { tekst: 'Zgodnie z planem', znak: 0 } : x > -0.06 ? { tekst: 'Kampania łapie zadyszkę', znak: -1 } : { tekst: 'Kampania się sypie', znak: -1 });

function kampania(w: Swiat, s: StanGry, r: RodzajKampanii) {
  const k = s.kampanie[r];
  const data = dataKampanii(s, r);
  if (!k || !data) return null;
  const moj = k.partie[s.gracz];
  const listy = r === 'glowa' ? [] : listyAreny(s, r, [...grajace(w, s).map((p) => p.id), ...(r === 'samorzad' ? [w.t.kraj.zbiorcza] : [])]);
  const opis = (id: string): { nazwa: string; kolor: string } => {
    if (r === 'glowa') { const o = szukajKandydata(s, s.glowa.wybory?.kandydaci[id] ?? '')?.o; return { nazwa: o ? `${nazwaOsoby(o)} (${partia(s, id).skrot})` : partia(s, id).skrot, kolor: partia(s, id).kolor }; }
    // Koalicja z dawnego sondażu mogła się od tamtej pory rozpaść: wtedy zostaje partia, która ją zgłaszała
    const l = listy.find((x) => x.id === id);
    if (l) return { nazwa: id === w.t.kraj.zbiorcza ? 'lokalne' : l.skrot, kolor: l.kolor };
    const p = partia(s, id.replace(/^koalicja-/, ''));
    return { nazwa: p.skrot, kolor: p.kolor };
  };
  const [poziom, poziomy] = r === 'glowa' ? [s.glowa.wybory?.poziom ?? 0, POZIOMY_GLOWY] as const : r === 'samorzad' ? [s.samorzad.kampania, KAMPANIE] as const : [s.unia.kampania, KAMPANIE_PE] as const;
  return {
    poziom, poziomy: poziomy.map((x) => ({ nazwa: x.nazwa, zl: x.zl })), rodzaj: r, data, dni: dniMiedzy(s.data, data), temat: moj?.temat ?? null, regiony: moj?.regiony ?? [], wyjazdy: moj?.wyjazdy ?? {}, tempo: tempo(moj?.impet ?? 0), maksRegionow: MAKS_REGIONOW, dziennik: [...k.dziennik].reverse(),
    tematy: [...w.t.problemy].map((p) => ({ id: p.id, nazwa: p.nazwa, wartosc: zaokr(100 * wartoscTematu(w, s, s.gracz, p.id)), uwaga: Math.round(s.spoleczenstwo.problemy[p.id]!.uwaga) })).sort((a, b) => b.wartosc - a.wartosc),
    sondaze: k.sondaze.map((x) => ({ data: x.data, wyniki: Object.entries(x.procent).map(([id, procent]) => ({ id, procent, skrot: r === 'glowa' ? partia(s, id).skrot : opis(id).nazwa, nasza: id === s.gracz || !!listy.find((l) => l.id === id)?.czlonkowie.includes(s.gracz), ...opis(id) })).sort((a, b) => b.procent - a.procent) })),
    rywale: grajace(w, s).filter((p) => p.id !== s.gracz && k.partie[p.id] && (r !== 'glowa' || s.glowa.wybory?.kandydaci[p.id])).map((p) => ({ id: p.id, skrot: p.skrot, temat: k.partie[p.id]!.temat, regiony: k.partie[p.id]!.regiony })),
  };
}

export function widokWyborow(w: Swiat, s: StanGry) {
  const sr = srednia(w, s);
  const inne = grajace(w, s).filter((p) => p.id !== s.gracz && p.id !== w.t.kraj.zbiorcza);
  const g = s.glowa;
  const plan = g.wybory;
  const limit = ordynacjaTypu(w.reguly(s).wybory, w.t.kraj.ustroj.wyboryGlowy, s.data, 'dwie-tury').maksKadencji;
  const kalendarz = ([
    { rodzaj: 'parlament', data: s.wybory.data, koniec: s.parlament.koniec, uwaga: s.wybory.przedterminowe ? 'przedterminowe' : null },
    { rodzaj: 'glowa', data: plan?.druga?.data ?? plan?.data ?? null, koniec: g.elekt ? dodajDni(g.do, 5 * 365 - 90) : g.do, uwaga: plan?.druga ? 'druga tura' : g.elekt ? `wybrano: ${nazwaOsoby(g.elekt.osoba)}, urząd od ${g.do.split('-').reverse().join('.')}` : null },
    { rodzaj: 'samorzad', data: dataKampanii(s, 'samorzad'), koniec: s.samorzad.koniec, uwaga: !s.samorzad.data && dataKampanii(s, 'samorzad') ? 'druga tura w miastach' : null },
    { rodzaj: 'unia', data: s.unia.dataWyborow, koniec: s.unia.koniec, uwaga: null },
  ] as const).map((x) => ({ ...x, nazwa: NAZWY_WYBOROW[x.rodzaj], dni: x.data ? dniMiedzy(s.data, x.data) : null })).sort((a, b) => ((a.data ?? a.koniec) < (b.data ?? b.koniec) ? -1 : 1));
  return {
    kalendarz,
    areny: ARENY.map((arena) => {
      const moja = porozumienie(s, arena, s.gracz);
      const zostalo = dniNaListy(w, s, arena);
      return {
        arena, nazwa: NAZWY_AREN[arena], data: dataAreny(s, arena), zostalo: zostalo === 999 ? null : zostalo, prog: progiAreny(w, s, arena), umowa: moja ?? null, inne: s.porozumienia[arena].filter((k) => k !== moja),
        rozmowy: s.rozmowy.filter((r) => r.arena === arena).map((r) => ({ ...r, uczciwie: Math.round(uczciwaCzesc(w, s, arena, s.gracz, r.partner)), tygodni: r.termin - s.tydzien })), oferty: s.oferty.filter((o) => o.arena === arena).map((o) => ({ ...o, doListy: naLiscieZ(s, arena), tygodni: o.termin - s.tydzien, uczciwie: Math.round(uczciwaCzesc(w, s, arena, s.gracz, o.od)) })),
        partie: inne.map((p) => ({ id: p.id, sondaz: zaokr(100 * (sr[p.id] ?? 0)), przeszkoda: przeszkodaPorozumienia(w, s, s.gracz, p.id, arena), uczciwie: Math.round(uczciwaCzesc(w, s, arena, s.gracz, p.id)), lista: ocenPropozycje(w, s, s.gracz, p.id, 'lista', s.gracz, arena), koalicja: ocenPropozycje(w, s, s.gracz, p.id, 'koalicja', s.gracz, arena) })).sort((a, b) => Number(a.przeszkoda !== null) - Number(b.przeszkoda !== null) || b.lista.wynik - a.lista.wynik),
      };
    }),
    kampanie: { glowa: kampania(w, s, 'glowa'), samorzad: kampania(w, s, 'samorzad'), unia: kampania(w, s, 'unia') },
    glowa: plan ? {
      data: plan.data, zamkniete: plan.zamkniete, potrzeba: potrzebnePodpisy(w, s), moj: plan.kandydaci[s.gracz] ?? null, popieramy: plan.poparcia[s.gracz] ?? null, odpadl: plan.odpadli.includes(s.gracz), powszechne: w.ustroj<string>(s, 'ustroj.wyborGlowy') === 'powszechny',
      kandydaci: Object.entries(plan.kandydaci).flatMap(([p, id]) => { const o = szukajKandydata(s, id)?.o; return o ? [{ partia: p, id, nazwa: nazwaOsoby(o), wiek: o.wiek, podpisy: plan.podpisy[p] ?? 0, odpadl: plan.odpadli.includes(p), poparcia: Object.entries(plan.poparcia).filter(([, q]) => q === p).map(([q]) => partia(s, q).skrot), urzeduje: id === g.id }] : []; }),
      ludzie: plan.zamkniete ? [] : [partia(s, s.gracz).lider, ...s.osoby.filter((o) => o.partia === s.gracz)].filter((o) => mozeKandydowac(w, s, o.id) === null).sort((a, b) => b.cechy.charyzma + b.cechy.medialnosc - a.cechy.charyzma - a.cechy.medialnosc).slice(0, 60).map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), wiek: o.wiek, charyzma: Math.round(o.cechy.charyzma), medialnosc: Math.round(o.cechy.medialnosc), kompetencje: Math.round(o.cechy.kompetencje), lider: o.id === partia(s, s.gracz).lider.id })),
      pierwsza: plan.pierwsza ?? null, druga: plan.druga ? { ...plan.druga, partie: inne.filter((p) => !plan.druga!.finalisci.includes(p.id)).map((p) => ({ id: p.id, skrot: p.skrot, poparcie: plan.druga!.poparcia[p.id], proszona: plan.druga!.proszeni.includes(p.id), sondaz: zaokr(100 * (sr[p.id] ?? 0)) })).sort((a, b) => b.sondaz - a.sondaz) } : null,
      zarejestrowani: zgloszeni(w, s).length,
    } : null,
    urzad: { nazwa: w.t.kraj.ustroj.glowa, osoba: nazwaOsoby(g), partia: g.partia, do: g.do, kadencja: g.kadencja, limit, elekt: g.elekt ? { nazwa: nazwaOsoby(g.elekt.osoba), partia: g.elekt.partia, od: g.do } : null },
    archiwum: [...s.wyniki].reverse().map((x) => ({ id: x.id, rodzaj: x.rodzaj, tura: x.tura, tytul: x.tytul, data: x.data, frekwencja: x.frekwencja, listy: x.listy, zwyciezca: x.zwyciezca, dodatkowe: x.dodatkowe, opis: x.opis, regiony: x.regiony })),
  };
}
export type WidokWyborow = ReturnType<typeof widokWyborow>;
