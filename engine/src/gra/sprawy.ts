/** Sprawy parlamentu i rządu, w których decyduje lider. Każda ma termin i rozsądny wybór domyślny: brak odpowiedzi nie psuje gry. */
import { poOdejsciu } from './wiezi.ts';
import { rozstrzygnijFabule } from './fabuly.ts';
import { rozstrzygnijEpoke } from './epoki.ts';
import { rozstrzygnijSlowa } from './slowa.ts';
import { rozstrzygnijWstrzas } from './wstrzasy.ts';
import { rozstrzygnijBudowe } from './projekty.ts';
import { rozstrzygnijCel } from './grafik.ts';
import { rozstrzygnijFrakcje } from './frakcje.ts';
import { podziel } from './kadencja.ts';
import { rozstrzygnijSad } from './sady.ts';
import { rozstrzygnijTrybunal } from './trybunal.ts';
import { przyjmijZadania, zaprosDoRzadu } from './koalicja.ts';
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { NAZWA_GLOSU } from './glosowania.ts';
import { mandaty, przenies, nowyDom, uzupelnijZaplecze } from './osoby.ts';
import { prawybory, rozstrzygnijPrzywodztwo } from './wyscigi.ts';
import { checKoalicji, kosztProgramow, najlepszaKoalicja, odpowiedzRzadowi, partiaResortu, podzialTek, postulatyPartii, programyRzadu, uruchomProgram, czerwoneLinie, zebranySklad, powolajMinistra, wiekszoscIzby, wobecRzadu } from './rzad.ts';
import { faza, zmienOcene } from './skutki.ts';
import { kandydatNaUrzad } from './osoby.ts';
import { rozstrzygnijGwiazde } from './gwiazdy.ts';
import { rozstrzygnijPrzejecie } from './upadki.ts';
import { rozstrzygnijUnie } from './unia.ts';
import { mld, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Druk, type Glos, type Osoba, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import { drukId, KONCOWE, ocenaDruku, prognozaDruku, spelnij, szefRzadu, wniesProjekt, wToku } from './ustawy.ts';

import { ustalObrone } from './sledcza.ts';
import { rozstrzygnijSpolke } from './spolki.ts';
import { rozstrzygnijOrganizacje } from './organizacje.ts';
import { rozstrzygnijKryzys } from './kryzysy.ts';
import { rozstrzygnijDyplomacje } from './dyplomacja.ts';
import { szefKlubu } from './odprawa.ts';
import { rozstrzygnijDebate } from './debaty.ts';
import { drukBudzetu, propozycjaBudzetu } from './budzet.ts';
import { zlozBudzet } from './posiedzenie.ts';
import { rozstrzygnijInterakcje } from './interakcje.ts';
import { rozstrzygnijKoalicjeLokalna, rozstrzygnijLokalna } from './samorzad.ts';
import { rozstrzygnijDawnaSprawe } from './dawneSprawy.ts';
import { rozstrzygnijOdplyw } from './przeplywy.ts';
import { rozstrzygnijBoom } from './rozped.ts';
import { rozstrzygnijZarzad } from './zarzad.ts';
import { rozstrzygnijDruga, wystawKandydata } from './glowa.ts';
import { rozstrzygnijZdarzenieKampanii } from './kampanie.ts';

type Opcja = Sprawa['opcje'][number];
const dodaj = (s: StanGry, x: Omit<Sprawa, 'dane'> & { dane?: Sprawa['dane'] }): void => { if (!s.sprawy.some((y) => y.klucz === x.klucz)) s.sprawy.push({ dane: {}, ...x }); };
const o = (id: string, tekst: string, opis: string): Opcja => ({ id, tekst, opis });
const skr = (s: StanGry, id: string): string => partia(s, id).skrot;
const niedawno = (s: StanGry, k: string, n: number): boolean => s.tydzien - (s.parlament.wnioski[k] ?? -999) < n;
const odnotuj = (s: StanGry, k: string): void => { s.parlament.wnioski[k] = s.tydzien; };

/** Druk dochodzi do głosowania. Karta powstaje tylko wtedy, gdy decyzja klubu ma znaczenie. */
export function sprawaGlosowania(w: Swiat, s: StanGry, d: Druk): void {
  const ja = s.gracz;
  const moi = mandaty(s, 0)[ja] ?? 0;
  if (!moi || d.kto === ja || s.parlament.stanowiska[d.id]) return;
  const x = ocenaDruku(w, s, d, ja);
  const dlug = s.parlament.wnioski[`dlug/${ja}/${d.kto}`] !== undefined;
  const p = prognozaDruku(w, s, d);
  const brakuje = p.potrzeba - p.za;
  if (dlug && x.glos !== 'za') {
    dodaj(s, {
      klucz: `druk/${d.id}`, typ: 'dlug', tytul: `${skr(s, d.kto)} prosi o wzajemność`, termin: d.termin, domyslna: 'za', dane: { druk: d.id },
      tekst: `Pomogli wam wcześniej. Teraz liczą na wasze głosy przy projekcie: ${d.nazwa}. ${x.powody[0]?.tekst ?? ''}.`,
      opcje: [o('za', 'Dotrzymujemy słowa', 'Głosujemy za. Relacje rosną, część klubu się krzywi.'), o('przeciw', 'Nie tym razem', 'Relacje i wiarygodność mocno spadną.')],
    });
    return;
  }
  const wymiana = brakuje > 0 && brakuje <= moi && x.glos !== 'za' && x.wynik > -1.6 && d.tryb !== 'obywatelski';
  // Zwykłe głosowania omawia odprawa przed posiedzeniem. Osobna karta jest tylko wtedy, gdy można się targować albo chodzi o ustrój państwa
  if (!(d.rodzaj === 'konstytucja' || wymiana) || s.sprawy.length >= 4) return;
  const moj = wToku(s).find((y) => y.kto === ja && !y.umowy[d.kto] && ocenaDruku(w, s, y, d.kto).glos !== 'za');
  dodaj(s, {
    klucz: `druk/${d.id}`, typ: 'glosowanie', tytul: `Jak głosujemy? ${d.nazwa}`, termin: d.termin, domyslna: 'szef', dane: { druk: d.id, ...(moj ? { moj: moj.id } : {}) },
    tekst: `Druk nr ${d.id}, zgłasza ${partia(s, d.kto).nazwa}. Sztab liczy: ${p.za} za, ${p.przeciw} przeciw, potrzeba ${p.potrzeba}. ${szefKlubu(s).nazwa} (szef klubu) radzi: ${NAZWA_GLOSU[x.glos]}. ${x.powody.slice(0, 2).map((y) => y.tekst).join('. ')}.`,
    opcje: [
      o('szef', `Jak radzi szef klubu: ${NAZWA_GLOSU[x.glos]}`, 'Klub zna powody i nie będzie szemrał.'),
      o('za', 'Za', x.wynik < -0.7 ? 'Wbrew programowi: spadnie wiarygodność i lojalność klubu.' : 'Klub poprze projekt.'), o('przeciw', 'Przeciw', x.wynik > 0.7 ? 'Wbrew programowi: spadnie wiarygodność i lojalność klubu.' : 'Klub zagłosuje przeciw.'),
      o('wstrzymuje', 'Wstrzymujemy się', 'Bezpiecznie, ale bez zysku.'), o('wolne', 'Bez dyscypliny', 'Każdy głosuje według własnych poglądów.'),
      ...(wymiana ? [o('wymiana', 'Za, ale coś za coś', moj ? `${skr(s, d.kto)} poprze w zamian wasz projekt: ${moj.nazwa}.` : `${skr(s, d.kto)} będzie wam winna głosy przy waszym projekcie.`)] : []),
    ],
  });
}

/** Co tydzień: nowe sprawy z życia klubu, koalicji i rządu. */
export function noweSprawy(w: Swiat, s: StanGry, chetni: readonly Osoba[]): void {
  const ja = s.gracz;
  const m = mandaty(s, 0);
  const r = s.rzad;
  const c = chetni[0];
  if (c && !s.sprawy.some((x) => x.typ === 'posel')) {
    const dokad = nowyDom(w, s, c);
    dodaj(s, {
      klucz: `posel/${s.tydzien}`, typ: 'posel', tytul: `${nazwaOsoby(c)} chce odejść`, termin: s.tydzien + 2, domyslna: 'niech', dane: { osoba: c.id, dokad },
      tekst: `${nazwaOsoby(c)} od miesięcy narzeka na kierownictwo. ${dokad === w.t.kraj.zbiorcza ? 'Chce zasiadać bez klubu.' : `Na miejsce w swoim klubie czeka ${partia(s, dokad).nazwa}.`} To jeden mandat mniej.`,
      opcje: [o('rozmowa', 'Rozmowa w cztery oczy', 'Jeden dzień lidera. Powodzenie zależy od negocjacji.'), o('funkcja', 'Obiecaj ważną funkcję', 'Na pewno zostanie, ale inni też zaczną się targować.'), o('niech', 'Niech idzie', 'Tracicie mandat. Reszta klubu widzi, że szantaż nie działa.')],
    });
  }
  const p = r.proces;
  if (p?.kandydat && !s.wybory.wynik) {
    if (p.oferty[ja] && p.odpowiedzi[ja] === undefined) {
      const f = p.oferty[ja];
      const sklad = [p.kandydat, ...Object.keys(p.oferty)];
      dodaj(s, {
        klucz: `rzad/${p.krok}/${p.kandydat}`, typ: 'oferta-rzadu', tytul: `${partia(s, p.kandydat).nazwa} zaprasza do rządu`, termin: p.termin, domyslna: checKoalicji(w, s, ja, sklad, f).wynik > 0 ? 'tak' : 'nie',
        tekst: `Skład: ${sklad.map((x) => skr(s, x)).join(', ')}. Dla was: ${f.teki.map((t) => znajdz(w.t.resorty, t, 'resort').nazwa).join(', ') || 'bez ministerstw'}. Wasze postulaty w umowie: ${f.postulaty.map((t) => w.program(t).nazwa).join(', ') || 'żadnych'}.${f.marszalek ? ' Do tego fotel marszałka.' : ''}${f.rezygnacje?.length ? ` Rząd nie ruszy tematu: ${f.rezygnacje.map((t) => w.program(t).nazwa).join(', ')}.` : ''}`,
        opcje: [o('tak', 'Wchodzimy', 'Wpływ na rząd, ale też odpowiedzialność za jego oceny.'), o('rozmowy', 'Siadamy do negocjacji', 'Ministerstwa, postulaty, marszałek i czerwone linie. Rozmowy toczą się na ekranie „Rząd”.'), o('nie', 'Zostajemy w opozycji', 'Bez wpływu na rząd, za to z wolnymi rękami.')],
      });
    } else if (p.kandydat === ja) dodaj(s, {
      klucz: `misja/${p.krok}/${s.rzad.proces!.termin}`, typ: 'misja', tytul: 'Tworzysz rząd', termin: p.termin, domyslna: 'sztab',
      tekst: `Masz ${p.termin - s.tydzien} tyg. na zebranie koalicji. Macie ${m[ja] ?? 0} mandatów, a większość to ${wiekszoscIzby(s)}. Rozmowy prowadzi się na ekranie „Rząd”.`,
      opcje: [o('sam', 'Sam poprowadzę rozmowy', 'Wybierasz partnerów, ministerstwa i postulaty.'), o('sztab', 'Niech ułożą to negocjatorzy', 'Uczciwy podział według liczby mandatów.')],
    });
    else if (m[ja] && !zebranySklad(s).includes(ja)) dodaj(s, {
      klucz: `zaufanie/${p.krok}/${p.kandydat}`, typ: 'zaufanie', tytul: `Wotum zaufania: ${nazwaOsoby(partia(s, p.kandydat).lider)}`, termin: p.termin, domyslna: 'szef',
      tekst: `${zebranySklad(s).map((x) => partia(s, x).nazwa).join(', ')} ${zebranySklad(s).length > 1 ? 'chcą' : 'chce'} rządzić. Was w tej koalicji nie ma.`,
      opcje: [o('szef', `Jak radzi ${szefKlubu(s).nazwa} (szef klubu): ${NAZWA_GLOSU[stanowiskoWotum(w, s, ja).glos]}`, `${stanowiskoWotum(w, s, ja).powody[0]?.tekst ?? 'Tak wynika z programu i relacji'}.`), o('przeciw', 'Przeciw', 'Zwykła rola opozycji.'), o('wstrzymuje', 'Wstrzymujemy się', 'Ułatwiacie powstanie rządu. Będą pamiętać.'), o('za', 'Za, bez wchodzenia do rządu', 'Duży dług wdzięczności, ale wyborcy mogą nie zrozumieć.')],
    });
  }
  if (r.ustepuje || faza(s) !== 'przed') return;
  // Posiedzenie rządu: gotowe pomysły zamiast przeglądania całego katalogu
  if (r.udzial[ja] && !niedawno(s, 'karta-rm', szefRzadu(s) === ja ? 4 : 9) && s.sprawy.length < 4) {
    const pomysly = programyRzadu(w, s, ja).filter((x) => x.przeszkoda === null && x.uwaga === null).map((x) => {
      const d = w.program(x.id);
      const pr = s.spoleczenstwo.problemy[d.problem]!;
      const umowa = r.postulaty.some((q) => q.program === x.id && !q.spelniony) ? 1.6 : 0;
      return [ocenaDruku(w, s, { rodzaj: 'program', tresc: [x.id], skala: 1, kto: ja, tryb: 'poselski' }, ja).wynik + (pr.uwaga * pr.poziom) / 2200 + umowa - 0.6 * x.przeciw.length + 0.8 * strumien(s.ziarno, `rm/${s.tydzien}/${x.id}`).ulamek(), d, x] as const;
    }).sort((a, b) => b[0] - a[0]);
    const trzy: typeof pomysly = [];
    for (const x of pomysly) if (trzy.length < 3 && !trzy.some((y) => y[1].problem === x[1].problem)) trzy.push(x);
    if (trzy.length) {
      odnotuj(s, 'karta-rm');
      dodaj(s, {
        klucz: `rm/${s.tydzien}`, typ: 'rm', tytul: `Posiedzenie: ${w.t.kraj.ustroj.rada}`, termin: s.tydzien + 2, domyslna: 'nic',
        tekst: `Ministrowie przygotowali propozycje. Na programy wydajecie już ${mld(kosztProgramow(w, s))} mld zł rocznie. Pełna lista jest na ekranie „Rząd”.`,
        opcje: [...trzy.map(([, d, x]) => o(d.id, d.nazwa, `${d.opis} ${d.kosztMld > 0 ? `Koszt ${mld(d.kosztMld)} mld zł.` : d.kosztMld < 0 ? `Dochód ${mld(-d.kosztMld)} mld zł.` : 'Bez kosztów.'} ${d.tryb === 'ustawa' ? 'Ustawa: zdecyduje parlament.' : 'Rozporządzenie: działa od razu.'}${x.przeciw.length ? ` Przeciw: ${x.przeciw.map((q) => skr(s, q)).join(', ')}.` : ''}`)), o('nic', 'Nic nowego', 'Rząd zajmuje się bieżącymi sprawami.')],
      });
    }
  }
  if (szefRzadu(s) === ja) for (const [q, z] of Object.entries(r.zadowolenie)) {
    if (z > 42 || niedawno(s, `zadanie/${q}`, 12) || s.sprawy.length >= 4) continue;
    const moze = new Set(programyRzadu(w, s, q).filter((x) => !x.przeszkoda || /posiedzenie/.test(x.przeszkoda)).map((x) => x.id));
    const chce = [...r.postulaty.filter((x) => x.partia === q && !x.spelniony).map((x) => x.program), ...postulatyPartii(w, s, q, 12)].find((x) => moze.has(x));
    if (!chce) continue;
    odnotuj(s, `zadanie/${q}`);
    const d = w.program(chce);
    dodaj(s, {
      klucz: `zadanie/${q}/${s.tydzien}`, typ: 'zadanie', tytul: `${partia(s, q).nazwa} stawia warunek`, termin: s.tydzien + 2, domyslna: 'nie', dane: { partia: q, program: chce },
      tekst: `Koalicjant ma dość. Domaga się, żeby rząd przyjął: ${d.nazwa}. ${d.opis} Bez tego grozi wyjściem z koalicji.`,
      opcje: [o('tak', 'Zgoda', `Projekt trafia na posiedzenie rządu.${d.kosztMld > 0 ? ` Koszt ${mld(d.kosztMld)} mld zł.` : ''}`), o('teka', 'Zamiast tego jedno ministerstwo', 'Oddajecie im jedno ze swoich.'), o('nie', 'Nie damy się szantażować', 'Mogą odejść. Rząd straci większość albo nie.')],
    });
  }
}

const stanowiskoWotum = (w: Swiat, s: StanGry, id: string) => wobecRzadu(w, s, zebranySklad(s), id, {});
export function rozstrzygnijSprawe(w: Swiat, s: StanGry, klucz: string, opcja: string): Odpowiedz {
  const x = s.sprawy.find((y) => y.klucz === klucz);
  if (!x) return { ok: false, powod: 'Ta sprawa jest już zamknięta.' };
  if (opcja !== x.domyslna && !x.opcje.some((y) => y.id === opcja)) return { ok: false, powod: 'Nie ma takiej możliwości.' };
  const w2 = wykonajWybor(w, s, x, opcja);
  if (w2.ok || !w2.zostaw) s.sprawy = s.sprawy.filter((y) => y !== x);
  return w2.ok ? { ok: true, opis: w2.opis } : { ok: false, powod: w2.powod };
}
type Skutek = Odpowiedz & { zostaw?: boolean };

function wykonajWybor(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Skutek {
  const ja = partia(s, s.gracz);
  const tekst = (k: string): string => String(x.dane[k]);
  switch (x.typ) {
    case 'sedzia': case 'wyrok': return rozstrzygnijTrybunal(w, s, x, opcja);
    case 'frakcja': {
      const o = rozstrzygnijFrakcje(w, s, x, opcja);
      const f = ja.frakcje.find((y) => y.id === x.dane['frakcja']);
      if (o.ok && 'rozlam' in o && o.rozlam && f) podziel(w, s, ja, o.rozlam, f);
      return o;
    }
    case 'sad': return rozstrzygnijSad(w, s, x, opcja);
    case 'wstrzas': return rozstrzygnijWstrzas(w, s, x, opcja);
    case 'fabula': return rozstrzygnijFabule(w, s, x, opcja);
    case 'epoka': return rozstrzygnijEpoke(w, s, x, opcja);
    case 'slowa': return rozstrzygnijSlowa(s, x, opcja);
    case 'budowa': return rozstrzygnijBudowe(w, s, x, opcja);
    case 'cel': return rozstrzygnijCel(w, s, opcja);
    case 'unia': return rozstrzygnijUnie(w, s, x, opcja);
    case 'przejecie': return rozstrzygnijPrzejecie(w, s, x, opcja);
    case 'gwiazda': return rozstrzygnijGwiazde(w, s, x, opcja);
    case 'lokalna': return rozstrzygnijLokalna(w, s, x, opcja);
    case 'koalicja-lokalna': return rozstrzygnijKoalicjeLokalna(w, s, x, opcja);
    case 'glosowanie': case 'dlug': {
      const d = drukId(s, Number(x.dane['druk']));
      if (KONCOWE.has(d.etap)) return { ok: true, opis: 'Głosowanie już się odbyło.' };
      const q = partia(s, d.kto);
      if (x.typ === 'dlug') {
        delete s.parlament.wnioski[`dlug/${ja.id}/${d.kto}`];
        if (opcja === 'za') { d.umowy[ja.id] = 'za'; q.relacje[ja.id] = ogranicz((q.relacje[ja.id] ?? 0) + 10, -100, 100); return { ok: true, opis: `${q.skrot} doceni dotrzymanie słowa.` }; }
        q.relacje[ja.id] = ogranicz((q.relacje[ja.id] ?? 0) - 28, -100, 100); zmienOcene(s, ja.id, 'wiarygodnosc', -2);
        s.parlament.stanowiska[d.id] = 'przeciw';
        return { ok: true, opis: `${q.skrot} mówi o złamanym słowie.` };
      }
      if (opcja === 'szef') return { ok: true, opis: 'Klub głosuje tak, jak radzi jego szef.' };
      if (opcja === 'wymiana') {
        s.parlament.stanowiska[d.id] = 'za';
        const moj = x.dane['moj'] !== undefined ? drukId(s, Number(x.dane['moj'])) : undefined;
        if (moj && !KONCOWE.has(moj.etap)) { moj.umowy[d.kto] = 'za'; return { ok: true, opis: `Umowa stoi: ${q.skrot} poprze „${moj.nazwa}”.` }; }
        odnotuj(s, `dlug/${d.kto}/${ja.id}`);
        return { ok: true, opis: `${q.skrot} jest wam winna głosy.` };
      }
      s.parlament.stanowiska[d.id] = opcja as Glos | 'wolne';
      return { ok: true, opis: `Decyzja klubu: ${NAZWA_GLOSU[opcja as Glos | 'wolne']}.` };
    }
    case 'posel': {
      const os = s.osoby.find((y) => y.id === tekst('osoba'));
      if (!os || os.partia !== ja.id) return { ok: true, opis: 'Sprawa jest już nieaktualna.' };
      if (opcja === 'rozmowa') {
        if (ja.dni < 1) return { ok: false, powod: 'Lider nie ma w tej turze czasu.', zostaw: true };
        ja.dni -= 1;
        if (strumien(s.ziarno, `namowy/${s.tydzien}/${os.id}`).ulamek() < 0.35 + (ja.lider.cechy.negocjacje - 45) / 80) { os.lojalnosc = 66; return { ok: true, opis: `${nazwaOsoby(os)} zostaje w klubie.` }; }
      } else if (opcja === 'funkcja') {
        os.lojalnosc = 78;
        for (const y of s.osoby) if (y.partia === ja.id && y !== os && y.ambicja > 60) y.lojalnosc = Math.max(0, y.lojalnosc - 5);
        return { ok: true, opis: `${nazwaOsoby(os)} zostaje. Ambitni koledzy notują, że warto grozić odejściem.` };
      } else for (const y of s.osoby) if (y.partia === ja.id) y.lojalnosc = Math.min(100, y.lojalnosc + 1);
      const dokad = s.partie.some((p) => p.id === tekst('dokad') && p.wycofana === undefined) ? tekst('dokad') : w.t.kraj.zbiorcza;
      przenies(w, s, os, dokad); poOdejsciu(s, os.id, nazwaOsoby(os), ja.id, dokad);
      uzupelnijZaplecze(w, s);
      zapisz(s, 'partie', `${nazwaOsoby(os)} odchodzi z klubu ${ja.skrot}${dokad === w.t.kraj.zbiorcza ? '' : ` i przechodzi do ${skr(s, dokad)}`}.`, ja.id, true);
      return { ok: true, opis: `${nazwaOsoby(os)} odchodzi.` };
    }
    case 'oferta-rzadu': return opcja === 'rozmowy' ? { ok: true, opis: 'Rozmowy prowadzisz na ekranie „Rząd”.' } : odpowiedzRzadowi(s, opcja === 'tak');
    case 'misja': {
      if (opcja === 'sam') return { ok: true, opis: 'Rozmowy prowadzisz na ekranie „Rząd”.' };
      const p = s.rzad.proces;
      if (!p || p.kandydat !== ja.id) return { ok: true, opis: 'Misja już się skończyła.' };
      const k = najlepszaKoalicja(w, s, ja.id, p.krok === 3 ? { prog: Math.ceil(wiekszoscIzby(s) * 0.72) } : {});
      if (!k) return { ok: false, powod: 'Negocjatorzy nie widzą składu, który miałby większość.' };
      const teki = podzialTek(w, s, k.sklad);
      for (const q of k.sklad.slice(1)) if (!p.odpowiedzi[q] && !zaprosDoRzadu(w, s, q, { teki: teki[q]!, postulaty: postulatyPartii(w, s, q, 3), rezygnacje: czerwoneLinie(w, s, q, ja.id).slice(0, 1), ...(q === k.sklad[1] ? { marszalek: true } : {}) }).ok) przyjmijZadania(w, s, q);
      return { ok: true, opis: `Zebrany skład: ${zebranySklad(s).map((q) => skr(s, q)).join(', ')}.` };
    }
    case 'zaufanie': {
      if (opcja === 'szef') return { ok: true, opis: 'Klub głosuje tak, jak radzi jego szef.' };
      s.parlament.stanowiska['rzad'] = opcja as Glos;
      const kand = s.rzad.proces?.kandydat;
      if (kand) { const q = partia(s, kand); q.relacje[ja.id] = ogranicz((q.relacje[ja.id] ?? 0) + (opcja === 'za' ? 22 : opcja === 'wstrzymuje' ? 10 : -3), -100, 100); if (opcja === 'za') zmienOcene(s, ja.id, 'wiarygodnosc', -1.5); }
      return { ok: true, opis: `Decyzja klubu: ${NAZWA_GLOSU[opcja as Glos]}.` };
    }
    case 'budzet': {
      if (opcja === 'sam') return { ok: true, opis: 'Priorytety ustawisz na ekranie „Rząd”, w zakładce „Budżet”.' };
      const sklad = Object.keys(s.rzad.udzial).sort((a, b) => s.rzad.udzial[b]! - s.rzad.udzial[a]! || (a < b ? -1 : 1));
      const rok = Number(x.dane['rok']);
      if (szefRzadu(s) !== ja.id || s.rzad.ustepuje || drukBudzetu(s, rok)) return { ok: true, opis: 'Ta sprawa jest już nieaktualna.' };
      return zlozBudzet(w, s, propozycjaBudzetu(w, s, rok, sklad, Number(opcja) as -1 | 0 | 1));
    }
    case 'rm': return opcja === 'nic' ? { ok: true, opis: 'Rząd nie przyjmuje nowych projektów.' } : uruchomProgram(w, s, ja.id, opcja);
    case 'zadanie': {
      const [q, program] = [tekst('partia'), tekst('program')];
      if (s.rzad.zadowolenie[q] === undefined) return { ok: true, opis: 'Ta partia nie jest już w koalicji.' };
      const zmien = (y: number): void => { s.rzad.zadowolenie[q] = ogranicz(s.rzad.zadowolenie[q]! + y, 0, 100); };
      if (opcja === 'tak') {
        const d = w.program(program);
        if (d.tryb === 'ustawa') { const z = wniesProjekt(w, s, q, { rodzaj: 'program', tresc: [program], tryb: 'rzadowy' }); if (!z.ok) return { ...z, zostaw: true }; } else if (!s.rzad.programy.some((y) => y.id === program)) { s.rzad.programy.push({ id: program, od: s.tydzien, kto: q }); spelnij(w, s, program); }
        zmien(24);
        return { ok: true, opis: `${skr(s, q)} jest zadowolona. ${d.nazwa}: ${d.tryb === 'ustawa' ? 'projekt trafia do parlamentu' : 'rozporządzenie podpisane'}.` };
      }
      if (opcja === 'teka') {
        const r = [...w.t.resorty].sort((a, b) => a.waga - b.waga).find((y) => partiaResortu(s, y.id) === ja.id);
        const kto = kandydatNaUrzad(s, q, new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie)]), strumien(s.ziarno, `teka/${s.tydzien}`));
        if (!r || !kto) return { ok: false, powod: 'Nie ma czego oddać.', zostaw: true };
        powolajMinistra(w, s, r.id, kto);
        zmien(18);
        zapisz(s, 'rzad', `${r.nazwa} przechodzi w ręce partii ${skr(s, q)}.`, q, true);
        return { ok: true, opis: `${r.nazwa}: nowy minister z partii ${skr(s, q)}.` };
      }
      zmien(-10);
      return { ok: true, opis: `${skr(s, q)} grozi zerwaniem koalicji.` };
    }
    case 'sledcza': return ustalObrone(s, opcja);
    case 'spolka': return rozstrzygnijSpolke(w, s, x, opcja);
    case 'zadanie-org': case 'protest': return rozstrzygnijOrganizacje(w, s, x, opcja);
    case 'kryzys': case 'kryzys-opozycja': return rozstrzygnijKryzys(w, s, x, opcja);
    case 'kontrasygnata': case 'gosc': case 'rozmowy-gosc': return rozstrzygnijDyplomacje(w, s, x, opcja);
    case 'glowa': {
      if (!s.glowa.wybory || s.glowa.wybory.zamkniete) return { ok: true, opis: 'Termin minął.' };
      if (opcja === 'prawybory') return prawybory(w, s);
      return wystawKandydata(w, s, opcja === 'lider' ? ja.lider.id : opcja === 'inny' ? tekst('inny') : opcja === 'poprzyj' ? `partia/${tekst('sojusznik')}` : null);
    }
    case 'glowa-druga': return rozstrzygnijDruga(w, s, opcja);
    case 'kampania': return rozstrzygnijZdarzenieKampanii(w, s, x, opcja);
    case 'druga-miasta': s.samorzad.wskazanie = opcja; return { ok: true, opis: opcja === 'nikt' ? 'W każdym mieście zdecydują wyborcy.' : 'Lokalni ludzie dostają jasny sygnał.' };
    case 'przywodztwo': return rozstrzygnijPrzywodztwo(w, s, opcja);
  }
  if (x.typ === 'dawna-sprawa') return rozstrzygnijDawnaSprawe(s, x, opcja);
  if (x.typ === 'odplyw') return rozstrzygnijOdplyw(s, x, opcja);
  if (x.typ === 'boom' || x.typ === 'idea') return rozstrzygnijBoom(w, s, x, opcja);
  if (x.typ === 'zarzad') return rozstrzygnijZarzad(w, s, x, opcja);
  if (x.typ === 'miedzy') return rozstrzygnijInterakcje(w, s, x, opcja);
  if (x.typ === 'debata') return rozstrzygnijDebate(s, x, opcja);
  throw new Error(`Nieznana sprawa: ${x.typ}`);
}
export function sprawyPoTerminie(w: Swiat, s: StanGry): void {
  for (const x of s.sprawy.filter((y) => y.termin <= s.tydzien)) { rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); s.sprawy = s.sprawy.filter((y) => y !== x); }
}
export { dodaj as dodajSprawe, o as opcjaSprawy };
