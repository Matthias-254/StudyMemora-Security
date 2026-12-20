# SEC-03 – Secrets voorkomen en beschermen

## Installatie per groepslid

De hook geldt voor één lokale clone, op alle branches. Ieder groepslid installeert hem na het ophalen van deze wijziging. Gebruik een volledige clone, Git for Windows met `git hook run`, Node.js 24 en Windows PowerShell 5.1. Voer alle opdrachten vanuit de hoofdmap uit. De bestaande authenticatietests gebruiken ook de al geïnstalleerde backenddependencies.

Controleer de bron van de scanner en het installatiescript voordat je een hook activeert. Dit blok controleert de [officiële Windows x64-release](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) en de lokale executable. De installatie vereist geen globale PATH- of Git-wijziging.

```powershell
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\Gitleaks\8.30.1'
$exe = Join-Path $dir 'gitleaks.exe'
if (!(Test-Path -LiteralPath $exe)) {
    if (!(Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    $zip = Join-Path $dir 'gitleaks_8.30.1_windows_x64.zip'
    if (!(Test-Path -LiteralPath $zip)) {
        Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_windows_x64.zip' -OutFile $zip
    }
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne 'd29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e') { throw 'Onjuiste ZIP-controlesom' }
    Expand-Archive -LiteralPath $zip -DestinationPath $dir
}
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne '17157e2ee8b76fc8b1d8bee607a250e34b8a8023c8bc81822d4b5ee4d78fcb7c') { throw 'Onjuiste programmaversie' }
& $exe version
node backend/scripts/sec-03-scan.mjs install
if ($LASTEXITCODE -ne 0) { throw 'Controleer de lokale hookconfiguratie.' }
git hook run pre-commit
if ($LASTEXITCODE -ne 0) { throw 'Controleer de gestagede wijzigingen en de installatie.' }
```

De verwachte versie is 8.30.1. Het installatiescript maakt uitsluitend de lokale `pre-commit` aan en gebruikt het absolute pad van Node. Bij een reeds aanwezige eigen hook of ingestelde `core.hooksPath` stopt het zonder overschrijven. Bespreek dan de integratie met de beheerder van de bestaande hooks. Roep vanuit die hook `node backend/scripts/sec-03-scan.mjs staged` aan en geef iedere foutcode door aan Git. Behoud alle andere controles.

Gebruik bij een andere lokale installatie de officiële CLI-versie 8.30.1 op PATH of stel `GITLEAKS_BIN` in op het absolute pad van een gecontroleerde executable. Een in PowerShell ingestelde sessievariabele is alleen zichtbaar voor processen die deze sessie erven. De standaardlocatie hierboven werkt ook voor [GitHub Desktop](https://docs.github.com/en/desktop/making-changes-in-a-branch/working-with-git-hooks-in-github-desktop). Sluit Desktop na een installatie volledig af en open het opnieuw. Laat de commit-hooks ingeschakeld.

Als je van Node-installatie wisselt of een oudere branch zonder scanscript gebruikt, kan de hook de commit blokkeren. Controleer dan eerst de installatie en breng de preventiecode naar de relevante branch. Kopieer geen lokale hook met een gebruikersspecifiek pad naar een andere computer.

## Wat de lokale controle doet

- Git roept de hook aan vóór een commit. De gedeelde scanner gebruikt `gitleaks git --pre-commit --staged`. Git bepaalt de index, ook als een client een tijdelijke index gebruikt. Bij gedeeltelijk gestagede bestanden telt de gestagede versie.
- De aanvullende controle leest de nieuwe Git-objecten uit de index. Ook geforceerd toegevoegde en lege omgevingsbestanden worden geweigerd. Slechts `backend/.env.example` en `.env.mariadb.example` zijn toegestaan als gewone bestanden met commentaar, lege regels en lege toekenningen.
- De controle op JavaScript en TypeScript herkent onder meer `||` en `??` met een tekstwaarde voor JWT- en databasecredentials, ook over meerdere regels. De controle bekijkt het volledige gewijzigde bestand. Daardoor kan een oudere, nog actieve fallback in dat bestand ook een latere wijziging blokkeren. Gewone host- en poortdefaults blijven toegestaan.
- De [standaardregels van Gitleaks](https://github.com/gitleaks/gitleaks/blob/v8.30.1/config/gitleaks.toml#L563-L582) blijven ingeschakeld. De historische JWT-waarde haalt de entropiedrempel, maar valt onder de ingebouwde uitzondering voor waarden die uit letters, underscores, punten of streepjes bestaan. De aanvullende controle kijkt naar de codeconstructie. Er is geen uitzondering voor de bekende waarde of een specifieke toepassing toegevoegd.
- Volledige redactie, geen ruwe console-uitvoer, geen rapportbestanden en geen externe scanner. Lokale configuratie, een lokale negeerlijst en inline-opmerkingen mogen de controle niet uitschakelen. De scanner toont de categorie en waar beschikbaar het aantal meldingen.
- Exitcode 0 betekent geslaagd. Code 23 betekent een bevinding. Code 1 betekent een uitvoerings- of configuratiefout. Git weigert beide soorten fouten. Controleer bij een blokkering lokaal welke gegevens zijn gestaged, herstel de bron en stage de veilige versie opnieuw. Plak geen diff of echte waarde in tickets of chat.

## Centrale CI-controle

[De workflow](.github/workflows/secrets.yml) draait voor branchpushes en pull requests. Ze gebruikt alleen `contents: read`, volledige geschiedenis, een checkout-actie op commit-SHA en een Linux-CLI met vaste versie en SHA-256. De [MIT-licentie van de CLI](https://github.com/gitleaks/gitleaks/blob/v8.30.1/LICENSE) vereist geen licentiesleutel. De organisatievoorwaarden van de afzonderlijke [Gitleaks Action](https://github.com/gitleaks/gitleaks-action#usage) zijn hier niet van toepassing. Er worden geen projectsecrets aan de workflow doorgegeven.

| Gebeurtenis | Gecontroleerde commits |
|---|---|
| Push op bestaande branch | De voorgaande push-SHA tot en met de nieuwe SHA |
| Pull request | Vanaf de basis-SHA tot en met de GitHub-testmerge |
| Eerste push op een nieuwe branch | Alle bereikbare commits die nog niet bereikbaar waren vanuit SEC-02, commit `f4e14ff5884356418050763a68b133b2a3a21217` |

De scanner controleert de commits binnen het bereik, inclusief tussentijdse toevoegingen die later weer verdwenen. De grenzen voorkomen dat oude, reeds bekende commits iedere run opnieuw blokkeren. Een nieuwe introductie van dezelfde waarde blijft detecteerbaar. Bij een ontbrekende basiscommit, onvolledige clone, downloadfout of onbruikbaar scanresultaat faalt de workflow. Bij een force-push kan de vorige SHA ontbreken. Onderzoek dan het bereik voordat je een nieuwe controle uitvoert.

De workflow leest bij voorkeur de scanner uit de basiscommit. Als deze daar ontbreekt, controleert de workflow de SHA-256 van het nieuwe script met LF-regelafbrekingen. Werk bij een beoordeelde scannerwijziging ook deze controlesom bij. Laat wijzigingen aan workflow, scanner en detectieregels door het andere groepslid beoordelen.

Een lokale hook kan ontbreken of worden overgeslagen. CI controleert ook bijdragen van andere clients. Een push kan de gegevens al naar GitHub hebben verzonden vóór de CI-controle. Maak na publicatie de controle verplicht in de branchregels voordat samenvoegen is toegestaan. Dat is een afzonderlijke GitHub-instelling. De workflow op zichzelf configureert geen branchbeveiliging.

## Sleutelbeheer en incidenten

1. Genereer voor HS256 per omgeving minstens 32 cryptografisch willekeurige bytes met een betrouwbare lokale generator of wachtwoordbeheerder. Een hexrepresentatie van die 32 bytes telt 64 tekens. Bewaar de uitkomst rechtstreeks in de beveiligde opslag. Vermijd terminaluitvoer, opdrachtgeschiedenis en screenshots.
2. Gebruik afzonderlijke sleutels en databaseaccounts voor ontwikkeling, tests en productie. Scheid applicatie- en beheerdersrechten. Plaats geen backendgeheimen in frontendvariabelen, configuratievoorbeelden, gedeelde scripts of images.
3. Beperk leesrechten op `backend/.env` en `.env.mariadb` tot de benodigde gebruiker. Houd ze buiten Git, gedeelde synchronisatiemappen en onbeveiligde back-ups. Controleer ook bestaande gevolgde bestanden. Een ignore-regel verwijdert die niet uit Git.
4. Bij blootstelling registreer je de locatie, betrokken omgeving en tijd zonder de waarde te delen. Informeer de verantwoordelijke, trek het getroffen credential in en vervang het via de bevoegde beheerder. Werk alle betrokken systemen bij, beëindig getroffen sessies, controleer logboeken op misbruik en verifieer dat de oude waarde niet meer werkt.
5. Verwijder daarna het geheim uit de bron. Oude commits, forks, klonen, caches en logs kunnen kopieën bevatten. Beoordeel een eventuele gecoördineerde geschiedenisopschoning afzonderlijk. Die vervangt intrekking en rotatie nooit.
6. Oude branches met de voorspelbare JWT-fallback uit SEC-01 blijven riskant bij deployment zonder eigen sleutel. Pas de authenticatiehardening daar toe of voorkom gebruik voor deployments. Een groene bereikscan verklaart oudere versies niet veilig.

De detectie blijft heuristisch. Indirect samengestelde waarden, andere programmeertalen, binaire bestanden en secrets buiten Git vereisen aanvullende review. De aanvullende controle verwerkt maximaal 64 MiB per subprocessuitvoer en stopt bij een overschrijding. De controle op de echte historische commit vereist de geschiedenis van StudyMemora.

## Bewijs vanuit de hoofdmap

Neem één screenshot van de functie `scan` in [het gedeelde script](backend/scripts/sec-03-scan.mjs), één van de tabel en één van de testtotalen. De tabel gebruikt tijdelijke repositories en fictieve waarden. De geblokkeerde commitpoging heeft een tweede stop en er ontstaat geen commit. De historische proef leest bestaande Git-objecten zonder de oude waarde te tonen.

```powershell
node backend/scripts/sec-03-check.js
node --test --test-reporter=tap backend/test/auth-01.test.js backend/test/auth-02.test.js backend/test/auth-03.test.js backend/test/auth-04.test.js backend/test/auth-05.test.js backend/test/auth-06.test.js backend/test/sec-02.test.js backend/test/sec-03.test.js
```
