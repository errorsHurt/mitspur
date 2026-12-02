# Mitspur

Mitspur ist eine Angular-Webapp für Mitfahrgelegenheiten. Fahrerinnen und Fahrer teilen ihre geschätzten Spritkosten. Suchende fragen verfügbare Plätze an, sprechen sich im Chat ab und schließen die Buchung mit einem simulierten SEPA-Mandat ab.

## Lokal mit Podman

```powershell
podman compose -p mitspur up -d --build
```

Die Webapp und API sind dann unter http://localhost:18080 erreichbar. PostgreSQL läuft im gleichen Compose-Netzwerk und hat ein eigenes Volume. Mit `podman compose -p mitspur down` stoppst du die Umgebung. Das Volume bleibt für den nächsten Start erhalten.

Compose aktiviert standardmäßig lokale Demodaten. Über „Anmelden“ kannst du die Rollen Alex (Mitfahren) und Lea (Anbieten) ausprobieren. Für eine getrennte Umgebung ändere sowohl den Compose-Projektnamen als auch den Host-Port. Beim direkten Aufruf über eine andere Adresse muss `APP_ORIGIN` mit der Browseradresse übereinstimmen.

```powershell
$env:APP_PORT = '18081'
$env:APP_ORIGIN = 'http://localhost:18081'
podman compose -p mitspur-zwei up -d --build
Remove-Item Env:APP_PORT, Env:APP_ORIGIN
```

## Frontend und Backend

- `frontend/` enthält Angular, die mobile Oberfläche, das Manifest und den Service Worker. `npm run build` erzeugt die Webapp. `npm start` nutzt einen Angular-Entwicklungsserver mit einem API-Proxy zu Port 8080.
- `backend/` enthält Quarkus, Java 21, REST und PostgreSQL. `mvn quarkus:dev` startet die API, wenn die Datenbank erreichbar ist. Ohne Compose sind `JDBC_URL`, `POSTGRES_USER` und `POSTGRES_PASSWORD` konfigurierbar. Für den Angular-Entwicklungsserver setze zusätzlich `APP_ORIGIN=http://localhost:4200`.
- Im lokalen Container serviert Quarkus den separat gebauten Angular-Client unter derselben Origin. Die API arbeitet unter `/api`. Anmeldedaten liegen ausschließlich im Backend.

## Preis und Ablauf

Der feste Platzpreis beträgt `Kilometer × Verbrauch in l/100 km × €/l ÷ 100 ÷ (angebotene Plätze + Fahrerplatz)`, abgerundet auf ganze Cent. Ein Teil der Kosten bleibt so beim Fahrer. Die Strecke und der Kraftstoffpreis werden zunächst manuell eingegeben.

1. Angebot erstellen und nach Start, Ziel oder Datum suchen.
2. Plätze und Gepäck anfragen. Der Chat zwischen Anbieter und Mitfahrendem ist sofort offen.
3. Der Anbieter nimmt die Anfrage an. Die Verfügbarkeit wird beim verbindlichen Buchen erneut geprüft. Erst dann werden Plätze reserviert.
4. Eine Absage durch den Anbieter erstattet vollständig. Storniert der Mitfahrende am Abfahrtstag oder am Tag davor, erstattet der Mock 50 %. Ab zwei Kalendertagen Abstand wird der volle Betrag erstattet. Die Berechnung verwendet Kalendertage in Europa/Berlin.

Die API simuliert Mandat, Lastschrift und Erstattungen. Sie akzeptiert dafür keine Bankdaten. Bei erneutem Aufruf derselben Buchung entstehen keine doppelten Abbuchungen oder Erstattungen. Details zur API stehen in [API.md](API.md).

## Installation und Test

Mit einer HTTPS-Origin kann die Webapp auf iPhone (Safari, „Zum Home-Bildschirm“) und Android (Chrome, „App installieren“) installiert werden. Die App-Hülle kann offline laden. Suche, Chat, Anmeldung und Buchung benötigen das Backend.

```powershell
python scripts/smoke.py
```

Der vollständige Test baut einen separaten Podman-Stack und prüft das Manifest, die API und den Buchungsablauf. Für eine bereits laufende Umgebung lässt sich die Prüfung mit `python scripts/verify_api.py --base-url http://localhost:18080` einzeln ausführen. GitHub Actions führt dieselbe API-Prüfung mit Docker Compose aus.

## Aktueller Umfang

Anmeldung per E-Mail und Passwort, Profil, beide Rollen und der simulierte Zahlungsablauf sind Teil des ersten Stands. Passkeys und 2FA hängen von der Auswahl des Authentifizierungsdienstes ab. Öffentliche Bereitstellung und Geräteprüfung auf iOS und Android sind eigene Schritte.
