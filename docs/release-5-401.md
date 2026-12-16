# LiftCheck CZ 5.401

Doplnění po kontrole skutečně nasazené 5.400 (PR #115, main a83be2ef45780e91c41824390369be80a6e671e8).

Na ostré adrese byl potvrzen aktuální kód a funkční přechod přes reset.html do 5.400. Návrat z plánu správně zobrazil oba dnešní techniky. Konzole současně odhalila QuotaExceededError při zapisování synchronizovaných revizí a auditní historie do localStorage.

## Oprava

- Synchronizované revize využívají existující trvalou zálohu IndexedDB, stejně jako ručně ukládané revize. Zápis počká na dokončení obnovy při spuštění, aby nepřepsal zálohu před jejím načtením. Cloudové sloučení zachovává také rozpracovaná data v paměti.
- Auditní historie se ukládá do samostatného klíče v existujícím úložišti records databáze liftcontrol-durable. Nevzniká nový store ani verze databáze. Zápisy jsou sériové a vracejí úspěch až po dokončené transakci. Při selhání obou úložišť zůstává stav neuloženo a záznam v paměti pro další pokus.
- Čtení historie zahrnuje obnovená data v paměti, aby prázdný localStorage nepřepsal obnovu z IndexedDB. Původní klíče a uložená data zůstávají zachované; žádné čištění úložiště, mazání záznamů, přihlášení či fotografií.

## Ověření

Nový test simuluje plný localStorage a ověřuje 40 revizí, 36 auditních položek, fotografii, odpověď NE, neodeslanou historii a další cloudové sloučení po reloadu. Ověřuje i explicitní selhání při nedostupnosti obou úložišť. Široká regrese pokryla 33 souborů; jediný původní neúspěch byl pevný očekávaný řetězec 5.400 v testu přesměrování. Test nyní bere skutečnou verzi z version.json a samostatný opakovaný běh prošel. Dále prošly cílené kontroly historie/kvóty, mechanismů, verzované synchronizace, PDF a syntaxe.

Fyzické zařízení Android/iPhone nebylo ověřeno. Kontrola ostrého webu nevytvářela zkušební produkční protokoly. Vydání 5.401 vyžaduje odeslání opravné větve a nasazení; lokální commit není důkaz nasazení.
