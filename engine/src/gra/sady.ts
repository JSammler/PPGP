/** Sądy: spory w kampanii, dobra osobiste, immunitet i procesy polityków, protesty wyborcze, sprawozdania finansowe i spory z nadzorem. Szanse zależą od sprawy, nie od partii. */
import { dodajMiesiace } from '../kalendarz.ts';
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, wynikTekst, zapiszGlosowanie, type Stanowisko } from './glosowania.ts';
import { mandaty, odejscie, osoba, przenies, uzupelnijZaplecze } from './osoby.ts';
import { dniDoWyborow, zmienOcene } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, type SprawaSadowa, type Sprawa, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import { izbaPl, NEUTRALNE } from './ustawy.ts';
import { wplywZarzadu } from './zarzad.ts';

type Dodaj = (x: Sprawa) => void;
const ARCHIWUM = 40;
/** Pieniądze w sporach: koszt pozwu, ugody i audytu. */
export const KOSZT_POZWU = 25_000, KOSZT_AUDYTU = 90_000;
const UGODA = 40_000;
const pusta = (s: StanGry, rodzaj: SprawaSadowa['rodzaj']): boolean => !s.sprawy.some((x) => x.typ === 'sad') && !s.sady.sprawy.some((x) => x.rodzaj === rodzaj && (x.powod === s.gracz || x.pozwany === s.gracz) && x.stan === 'toczy');

function nowa(s: StanGry, x: Omit<SprawaSadowa, 'id' | 'od' | 'stan' | 'historia' | 'dane'> & { dane?: SprawaSadowa['dane'] }, wpis: string): SprawaSadowa {
  const y: SprawaSadowa = { dane: {}, ...x, id: ++s.sady.numer, od: s.data, stan: 'toczy', historia: [{ data: s.data, tekst: wpis }] };
  s.sady.sprawy.push(y);
  return y;
}
function zamknij(s: StanGry, x: SprawaSadowa, stan: SprawaSadowa['stan'], tekst: string): void {
  x.stan = stan;
  x.historia.push({ data: s.data, tekst });
  s.sady.sprawy = s.sady.sprawy.filter((y) => y !== x);
  s.sady.archiwum = [...s.sady.archiwum, x].slice(-ARCHIWUM);
}
const losowyRywal = (w: Swiat, s: StanGry, kto: string, klucz: string): string | null => {
  const los = strumien(s.ziarno, klucz);
  const kand = grajace(w, s).filter((p) => p.id !== kto && p.id !== w.t.kraj.zbiorcza && mandaty(s, 0)[p.id]);
  const waga = (id: string): number => 1 + Math.max(0, -(partia(s, kto).relacje[id] ?? 0)) / 25;
  let r = los.ulamek() * kand.reduce((a, p) => a + waga(p.id), 0);
  return (kand.find((p) => (r -= waga(p.id)) < 0) ?? kand[0])?.id ?? null;
};
const relacja = (s: StanGry, a: string, b: string, d: number): void => { for (const [x, y] of [[a, b], [b, a]] as const) { const p = partia(s, x); p.relacje[y] = ogranicz((p.relacje[y] ?? 0) + d, -100, 100); } };

// ---------- Immunitet i proces ----------

function glosowanieImmunitetu(w: Swiat, s: StanGry, x: SprawaSadowa): boolean {
  const cz = osoba(s, x.osoba!)!;
  const izba = cz.o.izba ?? 0;
  const klub = (p: string): Stanowisko => {
    if (p === s.gracz && s.parlament.stanowiska[`immunitet/${x.id}`]) return { glos: s.parlament.stanowiska[`immunitet/${x.id}`]!, wynik: 0, powody: [] };
    const y = p === cz.partia ? -1.2 : s.rzad.udzial[p] && s.rzad.udzial[cz.partia] ? 0.05 + 0.9 * Number(x.dane['dowody']) : 0.55 + 0.4 * Number(x.dane['dowody']) - (partia(s, p).relacje[cz.partia] ?? 0) / 130;
    return { glos: y > 0.12 ? 'za' : y < -0.12 ? 'przeciw' : 'wstrzymuje', wynik: y, powody: [] };
  };
  const g = zapiszGlosowanie(s, glosuj(w, s, { izba, sprawa: `Uchylenie immunitetu: ${x.osobaNazwa} (${partia(s, cz.partia).skrot})`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.immunitet'), klub, rzad: NEUTRALNE, wazne: true }));
  delete s.parlament.stanowiska[`immunitet/${x.id}`];
  x.historia.push({ data: s.data, tekst: `${izbaPl(w, izba).m}: ${wynikTekst(g)}. ${g.przyjete ? 'Jest zgoda na proces.' : 'Nie ma zgody na proces.'}` });
  zapisz(s, 'parlament', `${izbaPl(w, izba).m} ${g.przyjete ? 'uchyla immunitet' : 'nie uchyla immunitetu'}: ${x.osobaNazwa} (${wynikTekst(g)}, potrzeba ${g.potrzeba}).`, cz.partia, true);
  return g.przyjete;
}
function doSadu(w: Swiat, s: StanGry, x: SprawaSadowa): void { x.instancja = 1; x.sad = w.t.sady.sady.okregowy; x.termin = s.tydzien + 26 + strumien(s.ziarno, `proces/${x.id}`).calkowita(34); }
function nowyProces(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const los = strumien(s.ziarno, `prokuratura/${s.tydzien}`);
  if (los.ulamek() > 0.05 || s.sady.sprawy.filter((x) => x.rodzaj === 'karna').length >= 4) return;
  // Ryzyko zależy od uczciwości człowieka, a nie od barw
  const ludzie = s.osoby.filter((o) => o.izba !== null && o.partia !== w.t.kraj.zbiorcza && !s.sady.sprawy.some((x) => x.osoba === o.id));
  const waga = (u: number): number => Math.max(0.05, (90 - u) / 40) ** 3;
  let r = los.ulamek() * ludzie.reduce((a, o) => a + waga(o.cechy.uczciwosc), 0);
  const o = ludzie.find((y) => (r -= waga(y.cechy.uczciwosc)) < 0);
  if (!o) return;
  const z = w.t.sady.zarzuty[los.calkowita(w.t.sady.zarzuty.length)]!;
  const dowody = Math.round(100 * ogranicz(0.2 + 0.5 * los.ulamek() + (60 - o.cechy.uczciwosc) / 120, 0.1, 0.85)) / 100;
  const izba = izbaPl(w, o.izba!);
  const x = nowa(s, { rodzaj: 'karna', tytul: `${nazwaOsoby(o)}: ${z.nazwa}`, opis: z.opis, powod: null, pozwany: o.partia, osoba: o.id, osobaNazwa: nazwaOsoby(o), instancja: 0, sad: izba.m, termin: s.tydzien + 4, szansa: dowody, dane: { dowody } }, `Prokuratura występuje o uchylenie immunitetu. Zarzut: ${z.nazwa}.`);
  zapisz(s, 'parlament', `Prokuratura chce postawić zarzut: ${z.nazwa}. Wniosek o uchylenie immunitetu dotyczy osoby z klubu ${partia(s, o.partia).skrot}: ${nazwaOsoby(o)}.`, o.partia, true);
  const swoj = o.partia === s.gracz;
  if (swoj) dodaj({
    klucz: `sad/immunitet/${x.id}`, typ: 'sad', tytul: `Wniosek o immunitet: ${nazwaOsoby(o)}`, termin: s.tydzien + 3, domyslna: 'przeciw', dane: { sprawa: x.id, co: 'immunitet' },
    tekst: `Zarzut brzmi: ${z.nazwa}. ${z.opis} ${nazwaOsoby(o)} zaprzecza. Głosuje ${izba.m} za cztery tygodnie, a wyborcy patrzą na was.`,
    opcje: [{ id: 'zrzeczenie', tekst: 'Zgoda bez głosowania', opis: 'Prosicie o dobrowolne zrzeczenie się immunitetu. Dobrze wygląda, ale proces ruszy na pewno.' }, { id: 'zawies', tekst: 'Zawiesić w prawach członka partii', opis: 'Tracicie mandat w klubie. Sprawa przestaje być wasza.' }, { id: 'przeciw', tekst: 'Klub głosuje przeciw', opis: 'Bronicie swoich. Przy mocnych dowodach zaboli to później.' }],
  });
  else if (mandaty(s, o.izba!)[s.gracz] && pusta(s, 'karna')) dodaj({
    klucz: `sad/glos/${x.id}`, typ: 'sad', tytul: `Immunitet: ${nazwaOsoby(o)} (${partia(s, o.partia).skrot})`, termin: s.tydzien + 3, domyslna: 'za', dane: { sprawa: x.id, co: 'glos' },
    tekst: `Prokuratura zarzuca: ${z.nazwa}. ${z.opis} Jak zagłosuje wasz klub?`,
    opcje: [{ id: 'za', tekst: 'Za uchyleniem', opis: 'Niech rozstrzygnie sąd.' }, { id: 'przeciw', tekst: 'Przeciw', opis: `${partia(s, o.partia).skrot} to zapamięta. Wyborcy też.` }, { id: 'wolne', tekst: 'Wolna ręka', opis: 'Każdy głosuje według własnego uznania.' }],
  });
}

// ---------- Rozstrzygnięcia ----------

/** Wyrok. Pierwsza instancja może się pomylić, druga zwykle utrzymuje wyrok. */
function wyrok(w: Swiat, s: StanGry, x: SprawaSadowa, dodaj: Dodaj): void {
  const los = strumien(s.ziarno, `wyrok/${x.id}/${x.instancja}`);
  const strona = (p: string | null): p is string => p !== null && s.partie.some((q) => q.id === p && q.wycofana === undefined);
  if (x.rodzaj === 'karna') {
    const cz = osoba(s, x.osoba!);
    if (!cz) { zamknij(s, x, 'umorzona', 'Sprawa wyłączona: osoba nie jest już w polityce.'); return; }
    if (x.instancja === 0) { if (glosowanieImmunitetu(w, s, x)) doSadu(w, s, x); else { zamknij(s, x, 'umorzona', 'Bez zgody izby proces nie może ruszyć przed końcem mandatu.'); if (strona(x.pozwany)) zmienOcene(s, x.pozwany, 'wiarygodnosc', -1.6 * x.szansa); } return; }
    const skazana = los.ulamek() < (x.instancja === 1 ? x.szansa : x.dane['pierwszy'] === 1 ? 0.82 : 0.14);
    if (x.instancja === 1) {
      x.historia.push({ data: s.data, tekst: `Pierwsza instancja: ${skazana ? 'wyrok skazujący, nieprawomocny' : 'uniewinnienie, nieprawomocne'}. Jest apelacja.` });
      x.dane['pierwszy'] = skazana ? 1 : 0; x.instancja = 2; x.sad = w.t.sady.sady.apelacyjny; x.termin = s.tydzien + 20 + los.calkowita(20);
      zapisz(s, 'wydarzenie', `Sąd pierwszej instancji: ${x.osobaNazwa} ${skazana ? 'z nieprawomocnym wyrokiem skazującym' : 'z uniewinnieniem'}. Strony zapowiadają apelację.`, cz.partia, true);
      if (skazana) zmienOcene(s, cz.partia, 'wiarygodnosc', -1);
      return;
    }
    if (skazana) {
      zapisz(s, 'wydarzenie', `Prawomocny wyrok skazujący: ${x.osobaNazwa} (${partia(s, cz.partia).skrot}). Mandat wygasa.`, cz.partia, true);
      zmienOcene(s, cz.partia, 'wiarygodnosc', -2.2); if (cz.partia !== w.t.kraj.zbiorcza) zmienOcene(s, cz.partia, 'lider', -0.6);
      zamknij(s, x, 'wygrana', 'Prawomocnie: wina udowodniona. Mandat wygasa.');
      if (!cz.lider) { odejscie(w, s, cz); uzupelnijZaplecze(w, s); }
    } else {
      zapisz(s, 'wydarzenie', `Prawomocne uniewinnienie: ${x.osobaNazwa} (${partia(s, cz.partia).skrot}).`, cz.partia, true);
      zmienOcene(s, cz.partia, 'wiarygodnosc', 0.9);
      zamknij(s, x, 'przegrana', 'Prawomocnie: uniewinnienie.');
    }
    return;
  }
  if (x.rodzaj === 'protest') {
    const n = Number(x.dane['protesty']); const zasadne = Math.round(n * (0.02 + 0.06 * los.ulamek()));
    zapisz(s, 'wybory', `${x.sad}: ${x.tytul} ważne. Rozpatrzono ${n.toLocaleString('pl-PL')} protestów, zarzuty potwierdziły się w ${zasadne}, ale nie wpłynęły na wynik.`, undefined, true);
    zamknij(s, x, 'przegrana', `Wybory są ważne. Zasadnych protestów: ${zasadne} z ${n.toLocaleString('pl-PL')}, bez wpływu na wynik.`);
    return;
  }
  const wygrana = los.ulamek() < (x.instancja === 1 ? x.szansa : x.dane['pierwszy'] === 1 ? 0.76 : 0.24);
  if (x.rodzaj === 'finanse') {
    const p = x.powod!;
    if (wygrana) { zapisz(s, 'partie', `${x.sad} uwzględnia skargę partii ${partia(s, p).skrot}. Subwencja zostaje.`, p, true); zamknij(s, x, 'wygrana', 'Sąd uchyla decyzję. Subwencja zostaje.'); } else {
      const lat = w.ustroj<number>(s, 'sady.bezSubwencjiLat');
      s.sady.bezSubwencji[p] = { do: dodajMiesiace(s.data, 12 * lat), ile: partia(s, p).subwencja };
      partia(s, p).subwencja = 0;
      zapisz(s, 'partie', `${x.sad} oddala skargę. ${partia(s, p).nazwa} traci subwencję na ${lat} lata.`, p, true);
      zmienOcene(s, p, 'wiarygodnosc', -1.5);
      zamknij(s, x, 'przegrana', `Skarga oddalona. Brak subwencji do ${s.sady.bezSubwencji[p].do}.`);
    }
    return;
  }
  // Spory między partiami i z nadzorem: przegrany zwykle się odwołuje
  const przegrany = wygrana ? x.pozwany : x.powod;
  if (x.instancja === 1) {
    x.dane['pierwszy'] = wygrana ? 1 : 0;
    x.historia.push({ data: s.data, tekst: `Pierwsza instancja: wygrywa ${wygrana ? 'strona skarżąca' : 'strona pozwana'}.` });
    const dalej = (): void => { x.instancja = 2; x.sad = x.rodzaj === 'administracyjna' ? w.t.sady.sady.nsa : w.t.sady.sady.apelacyjny; x.termin = s.tydzien + 18 + los.calkowita(20); };
    if (przegrany === s.gracz) {
      dalej();
      dodaj({
        klucz: `sad/apelacja/${x.id}`, typ: 'sad', tytul: `Przegrana w pierwszej instancji: ${x.tytul}`, termin: s.tydzien + 2, domyslna: 'apelacja', dane: { sprawa: x.id, co: 'apelacja' },
        tekst: 'Prawnicy widzą cień szansy w drugiej instancji. Sprawa wróci wtedy do mediów za kilka miesięcy.', opcje: [{ id: 'apelacja', tekst: 'Odwołujemy się', opis: `Koszt ${KOSZT_POZWU.toLocaleString('pl-PL')} zł. Sąd zmienia wyrok mniej więcej raz na cztery sprawy.` }, { id: 'zgoda', tekst: 'Uznajemy wyrok', opis: 'Zamykacie temat od razu i z klasą.' }],
      });
      return;
    }
    if (przegrany && los.ulamek() < 0.65) { dalej(); return; }
  }
  koniecSporu(s, x, wygrana);
}
function koniecSporu(s: StanGry, x: SprawaSadowa, wygrana: boolean): void {
  const [z, p] = wygrana ? [x.powod, x.pozwany] : [x.pozwany, x.powod];
  const waga = x.rodzaj === 'dobra' ? 0.8 : 0.7;
  if (z && s.partie.some((q) => q.id === z)) zmienOcene(s, z, 'wiarygodnosc', waga);
  if (p && s.partie.some((q) => q.id === p)) { zmienOcene(s, p, 'wiarygodnosc', -waga); if (x.rodzaj === 'dobra') partia(s, p).kasa -= UGODA; }
  if (x.rodzaj === 'administracyjna') { const j = s.samorzad.jednostki[String(x.dane['jednostka'])]; if (j) j.ocena = ogranicz(j.ocena + (wygrana ? 3 : -2), 0, 100); }
  const kto = z ? partia(s, z).skrot : 'nadzór';
  zapisz(s, 'wydarzenie', `Prawomocnie: ${x.tytul}. Wygrywa ${kto}.`, z ?? p ?? undefined);
  zamknij(s, x, wygrana ? 'wygrana' : 'przegrana', `Prawomocnie wygrywa ${kto}.`);
}

export function rozstrzygnijSad(w: Swiat, s: StanGry, sp: Sprawa, opcja: string): Odpowiedz {
  const ja = partia(s, s.gracz);
  const co = String(sp.dane['co']);
  const x = s.sady.sprawy.find((y) => y.id === Number(sp.dane['sprawa']));
  const los = strumien(s.ziarno, `sad/${sp.klucz}/${opcja}`);
  if (co === 'immunitet' || co === 'glos') {
    const cz = x && osoba(s, x.osoba!);
    if (!x || !cz) return { ok: true, opis: 'Sprawa jest już nieaktualna.' };
    if (co === 'glos') {
      s.parlament.stanowiska[`immunitet/${x.id}`] = opcja as 'za' | 'przeciw' | 'wolne';
      if (opcja === 'przeciw') { relacja(s, ja.id, cz.partia, 10); zmienOcene(s, ja.id, 'wiarygodnosc', -1.2 * x.szansa); }
      return { ok: true, opis: 'Klub zna decyzję.' };
    }
    if (opcja === 'zrzeczenie') { zmienOcene(s, ja.id, 'wiarygodnosc', 1); cz.o.lojalnosc = Math.max(0, cz.o.lojalnosc - 15); x.historia.push({ data: s.data, tekst: 'Immunitet zniknął bez głosowania: zgodę wyraziła sama zainteresowana osoba.' }); doSadu(w, s, x); zapisz(s, 'partie', `${x.osobaNazwa} zrzeka się immunitetu. Sprawa trafia do sądu.`, ja.id, true); return { ok: true, opis: 'Sprawa trafia prosto do sądu.' }; }
    if (opcja === 'zawies') {
      if (cz.lider) return { ok: false, powod: 'Lidera partii nie da się zawiesić w ten sposób.' };
      const o = s.osoby.find((y) => y.id === cz.o.id)!;
      przenies(w, s, o, w.t.kraj.zbiorcza); uzupelnijZaplecze(w, s);
      x.pozwany = null; zmienOcene(s, ja.id, 'wiarygodnosc', 0.7);
      for (const y of s.osoby) if (y.partia === ja.id) y.lojalnosc = Math.max(0, y.lojalnosc - 2);
      return { ok: true, opis: `${x.osobaNazwa} zasiada odtąd poza klubem.` };
    }
    s.parlament.stanowiska[`immunitet/${x.id}`] = 'przeciw';
    zmienOcene(s, ja.id, 'wiarygodnosc', -0.9 * x.szansa);
    for (const y of s.osoby) if (y.partia === ja.id) y.lojalnosc = Math.min(100, y.lojalnosc + 1);
    return { ok: true, opis: 'Klub broni swojego człowieka.' };
  }
  if (co === 'apelacja') {
    if (!x) return { ok: true, opis: 'Sprawa jest już zamknięta.' };
    if (opcja === 'apelacja') { ja.kasa -= KOSZT_POZWU; return { ok: true, opis: `Apelacja złożona: ${x.sad}.` }; }
    koniecSporu(s, x, x.dane['pierwszy'] === 1);
    return { ok: true, opis: 'Wyrok staje się prawomocny.' };
  }
  const rywal = String(sp.dane['rywal']);
  if (!s.partie.some((q) => q.id === rywal && q.wycofana === undefined)) return { ok: true, opis: 'Druga strona zniknęła ze sceny. Sprawa jest nieaktualna.' };
  const q = partia(s, rywal);
  if (co === 'wyborczy-my') {
    // Tryb wyborczy: sąd orzeka w ciągu doby
    if (opcja === 'sad') {
      ja.kasa -= KOSZT_POZWU / 2;
      const wygrana = los.ulamek() < 0.68;
      zmienOcene(s, wygrana ? rywal : ja.id, 'wiarygodnosc', wygrana ? -1.4 : -0.6);
      if (wygrana) { zmienOcene(s, ja.id, 'wiarygodnosc', 0.5); q.kasa -= 50_000; }
      const y = nowa(s, { rodzaj: 'wyborcza', tytul: `Sprostowanie w kampanii: ${ja.skrot} przeciw ${q.skrot}`, opis: sp.tekst, powod: ja.id, pozwany: rywal, instancja: 1, sad: w.t.sady.sady.okregowy, termin: s.tydzien, szansa: 0.68 }, 'Wniosek w trybie wyborczym. Sąd ma dobę.');
      zamknij(s, y, wygrana ? 'wygrana' : 'przegrana', wygrana ? 'Sąd nakazuje sprostowanie i przeprosiny.' : 'Sąd uznaje wypowiedź za opinię, a nie informację.');
      zapisz(s, 'wybory', wygrana ? `Sąd w trybie wyborczym: ${q.skrot} musi sprostować nieprawdę o partii ${ja.skrot}.` : `Sąd w trybie wyborczym oddala wniosek partii ${ja.skrot}.`, wygrana ? rywal : ja.id, true);
      return { ok: true, opis: wygrana ? 'Wygrana w dobę. Rywal czyta sprostowanie w telewizji.' : 'Sąd uznał, że to opinia. Rywal triumfuje.' };
    }
    if (opcja === 'fakty') { const d = (ja.lider.cechy.medialnosc - 50) / 25 + (los.ulamek() - 0.4); zmienOcene(s, ja.id, 'lider', d * 0.6); return { ok: true, opis: d > 0 ? 'Spokojna konferencja z dokumentami przekonała dziennikarzy.' : 'Konferencja przeszła bez echa.' }; }
    zmienOcene(s, ja.id, 'wiarygodnosc', -0.5); return { ok: true, opis: 'Temat żył trzy dni i zgasł, ale coś zostało w pamięci.' };
  }
  if (co === 'wyborczy-oni') {
    if (opcja === 'sprostuj') { zmienOcene(s, ja.id, 'wiarygodnosc', -0.3); relacja(s, ja.id, rywal, 3); return { ok: true, opis: 'Krótkie sprostowanie i koniec tematu.' }; }
    const wygrana = los.ulamek() < 0.36;
    zmienOcene(s, ja.id, 'wiarygodnosc', wygrana ? 0.2 : -1.6);
    if (!wygrana) ja.kasa -= 50_000;
    const y = nowa(s, { rodzaj: 'wyborcza', tytul: `Sprostowanie w kampanii: ${q.skrot} przeciw ${ja.skrot}`, opis: sp.tekst, powod: rywal, pozwany: ja.id, instancja: 1, sad: w.t.sady.sady.okregowy, termin: s.tydzien, szansa: 0.64 }, 'Wniosek w trybie wyborczym. Sąd ma dobę.');
    zamknij(s, y, wygrana ? 'przegrana' : 'wygrana', wygrana ? 'Sąd oddala wniosek.' : 'Sąd nakazuje przeprosiny na koszt komitetu.');
    return { ok: true, opis: wygrana ? 'Sąd uznał, że to dopuszczalna ocena.' : 'Musicie przeprosić w głównym wydaniu wiadomości.' };
  }
  if (co === 'dobra-my') {
    if (opcja === 'pozew') { ja.kasa -= KOSZT_POZWU; relacja(s, ja.id, rywal, -8); nowa(s, { rodzaj: 'dobra', tytul: `Ochrona dóbr osobistych: ${ja.skrot} przeciw ${q.skrot}`, opis: sp.tekst, powod: ja.id, pozwany: rywal, instancja: 1, sad: w.t.sady.sady.okregowy, termin: s.tydzien + 24 + los.calkowita(24), szansa: 0.6 }, 'Pozew złożony. Żądanie: przeprosiny i wpłata na cel społeczny.'); return { ok: true, opis: 'Pozew złożony. Wyrok za kilka miesięcy.' }; }
    if (opcja === 'rozmowa') { const udana = los.ulamek() < 0.35 + (ja.lider.cechy.negocjacje - 50) / 120 + (ja.relacje[rywal] ?? 0) / 250; relacja(s, ja.id, rywal, udana ? 6 : -3); return { ok: true, opis: udana ? 'Padły przeprosiny. Sprawa zamknięta między ludźmi.' : 'Rozmowa skończyła się kolejną kłótnią.' }; }
    return { ok: true, opis: 'Zostawiacie to bez komentarza.' };
  }
  if (co === 'dobra-oni') {
    if (opcja === 'przepros') { zmienOcene(s, ja.id, 'wiarygodnosc', 0.2); zmienOcene(s, ja.id, 'lider', -0.4); relacja(s, ja.id, rywal, 8); return { ok: true, opis: 'Przeprosiny przyjęte.' }; }
    if (opcja === 'ugoda') { ja.kasa -= UGODA; relacja(s, ja.id, rywal, 3); return { ok: true, opis: 'Ugoda: wpłata na hospicjum i wspólne oświadczenie.' }; }
    nowa(s, { rodzaj: 'dobra', tytul: `Ochrona dóbr osobistych: ${q.skrot} przeciw ${ja.skrot}`, opis: sp.tekst, powod: rywal, pozwany: ja.id, instancja: 1, sad: w.t.sady.sady.okregowy, termin: s.tydzien + 24 + los.calkowita(24), szansa: 0.55 }, 'Pozew doręczony. Obrona: prawo do krytyki.');
    return { ok: true, opis: 'Idziecie do sądu. Prawnicy mówią o szansach pół na pół.' };
  }
  if (co === 'finanse') {
    if (opcja === 'skarga') { ja.kasa -= KOSZT_POZWU; nowa(s, { rodzaj: 'finanse', tytul: `Sprawozdanie finansowe: ${ja.skrot}`, opis: `${w.t.sady.sady.komisja} odrzuciła roczne sprawozdanie.`, powod: ja.id, pozwany: null, instancja: 2, sad: w.t.sady.sady.najwyzszy, termin: s.tydzien + 8, szansa: Number(sp.dane['szansa']) }, 'Skarga złożona w siedem dni od decyzji.'); return { ok: true, opis: 'Skarga złożona. Wyrok w ciągu dwóch miesięcy.' }; }
    const lat = w.ustroj<number>(s, 'sady.bezSubwencjiLat');
    s.sady.bezSubwencji[ja.id] = { do: dodajMiesiace(s.data, 12 * lat), ile: ja.subwencja }; ja.subwencja = 0;
    zmienOcene(s, ja.id, 'wiarygodnosc', 0.5);
    return { ok: true, opis: `Tracicie subwencję na ${lat} lata.` };
  }
  // Spór z nadzorem
  if (opcja === 'skarga') { nowa(s, { rodzaj: 'administracyjna', tytul: String(sp.dane['tytul']), opis: sp.tekst, powod: ja.id, pozwany: rywal, instancja: 1, sad: w.t.sady.sady.administracyjny, termin: s.tydzien + 14 + los.calkowita(16), szansa: 0.52, dane: { jednostka: String(sp.dane['jednostka']) } }, 'Skarga na rozstrzygnięcie nadzorcze.'); return { ok: true, opis: 'Skarga złożona. Uchwała na razie nie działa.' }; }
  const j = s.samorzad.jednostki[String(sp.dane['jednostka'])];
  if (j) j.ocena = ogranicz(j.ocena + (opcja === 'popraw' ? 0.5 : -1), 0, 100);
  return { ok: true, opis: opcja === 'popraw' ? 'Nowa uchwała przechodzi po poprawkach. Straciliście dwa miesiące.' : 'Uchwała znika. Radni są rozczarowani.' };
}

// ---------- Tydzień ----------

/** Szansa, że sprawozdanie roczne zostanie odrzucone. */
export const ryzykoSprawozdania = (s: StanGry, p: string): number => ogranicz(0.015 + ((s.sady.uchybienia[p] ?? 0) / 100) ** 1.6 * 0.7, 0, 0.75);
export function audyt(s: StanGry): Odpowiedz {
  const ja = partia(s, s.gracz);
  const u = s.sady.uchybienia[ja.id] ?? 0;
  if (u < 3) return { ok: false, powod: 'Księgi są w porządku. Nie ma czego porządkować.' };
  if (ja.kasa < KOSZT_AUDYTU) return { ok: false, powod: 'Nie stać was na audyt.' };
  ja.kasa -= KOSZT_AUDYTU;
  s.sady.uchybienia[ja.id] = u * 0.3;
  zapisz(s, 'partie', `${ja.nazwa} zleca niezależny audyt finansów.`, ja.id);
  return { ok: true, opis: 'Audytorzy znaleźli i poprawili większość błędów.' };
}
function sprawozdania(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  for (const p of grajace(w, s)) {
    if (!p.subwencja) continue;
    const los = strumien(s.ziarno, `sprawozdanie/${s.data.slice(0, 4)}/${p.id}`);
    const u = s.sady.uchybienia[p.id] ?? 0;
    const odrzucone = los.ulamek() < ryzykoSprawozdania(s, p.id);
    s.sady.uchybienia[p.id] = u * 0.45;
    if (!odrzucone) continue;
    const szansa = ogranicz(0.62 - u / 130, 0.08, 0.7);
    zapisz(s, 'partie', `${w.t.sady.sady.komisja} odrzuca sprawozdanie finansowe partii ${p.skrot}. Grozi to utratą subwencji.`, p.id, true);
    if (p.id === s.gracz) dodaj({
      klucz: `sad/finanse/${s.tydzien}`, typ: 'sad', tytul: 'Odrzucone sprawozdanie finansowe', termin: s.tydzien + 1, domyslna: 'skarga', dane: { co: 'finanse', szansa, rywal: s.gracz },
      tekst: `${w.t.sady.sady.komisja} znalazła nieprawidłowości w wydatkach. Bez skargi stracicie ${p.subwencja.toLocaleString('pl-PL')} zł rocznie na ${w.ustroj<number>(s, 'sady.bezSubwencjiLat')} lata. Na skargę jest siedem dni.`,
      opcje: [{ id: 'skarga', tekst: `Skarga: ${w.t.sady.sady.najwyzszy}`, opis: `Prawnicy oceniają szanse na ${Math.round(szansa * 10) * 10}%.` }, { id: 'przyjmij', tekst: 'Przyjmujemy decyzję', opis: 'Uczciwe, ale bardzo kosztowne.' }],
    });
    else nowa(s, { rodzaj: 'finanse', tytul: `Sprawozdanie finansowe: ${p.skrot}`, opis: `${w.t.sady.sady.komisja} odrzuciła roczne sprawozdanie.`, powod: p.id, pozwany: null, instancja: 2, sad: w.t.sady.sady.najwyzszy, termin: s.tydzien + 8, szansa }, 'Skarga na decyzję o odrzuceniu sprawozdania.');
  }
}
/** Dni do najbliższych wyborów każdego rodzaju. */
const dniKampanii = (s: StanGry): number => Math.min(dniDoWyborow(s) > 0 ? dniDoWyborow(s) : 999, ...[s.samorzad.data, s.unia.dataWyborow, s.glowa.wybory?.druga?.data ?? s.glowa.wybory?.data].map((d) => (d && d > s.data ? Math.round((Date.parse(d) - Date.parse(s.data)) / 86_400_000) : 999)));

export function tydzienSadow(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  for (const x of [...s.sady.sprawy]) if (x.termin <= s.tydzien) wyrok(w, s, x, dodaj);
  for (const [p, x] of Object.entries(s.sady.bezSubwencji)) if (x.do <= s.data) { delete s.sady.bezSubwencji[p]; const q = s.partie.find((y) => y.id === p); if (q && !q.subwencja) { q.subwencja = x.ile; zapisz(s, 'partie', `${q.nazwa} odzyskuje prawo do subwencji.`, p); } }
  // Bałagan w papierach rośnie powoli; dobry skarbnik go hamuje
  if (s.tydzien % 4 === 0) for (const p of grajace(w, s)) s.sady.uchybienia[p.id] = ogranicz((s.sady.uchybienia[p.id] ?? 0) + Math.max(0.1, 2.6 - 1.7 * wplywZarzadu(s, p, 'skarbnik')) * (dniKampanii(s) < 90 ? 2 : 1), 0, 100);
  if (s.dzien === 0 && s.data.slice(5, 7) === '09' && s.parlament.wnioski['sprawozdania'] !== Number(s.data.slice(0, 4))) { s.parlament.wnioski['sprawozdania'] = Number(s.data.slice(0, 4)); sprawozdania(w, s, dodaj); }
  nowyProces(w, s, dodaj);
  protesty(w, s);
  if (s.sprawy.length >= 5 || s.sprawy.some((x) => x.typ === 'sad')) return;
  const los = strumien(s.ziarno, `sady/${s.tydzien}`);
  const [u, v] = [los.ulamek(), los.ulamek()];
  const dni = dniKampanii(s);
  const tydzien = dni < 90 ? (dniDoWyborow(s) < 45 ? 0.3 : 0.14) : 0;
  const rywal = losowyRywal(w, s, s.gracz, `rywal-sad/${s.tydzien}`);
  if (!rywal) return;
  const q = partia(s, rywal);
  const wybierz = <T extends { id: string }>(l: readonly T[]): T => { const nowe = l.filter((x) => !(s.parlament.wnioski[`spor/${x.id}`] !== undefined && s.tydzien - s.parlament.wnioski[`spor/${x.id}`]! < 60)); const x = (nowe.length ? nowe : l)[los.calkowita(nowe.length || l.length)]!; s.parlament.wnioski[`spor/${x.id}`] = s.tydzien; return x; };
  if (u < tydzien) {
    const x = wybierz(w.t.sady.wyborcze);
    if (v < 0.6) dodaj({ klucz: `sad/wyborczy/${s.tydzien}/${s.dzien}`, typ: 'sad', tytul: `Nieprawda w kampanii: ${q.skrot}`, tekst: x.my, termin: s.tydzien + 1, domyslna: 'cisza', dane: { co: 'wyborczy-my', rywal }, opcje: [{ id: 'sad', tekst: 'Wniosek w trybie wyborczym', opis: 'Sąd orzeka w ciągu doby. Zwykle wygrywa ten, kto ma dokumenty.' }, { id: 'fakty', tekst: 'Konferencja z faktami', opis: 'Zależy od umiejętności lidera przed kamerą.' }, { id: 'cisza', tekst: 'Nie nagłaśniać', opis: 'Mniej szumu, ale część wyborców uwierzy.' }] });
    else dodaj({ klucz: `sad/wyborczy/${s.tydzien}/${s.dzien}`, typ: 'sad', tytul: `${q.skrot} żąda sprostowania`, tekst: x.oni, termin: s.tydzien + 1, domyslna: 'sprostuj', dane: { co: 'wyborczy-oni', rywal }, opcje: [{ id: 'sprostuj', tekst: 'Sprostować od razu', opis: 'Mały wstyd, szybki koniec.' }, { id: 'bron', tekst: 'Bronić się w sądzie', opis: 'Przegrana oznacza przeprosiny w najlepszym czasie antenowym.' }] });
    return;
  }
  if (u > 0.985 && dni > 60 && pusta(s, 'dobra')) {
    const x = wybierz(w.t.sady.dobra);
    if (v < 0.5) dodaj({ klucz: `sad/dobra/${s.tydzien}`, typ: 'sad', tytul: `Obraźliwe słowa: ${q.skrot}`, tekst: x.my, termin: s.tydzien + 2, domyslna: 'nic', dane: { co: 'dobra-my', rywal }, opcje: [{ id: 'pozew', tekst: 'Pozew o ochronę dóbr osobistych', opis: `Koszt ${KOSZT_POZWU.toLocaleString('pl-PL')} zł. Wyrok za kilka miesięcy.` }, { id: 'rozmowa', tekst: 'Telefon do lidera rywali', opis: 'Zależy od relacji i umiejętności negocjacji.' }, { id: 'nic', tekst: 'Zignorować', opis: 'Bez kosztów i bez zysków.' }] });
    else dodaj({ klucz: `sad/dobra/${s.tydzien}`, typ: 'sad', tytul: `${q.skrot} grozi pozwem`, tekst: x.oni, termin: s.tydzien + 2, domyslna: 'ugoda', dane: { co: 'dobra-oni', rywal }, opcje: [{ id: 'przepros', tekst: 'Przeprosić', opis: 'Poprawia relacje, ale twardzi zwolennicy kręcą głowami.' }, { id: 'ugoda', tekst: 'Ugoda', opis: `${UGODA.toLocaleString('pl-PL')} zł na cel społeczny.` }, { id: 'sad', tekst: 'Spotkamy się w sądzie', opis: 'Szanse są mniej więcej równe.' }] });
    return;
  }
  // Nadzór rządu nad samorządem, którym kieruje gracz
  if (u > 0.96 && u <= 0.985 && !s.rzad.udzial[s.gracz] && pusta(s, 'administracyjna')) {
    const moje = w.t.samorzad.jednostki.filter((j) => j.rodzaj === 'region' && s.samorzad.jednostki[j.id]?.zarzad.includes(s.gracz));
    const j = moje[los.calkowita(Math.max(1, moje.length))];
    const szef = Object.entries(s.rzad.udzial).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
    if (!j || !szef) return;
    const x = wybierz(w.t.sady.administracyjne);
    dodaj({ klucz: `sad/nadzor/${s.tydzien}`, typ: 'sad', tytul: `Nadzór uchyla uchwałę: ${j.nazwa}`, tekst: `Chodzi o to: ${x.tytul}. ${x.opis}`, termin: s.tydzien + 3, domyslna: 'popraw', dane: { co: 'nadzor', rywal: szef, jednostka: j.id, tytul: `${j.nazwa}: ${x.tytul}` }, opcje: [{ id: 'skarga', tekst: 'Skarga do sądu administracyjnego', opis: 'Wygrana wzmacnia lokalną władzę. Szanse są wyrównane.' }, { id: 'popraw', tekst: 'Uchwalić jeszcze raz, po poprawkach', opis: 'Bezpiecznie i trochę wolniej.' }, { id: 'odpusc', tekst: 'Odpuścić', opis: 'Bez sporu i bez uchwały.' }] });
  }
}
/** Po wyborach sąd rozpatruje protesty i orzeka o ważności. */
function protesty(w: Swiat, s: StanGry): void {
  for (const x of s.wyniki) {
    if (x.data > s.data || s.sady.sprawy.some((y) => y.dane['wybory'] === x.id) || s.sady.archiwum.some((y) => y.dane['wybory'] === x.id) || Date.parse(s.data) - Date.parse(x.data) > 21 * 86_400_000) continue;
    if (x.rodzaj === 'glowa' && !x.zwyciezca) continue;
    const terminy = w.ustroj<Record<string, number>>(s, 'sady.protestTygodni');
    const p = [...x.listy].sort((a, b) => b.procent - a.procent);
    const blisko = Math.exp(-Math.abs((p[0]?.procent ?? 50) - (p[1]?.procent ?? 0)) / 3);
    const protestow = Math.round((60 + 400 * strumien(s.ziarno, `protesty/${x.id}`).ulamek()) * (1 + (x.rodzaj === 'glowa' ? 30 : 6) * blisko));
    nowa(s, { rodzaj: 'protest', tytul: x.tytul, opis: 'Protesty wyborców i komitetów. Sąd sprawdza, czy naruszenia mogły zmienić wynik.', powod: null, pozwany: null, instancja: 1, sad: x.rodzaj === 'samorzad' ? w.t.sady.sady.okregowy : w.t.sady.sady.najwyzszy, termin: s.tydzien + (terminy[x.rodzaj] ?? 13), szansa: 0, dane: { wybory: x.id, protesty: protestow } }, `Wpłynęło ${protestow.toLocaleString('pl-PL')} protestów.`);
  }
}
