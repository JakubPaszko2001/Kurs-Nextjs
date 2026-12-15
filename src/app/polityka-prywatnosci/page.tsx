import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Polityka prywatności | Co zrobić, gdy druga połówka nie chce?",
  description:
    "Polityka prywatności – zasady przetwarzania danych osobowych i wykorzystywania plików cookies.",
};

export default function PolitykaPrywatnosciPage() {
  return (
    <div className="min-h-screen bg-[#0f1222] text-white">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Link href="/" className="text-white/70 hover:text-white">
          ← Wróć na stronę główną
        </Link>

        <h1 className="mt-6 text-3xl md:text-4xl font-extrabold">Polityka prywatności</h1>
        <p className="mt-2 text-white/60 text-sm">
          Ostatnia aktualizacja: 15 grudnia 2026
        </p>

        <div className="mt-8 space-y-6 text-white/80 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-white">1. Administrator danych</h2>
            <p className="mt-2">

              Administratorem Twoich danych osobowych jest CAR FOR YOU sp. z o.o. z siedzibą
              pod adresem ul. Warszawska 6/32, 15-063 Białystok, NIP: 9662100107, REGON:
              362766440, KRS: 0000581279.
            </p>
            <p className="mt-2">
              Kontakt w sprawach ochrony danych osobowych: e-mail cozrobic@viholding.pl.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">2. Zakres i cel przetwarzania danych</h2>
            <p className="mt-2">Przetwarzamy Twoje dane w następujących celach:</p>
            <ul className="mt-2 list-disc pl-6 space-y-1">
              <li>utworzenie i obsługa konta (adres e-mail, hasło),</li>
              <li>realizacja zamówień i udostępnienie dostępu do Przewodnika (adres e-mail),</li>
              <li>realizacja dostawy produktu fizycznego – książki (imię i nazwisko, adres, telefon),</li>
              <li>obsługa płatności (realizowana przez operatora Stripe),</li>
              <li>obsługa zaproszenia drugiej osoby – dane osoby zaproszonej (adres e-mail, zgoda) przetwarzamy po tym, jak osoba ta sama zaakceptuje zaproszenie i dobrowolnie poda swój adres,</li>
              <li>wysyłka materiałów e-mailem i obsługa rezygnacji z wysyłki,</li>
              <li>kontakt w sprawach reklamacji i wsparcia,</li>
              <li>wypełnienie obowiązków księgowych i prawnych,</li>
              <li>ustalenie źródła wejścia i sprzedaży (parametry UTM, identyfikatory kliknięć, adres strony odsyłającej) oraz powiązanie tych danych z zamówieniem,</li>
              <li>analityka ruchu i zachowania użytkowników (statystyki odwiedzin, mapy cieplne, nagrania sesji) w celu poprawy działania Serwisu i oceny skuteczności kampanii.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">3. Podstawa prawna</h2>
            <p className="mt-2">
              Dane przetwarzamy na podstawie art. 6 ust. 1 lit. b RODO (wykonanie umowy), lit. c
              (obowiązek prawny), lit. f (prawnie uzasadniony interes – np. obrona przed
              roszczeniami, analityka ruchu, ustalanie źródła sprzedaży i skuteczności kampanii)
              oraz – w zakresie komunikacji marketingowej i wysyłki materiałów na adres osoby
              zaproszonej – na podstawie zgody (art. 6 ust. 1 lit. a RODO). Informacje o plikach
              cookies i technologiach podobnych znajdują się w sekcji 8.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">4. Odbiorcy danych (dostawcy usług)</h2>
            <p className="mt-2">
              Twoje dane mogą być powierzane następującym podmiotom przetwarzającym,
              wykorzystywanym przez Serwis:
            </p>
            <ul className="mt-2 list-disc pl-6 space-y-1">
              <li><strong>Stripe</strong> (Stripe Payments Europe, Ltd.) – obsługa płatności online, w tym techniczny zapis w metadanych płatności informacji o zamówieniu i źródle kampanii,</li>
              <li><strong>Supabase</strong> – przechowywanie danych w bazie danych (konta, zamówienia, zgody, harmonogram wysyłek),</li>
              <li><strong>Vercel</strong> – hosting i udostępnianie aplikacji oraz strony internetowej,</li>
              <li><strong>Microsoft Clarity</strong> (Microsoft Corporation) – analityka zachowania użytkowników: mapy cieplne i nagrania sesji (z maskowaniem danych wrażliwych) w celu poprawy działania Serwisu,</li>
              <li><strong>Google Analytics</strong> (Google Ireland Limited) – analityka ruchu i zdarzeń w Serwisie (statystyki odwiedzin) w celu poprawy działania Serwisu,</li>
              <li><strong>Google Tag Manager</strong> (Google Ireland Limited) – narzędzie do zarządzania tagami analitycznymi i marketingowymi (samo w sobie nie zbiera danych o użytkownikach, a jedynie uruchamia skonfigurowane w nim narzędzia),</li>
              <li><strong>Resend</strong> – wysyłka wiadomości e-mail (materiały, potwierdzenia, zaproszenia, rezygnacja z wysyłki),</li>
              <li><strong>InPost</strong> – realizacja dostawy książki (paczkomat),</li>
              <li>biuro rachunkowe – w zakresie wymaganym przepisami podatkowymi.</li>
            </ul>
            <p className="mt-2">
              Podmioty te przetwarzają dane wyłącznie w zakresie niezbędnym do świadczenia
              powierzonych usług i na podstawie odpowiednich umów powierzenia przetwarzania.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">5. Zaproszenie drugiej osoby</h2>
            <p className="mt-2">
              1. Kupujący może przekazać bliskiej osobie prywatny link z zaproszeniem.{" "}
              <strong>Nie zbieramy adresu e-mail osoby zaproszonej od kupującego przed
              akceptacją zaproszenia.</strong>
            </p>
            <p className="mt-2">
              2. Osoba zaproszona decyduje samodzielnie: otwiera link, podaje swój adres e-mail
              i wyraża zgodę na otrzymywanie materiałów. Dopiero wtedy rozpoczyna się wysyłka
              rozdziałów.
            </p>
            <p className="mt-2">
              3. Osoba zaproszona może w każdej chwili zrezygnować z dalszych wiadomości za
              pomocą linku „stop” w treści wiadomości. Zgodę można wycofać w dowolnym momencie,
              co nie wpływa na zgodność z prawem przetwarzania dokonanego wcześniej.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">6. Okres przechowywania danych</h2>
            <p className="mt-2">
              Dane przechowujemy przez okres niezbędny do realizacji celów, dla których zostały
              zgromadzone, a w przypadku rozliczeń – przez okres wymagany przepisami prawa
              podatkowego (co do zasady 5 lat).
            </p>
            <p className="mt-2">
              Dane atrybucji zapisane w cookies (attr_first, attr_last, attr_origin) przechowujemy
              do 30 dni. Dane atrybucji powiązane z zamówieniem przechowujemy przez okres
              niezbędny do rozliczenia oraz obrony przed roszczeniami. Dane analityczne
              (Microsoft Clarity, Google Analytics) przechowywane są przez okresy wynikające z
              ustawień tych narzędzi i polityk ich dostawców.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">7. Twoje prawa</h2>
            <p className="mt-2">Masz prawo do:</p>
            <ul className="mt-2 list-disc pl-6 space-y-1">
              <li>dostępu do swoich danych oraz otrzymania ich kopii,</li>
              <li>sprostowania (poprawiania) danych,</li>
              <li>usunięcia danych („prawo do bycia zapomnianym”),</li>
              <li>ograniczenia przetwarzania,</li>
              <li>przenoszenia danych,</li>
              <li>wniesienia sprzeciwu wobec przetwarzania,</li>
              <li>wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">8. Pliki cookies</h2>
            <p className="mt-2">
              1. Serwis wykorzystuje pliki cookies niezbędne do działania, w tym cookie sesyjne
              służące do utrzymania zalogowania („session”, ważność do 7 dni) oraz cookie sesji
              administratora („admin_session”, ważność do 8 godzin). Pliki te są niezbędne do
              działania Serwisu.
            </p>
            <p className="mt-2">
              2. Serwis automatycznie zapisuje pliki cookies atrybucji: <strong>attr_first</strong>,{" "}
              <strong>attr_last</strong> i <strong>attr_origin</strong> (ważność do 30 dni).
              Pliki te zawierają parametry wejścia (utm_source, utm_medium, utm_campaign,
              utm_content, utm_term), identyfikatory kliknięć (gclid, gbraid, wbraid, fbclid),
              ścieżkę strony wejścia, adres strony odsyłającej (referrer) oraz datę zapisu.
              Plik attr_first przechowuje pierwsze rozpoznane źródło, attr_last – ostatnie
              rozpoznane źródło przed zakupem, a attr_origin – pierwsze wejście. Dane te służą
              wyłącznie do ustalenia źródła sprzedaży i są kopiowane do zamówienia w chwili
              zakupu, a także przekazywane do metadanych płatności Stripe. Nie zawierają treści
              formularzy ani informacji o sytuacji osobistej.
            </p>
            <p className="mt-2">
              3. Serwis korzysta z narzędzi analitycznych <strong>Microsoft Clarity</strong> oraz{" "}
              <strong>Google Analytics</strong> (uruchamianego przez{" "}
              <strong>Google Tag Manager</strong>), które zapisują własne pliki cookies i
              identyfikatory (m.in. _clck, _clsk, _ga, _ga_*) oraz zbierają dane o sposobie
              korzystania z Serwisu: adres IP, typ urządzenia i przeglądarki, przybliżoną
              lokalizację, odwiedzane strony, kliknięcia, przewijanie, mapy cieplne i nagrania
              sesji. Dane te służą do analityki, poprawy działania i użyteczności Serwisu oraz
              oceny skuteczności kampanii. Formularze są maskowane, a dane wrażliwe nie są
              celowo zbierane. Microsoft Clarity jest narzędziem Microsoft Corporation, a Google
              Analytics i Google Tag Manager – Google Ireland Limited; przetwarzają dane zgodnie
              z własnymi politykami prywatności.
            </p>
            <p className="mt-2">
              4. Serwis nie wyświetla obecnie banera zgód na pliki cookies. Opisane powyżej
              pliki atrybucji oraz narzędzia analityczne są uruchamiane automatycznie przy
              korzystaniu z Serwisu. Niezależnie od tego możesz w każdej chwili zablokować lub
              usunąć pliki cookies w ustawieniach swojej przeglądarki, skorzystać z trybu
              prywatnego, mechanizmów opt-out udostępnianych przez Microsoft lub z dodatku do
              przeglądarki blokującego Google Analytics. Ograniczenie tych plików może wpłynąć
              na działanie Serwisu i uniemożliwić ustalenie źródła sprzedaży.
            </p>
            <p className="mt-2">
              5. Podstawy prawne przetwarzania danych z plików cookies opisano w sekcji 3.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">9. Bezpieczeństwo danych</h2>
            <p className="mt-2">
              Stosujemy środki techniczne i organizacyjne mające na celu ochronę danych, w tym
              szyfrowanie połączenia (SSL) oraz dostęp do danych wyłącznie dla uprawnionych osób.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white">10. Kontakt</h2>
            <p className="mt-2">
              W sprawach dotyczących ochrony danych osobowych skontaktuj się pod adresem e-mail:
              cozrobic@viholding.pl.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
