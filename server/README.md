# Notizz fejlesztése és kiadása

A Svelte 5 és Vite alkalmazás alapútvonala `/app/notizz/`. A PHP 8.3+ API MySQL 8-at használ. A fejlesztéshez Node.js 22, PHP PDO MySQL és mbstring szükséges.

## Helyi indítás

1. Hozz létre egy külön fejlesztői adatbázist, majd az üres adatbázison futtasd a [kezdeti sémát](migrations/001_init.sql).
2. Másold a `server/config.example.php` fájlt `server/config.php` néven. Állítsd be a helyi adatbázist, a `smtp.driver` értéke legyen `log`. A megerősítő és helyreállító linkek ekkor a `server/mail.log` fájlba kerülnek. A `base_url` a helyi frontend címe legyen, záró perjel nélkül.
3. A projekt gyökerében futtasd az `npm ci` parancsot. Két külön terminálban indítsd el az API-t és a felületet.

```sh
php -S localhost:8080 server/dev-router.php
npm run dev
```

A Vite az `/app/notizz/api/` kéréseket a PHP-szerverhez továbbítja. A service worker fejlesztői módban ki van kapcsolva.

## Ellenőrzés

```sh
npm run lint
npm run test:unit
npm run build
npx svelte-check --tsconfig ./tsconfig.json
find server/api -name '*.php' -exec php -l {} \;
```

A Playwright saját helyi tesztfiókot használ. A próba minden eset előtt törli ennek a fióknak a listáit és jegyzeteit. Kizárólag helyi tesztadatbázissal futtasd. A `server/tests/smoke.sh` külön teszt, amely törli és újralétrehozza a `notizz_dev` adatbázist.

A teljes böngészős próbához az API mellett a lefordított alkalmazást is indítsd el. A második parancsot külön terminálban futtasd.

```sh
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
NOTIZZ_TEST_PORT=4173 npm run test:e2e
```

A `NOTIZZ_TEST_MAIL` a tesztlevélnapló útvonalát, a `NOTIZZ_TEST_DIR` a tesztmunkamenet mappáját írja felül. A teszt ellenőrzi az offline újranyitást, a párhuzamos szerkesztést, a megszakadt választ, a visszavont munkamenetet és a telepített megjelenítési módokat.

## Adatút

- A [főoldal](../src/routes/+page.svelte) a [papír felületet](../src/lib/paper/) kapcsolja a bejelentkezett fiókhoz. A felület stílusai a `paper.css` fájlban vannak, a belépés közös stílusai a `src/app.css` fájlban.
- A [service worker](../src/sw.ts) a felület fájljait tárazza. Az API válaszait az alkalmazás kezeli. Az IndexedDB-ben fiókonként külön bejegyzés őrzi az utolsó szerverállapotot, a helyi változatot és a még vissza nem igazolt küldést.
- A [szinkronvezérlő](api/src/controllers/SyncController.php) a tokenből azonosítja a fiókot. A `GET sync` a közös sorrendben adja vissza a kártyákat. Egyező `?revision=` esetén 204 a válasz. A háttérben az alkalmazás a böngésző által támogatott Background Sync szolgáltatást használhatja.
- A `POST sync` mezői a `user`, `revision`, `changes`, `deleted` és `order`. A szerver tranzakcióban ellenőrzi a verziót, újraszámolja a számlálókat, és csak a megváltozott kártyákat írja. Eltérés esetén `applied: false` mellett megérkezik az aktuális állapot. A [kliens](../src/lib/paper/merge.ts) összevezeti az eltéréseket és újrapróbálkozik.
- A sorok azonosítói tartósak. A különböző mezők összevonhatók, a sortörlés elsőbbséget élvez az átírással szemben. Azonos sor azonos mezőjének ütközésekor az összevezető eszköz módosítása érvényesül. Ütköző jegyzetszövegnél vagy címnél külön helyi másolat készül.
- A `notes` és `todos` táblák, az eredeti létrehozási idők, a tárolt színek és a régi API-k megmaradtak. A `todos.items` JSON-tömbben a `qty` opcionális, a `createdAt` ISO időpont. A jelen kiadáshoz nincs SQL-migráció.

## Üzemeltetés

A szerver először a `NOTIZZ_CONFIG` környezeti változóban kapott útvonalat, majd a helyi `server/config.php` fájlt, végül a dokumentumgyökér szülőkönyvtárának `notizz_config/config.php` fájlját keresi. Az éles hitelesítő adatokat a webgyökéren és a nyilvános tárolón kívül kell tartani.

A bejelentkezési token visszavonásig érvényes. Online kijelentkezéskor az aktuális token, jelszó-visszaállításkor minden token érvényét veszti. A 401 válasz lezárja a helyi munkamenetet. Offline kijelentkezés csak helyben érvényesül.

A verzió a `package.json` fájlból származik. A kézzel indított [GitHub Actions kiadás](../.github/workflows/deploy.yml) a fordítás után a `dist/` tartalmát és a `server/api/` könyvtárat tölti fel FTPS-en. A kapcsolatot a `DEPLOY_FTP_HOST`, `DEPLOY_FTP_USER`, `DEPLOY_FTP_PASSWORD` és `DEPLOY_FTP_TARGET_DIR` tárolótitkok adják meg.

Kiadás után ellenőrizd az [API állapotát](https://nomadnet.hu/app/notizz/api/health), a [manifestet](https://nomadnet.hu/app/notizz/manifest.webmanifest) és a [felületet](https://nomadnet.hu/app/notizz/). Az új service worker a régi ablakok bezárása után aktiválódik. Az első közös szerkesztés előtt minden eszközön nyisd meg online az új verziót. A régi kliensek még teljes listát küldhetnek verzióellenőrzés nélkül.
