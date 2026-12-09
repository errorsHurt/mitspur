# Deployment-Vorbereitung (noch nicht installiert)

## Release-Pfad
`.github/workflows/smoke.yml` fuehrt alle Pflichtpruefungen aus. Der Release-Job hat als einziger `packages: write`, verwendet GITHUB_TOKEN und laedt exakt das getestete Image-Artefakt. PRs veroeffentlichen keine Images. Der unveraenderliche Commit-SHA ist der Versionsname; `candidate` wird als letzter Schritt gesetzt. Der Controller loest diesen Tag auf einen SHA256-Digest auf, prueft linux/amd64, Groesse und lokal freigegebenen Schema-Fingerprint und startet genau diesen Digest. Ein einziges App-Image enthaelt Frontend und Backend; ein Mehrimage-Release-Manifest ist nicht erforderlich.

## Vor einer spaeteren Serverinstallation
1. Aktuelle Ressourcen aufnehmen. Mindestens 896 MiB MemAvailable fuer Erststart (448 MiB App + 192 MiB DB + 256 MiB Reserve). Bei Updates mindestens 256 MiB frei, waehrend bestehende Container laufen.
2. Mindestens 1540 MiB freier Platz vor Pull: 512 Reserve + 900 Pull-/Entpackbudget + 128 Backup. Alte Images und vorhandene Backups sind bereits im belegten Speicher enthalten. Nach Pull nochmals Reserve + Backup pruefen. App max. 600 MiB entpackt / 300 MiB komprimierte Layer. Das ist eine konservative Betriebsgrenze, keine Garantie gegen beliebige Image-Inhalte. Bei groesseren Images/DBs Budget erhoehen oder Hardware erweitern, keine Fremdressourcen loeschen.
3. PostgreSQL-17-alpine-Digest auf dem PC aufloesen, HIGH/CRITICAL scannen und in server.env einsetzen. Datenbank-Upgrades sind getrennte Wartungsarbeiten.
4. Geprueften Ordner `deploy/` manuell uebertragen, z.B. `scp -r deploy maxi@192.168.178.30:~/mitspur-deploy-review`. Kein Git-Pull vom Server mit anschliessendem ungeprueftem sudo.
5. In eigener SSH-Sitzung Dateien lesen, dann `sudo sh ~/mitspur-deploy-review/install.sh`. Das installiert nur lokal kontrollierte Dateien und laesst Automatik pausiert.
6. `/etc/mitspur/server.env` und `/etc/mitspur/config.json` mit `sudoedit` vervollstaendigen. Schema: `python scripts/schema_hash.py` auf dem PC. Geheimnis zufaellig lokal erzeugen, nie im Chat eingeben.
7. GHCR-PAT (classic) ausschliesslich `read:packages`, fuer das private Paket berechtigt. Interaktiv und ohne Token in der Kommandozeile: `sudo -u mitspur-deploy -H docker login ghcr.io -u errorsHurt`. Passwort-Prompt nimmt den Token entgegen. Das Credential liegt im geschuetzten Service-Home; Docker-Gruppe entspricht weitreichendem Host-Zugriff.
8. Netzwerk-/Origin-Schritte aus infrastructure.md ausfuehren. `sudo -u mitspur-deploy -H appctl resume`, dann `sudo systemctl start mitspur-deploy.service`. Status und HTTP pruefen, Ressourcen unter Last messen.
9. Erst nach echter Abnahme: `sudo systemctl enable --now mitspur-deploy.timer`.

`systemd`- und Compose-Dateien werden nie automatisch aus GitHub ersetzt. Fuer Aenderungen: Automatik pausieren, laufenden Job abwarten, lokale Konfiguration datiert sichern, Diff pruefen, `docker compose ... config --quiet` ausfuehren und gezielt installieren. Installationsskript ueberschreibt bestehende .env/JSON/Compose bewusst nicht. Das Controller-Programm wird bei erneuter Installation gesichert und aktualisiert; Timer bleibt pausiert.

## Grenzen
Es gibt noch keinen auf echter Produktionsdatenbank nachgewiesenen Restore. Ein gleicher Schema-Fingerprint verhindert offensichtliche Schema-Wechsel, ersetzt aber kein fachliches Review von Datenformat- und Codekompatibilitaet. Kein automatischer Rollback ueber Migrationen hinweg. Fuer solche Releases ist ein separates Wartungsfenster mit Schreibstopp, Backup, Restore-Test und expliziter Freigabe erforderlich.

GHCR-Authentifizierung: https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
