# Notizz fejlesztése és kiadása

A Svelte 5 és Vite alkalmazás alapútvonala `/app/notizz/`. A PHP 8.3+ API MySQL 8-at használ. A fejlesztéshez Node.js 22, PHP PDO MySQL és mbstring szükséges.

## Az 1.2.7-es kiadás ellenőrzése

Az [1.2.7-es kiadás](https://github.com/tornadolaci/notizz/actions/runs/51162621124) tartalmazza a törlés megszakítása után megmaradó fókuszkeret 1.2.6-os javítását is. Az 1.2.7 a tétel szerkesztésére és hozzáadására is kiterjeszti a javítást. Adatbázis-módosításra nincs szükség.

A kiadás előtt 16 egységteszt és 85 Playwright-teszt futott le sikeresen. A szerkesztő bezárását és a mentést fizikai iPhone 17-en világos módban, az iPhone 17 szimulátorban sötét módban is ellenőriztük. A szerverről letöltött JavaScript és CSS megegyezett a tesztelt fájlokkal.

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

A teljes böngészős próbához első alkalommal telepítsd a tesztböngészőket a `npx playwright install chromium webkit` paranccsal. Az API mellett a lefordított alkalmazást is indítsd el. A második parancsot külön terminálban futtasd.

```sh
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
NOTIZZ_TEST_PORT=4173 npm run test:e2e
```

A `NOTIZZ_TEST_MAIL` a tesztlevélnapló útvonalát, a `NOTIZZ_TEST_DIR` a tesztmunkamenet mappáját írja felül. A teszt ellenőrzi az offline újranyitást, a párhuzamos szerkesztést, a megszakadt választ, a visszavont munkamenetet és a telepített megjelenítési módokat.

## Témák és Android

A [témakezelő](../src/lib/theme.ts) automatikus módban a `prefers-color-scheme` értékét figyeli. A [felület](../src/lib/paper/view.js) a választott módot (`system`, `light`, `dark`) eszközönként és fiókonként menti. A kézi választás újraindítás után is megmarad.

A [PWA beállításaiban](../vite.config.ts) a `standalone` módot használjuk, így az állapotsor látható marad. A `theme_color: undefined` szándékosan kihagyja a rögzített színt a manifestből. A felső sáv színét a lap `theme-color` metacímkéje adja, a Pixel alsó gesztussávját az Android színezi. A VitePWA 0.21.2 emiatt telepíthetőségi figyelmeztetést ír ki. Az 1.2.3-as kiadásnál a Chrome telepíthetőségi ellenőrzése és a Pixelre telepített alkalmazás próbája is sikerült.

Kiadás után a telepített példányban ellenőrizd a verziót a Beállításokban. Válaszd az **Automatikus** módot, söpörd ki az appot, válts rendszertémát, majd indítsd újra. Ismételd meg a másik irányban is. Ellenőrizd, hogy háttérből visszatérve látszik az óra, és kézi témaváltáskor az alsó sáv továbbra is a rendszer témáját követi.

## iPhone, státuszsáv és billentyűzet

Az iPhone főképernyőjéről indított webappban a billentyűzet megnyitásakor az oldal magassága változatlan maradhat. A [fitSheet függvény](../src/lib/paper/view.js) a `visualViewport.height` és az `offsetTop` alapján a látható terület aljához igazítja az űrlapokat. Ha a böngésző már átméretezte az egész oldalt, az app nem vonja le újra a billentyűzet magasságát.

Külső billentyűzet mellett az iOS eszköztára néha ráúszik az ablakra. Ha egyik nézet magassága sem csökken, a [papír felület](../src/lib/paper/paper.css) a beviteli mező fókuszában külön helyet hagy az eszköztárnak. A státuszsáv színének követéséhez a [felső 12 képpont](../src/app.css) az aktuális téma egyszínű hátterét kapja.

A [böngészős teszt](../tests/e2e/todos.spec.ts) az iPhone-on mért méreteket szimulálja. Kiadáskor a telepített webappban is ellenőrizd a következőket.

- Kézi és automatikus témaváltáskor a státuszsáv kövesse a hátteret, az óra maradjon olvasható.
- Képernyőn megjelenő és külső billentyűzettel is maradjon látható a **Gyors hozzáadás** mindkét gombja a **Termék** és a **Mennyiség** mező közötti váltáskor. Új listánál ellenőrizd a **Létrehozás** gombot is.
- A billentyűzet bezárásakor az ablak térjen vissza a kijelző aljára.

USB-n csatlakoztatott iPhone esetén a Mac Safari **Fejlesztés** menüjében a telefon alatt válaszd ki a főképernyős webappot.

## Tételsorok és fókusz

A [felület](../src/lib/paper/view.js) az érintést és az egérkattintást a billentyűzetes aktiválástól a `click` esemény `detail` értéke alapján különbözteti meg. A `submit` esemény ezt az értéket nem tartalmazza, ezért a tételűrlap a gomb aktiválásakor rögzíti a beviteli módot. A `closeSheet` szükség esetén megszünteti a böngésző által visszaállított fókuszt. A `revealItem` a mentett sort látható helyre görgeti, de csak billentyűzetes mentéskor ad neki fókuszt.

A [tételtesztek](../tests/e2e/todos.spec.ts) mellett a telepített alkalmazásban is próbáld ki ezeket a lépéseket.

- Hosszan nyomj meg egy tételt, majd koppints a **Mégsem** gombra. A sor és a pipa maradjon változatlan. Se a soron, se a fejléc gombjain ne maradjon fókuszkeret.
- A **Tételek szerkesztése** nézetben módosíts egy mennyiséget. Az **×** vesse el, a **Mentés** őrizze meg a változást. Érintés után mindkét esetben tűnjön el a keret. Hozzáadás után az új sor legyen látható.
- Billentyűzettel az **Esc** után a fókusz térjen vissza a szerkesztett sorra. A szerkesztés **Enter** billentyűvel történő mentése után is maradjon látható a fókuszkeret.

## Adatút

- A [főoldal](../src/routes/+page.svelte) a [papír felületet](../src/lib/paper/) kapcsolja a bejelentkezett fiókhoz. A felület stílusai a `paper.css` fájlban vannak, a belépés közös stílusai a `src/app.css` fájlban.
- A [service worker](../src/sw.ts) a felület fájljait tárazza. Az API válaszait az alkalmazás kezeli. Az IndexedDB-ben fiókonként külön bejegyzés őrzi az utolsó szerverállapotot, a helyi változatot és a még vissza nem igazolt küldést.
- A [szinkronvezérlő](api/src/controllers/SyncController.php) a tokenből azonosítja a fiókot. A `GET sync` a közös sorrendben adja vissza a kártyákat. Egyező `?revision=` esetén 204 a válasz. A háttérben az alkalmazás a böngésző által támogatott Background Sync szolgáltatást használhatja.
- A `POST sync` mezői a `user`, `revision`, `changes`, `deleted` és `order`. A szerver tranzakcióban ellenőrzi a verziót, újraszámolja a számlálókat, és csak a megváltozott kártyákat írja. Eltérés esetén `applied: false` mellett megérkezik az aktuális állapot. A [kliens](../src/lib/paper/merge.ts) összevezeti az eltéréseket és újrapróbálkozik.
- A sorok azonosítói tartósak. A különböző mezők összevonhatók, a sortörlés elsőbbséget élvez az átírással szemben. Azonos sor azonos mezőjének ütközésekor az összevezető eszköz módosítása érvényesül. Ütköző jegyzetszövegnél vagy címnél külön helyi másolat készül.
- A `notes` és `todos` táblák, az eredeti létrehozási idők, a tárolt színek és a régi API-k megmaradtak. A `todos.items` JSON-tömbben a `qty` opcionális, a `createdAt` ISO időpont.

## Üzemeltetés

A szerver először a `NOTIZZ_CONFIG` környezeti változóban kapott útvonalat, majd a helyi `server/config.php` fájlt, végül a dokumentumgyökér szülőkönyvtárának `notizz_config/config.php` fájlját keresi. Az éles hitelesítő adatokat a webgyökéren és a nyilvános tárolón kívül kell tartani.

A bejelentkezési token visszavonásig érvényes. Online kijelentkezéskor az aktuális token, jelszó-visszaállításkor minden token érvényét veszti. A 401 válasz lezárja a helyi munkamenetet. Offline kijelentkezés csak helyben érvényesül.

A verzió a `package.json` fájlból származik. A kézzel indított [GitHub Actions kiadás](../.github/workflows/deploy.yml) a fordítás után a `dist/` tartalmát és a `server/api/` könyvtárat tölti fel FTPS-en. A kapcsolatot a `DEPLOY_FTP_HOST`, `DEPLOY_FTP_USER`, `DEPLOY_FTP_PASSWORD` és `DEPLOY_FTP_TARGET_DIR` tárolótitkok adják meg.

Kiadás után ellenőrizd az [API állapotát](https://nomadnet.hu/app/notizz/api/health), a [manifestet](https://nomadnet.hu/app/notizz/manifest.webmanifest) és a [felületet](https://nomadnet.hu/app/notizz/). Az új service worker a régi ablakok bezárása után aktiválódik. Az első közös szerkesztés előtt minden eszközön nyisd meg online az új verziót. A régi kliensek még teljes listát küldhetnek verzióellenőrzés nélkül.
