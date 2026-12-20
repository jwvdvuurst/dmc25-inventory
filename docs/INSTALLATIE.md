# De app op je iPhone zetten

Deze handleiding heeft twee delen:

- **Deel A** is voor degene die de app online zet (eenmalig, ongeveer 15 minuten).
- **Deel B** is voor de gebruiker van de iPhone (ongeveer 2 minuten).

## Waarom de app een webadres nodig heeft

De app is één bestand: `index.html`. Een iPhone kan zo'n bestand niet goed openen als je het via AirDrop, e-mail of Bestanden stuurt: je krijgt dan alleen een voorbeeldweergave, zonder knoppen die werken en zonder opslag. Zet het bestand daarom op een webadres dat begint met `https://`. Daarna gebruik je de app gewoon via Safari, en er gaat nog steeds niets van je inventaris naar internet.

---

## Deel A — Online zetten (voor de beheerder)

Je hebt een gratis webadres nodig dat alleen dit ene bestand laat zien. Kies één van de twee manieren.

### Manier 1: GitHub Pages (aanbevolen)

1. Maak een gratis account op github.com, als je dat nog niet hebt.
2. Maak een nieuwe repository, bijvoorbeeld `dmc-garen`. Kies **Public** (GitHub Pages is gratis voor openbare repositories; je inventaris staat er niet in, alleen de app).
3. Kies **Add file → Upload files** en upload alleen `index.html`. Klik op **Commit changes**.
4. Ga naar **Settings → Pages**. Kies bij *Source* **Deploy from a branch**, kies de branch `main` en de map `/ (root)`, en klik op **Save**.
5. Wacht een paar minuten. Bovenaan de Pages-instellingen verschijnt het adres, bijvoorbeeld `https://jouwnaam.github.io/dmc-garen/`.
6. Open dat adres zelf één keer om te controleren dat de app werkt.

### Manier 2: een andere statische host

Elke dienst die een los HTML-bestand via `https://` aanbiedt werkt ook, bijvoorbeeld Netlify Drop of Cloudflare Pages. Upload alleen `index.html`. Gebruik geen dienst die reclame of tracking toevoegt.

### Belangrijk voor later

- **Houd het adres altijd hetzelfde.** De inventaris hoort bij het webadres. Bij een nieuw adres begint de app leeg (herstel dan met een back-up).
- **Een nieuwe versie plaatsen?** Vervang `index.html` op dezelfde plek. De inventaris blijft bewaard.
- Stuur het adres naar de iPhone-gebruiker, bijvoorbeeld via Berichten of e-mail.
- **Deel het webadres niet met andere eigen projecten.** Alle GitHub Pages-sites van één account delen het adres `https://<naam>.github.io`, en daarmee ook de opslag van de browser. Een andere site op dat adres kan de inventaris dus lezen. Zet daar alleen pagina's die je vertrouwt, of gebruik een apart account of een eigen domeinnaam.

---

## Deel B — Installeren op de iPhone (voor de gebruiker)

### Stap 1: Open de link in Safari

Tik op de link die je hebt gekregen. Opent hij in een andere app of browser? Kopieer de link dan en plak hem in **Safari**. Alleen Safari kan de app goed op je beginscherm zetten.

### Stap 2: Zet de app op je beginscherm

1. Tik op de knop **Deel**: het vierkantje met een pijl omhoog, onderin of bovenin het scherm. Zie je die knop niet? Tik dan eerst op **•••** (drie puntjes) en daarna op **Deel**.
2. Scrol omlaag en tik op **Zet op beginscherm**.
3. Staat er een schakelaar **Open als webapp**? Laat die aan.
4. Pas eventueel de naam aan (bijvoorbeeld *DMC garen*) en tik op **Voeg toe**.

Op je beginscherm staat nu een icoon met drie gekleurde strengen.

### Stap 3: Gebruik voortaan alleen het icoon

Open de app vanaf nu altijd met het icoon op je beginscherm, **niet** via Safari.

Waarom? Het icoon en Safari bewaren hun gegevens elk apart. Vink je kleuren aan in Safari, dan zie je die niet in de app op je beginscherm, en andersom. Heb je per ongeluk al kleuren in Safari aangevinkt? Maak in Safari een back-up (*Beheer → Inventaris exporteren*) en zet die terug in de app via *Inventaris importeren*.

### Stap 4: Maak meteen een eerste back-up

Zodra je je kleuren hebt aangevinkt: ga naar **Beheer**, tik op **Inventaris exporteren** en kies **Bewaar in Bestanden** (bijvoorbeeld in iCloud Drive). Meer uitleg staat in de [gebruikershandleiding](IOS-USER-GUIDE.md).

---

## Problemen oplossen

| Wat zie je? | Wat kun je doen? |
| --- | --- |
| Geen optie *Zet op beginscherm* | Controleer dat je in Safari zit, niet in een andere browser of in de voorbeeldweergave van Mail. |
| De app is leeg na installeren | Normaal als je eerst in Safari hebt aangevinkt: zet je back-up terug (zie stap 3). |
| Melding *opslaan is niet mogelijk* | Open de app via het icoon op je beginscherm, of in een gewoon Safari-venster. |
| Kleuren zijn weg na het sluiten | Je gebruikte misschien een **privétabblad**. Safari wist dan alles bij sluiten, zonder melding vooraf. Gebruik altijd het icoon. |
| De app opent niet zonder internet | Zie hieronder. |

## Zonder internet (in de winkel)

Is de app al geopend, dan werkt hij zonder internet gewoon door: zoeken, aanvinken en de lijst met ontbrekende kleuren. Heeft je iPhone de app helemaal afgesloten, dan heeft hij bij opnieuw openen **meestal** internet nodig.

Tips voor in de winkel:

- Kies thuis **Ontbrekend**, tik op **Kopieer boodschappenlijst** en plak de lijst in Notities. Die lijst werkt altijd, ook zonder internet.
- Open de app thuis even en laat hem op de achtergrond openstaan.
