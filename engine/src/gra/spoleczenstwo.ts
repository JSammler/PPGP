/** Społeczeństwo, które żyje własnym życiem: problemy, fale nastrojów, grupy, poglądy, bunt, gospodarka i skutki programów rządu. */
import { skutekRozpedu } from './rozped.ts';
import { normalna, strumien } from '../losowosc.ts';
import type { Dodatek, Nastroje } from '../nastroje.ts';
import { spelniony, zastosuj } from './skutki.ts';
import { budzetRoku, skutekBudzetu } from './budzet.ts';
import { wplywSamorzadu } from './samorzad.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, naTydzien, ogranicz, szansaTygodniowa, zapisz, znajdz, type FalaTrwajaca, type StanGry, type Swiat } from './stan.ts';
import type { Fala } from './tresc.ts';

/** Siła fali w danym tygodniu: narasta, trwa i wygasa. Suma po całym czasie = 1. */
export function profilFali(f: Pick<FalaTrwajaca, 'od' | 'tygodni'>, tydzien: number): number {
  const x = (tydzien - f.od - 0.5) / f.tygodni;
  return x <= 0 || x >= 1 ? 0 : (1 - Math.cos(2 * Math.PI * x)) / f.tygodni;
}
export const fazaFali = (f: Pick<FalaTrwajaca, 'od' | 'tygodni'>, tydzien: number): 'narasta' | 'szczyt' | 'slabnie' => {
  const x = (tydzien - f.od) / f.tygodni;
  return x < 0.35 ? 'narasta' : x < 0.65 ? 'szczyt' : 'slabnie';
};

/** Poziom problemu w województwie: krajowy + stałe różnice z danych + lokalne wahania. */
export function poziomRegionu(w: Swiat, s: StanGry, id: string, woj: number): number {
  const p = znajdz(w.t.problemy, id, 'problem');
  const stale = Object.entries(p.regiony).reduce((a, [k, v]) => a + v * w.t.swiat.wskazniki[k]![woj]!, 0);
  const x = s.spoleczenstwo.problemy[id]!;
  return ogranicz(x.poziom + stale + x.regiony[woj]!, 0, 100);
}

/** Uwaga, jaką problem budzi sam z siebie, bez mediów i wydarzeń. */
const naturalnaUwaga = (poziom: number): number => 0.35 * poziom;

function gospodarka(w: Swiat, s: StanGry): void {
  const m = s.spoleczenstwo.makro;
  const los = (k: string): number => normalna(strumien(s.ziarno, `makro/${s.tydzien}/${k}`));
  const start = (k: string): number => w.t.swiat.makro[k]!.start;
  // Koniunktura wraca do średniej w około 2 lata; miesięczne wahanie z danych dzielone przez pierwiastek z liczby tygodni
  m['wzrost'] = m['wzrost']! + 0.01 * (start('wzrost') - 0.6 - m['wzrost']!) + 0.14 * los('wzrost');
  const wahanie = (k: string): number => w.t.swiat.makro[k]!.miesieczneWahanie! / Math.sqrt(52 / 12);
  m['inflacja'] = ogranicz(m['inflacja']! + 0.012 * (2.8 - m['inflacja']!) + 0.004 * (m['wzrost']! - 3) + wahanie('inflacja') * los('inflacja'), -2, 25);
  m['bezrobocie'] = ogranicz(m['bezrobocie']! - 0.006 * (m['wzrost']! - 3) + wahanie('bezrobocie') * los('bezrobocie'), 1.5, 25);
  const koszty = s.rzad.programy.reduce((a, p) => a + w.program(p.id).kosztMld * (p.skala ?? 1), 0);
  // Deficyt i dług w % PKB; PKB ok. 4,5 bln zł, więc 45 mld to 1 punkt
  m['deficyt'] = m['deficyt']! + 0.02 * (start('deficyt') + koszty / 45 + 0.5 * (budzetRoku(s)?.b.deficyt ?? 0) - 0.25 * (m['wzrost']! - 3) - m['deficyt']!);
  m['dlug'] = m['dlug']! + (m['deficyt']! - (0.01 * m['dlug']! * (m['wzrost']! + m['inflacja']!))) / 52;
}

/** Ile poziomu problemu zostanie dodane do równowagi z powodu gospodarki. */
function celMakro(w: Swiat, s: StanGry, id: string): number {
  const m = s.spoleczenstwo.makro;
  const zmiana = (k: string): number => m[k]! - w.t.swiat.makro[k]!.start;
  return Object.entries(znajdz(w.t.problemy, id, 'problem').makro).reduce((a, [k, v]) => a + v * zmiana(k), 0);
}

function programy(w: Swiat, s: StanGry): void {
  for (const p of s.rzad.programy) {
    const d = w.program(p.id);
    const wiek = s.tydzien - p.od;
    if (wiek === 1) {
      zastosuj(w, s, d.skutki, p.kto, d.nazwa, p.skala ?? 1);
      s.nastroje = { ...s.nastroje, ocenaRzadu: s.nastroje.ocenaRzadu + 1.2 };
    }
    if (wiek > d.opoznienie && wiek <= d.opoznienie + d.czas) {
      const x = s.spoleczenstwo.problemy[d.problem]!;
      x.poziom = ogranicz(x.poziom + ((p.skala ?? 1) * d.efekt) / d.czas, 0, 100);
    }
  }
}

function przebiegFal(w: Swiat, s: StanGry): void {
  const sp = s.spoleczenstwo;
  for (const f of sp.fale) {
    const d = znajdz(w.t.fale, f.id, 'fala');
    zastosuj(w, s, d.skutki, s.gracz, d.nazwa, profilFali(f, s.tydzien));
  }
  for (const f of sp.fale.filter((x) => s.tydzien >= x.od + x.tygodni)) {
    sp.minione[f.id] = s.tydzien;
    zapisz(s, 'spoleczenstwo', `Wygasa zjawisko: ${znajdz(w.t.fale, f.id, 'fala').nazwa}.`);
  }
  sp.fale = sp.fale.filter((x) => s.tydzien < x.od + x.tygodni);
  for (const d of w.t.fale) {
    const los = strumien(s.ziarno, `fale/${s.tydzien}/${d.id}`);
    if (!mozeRuszyc(w, s, d) || los.ulamek() >= szansaTygodniowa(d.szansaRoczna)) continue;
    rozpocznijFale(s, d, s.tydzien, los.ulamek());
    zapisz(s, 'spoleczenstwo', `${d.nazwa}. ${d.opis}`, undefined, true);
  }
}
const mozeRuszyc = (w: Swiat, s: StanGry, d: Fala): boolean => {
  const sp = s.spoleczenstwo;
  return sp.fale.length < 7 && !sp.fale.some((f) => f.id === d.id || d.wyklucza.includes(f.id)) && s.tydzien - (sp.minione[d.id] ?? -999) > 40 && d.warunki.every((x) => spelniony(w, s, x, s.gracz));
};
const rozpocznijFale = (s: StanGry, d: Fala, od: number, u: number): void => {
  s.spoleczenstwo.fale.push({ id: d.id, od, tygodni: Math.round(d.tygodnie[0] + u * (d.tygodnie[1] - d.tygodnie[0])), ruchPowstal: false });
};

/** Świat nie zaczyna się w dniu startu: kilka zjawisk jest już w toku. Ich dotychczasowy skutek siedzi w stanie startowym. */
export function faleNaStart(w: Swiat, s: StanGry): void {
  for (const d of w.t.fale) {
    const los = strumien(s.ziarno, `fale/start/${d.id}`);
    const sredniCzas = (d.tygodnie[0] + d.tygodnie[1]) / 2;
    if (!mozeRuszyc(w, s, d) || los.ulamek() >= Math.min(0.5, (d.szansaRoczna * sredniCzas) / 52)) continue;
    rozpocznijFale(s, d, 0, los.ulamek());
    const f = s.spoleczenstwo.fale.at(-1)!;
    f.od = -Math.floor(los.ulamek() * f.tygodni * 0.8);
  }
}

export function tydzienSpoleczenstwa(w: Swiat, s: StanGry): void {
  const { parametry: par, problemy } = w.t;
  const sp = s.spoleczenstwo;
  const los = (k: string): number => normalna(strumien(s.ziarno, `spoleczenstwo/${s.tydzien}/${k}`));
  const przed = Object.fromEntries(problemy.map((p) => [p.id, sp.problemy[p.id]!.poziom]));
  gospodarka(w, s);
  programy(w, s);
  przebiegFal(w, s);
  const gotowe = s.opoznione.filter((x) => x.tydzien <= s.tydzien);
  s.opoznione = s.opoznione.filter((x) => x.tydzien > s.tydzien);
  for (const x of gotowe) zastosuj(w, s, [x.skutek], x.partia, 'Skutki dawnych decyzji');

  const zanikUwagi = naTydzien(par.uwagaWygasanie);
  let ocena = 0;
  for (const p of problemy) {
    const x = sp.problemy[p.id]!;
    // Poziomy ciągną się nawzajem: drożyzna i brak mieszkań pogarszają inne problemy
    const od = problemy.reduce((a, q) => a + (q.sprzezenia[p.id] ?? 0) * (przed[q.id]! - q.start), 0);
    x.poziom = ogranicz(x.poziom + skutekBudzetu(s, p.id) + 0.012 * (p.naturalny + celMakro(w, s, p.id) - x.poziom) + od * w.t.parametry.sprzezenia + p.wahanie * 0.45 * los(p.id), 0, 100);
    x.regiony = x.regiony.map((r, i) => r * 0.985 + 0.25 * p.wahanie * los(`${p.id}/${i}`));
    const cel = naturalnaUwaga(x.poziom);
    x.uwaga = ogranicz(cel + (x.uwaga - cel) * zanikUwagi + 6 * Math.max(0, x.poziom - przed[p.id]!), 0, 100);
    ocena -= p.winaRzadu * (x.uwaga / 40) * (x.poziom - przed[p.id]!) * 0.12;
  }
  // Rząd zużywa się z czasem, ale ocena ma też skłonność do powrotu w stronę zera
  s.nastroje = {
    ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu * 0.985 + ocena - par.cenaRzadzenia, -50, 50),
    gospodarka: ogranicz(3 * (sp.makro['wzrost']! - w.t.swiat.makro['wzrost']!.start) - 2.2 * (sp.makro['inflacja']! - w.t.swiat.makro['inflacja']!.start) - 4 * (sp.makro['bezrobocie']! - w.t.swiat.makro['bezrobocie']!.start), -50, 50),
  };

  // Ludzie porównują kraj z tym, do czego przywykli, a nie z dawną datą: poprawa cieszy, dopóki jest nowa, a stary kłopot powszednieje
  const ocz = (sp.oczekiwania ??= Object.fromEntries(problemy.map((p) => [p.id, p.start])));
  for (const p of problemy) ocz[p.id]! += par.oczekiwaniaTempo * (sp.problemy[p.id]!.poziom - ocz[p.id]!);
  const powrot = naTydzien(par.grupaPowrot);
  for (const g of w.t.grupy) {
    const cel = g.start - problemy.reduce((a, p) => a + (p.grupy[g.id] ?? 0) * (sp.problemy[p.id]!.poziom - ocz[p.id]!), 0) * 0.8 - (ocz[`grupa/${g.id}`] ?? 0);
    sp.grupy[g.id] = ogranicz(cel + (sp.grupy[g.id]! - cel) * powrot + 0.7 * los(`grupa/${g.id}`), 0, 100);
    // Do przywilejów i do krzywd też się przywyka: wdzięczność za dawną ustawę mija szybciej niż pamięć o stanie kraju
    ocz[`grupa/${g.id}`] = (ocz[`grupa/${g.id}`] ?? 0) + 2 * par.oczekiwaniaTempo * (sp.grupy[g.id]! - g.start);
  }

  // Termostat: im dalej program rządu idzie w jedną stronę, tym więcej osób chce iść w drugą
  for (const p of s.rzad.programy) {
    const d = w.program(p.id);
    const o = w.t.model.osie.indexOf(d.os);
    const poglad = w.t.model.poglady.reduce((a, t) => a + t[o]!, 0) / w.t.model.typy.length;
    if (s.tydzien - p.od <= d.opoznienie + d.czas) zmianaOpinii(w, s, o, par.termostat * (poglad - d.kierunek));
  }
  const wygasa = naTydzien(par.dryfWygasanie);
  sp.opinie = sp.opinie.map((t, i) => t.map((x, o) => { const t0 = sp.trwale?.[i]?.[o] ?? 0; return t0 + (x - t0) * wygasa + 0.015 * los(`opinia/${i}/${o}`); }));
  sp.typy = sp.typy.map((x) => x * wygasa);
  const srednieNiezadowolenie = w.t.grupy.reduce((a, g) => a + g.start - sp.grupy[g.id]!, 0) / w.t.grupy.length;
  sp.antysystem = ogranicz(sp.antysystem + 0.02 * (45 + 1.5 * srednieNiezadowolenie + problemy.reduce((a, p) => a + p.bunt * (sp.problemy[p.id]!.poziom - ocz[p.id]!), 0) - sp.antysystem) + 1.1 * los('antysystem'), 0, 100);
  sp.polaryzacja = ogranicz(sp.polaryzacja + 0.02 * (60 - sp.polaryzacja) + 0.8 * los('polaryzacja'), 0, 100);
}
function zmianaOpinii(w: Swiat, s: StanGry, o: number, delta: number): void {
  const os = w.t.model.osie[o]!;
  zastosuj(w, s, [{ co: 'opinia', os, delta }], s.gracz, 'termostat');
}

/** Zmiana wagi osi poglądów: gdy media żyją jakimś problemem, partie są oceniane głównie za to, co o nim mówią. */
export function waznoscOsi(w: Swiat, s: StanGry): number[] {
  const zmiana = w.t.problemy.map((p) => s.spoleczenstwo.problemy[p.id]!.uwaga - naturalnaUwaga(p.start));
  // Uwaga jest ograniczona: gdy jeden temat zyskuje, inne tracą
  const srednio = zmiana.reduce((a, b) => a + b, 0) / zmiana.length;
  return w.t.model.osie.map((os) => w.t.problemy.reduce((a, p, i) => a + (p.osie[os] ?? 0) * (zmiana[i]! - srednio), 0) * (w.t.parametry.waznoscTematu / 100));
}

/** Logarytm szans partii, na którą nie można głosować. */
export const NIE_STARTUJE = -20;

/** Składa nastroje do modelu wyborcy: to, co partie zrobiły, i to, co stało się w społeczeństwie. */
export function nastrojeZeStanu(w: Swiat, s: StanGry): Nastroje {
  const { parametry: par, grupy } = w.t;
  const sp = s.spoleczenstwo;
  const dodatki: Dodatek[] = [];
  const m = w.model(s);
  // Skutek niezadowolenia grup przy odpowiedzialności równej 1, wspólny dla wszystkich partii rządzących
  const komorki = new Float64Array(m.C);
  const teren = new Float64Array(m.D);
  const sredniUdzial = (u: readonly number[]): number => u.reduce((a, x, c) => a + x * krajowySklad[c]!, 0);
  const wszyscy = m.dane.uprawnieni.reduce((a, b) => a + b, 0);
  const krajowySklad = m.dane.komorki.map((_, c) => m.dane.uprawnieni.reduce((a, u, d) => a + u * m.dane.sklad[d]![c]!, 0) / wszyscy);
  for (const g of grupy) {
    const u = w.udzialGrupy.get(g.id)!;
    const zmiana = par.grupaSila * (sp.grupy[g.id]! - g.start);
    for (let c = 0; c < m.C; c++) komorki[c]! += zmiana * u[c]!;
    const t = w.terenGrupy.get(g.id);
    if (t) { const sr = sredniUdzial(u) * zmiana; for (let d = 0; d < m.D; d++) teren[d]! += sr * (t[d]! - 1); }
  }
  const sr = srednia(w, s);
  const najwieksze = new Set([...grajace(w, s)].sort((a, b) => (sr[b.id] ?? 0) - (sr[a.id] ?? 0) || (a.id < b.id ? -1 : 1)).slice(0, 2).map((p) => p.id));
  for (const p of s.partie) {
    const wina = s.rzad.udzial[p.id] ?? 0;
    if (wina) dodatki.push({ przyczyna: 'spoleczenstwo', partia: p.id, komorki: komorki.map((x) => x * wina), teren: teren.map((x) => x * wina) });
    // Nowość sama w sobie przyciąga rozczarowanych, kto by jej nie zakładał
    const bunt = Math.min(1, w.linia(p.linia).antysystem + (p.nowa ? 0.35 : 0)) - 0.3 - 0.3 * wina;
    const sila = par.antysystemSila * (sp.antysystem - 50) * bunt + par.polaryzacjaSila * (sp.polaryzacja - 60) * (najwieksze.has(p.id) ? 1 : -1);
    dodatki.push({ przyczyna: 'spoleczenstwo', partia: p.id, sila });
    const pas = skutekRozpedu(w, s, p.id, sr[p.id] ?? 0);
    if (pas) dodatki.push({ przyczyna: 'rozped', partia: p.id, sila: pas });
    const stale = s.przeplywy.stale[p.id];
    if (stale) dodatki.push({ przyczyna: 'przeplywy', partia: p.id, sila: stale });
    if (p.wycofana !== undefined) dodatki.push({ przyczyna: 'wydarzenie', partia: p.id, sila: NIE_STARTUJE });
    if (p.nowa) dodatki.push({ przyczyna: 'rozpoznawalnosc', partia: p.id, sila: (par.rozpoznawalnoscMax - par.rozpoznawalnoscMin) * (p.znajomosc / 100) ** 0.7 });
  }
  for (const [p, t] of wplywSamorzadu(w, s)) dodatki.push({ przyczyna: 'samorzad', partia: p, teren: t });
  for (const k of s.porozumienia.parlament) {
    for (const id of k.czlonkowie) {
      const inni = k.czlonkowie.filter((x) => x !== id);
      const roznica = inni.reduce((a, x) => a + roznicaPogladow(w, s, id, x), 0) / inni.length;
      // Im mniejsza partia, tym więcej traci na rozpoznawalności; część jej wyborców nie zagłosuje na partnera
      dodatki.push({ przyczyna: 'koalicja', partia: id, sila: -(par.karaKoalicji + par.karaRoznicy * roznica) * (id === k.gospodarz ? 0.5 : 1) });
    }
  }
  return { ...s.nastroje, waznosc: waznoscOsi(w, s), opinie: sp.opinie, typy: sp.typy, dodatki, frekwencja: checGlosowania(w, s) };
}

/**
 * Wspólny nastrój do głosowania. Frekwencja bazowa pochodzi z prawdziwych wyborów, więc zwykła mobilizacja partii już w niej jest;
 * bez odjęcia jej każda kampania biłaby rekord. Reszta to polaryzacja i los całej elekcji.
 */
export function checGlosowania(w: Swiat, s: StanGry): number {
  const p = w.t.parametry;
  // Kto do końca nie wie, na kogo głosować, częściej zostaje w domu
  return -p.frekwencjaBaza - 0.8 * (Object.values(s.przeplywy.wahajacy).reduce((a, b) => a + b, 0)) + p.frekwencjaPolaryzacja * (s.spoleczenstwo.polaryzacja - 60) + p.frekwencjaLos * normalna(strumien(s.ziarno, `frekwencja/${s.parlament.kadencja}`));
}

/** Średnia różnica stanowisk dwóch partii w punktach skali 1-7. */
export function roznicaPogladow(w: Swiat, s: StanGry, a: string, b: string): number {
  const [x, y] = [s.nastroje.pozycje[a], s.nastroje.pozycje[b]];
  if (!x || !y) return 3; // zbiorcza kategoria nie ma programu
  return x.reduce((q, v, o) => q + Math.abs(v - y[o]!), 0) / w.t.model.osie.length;
}
