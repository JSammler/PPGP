import type { Kierunek } from '../../engine/src/index.ts';
const nf = (n: number): Intl.NumberFormat => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: n, maximumFractionDigits: n, useGrouping: 'always' } as Intl.NumberFormatOptions);
const [f0, f1, f2] = [nf(0), nf(1), nf(2)];
const minus = (s: string): string => s.replace('-', '−');
export const liczba = (x: number): string => minus(f0.format(x));
export const dziesiate = (x: number): string => minus(f1.format(x));
export const setne = (x: number): string => minus(f2.format(x));
export const procent = (x: number): string => `${dziesiate(x)}%`;
export const zeZnakiem = (x: number, f: (x: number) => string = dziesiate): string => (x > 0 ? `+${f(x)}` : f(x));
export const zl = (x: number): string => (Math.abs(x) >= 999_500 ? `${dziesiate(x / 1e6)} mln zł` : Math.abs(x) >= 10_000 ? `${liczba(x / 1000)} tys. zł` : `${liczba(x)} zł`);
const d = (x: string): Date => new Date(`${x}T12:00:00Z`);
export const dataDluga = (x: string): string => d(x).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dataKrotka = (x: string): string => d(x).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dzienTygodnia = (x: string): string => d(x).toLocaleDateString('pl-PL', { weekday: 'long', timeZone: 'UTC' });
const plr = new Intl.PluralRules('pl');
/** odmien(5, ['dzień', 'dni', 'dni']) */
export const odmien = (n: number, [jeden, kilka, wiele]: readonly [string, string, string]): string => ({ one: jeden, few: kilka } as Record<string, string>)[plr.select(n)] ?? wiele;
export const ile = (n: number, f: readonly [string, string, string]): string => `${liczba(n)} ${odmien(n, f)}`;
export const DNI = ['dzień', 'dni', 'dni'] as const;
export const OSOBY = ['osoba', 'osoby', 'osób'] as const;
export const TYGODNIE = ['tydzień', 'tygodnie', 'tygodni'] as const;
export const MANDATY = ['mandat', 'mandaty', 'mandatów'] as const;
/** Mała pierwsza litera, ale skróty zostają. */
export const mala = (x: string): string => (/^\p{Lu}{2}/u.test(x) ? x : x.charAt(0).toLocaleLowerCase('pl') + x.slice(1));
export const koszt = (x: number): string => (x > 0 ? `${x.toLocaleString('pl-PL')} mld zł rocznie` : x < 0 ? `oszczędność ${(-x).toLocaleString('pl-PL')} mld zł rocznie` : 'bez kosztu');
export const ZNAK: Record<Kierunek, string> = { plus: '+', minus: '−', ryzyko: '±', zmiana: '•' };
export const PRZYCZYNA: Record<string, string> = {
  poglady: 'Poglądy i tematy', kampania: 'Kampania', lider: 'Ocena lidera', wiarygodnosc: 'Wiarygodność', rzad: 'Ocena rządu', gospodarka: 'Gospodarka', kandydat: 'Kandydaci', wydarzenie: 'Wydarzenia i media', mobilizacja: 'Zapał zwolenników',
  spoleczenstwo: 'Nastroje społeczne', rozpoznawalnosc: 'Rozpoznawalność', koalicja: 'Wspólna lista', samorzad: 'Rządy w terenie', taktyka: 'Głosowanie taktyczne', wahania: 'Zwykłe wahania', ukryte: 'Stały elektorat', rozped: 'Rozpęd partii i mody na idee', przeplywy: 'Trwałe przepływy wyborców',
};
export const PRZYCZYNA_OPIS: Record<string, string> = {
  poglady: 'Jak blisko wyborców leżą stanowiska partii i o czym się teraz mówi.', kampania: 'Objazdy, spoty, internet, plakaty, a także ataki rywali.', lider: 'Opinia o liderze.', wiarygodnosc: 'Czy wyborcy wierzą obietnicom.',
  rzad: 'Zadowolenie z rządu działa na partie rządzące.', gospodarka: 'Odczuwalna sytuacja gospodarcza.', wydarzenie: 'Skutki wydarzeń, decyzji i ton artykułów.', mobilizacja: 'Ilu zwolenników naprawdę pójdzie głosować.',
  spoleczenstwo: 'Problemy, zadowolenie grup, bunt i polaryzacja.', rozpoznawalnosc: 'Ilu wyborców w ogóle słyszało o partii.', koalicja: 'Część wyborców nie akceptuje partnera.', samorzad: 'Jak mieszkańcy oceniają samorządy, którymi partia kieruje.', taktyka: 'Wyborcy unikają list, które mogą nie przekroczyć progu.', wahania: 'Zmiany bez uchwytnej przyczyny.', przeplywy: 'Wyborcy, którzy na dłużej zmienili partię: odpływ po utracie zaufania i rywalizacja podobnych partii.', rozped: 'Dobra lub zła passa, wybicia i zapaści partii oraz mody na idee.',
};
export const ETAP: Record<string, string> = {
  podpisy: 'zbiórka podpisów', komisja: 'w komisji', czytanie: 'głosowanie w Sejmie', druga: 'w Senacie', ponownie: 'z powrotem w Sejmie', glowa: 'czeka na podpis prezydenta', trybunal: 'w Trybunale Konstytucyjnym', weto: 'zawetowana, Sejm głosuje ponownie',
  wniosek: 'czas na wniosek o referendum', referendum: 'referendum', obowiazuje: 'obowiązuje', odrzucony: 'odrzucony', wycofany: 'wycofany', zawetowany: 'zatrzymany przez weto', niekonstytucyjny: 'niezgodny z Konstytucją', wygasl: 'przepadł z końcem kadencji',
};
export const GLOS: Record<string, string> = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzyma się', wolne: 'bez dyscypliny' };
export const METODA: Record<string, string> = { dhondt: 'metoda D’Hondta', 'sainte-lague': 'metoda Sainte-Laguë', 'hare-niemeyer': 'metoda Hare’a-Niemeyera', krajowa: 'podział na poziomie kraju', wiekszosc: 'okręgi jednomandatowe' };
export const CECHA: Record<string, readonly [string, string]> = {
  charyzma: ['Charyzma', 'Objazdy, konwencje, nabór członków, debaty'], kompetencje: ['Kompetencje', 'Mobilizacja, struktury, obietnice, debaty'], medialnosc: ['Medialność', 'Wywiady, internet, narzucanie tematu, debaty'],
  negocjacje: ['Negocjacje', 'Rozmowy o wspólnych listach, darczyńcy'], uczciwosc: ['Uczciwość', 'Mniejsze ryzyko kłopotliwych spraw'], odpornosc: ['Odporność', 'Obrona przed atakami i skuteczność własnych'],
};
/** Stała kolejność zapalania się głosów: każdy naciska przycisk w swoim tempie. */
export const tempo = (id: string): number => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return ((h >>> 0) % 997) / 997; };
/** Rundy głosowania po wezwaniach marszałka: najpierw „za”, potem „przeciw”, na końcu wstrzymujący się. Wybór osoby to jedna runda. */
const RUNDA: Record<string, readonly [number, number]> = { z: [0.01, 0.33], p: [0.35, 0.67], w: [0.69, 1] };
/** Kiedy zapala się głos tej osoby, 0-1. */
export const chwilaGlosu = (id: string, kod: string): number => { const [a, b] = RUNDA[kod] ?? [0, 1]; return a + (b - a) * tempo(id); };
/** Do kiedy głosujący tak trzymają rękę w górze. */
export const koniecRundy = (kod: string): number => RUNDA[kod]?.[1] ?? 1;
