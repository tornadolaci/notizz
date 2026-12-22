<p align="center">
  <img src="docs/readme/notizz.jpg" width="100%" alt="Notizz! Közös listák és jegyzetek. A Lidl bevásárlólistája világos, a szombati reggeli jegyzete sötét nézetben.">
</p>

<p align="center">
  <strong><a href="https://nomadnet.hu/app/notizz/">Notizz megnyitása</a></strong> ·
  <a href="#telepítés-telefonra">Telepítés</a> ·
  <a href="#használat">Használat</a> ·
  <a href="#megjelenés">Témák és képernyőképek</a> ·
  <a href="https://github.com/tornadolaci/notizz/blob/main/server/README.md">Fejlesztés és üzemeltetés</a>
</p>

**Ki hozza az epret a szombati reggelihez?** A Notizzban egy helyen tarthatjátok a közös bevásárlólistákat és a reggeli tervét. Telefonon, tableten és számítógépen is működik. A boltban akkor is pipálhatsz, ha nincs térerő.

## Telepítés telefonra

**Telefonon a Notizz főképernyőre telepített webappját (PWA) ajánljuk.** Így egy koppintással, saját ablakban nyithatod meg a listáidat.

### Android · Chrome

1. Nyisd meg a [Notizzt](https://nomadnet.hu/app/notizz/) a Chrome-ban.
2. Koppints a címsáv melletti **⋮** gombra, majd válaszd a **Telepítés és parancsikon létrehozása → Telepítés** lehetőséget.
3. Erősítsd meg a telepítést. Ha az ikon csak az alkalmazások között jelenik meg, húzd ki a kezdőképernyőre.

### iPhone (iOS) · Safari

1. Nyisd meg a [Notizzt](https://nomadnet.hu/app/notizz/) a Safariban.
2. Koppints a **Megosztás** gombra, vagy keresd az oldalmenüben. Görgess le, és válaszd a **Hozzáadás a Főképernyőhöz** lehetőséget.
3. Ha látszik a **Megnyitás webappként** kapcsoló, kapcsold be, majd koppints a **Hozzáadás** gombra.

**Első indításkor** nyisd meg a Notizzt az új ikonról internetkapcsolattal. Jelentkezz be, és várd meg, amíg betöltődnek a listáid. Ezután térerő nélkül is pipálhatsz.

[Chrome súgó](https://support.google.com/chrome/answer/9658361?hl=hu&co=GENIE.Platform%3DAndroid) · [Safari útmutató](https://support.apple.com/hu-hu/guide/iphone/iphea86e5236/ios)

## Használat

Jelentkezz be e-mail-címmel és jelszóval. Új fióknál előbb erősítsd meg az e-mail-címedet.

### Külön lista minden bolthoz

Koppints a jobb felső **+** gombra, majd válaszd az **Új lista** lehetőséget. Adj nevet a listának, majd koppints a **Létrehozás** gombra. A felső fülekkel válthatsz a Lidl, a Spar és a Piac között. Ha először a piacra indulsz, tartsd nyomva a **Piac** fület, és húzd előre.

<p align="center">
  <img src="docs/readme/fulek.png" width="402" alt="A felső sorban a Lidl, a Spar, a Piac és a Jegyzet füle. A plusz gomb a jobb felső sarokban van.">
</p>

### Írd fel otthon, pipáld ki útközben

**A Sparban ricotta és citrom is kell.** A lista **⋯** menüjében válaszd a **Tétel hozzáadása** lehetőséget. Írd be a terméket és a mennyiséget. A **+ Következő** menti a ricottát, és már írhatod is a citromot. Az utolsó tételnél koppints a **Hozzáadás** gombra.

**A piacon megvan a bazsalikom és az újhagyma.** Koppints a két sorra. A termékek a helyükön maradnak, a számláló pedig rögtön mutatja, hogy már csak két tétel hiányzik. Újabb koppintással leveheted a pipát.

<p align="center">
  <img src="docs/readme/gyors.gif" width="374" alt="Gyors hozzáadás sötét nézetben. A + Következő elmenti a 250 g ricottát, majd a citrom kerül az üres űrlapra.">
  <img src="docs/readme/pipa.gif" width="345" alt="Pipálás a Piac listán. A bazsalikom és az újhagyma kipipálása után a számláló 3/7-ről 5/7-re vált.">
</p>

A következő bevásárlás előtt a **⋯ → Pipák törlése, új bevásárlás** paranccsal újra használhatod a listát.

### Tételek szerkesztése

A **⋯ → Tételek szerkesztése** menüpontban a termék nevére vagy a ceruzára koppintva átírhatod a nevet és a mennyiséget. A **Mentés** rögzíti a változást, az **×** elveti.

- **Átrendezés.** Ha a citromot rögtön a paradicsom után veszed meg, tartsd nyomva a nevét, húzd a második helyre, majd engedd el.
- **Törlés visszavonása.** A szemetes azonnal töröl. Ha véletlenül levetted a vajat a listáról, koppints a rövid ideig látható **Visszavonás** gombra. A vaj visszakerül az eredeti helyére.

<p align="center">
  <img src="docs/readme/atrendezes.gif" width="360" alt="A Piac listán a citromot hosszú nyomás után az ötödik helyről a másodikra húzzuk.">
  <img src="docs/readme/visszavonas.gif" width="360" alt="A Lidl listáról törölt vaj a Visszavonás gombbal újra a kenyér és a tojás közé kerül.">
</p>

A **Hozzáadás** gombbal új terméket vehetsz fel. A **Kész** visszavisz a pipálható listához.

<details>
<summary>A szerkesztő gombjai, törlés a pipálható listán és billentyűzetes használat</summary>

<p align="center">
  <img src="docs/readme/szerkesztes.png" width="402" alt="A Piac lista szerkesztése. Balra a sorok fogantyúja, jobbra a ceruza és a szemetes, felül a Hozzáadás és a Kész gomb.">
</p>

Tartsd nyomva a sort, amíg megjelenik a **Törlöd?** kérdés. Az **Igen** törli a tételt, a **Mégsem** változatlanul hagyja.

Érintés után a soron nem marad kijelölőkeret. Billentyűzettel a keret mutatja, melyik tételen folytathatod a munkát.

</details>

### Jegyzet a reggelihez

> 9-kor találkozunk a piacon. Hozz vászonszatyrot is!  
> Én sütöm a palacsintát, te hozod az epret.

A **+ → Új jegyzet** gombbal nyiss egy mentazöld lapot. Írd be a címet és a szöveget, majd koppints a **Mentés** gombra. A **Szerkesztés** gombbal később is folytathatod. Ha az eszközöd támogatja, más alkalmazásból is küldhetsz jegyzetet a Notizzba a megosztás menüből.

## Megjelenés

Koppints a fejlécben a témaikonra, majd válaszd a **Sötét** vagy a **Világos** módot. A megnyitott jegyzet a képernyőn marad, és az app újraindítás után is megjegyzi a választásodat ezen az eszközön.

<p align="center">
  <img src="docs/readme/tema.gif" width="402" alt="A szombati reggeli jegyzetén a nap ikonról sötét módra, majd a hold ikonról világos módra váltunk.">
</p>

A **Beállítások → Téma** menüben is válthatsz. Az **Automatikus** mód a készüléked beállítását követi.

### Képernyőképek

<p align="center">
  <a href="docs/readme/lidl.jpg"><img src="docs/readme/lidl.jpg" width="164" alt="Lidl lista világos nézetben"></a>
  <a href="docs/readme/spar.jpg"><img src="docs/readme/spar.jpg" width="164" alt="Spar lista sötét nézetben"></a>
  <a href="docs/readme/piac.jpg"><img src="docs/readme/piac.jpg" width="164" alt="Piac lista világos nézetben"></a>
  <a href="docs/readme/note.jpg"><img src="docs/readme/note.jpg" width="164" alt="Jegyzet a szombati reggeliről sötét nézetben"></a>
</p>
<p align="center"><em>iPhone 17-szimulátor · Koppints egy képre a nagyításhoz.</em></p>

<details>
<summary>Teljes képernyő és állapotsor</summary>

A telepített webapp önálló ablakban indul, az óra és az akkumulátor jelzése látható marad. Böngészőben a **Beállítások** alatt válthatsz teljes képernyőre, ha a böngésző támogatja.

Az **Automatikus** az alapértelmezés, indításkor és használat közben is követi a rendszer témáját. A kiválasztott módot pipa jelzi. A támogatott eszközökön a felső állapotsor átveszi az app háttérszínét. Az Android alsó gesztussávja a rendszer témáját követi.

</details>

## Offline használat és közös szerkesztés

Az első megnyitáshoz internetkapcsolat kell, hogy a készülék letölthesse a felületet és az adatokat. Utána térerő nélkül is megnyithatod a listákat. Az app a mentéseket a készüléken tárolja, és a kapcsolat visszatérésekor automatikusan továbbítja.

Azonos fiókban a látható alkalmazás öt másodpercenként ellenőrzi a változásokat. A hálózat késése ehhez hozzáadódhat. Ha a rendszer szünetelteti a háttérben futó alkalmazást, a szinkron a következő megnyitáskor folytatódik.

<details>
<summary>Mit jelentenek a szinkron jelzései?</summary>

Az e-mail-címed alatt láthatod a szinkron állapotát. A **Szinkronizálás most** gombbal bármikor kérhetsz új ellenőrzést.

| Jelzés                                              | Jelentés                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Zöld „Szinkronizálva”                               | A szerver válaszolt, nincs elküldésre váró mentés.                                          |
| Aranybarna „A helyi módosítások elküldésre várnak.” | A változás a készüléken van. Hagyd meg az alkalmazás helyi adatait a szinkron befejezéséig. |
| Offline                                             | A készülék a helyi másolatot használja.                                                     |
| Szinkronhiba                                        | A szerver nem fogadta el a kérést. Az app automatikusan újrapróbálja.                       |
| Mentési hiba                                        | A készülék nem tudta rögzíteni a változást. Bezárás előtt őrizd meg a beírt szöveget.       |

</details>

**Saját eszközön használd.** A munkamenetnek nincs időbeli lejárata. Kijelentkezés után a fiók helyi másolata megmarad. Az alkalmazásadatok törlésével a még el nem küldött változások is elvesznek.

<details>
<summary>A telepített alkalmazás frissítése</summary>

A **Beállítások** ablakban az e-mail-cím mellett láthatod a verziószámot. Ha kiadás után még a régi verzió fut, nyisd meg a Notizzt internetkapcsolattal, és mentsd el a megkezdett szerkesztéseket. Zárd be az összes Notizz-ablakot és böngészőlapot, majd indítsd újra az appot az ikonjáról.

iPhone-on a bezáráshoz söpörd felfelé a Notizzt az alkalmazásváltóban. A frissítéshez nem kell törölni az alkalmazás adatait.

</details>
