import { Karta, uzyjGry } from '../czesci.tsx';

export function Pomoc() {
  const { v } = uzyjGry();
  return <><h1>Pomoc</h1><div className="dwie">
    <Karta tytul="Jak grać"><ol>
      <li>Każda tura to tydzień. W ostatnich czterech tygodniach kampanii tura to jeden dzień.</li>
      <li>Na pulpicie czekają wydarzenia. Możesz wybrać odpowiedź teraz albo później, ale po terminie skutki nastąpią same.</li>
      <li>Codzienną pracę wykonuje sztab według stałego planu, który wybierasz w Działaniach. Ty możesz zlecić coś ponad plan.</li>
      <li>W zakładce „Sejm i Senat” składasz projekty ustaw, przekonujesz kluby i ustalasz, jak głosują Wasi posłowie. Każdy klub podaje powody swojego głosu.</li>
      <li>Rząd powstaje w trzech krokach: kandydat prezydenta, kandydat Sejmu i ostatnia próba. Gdy żaden się nie uda, będą nowe wybory.</li>
      <li>W „Ustroju” zmienisz ordynację i Konstytucję. Zmiana działa od następnych wyborów.</li>
      <li>W „Samorządzie” zobaczysz, kto rządzi w województwach, powiatach i dużych miastach. Trzema miejscami możesz kierować osobiście. Wybory samorządowe są co pięć lat, najbliższe wiosną 2029 r.</li>
      <li>W „Unii” zobaczysz projekty, głosowania na żywo, szczyty i pieniądze dla samorządów. Gdy rządzicie, głosujesz w imieniu kraju i rozmawiasz ze stolicami. Bez rządu pracujesz przez posłów w Parlamencie. Dyrektywę trzeba na czas wdrożyć ustawą, bo zwłoka kosztuje.</li>
      <li>W „Wyborach” są nadchodzące i dawne wybory wszystkich szczebli oraz wspólne listy. Wybierasz partię, formę (koalicja albo wspólna lista), nazwę i podział miejsc. Druga strona może odmówić albo postawić warunki.</li>
      <li>Po wyborach rozmowy o rządzie toczą się w zakładce „Rząd”. Ministerstwa, postulaty i czerwone linie trafiają do umowy, a złamana umowa psuje koalicję.</li>
      <li>W „Trybunale i sądach” wybierasz sędziów, zaskarżasz ustawy i pilnujesz procesów. Prezydent może zapytać Trybunał o ustawę przed podpisem, co wydłuża jej drogę o miesiące.</li>
      <li>W „Mojej partii” są frakcje i zaplecze. Frakcja bez miejsc w zarządzie i bez spełnionych postulatów postawi ultimatum, a na końcu może odejść. Młodzieżówka, biuro prasowe i eksperci kosztują co tydzień.</li>
      <li>Kończysz turę przyciskiem u góry. „Przewiń” puszcza czas, aż coś będzie wymagało uwagi.</li>
      <li>Po wyborach zaczyna się nowa kadencja i gra toczy się dalej. Partia potrzebuje {v.prog.komitet}% głosów w kraju, a koalicja {v.prog.koalicja}%, żeby wejść do Sejmu.</li></ol></Karta>
    <Karta tytul="Czego gra Ci nie powie"><p>Nie zobaczysz prawdziwego poparcia. Masz sondaże, a te mają błąd próby, stałe odchylenia pracowni i czasem wspólną pomyłkę. Rywale widzą dokładnie to samo.</p><p>Przy decyzjach widzisz, czego dotyczą skutki i gdzie leży ryzyko, ale nie szanse w procentach.</p><p className="wskazowki-opis"><b>+</b> na korzyść, <b>−</b> na niekorzyść, <b>±</b> może pójść w obie strony, <b>•</b> zmiana, która jednym partiom pomaga, a innym szkodzi.</p></Karta>
    <Karta tytul="Klawisze"><table><tbody>{[['T', 'zakończ turę'], ['P', 'przewiń do zdarzenia'], ['1-9, 0', 'ekrany w kolejności z menu'], ['V', 'Wybory'], ['S', 'Sejm i Senat'], ['J', 'Trybunał i sądy'], ['W', 'Samorząd'], ['E', 'Unia'], ['U', 'Ustrój'], ['L', 'Ludzie'], ['H', 'pomoc'], ['Esc', 'menu, zapisy i ustawienia'], ['Tab', 'przejście między elementami'], ['← →', 'odczyt wykresu, gdy jest zaznaczony']].map(([k, o]) => <tr key={k}><th scope="row"><kbd>{k}</kbd></th><td>{o}</td></tr>)}</tbody></table></Karta>
    <Karta tytul="Skąd biorą się liczby"><p>Wyniki wyborów, ludność, wiek, wykształcenie i gospodarka na starcie to prawdziwe dane PKW, GUS i Eurostatu. Siła kampanii, wydarzeń i zmian społecznych to założenia dobrane tak, żeby sondaże ruszały się podobnie jak w rzeczywistości.</p><p>Partie są prawdziwe. Politycy, redakcje i pracownie sondażowe są zmyślone, tak jak wszystko, co wydarzy się po 1 stycznia 2027 r.</p></Karta>
  </div></>;
}
