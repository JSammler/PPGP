/** Pierwsze trzy tygodnie w biurze: szefowa sztabu oprowadza po grze. Można ją odprawić w każdej chwili. */
import { uzyjGry, type Ekran } from '../czesci.tsx';
import { Portret } from '../Sceny.tsx';

const KROKI: readonly { tytul: string; tekst: string; ekran: Ekran; przycisk?: string }[] = [
  { tytul: 'Dzień dobry, Szefostwo', tekst: 'Kieruję sztabem. Pokażę biuro i zniknę, zanim zdążę się znudzić. Na środku stoi telewizor, na tablicy wiszą sondaże, a niżej czekają sprawy do decyzji. To tutaj zaczyna się każda tura.', ekran: 'pulpit' },
  { tytul: 'Codzienną robotę bierzemy na siebie', tekst: 'Sztab i lider pracują według planu, który ustawiasz raz. Zajrzyj do „Działań”: wystarczy wybrać tryb pracy i zostawić liderowi chociaż jeden wolny blok w tygodniu. Zmęczony lider mówi rzeczy, które potem prostuję ja.', ekran: 'dzialania', przycisk: 'Pokaż Działania' },
  { tytul: 'Najwięcej dzieje się w Sejmie', tekst: 'Składasz projekty, przekonujesz kluby, rozgrywasz komisje. Bez posłów też jest co robić: zbieraj podpisy pod projektem obywatelskim. Przed głosowaniem szef klubu powie, co radzi i dlaczego.', ekran: 'parlament', przycisk: 'Pokaż Sejm' },
  { tytul: 'Ludzie pamiętają', tekst: 'W sali narad siedzi zarząd. Każdy ma cel, słabość i kogoś, kogo nie znosi. Kliknij nazwisko, a zobaczysz całą teczkę. Pominięci odchodzą, docenieni zostają na lata.', ekran: 'narada', przycisk: 'Pokaż salę narad' },
  { tytul: 'Wybierz, gdzie się bijemy', tekst: 'W „Strategii” możemy zbudować bastion w jednym województwie albo wziąć na celownik wyborców innej partii. Dla małej partii to lepsze niż robienie wszystkiego po trochu.', ekran: 'strategia', przycisk: 'Pokaż Strategię' },
  { tytul: 'Teraz przycisk u góry', tekst: '„Dalej” przesuwa czas. W spokojnych miesiącach mija kilka posiedzeń naraz, a gdy dużo się dzieje, gra zatrzyma się wcześniej. Drobiazgi załatwiamy sami i zostawiamy raport. Co roku w Archiwum pojawi się raport, który można wydrukować i powiesić w toalecie. Powodzenia!', ekran: 'pulpit', przycisk: 'Wróć do biura' },
];
export function Samouczek() {
  const { v, rob, zajete, idz } = uzyjGry();
  const k = v.samouczek;
  // Kto przewinął dwa miesiące, ten już sobie radzi
  if (k === null || !KROKI[k] || v.tydzien > 9) return null;
  const x = KROKI[k];
  const dalej = (n: number | null): void => { void rob('samouczek', { krok: n }); };
  const szefowa = v.zarzad.funkcje.find((f) => f.id === 'sztab')?.osoba;
  return <aside className="samouczek" aria-label="Wprowadzenie"><Portret o={szefowa ?? { nazwa: 'Szefowa sztabu', plec: 'k', wiek: 41 }} kolor={v.moja.kolor} duzy />
    <div aria-live="polite"><small>{szefowa?.nazwa ?? 'Szefowa sztabu'} · {k + 1} z {KROKI.length}</small><b>{x.tytul}</b><p>{x.tekst}</p>
      <p className="wiersz">{x.przycisk && <button type="button" onClick={() => idz(x.ekran)}>{x.przycisk}</button>}<button type="button" className="glowny" disabled={zajete} onClick={() => { const n = KROKI[k + 1]; if (n) idz(n.ekran); dalej(n ? k + 1 : null); }}>{k + 1 < KROKI.length ? 'Dalej' : 'Do pracy'}</button><button type="button" className="cichy" disabled={zajete} onClick={() => dalej(null)}>Znam tę grę</button></p></div></aside>;
}
