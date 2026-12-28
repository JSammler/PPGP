/** Siedem działów zamiast dziewiętnastu pozycji. Dział otwiera ostatnio oglądany ekran, a reszta jest w zakładkach na ilustrowanym nagłówku. */
import { useState } from 'react';
import { Okno, uzyjGry, type Ekran } from './czesci.tsx';
import { Scena, type WScenie } from './Sceny.tsx';

export interface Pozycja { id: Ekran; nazwa: string; klawisz: string; slowa: string; scena: string }
const e = (id: Ekran, nazwa: string, klawisz: string, scena: string, slowa: string): Pozycja => ({ id, nazwa, klawisz, scena, slowa });
export const DZIALY: readonly { nazwa: string; opis: string; kolor: string; ikona: string; ekrany: readonly Pozycja[] }[] = [
  { nazwa: 'Biuro', opis: 'decyzje i wiadomości', kolor: '#2f6fb3', ikona: 'M12 2 1 12h3v10h6v-7h4v7h6V12h3z', ekrany: [e('pulpit', 'Biuro', '1', 'narada', 'pulpit start telewizor decyzje dashboard')] },
  { nazwa: 'Partia', opis: 'ludzie, pieniądze, plany', kolor: '#b0651d', ikona: 'M4 2h2v20H4zM7 3h13l-3 5 3 5H7z', ekrany: [e('dzialania', 'Działania', '2', 'wiec', 'plan sztab grafik lider czas forma cel spot objazd kampania zbiórka'), e('partia', 'Moja partia', '3', 'kongres', 'pieniądze kasa kredyt frakcje listy lider członkowie'), e('narada', 'Sala narad', 'N', 'narada', 'zarząd następca przyjaźnie urazy funkcje'), e('strategia', 'Strategia', 'G', 'noc', 'bastion okręg elektorat celownik nazwa szyld kanał internet koło'), e('media', 'Media', '9', 'redakcja', 'prasa redakcje debaty rzecznik briefing sprostowanie telewizja')] },
  { nazwa: 'Rywale', opis: 'inne partie i politycy', kolor: '#8a5fb0', ikona: 'M8 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM17 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM1 21c0-6 3-9 7-9s7 3 7 9zM16 21c0-3-.600-5.500-2-7.500 5-2 9 1 9 7.500z', ekrany: [e('rywale', 'Plany rywali', 'K', 'kawiarnia', 'liderzy spisek rozpracuj kontra'), e('partie', 'Partie i rozmowy', '7', 'gabinet', 'umowy transfer relacje'), e('ludzie', 'Politycy', 'L', 'izba', 'posłowie osoby życiorys')] },
  { nazwa: 'Kraj', opis: 'sondaże, mapa, nastroje', kolor: '#2e8b57', ikona: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM8.500 5.300v12.400h1V5.300zM14.500 6.300v12.400h1V6.300z', ekrany: [e('sondaze', 'Sondaże', '5', 'studio', 'poparcie wykres mandaty'), e('mapa', 'Mapa', '4', 'miasto', 'województwa powiaty wędrówka głosów'), e('spoleczenstwo', 'Społeczeństwo', '6', 'ulica', 'problemy grupy nastroje poglądy'), e('organizacje', 'Organizacje', 'O', 'kongres', 'związki kościół protest pracodawcy')] },
  { nazwa: 'Państwo', opis: 'Sejm, rząd, samorząd, Unia', kolor: '#a8432f', ikona: 'M12 2 2 8v2h20V8zM4 11h3v7H4zM10.500 11h3v7h-3zM17 11h3v7h-3zM2 19h20v3H2z', ekrany: [e('parlament', 'Sejm i Senat', 'S', 'izba', 'ustawy głosowania kluby poprawki komisje'), e('rzad', 'Rząd', '8', 'gabinet', 'ministrowie koalicja spółki kryzys ambasadorowie budżet'), e('samorzad', 'Samorząd', 'W', 'miasto', 'miasta powiaty sejmiki budowy inwestycje'), e('unia', 'Unia', 'E', 'flagi', 'europa bruksela dyrektywy fundusze delegacja europosłowie dotacje'), e('sady', 'Trybunał i sądy', 'J', 'sad', 'sędziowie skarga proces'), e('ustroj', 'Ustrój', 'U', 'sad', 'konstytucja ordynacja reguły')] },
  { nazwa: 'Wybory', opis: 'kampanie, listy, wyniki', kolor: '#0f7c86', ikona: 'M3 10h18v11H3zM7 2h10v7H7zM9.500 12h5v1.500h-5z', ekrany: [e('wybory', 'Wybory', 'V', 'urna', 'listy koalicja referendum prezydent')] },
  { nazwa: 'Archiwum', opis: 'raporty i historia', kolor: '#8a7440', ikona: 'M2 4c4-1 7 0 9 2v15c-2-2-5-3-9-2zM22 4c-4-1-7 0-9 2v15c2-2 5-3 9-2z', ekrany: [e('raporty', 'Raporty', 'R', 'gielda', 'pdf roczny kadencja podsumowanie wydruk film skrót'), e('historie', 'Historie', 'F', 'pociag', 'wątki epoki wypowiedzi osiągnięcia reformy'), e('kronika', 'Kronika', '0', 'redakcja', 'historia bilans kadencji dawne partie'), e('pomoc', 'Pomoc', 'H', 'kawiarnia', 'jak grać klawisze')] },
];
export const EKRANY = DZIALY.flatMap((d) => d.ekrany);
/** Szybkie przejście: wpisz kilka liter i naciśnij Enter. */
export function Szukaj({ zamknij, idz }: { zamknij: () => void; idz: (e: Ekran) => void }) {
  const [t, ustaw] = useState('');
  const [n, ustawN] = useState(0);
  const prosto = (x: string): string => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
  const l = EKRANY.filter((x) => prosto(t).split(/\s+/).every((s) => prosto(`${x.nazwa} ${x.slowa}`).includes(s)));
  const wejdz = (id?: Ekran): void => { if (id) { idz(id); zamknij(); } };
  return <Okno tytul="Dokąd?" zamknij={zamknij}><input autoFocus type="search" aria-label="Szukaj ekranu" placeholder="np. kasa, debata, sędziowie" value={t} onChange={(x) => { ustaw(x.target.value); ustawN(0); }} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); wejdz(l[n]?.id); } else if (x.key === 'ArrowDown' || x.key === 'ArrowUp') { x.preventDefault(); ustawN((y) => Math.max(0, Math.min(l.length - 1, y + (x.key === 'ArrowDown' ? 1 : -1)))); } }} />
    <ul className="wyniki-szukania">{l.map((x, i) => <li key={x.id}><button type="button" className={i === n ? 'wybrany' : ''} onClick={() => wejdz(x.id)}><small>{DZIALY.find((d) => d.ekrany.includes(x))!.nazwa}</small>{x.nazwa}<kbd>{x.klawisz}</kbd></button></li>)}{!l.length && <li className="drobne">Nie ma takiego ekranu.</li>}</ul></Okno>;
}
export function Dzialy({ ekran, idz, znaczek }: { ekran: Ekran; idz: (e: Ekran) => void; znaczek: Partial<Record<Ekran, number>> }) {
  const [ostatni, ustaw] = useState<Record<string, Ekran>>({});
  return <ul className="dzialy">{DZIALY.map((d) => { const tu = d.ekrany.some((x) => x.id === ekran); const ile = d.ekrany.reduce((a, x) => a + (znaczek[x.id] ?? 0), 0); if (tu && ostatni[d.nazwa] !== ekran) ustaw({ ...ostatni, [d.nazwa]: ekran });
    return <li key={d.nazwa} style={{ ['--dzial' as string]: d.kolor }}><button type="button" aria-current={tu ? 'true' : undefined} onClick={() => idz(tu ? d.ekrany[0]!.id : ostatni[d.nazwa] ?? d.ekrany[0]!.id)}><svg viewBox="0 0 24 24" aria-hidden><path d={d.ikona} fill="currentColor" fillRule="evenodd" /></svg><span>{d.nazwa}<small>{d.opis}</small></span>{ile > 0 && <em aria-label={`${ile} spraw`}>{ile}</em>}</button></li>; })}</ul>;
}
/** Nagłówek działu: scena, kto w niej stoi i zakładki do wszystkich ekranów działu. */
export function Naglowek({ ekran, idz, znaczek }: { ekran: Ekran; idz: (e: Ekran) => void; znaczek: Partial<Record<Ekran, number>> }) {
  const { v } = uzyjGry();
  const d = DZIALY.find((x) => x.ekrany.some((y) => y.id === ekran))!;
  const p = d.ekrany.find((x) => x.id === ekran)!;
  if (ekran === 'pulpit') return null;
  const ja = v.partie.find((x) => x.id === v.gracz)!;
  const lider: WScenie = { nazwa: ja.lider, plec: ja.plecLidera, wiek: ja.wiekLidera, kolor: ja.kolor };
  const inni = v.partie.filter((x) => !x.zbiorcza && x.wycofana === null && x.id !== v.gracz).sort((a, b) => b.sondaz - a.sondaz).slice(0, 3).map((x): WScenie => ({ nazwa: x.lider, plec: x.plecLidera, wiek: x.wiekLidera, kolor: x.kolor }));
  const ludzie = ekran === 'narada' || ekran === 'historie' || ekran === 'kronika' ? [] : d.nazwa === 'Rywale' ? inni : ['partia', 'dzialania', 'strategia', 'wybory', 'media'].includes(ekran) ? [lider] : [];
  return <div className="naglowek-dzialu" style={{ ['--dzial' as string]: d.kolor }}><Scena nazwa={p.scena} kolor={ja.kolor} ludzie={ludzie} /><b aria-hidden>{d.nazwa}</b>
    {d.ekrany.length > 1 && <nav aria-label={`Dział ${d.nazwa}`}>{d.ekrany.map((x) => <button key={x.id} type="button" aria-current={x.id === ekran ? 'page' : undefined} onClick={() => idz(x.id)}>{x.nazwa}{znaczek[x.id] ? <em>{znaczek[x.id]}</em> : <kbd>{x.klawisz}</kbd>}</button>)}</nav>}</div>;
}
