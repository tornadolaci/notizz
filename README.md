# Notizz

[Notizz megnyitása](https://nomadnet.hu/app/notizz/) · [Fejlesztés és üzemeltetés](server/README.md)

Közös bevásárlólisták és jegyzetek telefonra, tabletre és számítógépre. A telepített webapp önálló ablakban indul, az óra és az akkumulátor jelzése látható marad. A böngészőben a Beállításokból váltható a teljes képernyő, ha a böngésző támogatja.

## Használat

1. Jelentkezz be e-mail-címmel és jelszóval. Új fióknál előbb erősítsd meg az e-mail-címedet.
2. A jobb felső **+** gombbal készíts listát vagy jegyzetet. Felül a címekre koppintva válthatsz közöttük. Hosszan nyomva húzd a címet a kívánt helyre.
3. A listán a sorra koppintva pipálhatsz. A termék a helyén marad. Ha hosszan nyomod a sort, megjelenik a **Törlöd?** kérdés. Az **Igen** törli a tételt, a **Mégsem** változatlanul hagyja.
4. A lista hárompontos menüjében válaszd a **Tétel hozzáadása** vagy a **Tételek szerkesztése** lehetőséget. Ugyanitt egyszerre törölheted a pipákat.
5. A mentazöld jegyzetlapon a cím és a szöveg helyben szerkeszthető. Bezárás előtt koppints a **Mentés** gombra. A megosztás funkciót támogató eszközön más alkalmazásból is küldhetsz jegyzetet a Notizzba.

## Tételek szerkesztése

- Koppints a termék nevére vagy a ceruzára. Módosítsd a nevet vagy a mennyiséget, majd koppints a **Mentés** gombra. Az **×** elveti az ablakban végzett módosításokat.
- Átrendezéshez tartsd nyomva a termék nevét, majd húzd a sort feljebb vagy lejjebb. A szemetes azonnal töröl. A rövid ideig látható **Visszavonás** gombbal visszateheted a sort.
- A **Hozzáadás** gombbal új terméket vehetsz fel. Ha többet írnál be egymás után, a **+ Következő** menti az aktuális tételt és üres űrlapot nyit. A **Kész** visszavisz a pipálható listához.

Érintés után a soron nem marad kijelölőkeret. Billentyűzettel a keret mutatja, melyik tételen folytathatod a munkát.

## Megjelenés

A fejléc témaikonjával vagy a **Beállítások → Téma** sorban választhatsz. Az **Automatikus** az alapértelmezés, ilyenkor az app indításkor és használat közben is követi a rendszer témáját. A **Világos** és a **Sötét** kézi beállítás ezen az eszközön újraindítás után is megmarad. A kiválasztott módot pipa jelzi. A támogatott eszközökön a felső állapotsor átveszi az app háttérszínét. Az Android alsó gesztussávja a rendszer témáját követi.

## A telepített alkalmazás frissítése

A **Beállítások** ablakban az e-mail-cím mellett láthatod a verziószámot. Ha kiadás után még a régi verzió fut, nyisd meg a Notizzt internetkapcsolattal, és mentsd el a megkezdett szerkesztéseket. Zárd be az összes Notizz-ablakot és böngészőlapot, majd indítsd újra az appot az ikonjáról. iPhone-on a bezáráshoz söpörd felfelé a Notizzt az alkalmazásváltóban. A frissítéshez nem kell törölni az alkalmazás adatait.

## Offline használat és közös szerkesztés

Az első használatkor nyisd meg az appot internetkapcsolattal, hogy a készülék letölthesse a felületet és az adatokat. Utána térerő nélkül is megnyithatod a listákat. Az app a mentéseket a készüléken tárolja, és a kapcsolat visszatérésekor automatikusan továbbítja.

Az e-mail-címed alatt láthatod a szinkron állapotát. A **Szinkronizálás most** gombbal bármikor kérhetsz új ellenőrzést.

| Jelzés                                              | Jelentés                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Zöld „Szinkronizálva”                               | A szerver válaszolt, nincs elküldésre váró mentés.                                          |
| Aranybarna „A helyi módosítások elküldésre várnak.” | A változás a készüléken van. Hagyd meg az alkalmazás helyi adatait a szinkron befejezéséig. |
| Offline                                             | A készülék a helyi másolatot használja.                                                     |
| Szinkronhiba                                        | A szerver nem fogadta el a kérést. Az app automatikusan újrapróbálja.                       |
| Mentési hiba                                        | A készülék nem tudta rögzíteni a változást. Bezárás előtt őrizd meg a beírt szöveget.       |

Azonos fiókban a látható alkalmazás öt másodpercenként ellenőrzi a változásokat. A hálózat késése ehhez hozzáadódhat. Ha a rendszer szünetelteti a háttérben futó alkalmazást, a szinkron a következő megnyitáskor folytatódik.

A munkamenetnek nincs időbeli lejárata. Saját eszközön használd. A kijelentkezés után a fiók helyi másolata megmarad. Az alkalmazásadatok törlésével a még el nem küldött változások is elvesznek.
