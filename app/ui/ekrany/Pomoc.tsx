import { Karta, uzyjGry } from '../czesci.tsx';

export function Pomoc() {
  const { v } = uzyjGry();
  return <><h1>Pomoc</h1><div className="dwie">
    <Karta tytul="Jak grać"><ol>
      <li>Menu ma siedem działów, a ekrany działu są zakładkami u góry. Każdy ekran znajdziesz też przez „Szukaj”.</li>
      <li>Tura trwa do następnego posiedzenia Sejmu, czyli zwykle trzy tygodnie. Kończy się wcześniej, gdy coś wymaga Twojej decyzji. W kampanii do Sejmu tura to tydzień, na finiszu trzy dni, a przed samym głosowaniem jeden dzień.</li>
      <li>W biurze czekają wydarzenia. Po każdej decyzji zobaczysz policzone zmiany, a „Twoje decyzje i co zmieniły” pokazuje je wszystkie. Możesz wybrać odpowiedź teraz albo później, ale po terminie skutki nastąpią same.</li>
      <li>Codzienną pracę wykonuje sztab według stałego planu, a lider według tygodnia z sześciu bloków. Oba ustawiasz raz w Działaniach. Bez odpoczynku spada forma lidera i rosną gafy. Co kwartał zarząd rozlicza Was z jednego celu. Ty możesz zlecić coś ponad plan.</li>
      <li>W zakładce „Sejm i Senat” składasz projekty ustaw, przekonujesz kluby i ustalasz, jak głosują Wasi posłowie. Każdy klub podaje powody swojego głosu.</li>
      <li>Salę Sejmu, Senatu i każdej komisji oglądasz z pierwszej osoby. Wybierz ławę, mównicę, fotel marszałka, ławę rządową albo galerię, a potem przeciągnij obraz, żeby się rozejrzeć. Po kliknięciu osoby możesz usiąść na jej miejscu. „Schemat” pokazuje całą salę z góry.</li>
      <li>Po wyborach zobaczysz zaprzysiężenie prezydenta i nowego rządu. Każdą uroczystość otworzysz ponownie w Kronice, w zakładce „Zaprzysiężenia”.</li>
      <li>Przed posiedzeniem szef klubu prowadzi odprawę: radzi, jak głosować, i podaje powody. Możesz przyjąć wszystkie rady jednym przyciskiem albo zmienić pojedyncze decyzje. W komisji zgłaszasz poprawki i targujesz się o nie z klubami.</li>
      <li>Afery, wpadki i słabe rządy zużywają zaufanie. Zużywają je też lata u władzy. Powyżej 50 punktów zaczyna się kryzys: wyborcy odchodzą co tydzień do niezdecydowanych, a stamtąd do innych. Kończy się dopiero poniżej 32, zwykle po roku albo dwóch. Tak upadają nawet największe partie. Kto jest prowadzony lepiej niż partie o podobnych poglądach, odbiera im wyborców także bez cudzej wpadki. Śledzisz to na ekranie „Sondaże”.</li>
      <li>Nowa partia nie ma żelaznego elektoratu, a jej wyborcy boją się zmarnować głos i przechodzą do większych. Lęk mija, gdy partia rośnie, a lider jest dobrze oceniany. Karta „Dokąd zmierzamy” w Biurze pokazuje kierunek i to, co poprawić najpierw.</li>
      <li>Ceny działań zależą od wielkości partii. Mała partia robi mniejszą kampanię i płaci od jednej piątej pełnej ceny.</li>
      <li>Ludzie przyzwyczajają się i do poprawy, i do przywilejów. Rząd musi mieć nowe wyniki, stare po paru latach nie wystarczą.</li>
      <li>Raz w roku inne partie poprawiają program, gdy zmieniają się poglądy. Swój program zmieniasz tylko Ty.</li>
      <li>„Rozpęd” mówi, czy o partii mówi się jako o wschodzącej. Napędzają go wystąpienia, wygrane głosowania, wywiady i dobre decyzje. Czasem przeradza się w falę, na której mała partia rośnie kilkukrotnie, a czasem w zapaść. Fala opada, ale część wyborców zostaje.</li>
      <li>W „Mediach” wybierasz linię rzecznika. Briefingi, materiały na wyłączność i sprostowania załatwia sam i zdaje raport. Tobie zostaje rozmowa z naczelnym. Każda redakcja pokazuje te same zdarzenia po swojemu.</li>
      <li>Nagłe zdarzenia widać na pasku w Biurze. Trwają kilka tygodni i działają co tydzień. Własny kłopot można skrócić dobrą odpowiedzią, cudzy wykorzystać. Partie, które zniknęły, są w „Kronice”.</li>
      <li>Rząd powstaje w trzech krokach: kandydat prezydenta, kandydat Sejmu i ostatnia próba. Gdy żaden się nie uda, będą nowe wybory.</li>
      <li>W „Ustroju” zmienisz ordynację i Konstytucję. Zmiana działa od następnych wyborów.</li>
      <li>W „Samorządzie” zobaczysz, kto rządzi w województwach, powiatach i dużych miastach. Trzema miejscami możesz kierować osobiście. W „Budowach” zaczynasz duże inwestycje tam, gdzie rządzicie, a cudze możesz poprzeć albo krytykować. Wybory samorządowe są co pięć lat, najbliższe wiosną 2029 r.</li>
      <li>W „Unii” zobaczysz projekty, głosowania na żywo, szczyty i pieniądze dla samorządów. Gdy rządzicie, głosujesz w imieniu kraju i rozmawiasz ze stolicami. Bez rządu pracujesz przez posłów w Parlamencie: dajesz delegacji zadanie, a ona przywozi dotacje, rozgłos albo wpływy. Dyrektywę trzeba na czas wdrożyć ustawą, bo zwłoka kosztuje.</li>
      <li>W „Wyborach” są nadchodzące i dawne wybory wszystkich szczebli oraz wspólne listy. Wybierasz partię, formę (koalicja albo wspólna lista), nazwę i podział miejsc. Druga strona może odmówić albo postawić warunki.</li>
      <li>Po wyborach rozmowy o rządzie toczą się w zakładce „Rząd”. Ministerstwa, postulaty i czerwone linie trafiają do umowy, a złamana umowa psuje koalicję.</li>
      <li>W zakładce „Rząd” są też ambasadorowie, wizyty, spółki państwowe i kryzysy. Ambasadora zgłasza ministerstwo, a powołuje prezydent. Dokument prezydenta wymaga podpisu szefa rządu, a dokument rządu bywa ważny dopiero z podpisem prezydenta. Każda strona może odmówić.</li>
      <li>„Organizacje” to związki, pracodawcy, Kościoły i ruchy społeczne. Spełnione żądanie przynosi poparcie, a odkładane kończy się protestem.</li>
      <li>W „Wyborach” zadasz pytanie w referendum. Wynik wiąże, gdy zagłosuje ponad połowa uprawnionych.</li>
      <li>W „Trybunale i sądach” zgłaszasz kandydatów na sędziów (także z opozycji), zaskarżasz ustawy i pilnujesz procesów. Prezydent może zapytać Trybunał o ustawę przed podpisem, co wydłuża jej drogę o miesiące.</li>
      <li>W „Mojej partii” są frakcje, zaplecze i kongres. Gdy na kongresie wygra ktoś inny, grasz dalej jako nowy lider. Frakcja bez miejsc w zarządzie i bez spełnionych postulatów postawi ultimatum, a na końcu może odejść. Młodzieżówka, biuro prasowe i eksperci kosztują co tydzień.</li>
      <li>Kończysz turę przyciskiem u góry. Bilans każdej kadencji znajdziesz w „Kronice”. „Przewiń” puszcza czas, aż coś będzie wymagało uwagi. „Szybko” zmienia turę w miesiąc, a drobne sprawy oddaje sztabowi.</li>
      <li>„Raporty” to gotowe dokumenty z roku, z prac Sejmu, z prac partii i z całej kadencji. Każdy przeczytasz w grze albo zapiszesz jako PDF. Obok jest filmowy skrót.</li>
      <li>Raporty i dokumenty partii, czyli deklarację programową, umowę koalicyjną i porozumienie wyborcze, można podpisać. Na końcu dokumentu jest pole, w którym rysujesz podpis myszką albo palcem. Podpis zostaje w zapisie gry i w PDF.</li>
      <li>W „Strategii” wybierasz decyzje na lata: bastion, wyborców na celowniku, własny kanał, wspólne koło z małą partią i nowy szyld. W „Sali narad” widać, kto z kim trzyma i kogo szykujesz na następcę.</li>
      <li>„Plany rywali” pokazują ślady cudzych zamiarów. Rozpracowany plan można skontrować, zanim się powiedzie.</li>
      <li>Budżet układasz suwakami w zakładce „Rząd”, gdy to Wasz szef rządu składa projekt, zwykle we wrześniu. Od razu widać reakcję grup, rynków i klubów.</li>
      <li>Politycy pamiętają. Przyjaźnie i urazy przechodzą z nimi do innych partii. Redakcje też pamiętają: głośna afera może wrócić po latach, zwykle w kampanii. Przeprosiny kosztują najwięcej, ale zamykają sprawę na zawsze.</li>
      <li>Duża partia, która przegrywa wybory w opozycji, traci zaufanie własnych wyborców. Zwycięstwo je odbudowuje.</li>
      <li>Po wyborach zaczyna się nowa kadencja i gra toczy się dalej. Partia potrzebuje {v.prog.komitet}% głosów w kraju, a koalicja {v.prog.koalicja}%, żeby wejść do Sejmu.</li></ol></Karta>
    <Karta tytul="Czego gra Ci nie powie"><p>Nie zobaczysz prawdziwego poparcia. Masz sondaże, a te mają błąd próby, stałe odchylenia pracowni i czasem wspólną pomyłkę. Rywale widzą dokładnie to samo.</p><p>Przy decyzjach widzisz, czego dotyczą skutki i gdzie leży ryzyko, ale nie szanse w procentach.</p><p className="wskazowki-opis"><b>+</b> na korzyść, <b>−</b> na niekorzyść, <b>±</b> może pójść w obie strony, <b>•</b> zmiana, która jednym partiom pomaga, a innym szkodzi.</p></Karta>
    <Karta tytul="Klawisze"><table><tbody>{[['Ctrl K', 'szukaj ekranu'], ['T', 'zakończ turę'], ['P', 'przewiń do zdarzenia'], ['1-9, 0', 'ekrany, klawisz widać przy nazwie w menu'], ['V', 'Wybory'], ['S', 'Sejm i Senat'], ['J', 'Trybunał i sądy'], ['W', 'Samorząd'], ['E', 'Unia'], ['U', 'Ustrój'], ['O', 'Organizacje'], ['L', 'Politycy'], ['N', 'Sala narad'], ['G', 'Strategia'], ['K', 'Plany rywali'], ['R', 'Raporty'], ['F', 'Historie i epoki'], ['H', 'pomoc'], ['Esc', 'menu, zapisy i ustawienia'], ['Tab', 'przejście między elementami'], ['← →', 'odczyt wykresu, gdy jest zaznaczony']].map(([k, o]) => <tr key={k}><th scope="row"><kbd>{k}</kbd></th><td>{o}</td></tr>)}</tbody></table></Karta>
    <Karta tytul="Skąd biorą się liczby"><p>Wyniki wyborów, ludność, wiek, wykształcenie i gospodarka na starcie to prawdziwe dane PKW, GUS i Eurostatu. Siła kampanii, wydarzeń i zmian społecznych to założenia dobrane tak, żeby sondaże ruszały się podobnie jak w rzeczywistości.</p><p>Partie są prawdziwe. Politycy, redakcje i pracownie sondażowe są zmyślone, tak jak wszystko, co wydarzy się po 1 stycznia 2027 r.</p></Karta>
  </div></>;
}
