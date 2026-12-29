/** Parlament, rząd, ustrój i ludzie: to, co gracz widzi na ekranach. Liczone na żądanie, bo obejmuje setki ocen. */
import { charakter, stosunek, widokWiezi } from './wiezi.ts';
import { srednia } from './sondazeGry.ts';
import { wzorPoprawki } from './poprawki.ts';
import { renoma } from './seniorzy.ts';
import { mowcy, pokrycieExpose, przeszkodaMowy } from './wystapienia.ts';
import { glosOsoby, opisWiekszosci, prognozaGlosowania, type Stanowisko } from './glosowania.ts';
import { progKlubu } from './kadencja.ts';
import { mandaty, osoba, wIzbie, wszyscy, zyciorys, type Czlowiek } from './osoby.ts';
import { checKoalicji, czerwoneLinie, funkcjaMinistra, kosztProgramow, partiaResortu, podzialTek, postulatyPartii, prognozaRzadu, przeszkodaNieufnosci, wiekszoscIzby, zapleczeRzadu, zebranySklad } from './rzad.ts';
import { partia, type Glos, nazwaOsoby, znajdz, type Druk, type Glosowanie, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import { budzetProgramow, izbaPl, komisjaDruku, KONCOWE, MIN_NOWA, obowiazuje, ocenaDruku, opisTrybu, prognozaDruku, przeszkodaProjektu, skladKomisji, stanowisko, szefRzadu, wymaganaWiekszosc, zdanieRzadu, type NowyProjekt } from './ustawy.ts';

const kluby = (w: Swiat, s: StanGry, izba: 0 | 1): string[] => { const m = mandaty(s, izba); return Object.keys(m).filter((p) => p !== w.t.kraj.zbiorcza && m[p]).sort((a, b) => m[b]! - m[a]! || (a < b ? -1 : 1)); };
const krotko = (s: StanGry, id: string | null) => { const x = osoba(s, id); return x ? { id: x.o.id, nazwa: nazwaOsoby(x.o), partia: x.partia, plec: x.o.plec, wiek: x.o.wiek } : null; };
const pokazGlosowanie = (g: Glosowanie) => { const { odstepstwa: _, sklad: _2, ...reszta } = g; return { ...reszta, wymog: opisWiekszosci(g.wiekszosc) }; };
/** Miejsce partii od lewej do prawej strony sali: suma jej poglądów na wszystkich osiach. Kto nie ma własnych poglądów, siada pośrodku. */
export const stronaSali = (w: Swiat, s: StanGry, partia: string): number => (s.nastroje.pozycje[partia] ?? w.t.model.osie.map(() => 4)).reduce((a, b) => a + b, 0);
/** Kto gdzie siedzi: sektory od lewicy do prawicy, w sektorze najpierw osoby z funkcjami. */
export function miejscaNaSali(w: Swiat, s: StanGry, ludzie: readonly Czlowiek[], znaki: (id: string) => RodzajZnaku[]) {
  const strona = Object.fromEntries([...new Set(ludzie.map((x) => x.partia))].map((p) => [p, stronaSali(w, s, p)]));
  return ludzie.map((x) => ({ id: x.o.id, nazwa: nazwaOsoby(x.o), partia: x.partia, plec: x.o.plec, wiek: x.o.wiek, znaki: znaki(x.o.id) }))
    .sort((a, b) => strona[a.partia]! - strona[b.partia]! || (a.partia < b.partia ? -1 : a.partia > b.partia ? 1 : 0) || b.znaki.length - a.znaki.length || (a.id < b.id ? -1 : 1));
}
type RodzajZnaku = 'lider' | 'premier' | 'minister' | 'marszalek' | 'wicemarszalek' | 'szef';
/** Funkcje, które widać na sali. Najważniejsza na początku. */
function znakiOsoby(s: StanGry): (id: string) => RodzajZnaku[] {
  const ministrowie = new Set(Object.values(s.rzad.ministrowie));
  const wice = new Set(s.parlament.wicemarszalkowie.flat());
  const szefowie = new Set(Object.values(s.parlament.przewodniczacy));
  const liderzy = new Set(s.partie.map((p) => p.lider.id));
  return (id) => [
    ...(s.parlament.marszalkowie.includes(id) ? ['marszalek' as const] : []), ...(s.rzad.premier === id ? ['premier' as const] : []), ...(liderzy.has(id) ? ['lider' as const] : []),
    ...(szefowie.has(id) ? ['szef' as const] : []), ...(ministrowie.has(id) ? ['minister' as const] : []), ...(wice.has(id) ? ['wicemarszalek' as const] : []),
  ];
}
/** Wszystkie głosowania tej gry, które jeszcze pamiętamy, od najnowszego. */
const wszystkieGlosowania = (s: StanGry): { g: Glosowanie; druk?: number }[] => [...s.parlament.glosowania.map((g) => ({ g })), ...s.parlament.druki.flatMap((d) => d.glosowania.map((g) => ({ g, druk: d.id })))].sort((a, b) => b.g.id - a.g.id);
const mandatOd = (w: Swiat, x: Czlowiek, izba: 0 | 1, start: string): string => { const n = izbaPl(w, izba); return x.o.kariera.find((e) => (e.funkcja === n.czlonek || e.funkcja === n.czlonkini) && !e.do)?.od ?? start; };
/** Głos każdej osoby w wybranym głosowaniu: tylko dla obecnego składu izby. */
export function glosyNaSali(w: Swiat, s: StanGry, id: number): Record<string, string> {
  const x = wszystkieGlosowania(s).find((y) => y.g.id === id)?.g;
  if (!x) return {};
  return Object.fromEntries(wIzbie(s, x.izba).flatMap((o) => { const k = glosOsoby(x, o, mandatOd(w, o, x.izba, s.parlament.od)); return k === null ? [] : [[o.o.id, k] as const]; }));
}
const powody = (o: Stanowisko) => o.powody.slice(0, 4).map((p) => ({ tekst: p.tekst, za: p.sila > 0 }));

export function widokParlamentu(w: Swiat, s: StanGry) {
  const { t } = w;
  const [m0, m1] = [mandaty(s, 0), mandaty(s, 1)];
  const [k0, k1] = [kluby(w, s, 0), kluby(w, s, 1)];
  const ja = s.gracz;
  const znaki = znakiOsoby(s);
  const druki = [...s.parlament.druki].reverse().slice(0, 60).map((d) => {
    const trwa = !KONCOWE.has(d.etap);
    const izba = d.etap === 'druga' ? 1 : 0;
    const komisja = komisjaDruku(w, d);
    return {
      wnioski: d.wnioski.map((x) => ({ nr: x.nr, kto: x.kto, stan: x.stan, wynik: x.wynik ?? null, nazwa: wzorPoprawki(w, x).nazwa, opis: wzorPoprawki(w, x).opis })), budzet: d.budzet ?? null, przebieg: d.przebieg, decyzja: d.decyzja ?? null,
      id: d.id, rodzaj: d.rodzaj, nazwa: d.nazwa, nowa: !!d.nowa, tresc: d.tresc, skala: d.skala, kto: d.kto, tryb: opisTrybu(w, s, d), etap: d.etap, data: d.data, tygodni: d.termin - s.tydzien, izba, trwa, moj: d.kto === ja, rozmowy: d.rozmowy,
      komisja: { nazwa: znajdz(t.komisje, komisja, 'komisja').nazwa, partia: s.parlament.komisje[komisja] ?? null }, referendum: d.referendum ?? null,
      glosowania: d.glosowania.map(pokazGlosowanie),
      moje: s.parlament.stanowiska[d.id] ?? null, sprawozdawca: d.sprawozdawca ?? null, grunt: Math.round(100 * (d.grunt ?? 0)), wKomisji: trwa && d.etap === 'komisja' && d.rodzaj !== 'konstytucja',
      ...(trwa ? {
        wymog: opisWiekszosci(wymaganaWiekszosc(w, s, d, izba)), prognoza: prognozaDruku(w, s, d, izba),
        stanowiska: (izba ? k1 : k0).map((p) => { const o = stanowisko(w, s, d, p); return { partia: p, ile: (izba ? m1 : m0)[p]!, glos: o.glos, umowa: d.umowy[p] === 'za', niepewny: Math.abs(o.wynik) < 0.5, powody: powody(o) }; }),
      } : { wymog: '', prognoza: null, stanowiska: [] }),
    };
  });
  return {
    kadencja: s.parlament.kadencja, od: s.parlament.od, koniec: s.parlament.koniec, dyscyplina: s.parlament.dyscyplina,
    izby: ([0, 1] as const).map((i) => ({
      ...izbaPl(w, i), razem: s.parlament.pelnySklad[i], kluby: [...(i ? k1 : k0), ...((i ? m1 : m0)[t.kraj.zbiorcza] ? [t.kraj.zbiorcza] : [])]
        .map((p) => ({ partia: p, ile: (i ? m1 : m0)[p]!, grupa: s.parlament.grupy[`${i}/${p}`] ?? null, szef: krotko(s, s.parlament.przewodniczacy[`${i}/${p}`] ?? null) })),
      sala: miejscaNaSali(w, s, wIzbie(s, i), znaki),
      progi: { klub: progKlubu(w, s, i), kolo: w.ustroj<number>(s, 'progi.kolo') },
      szef: krotko(s, s.parlament.marszalkowie[i]), zastepcy: s.parlament.wicemarszalkowie[i].map((x) => krotko(s, x)).filter((x) => x !== null),
      komisje: t.komisje.filter((k) => k.izba === i).map((k) => ({ id: k.id, nazwa: k.nazwa, partia: s.parlament.komisje[k.id] ?? null, sala: miejscaNaSali(w, s, skladKomisji(s, k.id, i), znaki) })),
    })),
    druki, glosowania: wszystkieGlosowania(s).slice(0, 60).map(({ g, druk }) => ({ ...pokazGlosowanie(g), druk: druk ?? null })),
    wKlubie: ([0, 1] as const).map((i) => wIzbie(s, i).filter((x) => x.partia === ja).map((x) => ({ id: x.o.id, nazwa: nazwaOsoby(x.o), opis: `negocjacje ${Math.round(x.o.cechy.negocjacje)}, lojalność ${x.lider ? 100 : Math.round(x.o.lojalnosc)}` })).sort((a, b) => (a.nazwa < b.nazwa ? -1 : 1))),
    sledcza: s.parlament.sledcza ? { cel: s.parlament.sledcza.cel, problem: znajdz(t.problemy, s.parlament.sledcza.problem, 'problem').nazwa, przewodniczy: krotko(s, s.parlament.sledcza.przewodniczy), tygodni: s.parlament.sledcza.do - s.tydzien } : null,
    archiwum: s.archiwum,
  };
}
export type WidokParlamentu = ReturnType<typeof widokParlamentu>;

/** Kto dziś kieruje państwem: karta na pulpicie i galeria nad salą. */
export function widokPanstwa(w: Swiat, s: StanGry) {
  const u = w.t.kraj.ustroj;
  const g = s.glowa;
  const swoj = !!s.rzad.udzial[g.partia];
  return {
    glowa: { tytul: u.glowa, id: g.id, nazwa: nazwaOsoby(g), partia: g.partia, plec: g.plec, wiek: g.wiek, do: g.do, od: g.kariera.find((e) => e.funkcja === u.glowa && !e.do)?.od ?? null, swoj, wybory: g.wybory?.data ?? null },
    kancelaria: u.kancelaria.flatMap((x) => { const o = g.kancelaria[x.id]; return o ? [{ stanowisko: x.nazwa, id: o.id, nazwa: nazwaOsoby(o), plec: o.plec, wiek: o.wiek }] : []; }),
    szef: krotko(s, s.rzad.premier), ustepuje: s.rzad.ustepuje, marszalkowie: ([0, 1] as const).map((i) => ({ izba: izbaPl(w, i).marszalek, osoba: krotko(s, s.parlament.marszalkowie[i]) })),
    ministrowie: w.t.resorty.flatMap((r) => { const o = krotko(s, s.rzad.ministrowie[r.id] ?? null); return o ? [{ ...o, resort: r.nazwa }] : []; }),
  };
}
/** Relacja z jednego głosowania: ludzie na sali albo w komisji i głos każdego z nich. */
export function transmisja(w: Swiat, s: StanGry, id: number) {
  const x = wszystkieGlosowania(s).find((y) => y.g.id === id);
  if (!x) return null;
  const { g } = x;
  const znaki = znakiOsoby(s);
  const start = s.parlament.od;
  const ludzie = g.sklad ? g.sklad.map((i) => osoba(s, i)).filter((o) => !!o) : wIzbie(s, g.izba);
  const glosy = Object.fromEntries(ludzie.flatMap((o) => { const k = glosOsoby(g, o, mandatOd(w, o, g.izba, start)); return k === null ? [] : [[o.o.id, k] as const]; }));
  return {
    g: { ...pokazGlosowanie(g), druk: x.druk ?? null }, glosy, komisja: g.komisja ? znajdz(w.t.komisje, g.komisja, 'komisja').nazwa : null, izba: izbaPl(w, g.izba).m, razem: g.sklad ? ludzie.length : s.parlament.pelnySklad[g.izba],
    sala: miejscaNaSali(w, s, ludzie, znaki),
  };
}
export type Transmisja = NonNullable<ReturnType<typeof transmisja>>;
/** Mównica: co wolno powiedzieć w tym tygodniu, kto może to zrobić i co już padło. */
export function widokMownicy(w: Swiat, s: StanGry) {
  const ja = s.gracz;
  return {
    okazje: w.t.wystapienia.okazje.filter((o) => o.kto !== 'glowa' && o.id !== 'debata').map((o) => ({ ...o, przeszkoda: przeszkodaMowy(w, s, ja, o.id) })),
    mowcy: mowcy(s, ja).slice(0, 12).map((x) => ({ id: x.o.id, nazwa: nazwaOsoby(x.o), lider: x.lider, cechy: x.o.cechy })),
    mowy: [...s.mowy].reverse().slice(0, 40).map((m) => ({ ...m, okazja: m.okazja === 'expose' ? 'Exposé' : znajdz(w.t.wystapienia.okazje, m.okazja, 'wystąpienie').nazwa, ton: znajdz(w.t.wystapienia.tony, m.ton, 'ton').nazwa })),
    expose: s.rzad.expose ? { ...s.rzad.expose, priorytety: s.rzad.expose.priorytety.map((p) => ({ id: p, nazwa: znajdz(w.t.problemy, p, 'problem').nazwa, wtedy: Math.round(s.rzad.expose!.poziomy[p]!), teraz: Math.round(s.spoleczenstwo.problemy[p]!.poziom), wBudzecie: pokrycieExpose(s, s.rzad.expose!).includes(p) })), rozliczenieZa: Math.max(0, 52 - (s.tydzien - s.rzad.expose.tydzien)) } : null,
  };
}
export type WidokMownicy = ReturnType<typeof widokMownicy>;

/** Katalog projektów z przewidywanym wynikiem, zanim gracz cokolwiek złoży. */
export function katalogProjektow(w: Swiat, s: StanGry, rodzaj: Druk['rodzaj']) {
  const ja = s.gracz;
  const prognoza = (n: NowyProjekt) => {
    const czesc = { ...n, skala: 1, kto: ja };
    const klub = (p: string): Stanowisko => ocenaDruku(w, s, czesc, p);
    const wiekszosc = wymaganaWiekszosc(w, s, { rodzaj, etap: 'czytanie' });
    const r = prognozaGlosowania(w, s, { izba: 0, wiekszosc, klub, rzad: zdanieRzadu(s, klub) });
    return { za: r.za, przeciw: r.przeciw, potrzeba: r.potrzeba, chetni: kluby(w, s, 0).filter((p) => p !== ja && klub(p).glos === 'za'), ocena: Math.round(10 * (ocenaDruku(w, s, { ...czesc, kto: '', tryb: 'obywatelski' }, ja).wynik)) / 10 };
  };
  const tryby = rodzaj === 'konstytucja' ? ['poselski', 'drugiej-izby'] as const : ['poselski', 'obywatelski', 'drugiej-izby'] as const;
  const opis = (id: string) => ({ przeszkody: Object.fromEntries(tryby.map((tryb) => [tryb, przeszkodaProjektu(w, s, ja, { rodzaj, tresc: [id], tryb })])) as Partial<Record<Druk['tryb'], string | null>>, ...prognoza({ rodzaj, tresc: [id], tryb: 'poselski' }) });
  if (rodzaj === 'program') return w.programy(s).filter((p) => p.tryb === 'ustawa' && !s.rzad.programy.some((x) => x.id === p.id)).map((p) => ({ id: p.id, ...opis(p.id) }));
  if (rodzaj === 'uchylenie') return s.rzad.programy.map((p) => ({ id: p.id, ...opis(p.id) }));
  return w.t.ustroj.filter((z) => rodzaj === 'konstytucja' || z.droga === 'ustawa').map((z) => ({ id: z.id, ...opis(z.id) }));
}

/** Ocena całego pakietu zmian ustroju: kto poprze i czego brakuje. */
export function ocenaPakietu(w: Swiat, s: StanGry, n: NowyProjekt) {
  const klub = (p: string): Stanowisko => ocenaDruku(w, s, { ...n, skala: 1, kto: s.gracz }, p);
  const wynik = (izba: 0 | 1) => prognozaGlosowania(w, s, { izba, wiekszosc: wymaganaWiekszosc(w, s, { rodzaj: n.rodzaj, etap: 'czytanie' }, izba), klub, rzad: zdanieRzadu(s, klub) });
  return { przeszkoda: przeszkodaProjektu(w, s, s.gracz, n), izby: n.tresc.length ? [wynik(0), wynik(1)] : [], wymog: ([0, 1] as const).map((i) => opisWiekszosci(wymaganaWiekszosc(w, s, { rodzaj: n.rodzaj, etap: 'czytanie' }, i))), kluby: n.tresc.length ? kluby(w, s, 0).map((p) => { const o = klub(p); return { partia: p, ile: mandaty(s, 0)[p]!, glos: o.glos, powody: powody(o) }; }) : [] };
}

export function widokUstroju(w: Swiat, s: StanGry) {
  const u = <T>(id: string): T => w.ustroj<T>(s, id);
  const wiek = (id: string): string => opisWiekszosci(u<Wiekszosc>(id));
  const [a, b] = [w.ordynacjaList(s), w.ordynacjaDrugiej(s)];
  const g = s.glowa;
  return {
    minNowa: MIN_NOWA, zmiany: w.t.ustroj.map((z) => ({ id: z.id, obowiazuje: obowiazuje(w, s, z) })),
    metoda: a.metoda, prog: a.prog, mandaty: s.parlament.pelnySklad, mandatyPotem: [[...w.okregi(s).values()].reduce((x, y) => x + y, 0), b.sklad.typ === 'stala' ? b.sklad.liczba : null], kadencjaLat: a.kadencjaLat,
    weto: wiek('glosowania.weto'), konstytucja: [wiek('glosowania.konstytucja'), wiek('glosowania.konstytucjaDruga')], nieufnosc: wiek('glosowania.nieufnosc'), konstruktywne: u<boolean>('ustroj.konstruktywne'), glowaPowszechnie: u<string>('ustroj.wyborGlowy') === 'powszechny', limitDlugu: u<number>('ustroj.limitDlugu'),
    glowa: { tytul: w.t.kraj.ustroj.glowa, id: g.id, nazwa: nazwaOsoby(g), partia: g.partia, do: g.do, kadencja: g.kadencja, wybory: g.wybory ? { data: g.wybory.data, moj: krotko(s, g.wybory.kandydaci[s.gracz] ?? null) } : null, ostatnie: g.ostatnie ?? null },
    historia: s.zmianyRegul.map((z) => ({ od: z.od, podstawa: z.podstawa, regula: z.regula })), uchwalone: s.parlament.druki.filter((d) => d.etap === 'obowiazuje' && (d.rodzaj === 'ustroj' || d.rodzaj === 'konstytucja')).map((d) => ({ id: d.id, nazwa: d.nazwa, tresc: d.tresc })),
  };
}

export function widokRzadu(w: Swiat, s: StanGry) {
  const { t } = w;
  const ja = s.gracz;
  const m = mandaty(s, 0);
  const p = s.rzad.proces;
  const zajeci = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie)]);
  const wRzadzie = !!s.rzad.udzial[ja];
  const tworze = p?.kandydat === ja;
  const zebrani = zebranySklad(s);
  const krokWiekszosc = p ? w.ustroj<Wiekszosc>(s, p.krok === 3 ? 'glosowania.zaufanieOstatnie' : 'glosowania.zaufanie') : null;
  return {
    rada: t.kraj.ustroj.rada, szef: { partia: szefRzadu(s), osoba: krotko(s, s.rzad.premier) }, ustepuje: s.rzad.ustepuje, tygodni: s.tydzien - s.rzad.od, zaplecze: zapleczeRzadu(s), wiekszosc: wiekszoscIzby(s), jestemSzefem: szefRzadu(s) === ja, wRzadzie,
    koszt: Math.round(10 * kosztProgramow(w, s)) / 10, budzet: budzetProgramow(w, s),
    koalicjanci: Object.keys(s.rzad.udzial).map((id) => ({ partia: id, mandaty: m[id] ?? 0, umowa: s.rzad.umowa[id] ?? null, zadowolenie: s.rzad.zadowolenie[id] === undefined ? null : Math.round(s.rzad.zadowolenie[id]), postulaty: s.rzad.postulaty.filter((q) => q.partia === id).map((q) => ({ nazwa: znajdz(t.programy, q.program, 'program').nazwa, spelniony: q.spelniony })) })),
    resorty: t.resorty.map((r) => {
      const o = osoba(s, s.rzad.ministrowie[r.id] ?? null);
      return {
        id: r.id, nazwa: r.nazwa, waga: r.waga, minister: krotko(s, o?.o.id ?? null), partia: partiaResortu(s, r.id), kompetencje: o ? o.o.cechy.kompetencje : null, od: o?.o.kariera.find((e) => e.funkcja === funkcjaMinistra(w, r.id) && !e.do)?.od ?? null, priorytet: s.rzad.priorytety[r.id] ?? null,
        problemy: r.problemy.map((id) => { const d = znajdz(t.problemy, id, 'problem'); const x = s.spoleczenstwo.problemy[id]!; return { id, nazwa: d.nazwa, poziom: Math.round(x.poziom), zmiana: Math.round(x.poziom - (s.historia[Math.max(0, s.historia.length - 9)]?.problemy[id] ?? x.poziom)), uwaga: Math.round(x.uwaga) }; }),
        programy: s.rzad.programy.filter((q) => r.problemy.includes(znajdz(t.programy, q.id, 'program').problem)).map((q) => znajdz(t.programy, q.id, 'program').nazwa),
      };
    }),
    kandydaci: wRzadzie ? s.osoby.filter((o) => o.partia === ja && !zajeci.has(o.id) && !s.parlament.marszalkowie.includes(o.id)).sort((a, b) => b.cechy.kompetencje - a.cechy.kompetencje).slice(0, 25).map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), kompetencje: o.cechy.kompetencje, uczciwosc: o.cechy.uczciwosc })) : [],
    proces: p?.kandydat ? {
      krok: p.krok, kandydat: p.kandydat, tygodni: p.termin - s.tydzien, wymog: opisWiekszosci(krokWiekszosc!), tworze, sklad: zebrani, mandaty: zebrani.reduce((a, x) => a + (m[x] ?? 0), 0), prognoza: prognozaRzadu(w, s, zebrani, krokWiekszosc!),
      oferty: Object.entries(p.oferty).map(([id, o]) => ({ partia: id, zgoda: p.odpowiedzi[id] ?? null, ...o })),
      zaproszenie: !tworze && p.oferty[ja] && p.odpowiedzi[ja] === undefined ? { oferta: p.oferty[ja], rozmowy: p.rozmowy?.[ja] ? { runda: p.rozmowy[ja].runda, cierpliwosc: p.rozmowy[ja].cierpliwosc, historia: p.rozmowy[ja].historia } : null, postulaty: postulatyPartii(w, s, ja, 8), linie: czerwoneLinie(w, s, ja, p.kandydat) } : null,
      partnerzy: tworze ? kluby(w, s, 0).filter((x) => x !== ja && !zebrani.includes(x)).map((x) => {
        const sklad = [...zebrani, x];
        const c = checKoalicji(w, s, x, sklad);
        const zajete = new Set(Object.entries(p.oferty).filter(([id]) => p.odpowiedzi[id]).flatMap(([, o]) => o.teki));
        return { partia: x, mandaty: m[x]!, nastawienie: c.wynik > 0.6 ? 'chętna' : c.wynik > 0 ? 'do rozmowy' : c.wynik > -0.8 ? 'niechętna' : 'odmówi', powody: c.powody, rozmowy: p.rozmowy?.[x] ?? null, linie: czerwoneLinie(w, s, x, ja), prosi: { teki: podzialTek(w, s, sklad)[x]!.filter((r) => !zajete.has(r)), postulaty: postulatyPartii(w, s, x, 4) } };
      }) : [],
    } : null,
    nieufnosc: przeszkodaNieufnosci(w, s, ja),
  };
}
export type WidokRzadu = ReturnType<typeof widokRzadu>;

/** Obecna funkcja człowieka, najważniejsza na początku. */
function funkcja(w: Swiat, x: Czlowiek): string {
  const f = x.o.kariera.filter((e) => !e.do && e.od !== e.do).map((e) => e.funkcja);
  const [i0, i1] = [izbaPl(w, 0), izbaPl(w, 1)];
  const zwykle = [i0.czlonek, i0.czlonkini, i1.czlonek, i1.czlonkini];
  return [...f.filter((y) => !zwykle.includes(y)), ...f.filter((y) => zwykle.includes(y))].join(', ') || (x.partia === w.t.kraj.zbiorcza ? 'bez funkcji' : 'w zapleczu partii');
}
export function widokLudzi(w: Swiat, s: StanGry, id?: string) {
  const l = wszyscy(s).filter((x) => !id || x.partia === id);
  const wazny = (x: Czlowiek): number => (x.o.id === s.rzad.premier ? 9 : 0) + (x.lider ? 7 : 0) + (Object.values(s.rzad.ministrowie).includes(x.o.id) ? 5 : 0) + (s.parlament.marszalkowie.includes(x.o.id) ? 6 : 0) + (s.parlament.wicemarszalkowie.flat().includes(x.o.id) ? 3 : 0) + (x.o.izba === 0 ? 1 : x.o.izba === 1 ? 1.1 : 0) + x.o.cechy.medialnosc / 200;
  return l.map((x) => ({ id: x.o.id, nazwa: nazwaOsoby(x.o), partia: x.partia, wiek: x.o.wiek, region: x.o.region, izba: x.o.izba, funkcja: funkcja(w, x), waga: wazny(x), lojalnosc: x.partia === s.gracz && !x.lider ? Math.round(x.o.lojalnosc) : null })).sort((a, b) => b.waga - a.waga);
}
const dawny = (s: StanGry, id: string): Czlowiek | undefined => { const o = s.seniorzy.find((y) => y.id === id); return o && { o, partia: o.partia, lider: false, zaRzadem: false }; };
const GLOS_Z_KODU: Readonly<Record<string, Glos>> = { z: 'za', p: 'przeciw', w: 'wstrzymuje' };
export function widokOsoby(w: Swiat, s: StanGry, id: string) {
  const g = s.glowa;
  const urzednik = Object.values(g.kancelaria).find((o) => o.id === id);
  const x: Czlowiek | undefined = g.id === id || urzednik ? { o: urzednik ?? g, partia: g.partia, lider: false, zaRzadem: false } : osoba(s, id) ?? dawny(s, id);
  if (!x) return null;
  const { o } = x;
  const ch = charakter(w, o);
  const mandat = o.izba === 0 || o.izba === 1 || x.lider;
  // Ostatnie głosowania tej osoby: jak głosuje i czy słucha klubu
  const glosy = mandat ? wszystkieGlosowania(s).map(({ g: v }) => v).sort((a, b) => b.id - a.id).slice(0, 60).flatMap((v) => { if (v.kandydaci || v.komisja) return []; const kod = glosOsoby(v, x, mandatOd(w, x, v.izba, s.parlament.od)); if (kod === null) return []; const k = GLOS_Z_KODU[kod[0]!] ?? 'nieobecny'; const st = v.kluby[x.partia]?.stanowisko; return [{ id: v.id, sprawa: v.sprawa, data: v.data, glos: k, zKlubem: !st || st === 'wolne' || k === 'nieobecny' || k === st }]; }) : [];
  const prowadzi = s.parlament.druki.filter((d) => d.sprawozdawca === o.id).slice(-5).reverse().map((d) => ({ nazwa: d.nazwa, etap: d.etap }));
  return {
    charakter: { usposobienie: ch.usposobienie, cel: ch.cel, slabosc: ch.slabosc }, wiezi: widokWiezi(s, o.id), pamiec: [...(s.ludzie?.pamiec[o.id] ?? [])].reverse(), slawa: Math.round(s.ludzie?.slawa[o.id] ?? 0), slawaLidera: Math.round(s.ludzie?.slawa[partia(s, s.gracz).lider.id] ?? 0),
    poziomAmbicji: x.partia === s.gracz ? Math.round(o.ambicja) : null, naSali: { glosow: glosy.length, zKlubem: glosy.length ? Math.round((100 * glosy.filter((y) => y.zKlubem).length) / glosy.length) : null, obecnosc: glosy.length ? Math.round((100 * glosy.filter((y) => y.glos !== 'nieobecny').length) / glosy.length) : null }, glosy: glosy.slice(0, 10), prowadzi,
    doLidera: x.partia === s.gracz && !x.lider ? Math.round(stosunek(s, o.id, partia(s, s.gracz).lider.id)) : null, nastepca: s.ludzie?.nastepca?.id === o.id,
    renoma: renoma(w, s, o, x.partia, srednia(w, s)),
    id, nazwa: nazwaOsoby(o), partia: x.partia, wiek: o.wiek, plec: o.plec, region: znajdz(w.t.swiat.wojewodztwa, o.region, 'region').nazwa, funkcja: funkcja(w, x), lider: x.lider, cechy: o.cechy, przeszlosc: w.t.przeszlosci.find((p) => p.id === o.przeszlosc)?.nazwa ?? '',
    ...zyciorys(w, s, x), swoj: x.partia === s.gracz, poziomLojalnosci: x.partia === s.gracz && !x.lider ? Math.round(o.lojalnosc) : null,
  };
}
