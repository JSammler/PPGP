/** Odprawa przed posiedzeniem: szef klubu mówi, jak radzi głosować, dlaczego i co z tego wyniknie. */
import type { Glos, StanGry, Swiat } from './stan.ts';
import { NAZWA_GLOSU } from './glosowania.ts';
import { mandaty, osoba, wIzbie } from './osoby.ts';
import { nazwaOsoby, partia, znajdz } from './stan.ts';
import { drukId, ocenaDruku } from './ustawy.ts';
import { widokPosiedzenia } from './posiedzenie.ts';

type Punkt = ReturnType<typeof widokPosiedzenia>[number];
const NA_CO: Record<Glos, string> = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymanie się' };
/** Kto prowadzi odprawę: szef klubu w danej izbie, a gdy klubu nie ma, sam lider. */
export function szefKlubu(s: StanGry, izba: 0 | 1 = 0) {
  const x = osoba(s, s.parlament.przewodniczacy[`${izba}/${s.gracz}`] ?? s.parlament.przewodniczacy[`0/${s.gracz}`] ?? null) ?? { o: partia(s, s.gracz).lider, partia: s.gracz, lider: true };
  return { id: x.o.id, nazwa: nazwaOsoby(x.o), negocjacje: Math.round(x.o.cechy.negocjacje), lojalnosc: Math.round(x.o.lojalnosc) };
}
/** Rekomendacja bez decyzji lidera: tak zagłosuje klub, jeśli lider nic nie powie. */
function rada(w: Swiat, s: StanGry, p: Punkt): { glos: Glos; wynik: number; powody: { tekst: string; za: boolean }[] } | null {
  if (!mandaty(s, p.izba)[s.gracz]) return null;
  if (p.druk !== null) { const o = ocenaDruku(w, s, drukId(s, p.druk), s.gracz); return { glos: o.glos === 'wolne' ? 'wstrzymuje' : o.glos, wynik: o.wynik, powody: o.powody.slice(0, 4).map((x) => ({ tekst: x.tekst, za: x.sila > 0 })) }; }
  const klucz = p.stanowiskoKlucz;
  const moje = s.parlament.stanowiska[klucz];
  delete s.parlament.stanowiska[klucz];
  const x = widokPosiedzenia(w, s).find((y) => y.klucz === p.klucz)?.stanowiska.find((y) => y.partia === s.gracz);
  if (moje) s.parlament.stanowiska[klucz] = moje;
  return x ? { glos: x.glos === 'wolne' ? 'wstrzymuje' : x.glos, wynik: x.niepewny ? 0.3 * (x.glos === 'przeciw' ? -1 : 1) : x.glos === 'przeciw' ? -1 : 1, powody: x.powody } : null;
}
export function odprawa(w: Swiat, s: StanGry) {
  const ja = s.gracz;
  const kopia: StanGry = { ...s, parlament: { ...s.parlament, stanowiska: { ...s.parlament.stanowiska } } };
  return {
    szef: szefKlubu(s),
    punkty: widokPosiedzenia(w, s).flatMap((p) => {
      const r = rada(w, kopia, p);
      if (!r) return [];
      const d = p.druk === null ? undefined : drukId(s, p.druk);
      const moi = p.komisja ? 0 : mandaty(s, p.izba)[ja] ?? 0;
      const teraz = p.stanowiska.find((x) => x.partia === ja)?.glos;
      // Prognoza z naszymi głosami po każdej stronie
      const bez = { za: p.prognoza.za - (teraz === 'za' ? moi : 0), przeciw: p.prognoza.przeciw - (teraz === 'przeciw' ? moi : 0) };
      const prog = p.prognoza.potrzeba;
      const wazymy = !p.komisja && bez.za < prog && bez.za + moi >= prog;
      const pr = d && (d.rodzaj === 'program' || d.rodzaj === 'uchylenie') ? znajdz(w.t.programy, d.tresc[0]!, 'program') : null;
      const znak = d?.rodzaj === 'uchylenie' ? -1 : 1;
      const grupy = pr ? pr.skutki.flatMap((x) => (x.co === 'grupa' ? [{ nazwa: znajdz(w.t.grupy, x.id, 'grupa').nazwa, ile: x.delta * znak }] : [])).sort((a, b) => Math.abs(b.ile) - Math.abs(a.ile)) : [];
      const buntownicy = pr ? wIzbie(s, p.izba).filter((x) => x.partia === ja && x.o.lojalnosc < 46).length : 0;
      const dlug = d && s.parlament.wnioski[`dlug/${ja}/${d.kto}`] !== undefined;
      const ostrzezenia = [
        ...(dlug ? [`Jesteśmy winni głosy: ${partia(s, d.kto).skrot}. Odmowa będzie kosztować.`] : []),
        ...(d?.umowy[ja] ? ['Daliśmy słowo w rozmowach. Trzeba go dotrzymać.'] : []),
        ...(pr && znak > 0 && partia(s, ja).obietnice.some((x) => x.program === pr.id) ? ['To nasza obietnica z programu. Głos przeciw zapamiętają wyborcy.'] : []),
        ...(s.rzad.postulaty.some((x) => x.partia === ja && !x.spelniony && pr && x.program === pr.id) ? ['Mamy to zapisane w umowie koalicyjnej.'] : []),
        ...(d && d.kto !== ja && s.rzad.udzial[ja] && s.rzad.udzial[d.kto] && r.glos !== 'za' ? ['To projekt koalicjanta. Głos przeciw nadszarpnie koalicję.'] : []),
        ...(buntownicy >= 3 ? [`Około ${buntownicy} osób może zagłosować po swojemu.`] : []),
      ];
      const frakcje = pr ? partia(s, ja).frakcje.filter((f) => f.os === pr.os && f.kierunek !== null && Math.abs(f.kierunek - pr.kierunek) > 2.2 === (r.glos === 'za')).map((f) => znajdz(w.t.frakcje, f.id, 'frakcja').nazwa) : [];
      const pewna = Math.abs(r.wynik) > 0.9 ? 'zdecydowanie' : Math.abs(r.wynik) > 0.4 ? 'raczej' : 'z wahaniem';
      return [{
        klucz: p.klucz, tytul: p.tytul, faza: p.faza, izba: p.izba, komisjaNazwa: p.komisjaNazwa, wazny: p.wazny, stanowiskoKlucz: p.stanowiskoKlucz, moje: p.moje, nasz: p.nasz, kto: p.kto, opis: pr?.opis ?? null,
        rada: r.glos, pewnosc: pewna, powody: r.powody, prognoza: p.prognoza, wazymy,
        rachunek: p.komisja ? 'Komisja tylko opiniuje. Prawdziwe głosowanie przyjdzie później.' : wazymy ? `Bez nas brakuje ${prog - bez.za} głosów. To my decydujemy.` : bez.za >= prog ? 'Większość jest i bez nas.' : `Nawet z nami zabraknie głosów (${bez.za + moi} z ${prog}).`,
        zyskuja: grupy.filter((g) => g.ile > 0).slice(0, 3).map((g) => g.nazwa), traca: grupy.filter((g) => g.ile < 0).slice(0, 3).map((g) => g.nazwa), koszt: pr ? pr.kosztMld * znak : null, ostrzezenia, frakcje,
        zdanie: `${{ zdecydowanie: 'Zdecydowanie radzę', raczej: 'Radzę', 'z wahaniem': 'Skłaniam się ku temu, żeby głosować' }[pewna]} ${pewna === 'z wahaniem' ? NAZWA_GLOSU[r.glos] === 'wstrzymuje się' ? 'na wstrzymanie się' : NA_CO[r.glos] : r.glos === 'wstrzymuje' ? 'wstrzymać się od głosu' : `głosować ${NA_CO[r.glos]}`}.${r.powody[0] ? ` ${r.powody.find((y) => y.za === (r.glos === 'za'))?.tekst ?? r.powody[0].tekst}.` : ''}`,
      }];
    }),
  };
}
