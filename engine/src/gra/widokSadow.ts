/** Co widać na ekranie „Trybunał i sądy”. */
import { ocenaDruku } from './ustawy.ts';
import { KOSZT_AUDYTU } from './sady.ts';
import { mozliweSkargi, nazwaSedziego, orzekajacy, wakaty, watpliwosci } from './trybunal.ts';
import { znajdz, type StanGry, type Swiat } from './stan.ts';

const slowami = (x: number): 'małe' | 'spore' | 'duże' => (x < 0.3 ? 'małe' : x < 0.55 ? 'spore' : 'duże');
export function widokSadow(w: Swiat, s: StanGry) {
  const t = s.trybunal;
  const sedziowie = [...t.sedziowie].sort((a, b) => (a.od < b.od ? -1 : a.od > b.od ? 1 : a.id < b.id ? -1 : 1));
  return {
    nazwa: w.t.kraj.ustroj.trybunal, liczba: w.ustroj<number>(s, 'trybunal.liczba'), pelny: w.ustroj<number>(s, 'trybunal.pelny'), orzeka: orzekajacy(s).length, wakaty: wakaty(w, s), wiekszosc: w.ustroj<{ typ: string }>(s, 'glosowania.sedzia').typ,
    sedziowie: sedziowie.map((x) => ({ id: x.id, nazwa: nazwaSedziego(x), kto: x.kto, od: x.od, do: x.do, prezes: t.prezes?.id === x.id, prezesDo: t.prezes?.id === x.id ? t.prezes.do : null, opinia: x.niezaleznosc > 0.7 ? 'orzeka niezależnie' : x.niezaleznosc > 0.42 ? 'bywa nieprzewidywalny' : 'blisko swojej partii', spor: x.spor ?? null, czeka: (x.slubowanie ?? 0) > s.tydzien, rzadowy: !!s.rzad.udzial[x.kto] })),
    sprawy: t.sprawy.map((x) => ({ id: x.id, tryb: x.tryb, nazwa: x.nazwa, kto: x.kto, data: x.data, tygodni: Math.max(0, x.termin - s.tydzien), czeka: !!x.czeka })).sort((a, b) => a.tygodni - b.tygodni),
    wyroki: [...t.wyroki].reverse().map((x) => ({ id: x.id, tryb: x.tryb, nazwa: x.nazwa, kto: x.kto, data: x.dataWyroku, wynik: x.wynik, ogloszony: x.ogloszony, glosy: x.glosy })),
    odroczone: t.odroczone.map((x) => ({ program: x.program, nazwa: znajdz(w.t.programy, x.program, 'program').nazwa, tygodni: x.tydzien - s.tydzien, wynik: x.wynik })),
    skargi: mozliweSkargi(w, s, s.gracz).map((x) => { const p = s.rzad.programy.find((y) => y.id === x.program)!; const d = { rodzaj: 'program' as const, tresc: [x.program], skala: p.skala ?? 1, kto: p.kto, tryb: 'poselski' as const }; return { ...x, nazwa: znajdz(w.t.programy, x.program, 'program').nazwa, watpliwosci: slowami(watpliwosci(w, s, d)), zdanie: ocenaDruku(w, s, d, s.gracz).wynik }; }).sort((a, b) => a.zdanie - b.zdanie || (a.program < b.program ? -1 : 1)),
    pytania: s.parlament.druki.filter((d) => ['czytanie', 'druga', 'ponownie', 'glowa'].includes(d.etap) && d.rodzaj !== 'konstytucja').map((d) => ({ druk: d.id, nazwa: d.nazwa, kto: d.kto, etap: d.etap, watpliwosci: slowami(watpliwosci(w, s, d)), poproszono: !!t.prosby[d.id] })),
    sady: { sprawy: s.sady.sprawy.map((x) => ({ ...x, tygodni: Math.max(0, x.termin - s.tydzien), moja: x.powod === s.gracz || x.pozwany === s.gracz })), archiwum: [...s.sady.archiwum].reverse().map((x) => ({ ...x, moja: x.powod === s.gracz || x.pozwany === s.gracz })) },
    finanse: { uchybienia: Math.round(s.sady.uchybienia[s.gracz] ?? 0), audyt: KOSZT_AUDYTU, bezSubwencji: s.sady.bezSubwencji[s.gracz]?.do ?? null },
  };
}
export type WidokSadow = ReturnType<typeof widokSadow>;
