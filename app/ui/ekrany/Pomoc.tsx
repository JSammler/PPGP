import { Karta, uzyjGry } from '../czesci.tsx';

export function Pomoc() {
  const { v } = uzyjGry();
  return <><h1>Pomoc</h1><div className="dwie">
    <Karta tytul="Jak grać"><ol>
      <li>Każda tura to tydzień. W ostatnich czterech tygodniach kampanii tura to jeden dzień.</li>
      <li>Na pulpicie czekają wydarzenia. Możesz wybrać odpowiedź teraz albo później, ale po terminie skutki nastąpią same.</li>
      <li>W Działaniach wydajesz pieniądze, dni lidera i siły sztabu. Dni i siły odnawiają się co turę, pieniądze nie.</li>
      <li>Kończysz turę przyciskiem u góry. „Przewiń” puszcza czas, aż coś będzie wymagało uwagi.</li>
      <li>Jesienią odbędą się wybory. Partia potrzebuje {v.prog.komitet}% głosów w kraju, a koalicja {v.prog.koalicja}%, żeby wejść do Sejmu.</li></ol></Karta>
    <Karta tytul="Czego gra Ci nie powie"><p>Nie zobaczysz prawdziwego poparcia. Masz sondaże, a te mają błąd próby, stałe odchylenia pracowni i czasem wspólną pomyłkę. Rywale widzą dokładnie to samo.</p><p>Przy decyzjach widzisz, czego dotyczą skutki i gdzie leży ryzyko, ale nie szanse w procentach.</p><p className="wskazowki-opis"><b>+</b> na korzyść, <b>−</b> na niekorzyść, <b>±</b> może pójść w obie strony, <b>•</b> zmiana, która jednym partiom pomaga, a innym szkodzi.</p></Karta>
    <Karta tytul="Klawisze"><table><tbody>{[['T', 'zakończ turę'], ['P', 'przewiń do zdarzenia'], ['1-9, 0', 'ekrany w kolejności z menu'], ['H', 'pomoc'], ['Esc', 'menu, zapisy i ustawienia'], ['Tab', 'przejście między elementami'], ['← →', 'odczyt wykresu, gdy jest zaznaczony']].map(([k, o]) => <tr key={k}><th scope="row"><kbd>{k}</kbd></th><td>{o}</td></tr>)}</tbody></table></Karta>
    <Karta tytul="Skąd biorą się liczby"><p>Wyniki wyborów, ludność, wiek, wykształcenie i gospodarka na starcie to prawdziwe dane PKW, GUS i Eurostatu. Siła kampanii, wydarzeń i zmian społecznych to założenia dobrane tak, żeby sondaże ruszały się podobnie jak w rzeczywistości.</p><p>Partie są prawdziwe. Politycy, redakcje i pracownie sondażowe są zmyślone, tak jak wszystko, co wydarzy się po 1 stycznia 2027 r.</p></Karta>
  </div></>;
}
