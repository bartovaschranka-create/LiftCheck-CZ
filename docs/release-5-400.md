# LiftCheck CZ 5.400

Základ je produkční main 7a193a5475d1b0851b9786589ea367df11c3d572 (5.399). Vydání slučuje dříve připravené opravy a názvy kontrolních bodů podle konstrukce stroje. Existující produkční záznamy se nemigrují ani hromadně nepřepisují. Experimentální e-mailové připomínky nejsou součástí tohoto vydání.

## Změny

- Revizní předvyplnění zachovává uživatelem upravené výrobní číslo; normalizovaný klíč historie se nemění.
- Archiv oprav používá český náhradní nadpis bez vypsaných HTML entit a podporuje historické aliasy výrobního čísla. Žádné automatické mazání údajných duplicit.
- Kontrola D15 se u doloženého dieselového pohonu jmenuje „Kontrola baterie“. Neznámý nebo rozporný pohon se nehádá; elektrická varianta zůstává.
- Názvy kontrolních bodů se přizpůsobují nůžkové, kloubové, teleskopické, vlečné a sloupové konstrukci, případně manipulátoru s košem. Toucan zahrnuje zdvihací řetězy. Při opravě chybné historické kategorie zůstávají původní ID kontrolních bodů i negativní odpovědi. Mění se pouze jejich prezentace. Stejná logika se používá u již hotových záznamů, formulářů, náhledů, nového tisku a PDF. Již stažené PDF se samo nepřepíše.
- Plán práce zobrazuje u zadávání průběžný týden. Návrat na hlavní přehled vyvolá jeho aktualizaci bez nových cloudových odběrů.
- Označení aplikace je drobně v zápatí. Kontrola tisku odhalila příliš široký výraz při vkládání razítka: nová značka v zápatí mohla posunout razítko ze strany B na stranu A. Výraz je nyní omezen na konkrétní zápatí druhé strany.
- Upravená čtvrtletní kontrola má verzovaný podmíněný zápis a zachycený původní podklad, aby souběžná změna na jiném zařízení nezmizela. Synchronizace fotografie zachovává potvrzenou serverovou verzi.
- Aktivní formuláře, zpracování fotografií a ukládání odkládají automatické obnovení. Po dokončení práce se aktualizace znovu nabídne/provede. Instalace workeru sama nevynucuje aktivaci. Odstraněna duplicitní počáteční kontrola verze.
- Obnovovací stránka reset.html zjišťuje nejnovější číslo ze serveru a naviguje na nové HTML s parametrem update. Nemaže localStorage, IndexedDB, cache ani registrace. Před pokračováním žádá uživatele o uložení práce a zavření ostatních oken aplikace.

## Ověření a praktické limity

Testy pracují s lokálními syntetickými záznamy a blokují přístup k produkční databázi. Pokrývají ukládání, konflikty dvou zařízení, offline režim a kvóty, obnovu fotografií, firmy, díly, historii, formuláře, technické parametry, názvy mechanismů, plán, aktualizace a opravný odkaz. Regresní výsledek je v artifacts/regression-results.json a lze jej zopakovat příkazem node tools/run-regression.cjs.

Kontrola čtrnácti rozložení A4 a skutečně generovaných PDF pro šest konstrukčních variant ověřuje počet stran a překrývání. Mobilní profily Chromium nejsou fyzický Android ani iPhone. Fyzický tisk, skutečná oprávnění k fotoaparátu a individuální prostředí kolegova zařízení vyžadují kontrolu na těchto zařízeních.

Kolegovu instalaci 5.138 nelze bez její přesné URL jednoznačně identifikovat. Opravný odkaz patří pouze k této ostré aplikaci. Starý již otevřený klient stále vykonává svůj původní kód; před první aktualizací je nutné dokončit práci. Nový kód nedokáže zpětně upravit JavaScript již běžící staré stránky.

Nebylo provedeno plošné odstraňování historických kompatibilních funkcí. Takový zásah by zvyšoval riziko poškození uložených protokolů bez prokázaného přínosu pro rychlost.

Final regression: 32/32 test files passed.
