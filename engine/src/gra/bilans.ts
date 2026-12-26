/** Bilans kadencji: dziennik obietnic, liczby z początku i końca oraz ocena, którą wystawia historia. */
import { nazwaOsoby, ogranicz, partia, znajdz, type BilansKadencji, type Obietnica, type StanGry, type Swiat } from './stan.ts';

/** Obietnice dopisuje się tam, gdzie powstają. Tu co tydzień porównuje się je z tym, co obowiązuje. */
export function tydzienBilansu(s: StanGry): void {
  const l = s.bilans.obietnice;
  const p = partia(s, s.gracz);
  const rzadzimy = !!s.rzad.udzial[p.id];
  const dziala = new Set(s.rzad.programy.map((x) => x.id));
  for (const x of p.obietnice) if (!l.some((o) => o.program === x.program && o.stan === 'otwarta')) l.push({ program: x.program, od: s.data, stan: 'otwarta', rzadzilismy: false });
  for (const o of l) {
    if (o.stan !== 'otwarta') continue;
    if (rzadzimy) o.rzadzilismy = true;
    if (dziala.has(o.program)) { o.stan = 'spelniona'; o.data = s.data; p.obietnice = p.obietnice.filter((x) => x.program !== o.program || s.tydzien - x.tydzien < 1); } else if (!p.obietnice.some((x) => x.program === o.program)) { o.stan = 'przepadla'; o.data = s.data; }
  }
}
function zloz(w: Swiat, s: StanGry, od: string, koniec: boolean): BilansKadencji {
  const h = s.historia.filter((x) => x.data >= od);
  const [a, b] = [h[0], h.at(-1)];
  const druki = s.parlament.druki.filter((d) => d.data >= od);
  const uchwalone = druki.filter((d) => d.etap === 'obowiazuje');
  const obietnice: Obietnica[] = s.bilans.obietnice.filter((o) => o.stan === 'otwarta' || (o.data ?? o.od) >= od).map((o) => ({ ...o }));
  const problemy = Object.keys(s.spoleczenstwo.problemy).map((id) => ({ id, przed: Math.round(a?.problemy[id] ?? s.spoleczenstwo.problemy[id]!.poziom), po: Math.round(b?.problemy[id] ?? s.spoleczenstwo.problemy[id]!.poziom) }));
  const rzadzilismy = s.bilans.obietnice.length ? obietnice.filter((o) => o.rzadzilismy).length > 0 || !!s.rzad.udzial[s.gracz] : !!s.rzad.udzial[s.gracz];
  const [w1, w0] = [s.archiwum.at(-1)?.partie[s.gracz]?.procent, s.archiwum.at(-2)?.partie[s.gracz]?.procent ?? 100 * (w.t.model.start[s.gracz] ?? 0)];
  const wynik = koniec && w1 !== undefined ? { przed: w0, po: w1 } : null;
  const spelnione = obietnice.filter((o) => o.stan === 'spelniona').length;
  const poprawa = problemy.reduce((x, y) => x + y.przed - y.po, 0) / Math.max(1, problemy.length);
  const zmiana = wynik ? wynik.po - wynik.przed : 100 * ((b?.sondaze[s.gracz] ?? 0) - (a?.sondaze[s.gracz] ?? 0));
  // Rządzących rozlicza się z obietnic i stanu państwa, opozycję z tego, czy urosła
  const ocena = rzadzilismy ? 3.1 + (obietnice.length ? 2.2 * (spelnione / obietnice.length) - 0.8 : 0) + 0.12 * poprawa + 0.05 * zmiana : 3.2 + 0.16 * zmiana + 0.12 * Math.min(6, uchwalone.filter((d) => d.kto === s.gracz).length);
  const co = Math.max(1, Math.ceil(h.length / 60));
  return {
    kadencja: s.parlament.kadencja, od, do: s.data, punkty: h.filter((_, i) => i % co === 0 || i === h.length - 1).map((x) => ({ tydzien: x.tydzien, data: x.data, sondaz: Math.round(1000 * (x.sondaze[s.gracz] ?? 0)) / 10, ocenaRzadu: Math.round(50 + x.ocenaRzadu) })),
    problemy, obietnice, ustawy: { nasze: uchwalone.filter((d) => d.kto === s.gracz).length, wszystkie: uchwalone.length, upadly: druki.filter((d) => d.kto === s.gracz && d.etap === 'odrzucony').length },
    glosowania: s.parlament.numer, lider: nazwaOsoby(partia(s, s.gracz).lider), rzadzilismy: h.filter((x) => x.data >= od).length ? Number(rzadzilismy) : 0, tygodni: h.length, wynik,
    wydarzenia: s.kronika.filter((k) => k.wazne && k.data >= od && (!k.partia || k.partia === s.gracz)).slice(-60).filter((_, i) => i % 5 === 0).map((k) => `${k.data}: ${k.tekst}`), ocena: Math.round(10 * ogranicz(ocena, 1, 6)) / 10,
  };
}
/** Wywoływane, gdy kończy się kadencja, a parlament jest jeszcze stary. */
export function zamknijKadencje(w: Swiat, s: StanGry): void {
  s.bilans.kadencje = [...s.bilans.kadencje, zloz(w, s, s.parlament.od > w.t.kraj.start ? s.parlament.od : w.t.kraj.start, true)].slice(-8);
  s.bilans.obietnice = s.bilans.obietnice.filter((o) => o.stan === 'otwarta');
}
const SLOWA = ['', 'kadencja stracona', 'słaba kadencja', 'przeciętna kadencja', 'dobra kadencja', 'bardzo dobra kadencja', 'kadencja, o której uczą w szkole'] as const;
export function widokBilansu(w: Swiat, s: StanGry) {
  const teraz = zloz(w, s, s.parlament.od > w.t.kraj.start ? s.parlament.od : w.t.kraj.start, false);
  const opis = (b: BilansKadencji, trwa: boolean) => ({ ...b, trwa, slowo: SLOWA[Math.round(b.ocena)]!, problemy: b.problemy.map((p) => ({ ...p, nazwa: znajdz(w.t.problemy, p.id, 'problem').nazwa })).sort((x, y) => (y.przed - y.po) - (x.przed - x.po)), obietnice: b.obietnice.map((o) => ({ ...o, nazwa: znajdz(w.t.programy, o.program, 'program').nazwa })) });
  return [opis(teraz, true), ...[...s.bilans.kadencje].reverse().map((b) => opis(b, false))];
}
