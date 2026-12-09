# Bootstrap-Bericht: Mitspur

Stand: 2026-12-09. Autorisierter Umfang nach Rueckfrage: nur lokale und GitHub-Vorbereitung. Keine Serverinstallation.

## Identifiziertes Projekt
- Mitspur: C:\Users\maxim\Documents\ki-projekt.
- Eindeutige Indizien: README, Paketnamen de.mitspur/mitspur-frontend, Fahrtensuche, Preis-/Buchungs-/Chatlogik.
- Ausgangsbranch main, vier bestehende Commits, HEAD 4a493a4, kein Remote.
- Bereits vor Beginn: neun geaenderte versionierte Dateien und unversionierte Angular-Feature-Aufteilung, Lockfile und Compose-Entwicklungsdatei. Diese Benutzerarbeit bleibt im Ergebnis erhalten; sie wird nicht als neu implementierte Funktion ausgegeben.
- Angular 21.2, TypeScript 5.9, RxJS 7.8, Java 21, Quarkus (Ausgangsstand 3.36.0; Sicherheitsupdate auf 3.40.2 LTS), PostgreSQL 17.

## Ausgefuehrte Vorbereitung
- Multi-Stage-App-Image mit statischem Angular in Quarkus, Non-root-Alpine-JRE, Healthcheck und JVM-Grenzen.
- Lokale Deployment-Dateien: Compose, eigener systemd-Oneshot/Timer, Shell-CLI appctl und Python-Standardbibliothek-Controller; keine neue dauerhafte Plattform.
- Digest-Pinning, Sperre gegen Parallelitaet, Ressourcenreserven, Schema-Fingerprint, DB-Backup, Healthcheck, kompatibler Rollback und kontrollierte projektspezifische Retention.
- GitHub-Pipeline fuer Typ-/Build-/API-/Browser-/Deployment-Sicherheitspruefungen, Gitleaks, npm und Trivy. Nur erfolgreiche Main-Pipeline darf GHCR candidate freigeben.
- README, AGENTS.md und geforderte docs-Dateien. Keine duplizierten Rollen-Skills installiert; vorhandene Angular-/CLI-Skills genutzt.
- Codex CLI 0.175.0 vorhanden und mit ChatGPT angemeldet; GitHub CLI mit errorsHurt authentifiziert.

## Tatsaechlich ausgefuehrte Pruefungen
- SSH mit strikter vorhandener known_hosts-Pruefung erfolgreich; Docker-Zugriff erlaubt. sudo verlangt interaktive Authentifizierung.
- Java-21-Build erfolgreich. Keine Java-Unit-Tests im Ausgangsstand; Maven-Erfolg ist kein Nachweis solcher Tests.
- Angular-Produktionsbuild und TypeScript-Pruefung erfolgreich.
- 12 Deployment-Sicherheitslogik-Tests im lokalen Linux-Container erfolgreich. Direkter Windows-Versuch schlug wegen Linux-Dateisystemsemantik fehl; Linux-Zielplattform separat geprueft.
- API-Integration erfolgreich: Konten, Suche, Chat, Buchung, Ueberbuchungsschutz und Storno. Veraltetes Fixture um das bereits im Benutzerstand verpflichtende departureTime ergaenzt; Fachvalidierung unveraendert.
- Playwright: 2 Tests erfolgreich (Desktop und mobiles Chromium, Suche und Feldtausch).
- ShellCheck fuer Installations-/CLI-/Scanner-Skripte erfolgreich.
- Gitleaks: vier erreichbare Commits sowie finaler Quellcode-Snapshot (104 Dateien vor diesem Bericht) ohne erkannte Secrets.
- npm: hohe tar-Luecke durch Override 8.1.6 behoben; zehn moderate Entwicklungsabhaengigkeitsmeldungen verbleiben.
- Erstes Runtime-Image ca. 238 MB statt vorhandener ca. 356 MB; Scan fand HIGH/CRITICAL in alten Quarkus-/Netty-/Alpine-Abhaengigkeiten. Deshalb Sicherheitsupdate und erneuter Build/Scan; endgueltiger Status unten.

## Server und Endpunkte
Vorher: 1.7 GiB freier Root-Speicher, 980 MiB MemAvailable, 1554 MiB RAM gesamt, kein Swap, 300304 freie Inodes. Docker 29.10.1, Compose v5.8.1, x86_64. Sechs laufende Dienste inklusive link-monitor. Details: infrastructure.md.

Nachher: kein Installationsdelta, da keine Serverinstallation vorgenommen wurde. Keine zweite Lastmessung als Nachher-Verifikation behauptet. Geplante Erststartgrenzen: 1540 MiB freier Speicher und 896 MiB MemAvailable. Das passt nur knapp zur Momentaufnahme und ist keine produktive Kapazitaetsfreigabe.

- LAN-URL geplant: https://mitspur.lab, nicht eingerichtet.
- VPN-URL: unbekannt; Tailscale nicht eingerichtet.
- GHCR-Lesezugang, Timer, Server-Healthchecks, echter Update-/Rollback-Zyklus, Backup-Restore, VPN-Berechtigungen und Homelab-Kontinuitaet nach Deployment: NICHT verifiziert.
- Vor Dual-URL-Betrieb braucht die bestehende Single-Origin-CSRF-Pruefung eine getestete explizite Origin-Allowlist. Keine Wildcards oder Abschaltung.

## Sicherheitsentscheidungen und manuelle Schritte
Keine Credentials ausgelesen/uebertragen, keine neuen oeffentlichen Ports, keine globalen Prunes, keine Fremdvolumes veraendert. Deployment-Konfiguration bleibt lokal kontrolliert. Keine automatischen Migrationen/Backwards-Rollbacks ueber Schemawechsel.

Spaetere manuelle Einrichtung: gepruefte deploy-Dateien uebertragen, interaktiv sudo install.sh ausfuehren, Secrets und GHCR-read:packages-Login lokal setzen, Konfiguration/Schema/Datenbank-Digest freigeben, Caddy/DNS/VPN separat pruefen. Exakte Befehle: deployment.md und runbook.md. Der Benutzer hat diese Serveraktivierung fuer den aktuellen Auftrag ausgeschlossen.

## Dateien und CLI
Geaendert/erstellt: Containerfile, Ignore-/Attributes-Dateien, .env.example, .github/Workflow/CODEOWNERS/PR-Vorlage, deploy/, e2e/, scripts/schema_hash.py/install-scanners.sh/verify_api.py, frontend-Paket und Lockfile, backend/pom.xml, README.md, AGENTS.md und docs/. Bestehende Benutzerdateien bleiben erhalten.

```powershell
Set-Location C:\Users\maxim\Documents\ki-projekt
codex "Lies AGENTS.md. Implementiere mein Feature mit Tests und Dokumentation und erstelle einen PR: ..."
gh run list
gh pr checks
```

## Abschliessende GitHub-/Security-Ergebnisse
Repository zunaechst privat erstellt, anschliessend auf ausdruecklichen Benutzerwunsch oeffentlich geschaltet: https://github.com/errorsHurt/mitspur.

Nach Sicherheitsupdate: Produktionsimage gebaut, API-Integration und beide Playwright-Tests erneut erfolgreich. Trivy-Scan des aktualisierten Images beendet mit Exit 0: keine HIGH/CRITICAL-Befunde in OS-Paketen oder ausgelieferten Java-Bibliotheken. Ein zusaetzlicher Maven-Quellscan wurde von Maven Central mit HTTP 429 blockiert; er wird nicht als erfolgreich behauptet. Die CI scannt die aufgeloesten Runtime-JARs im Image.

12 Linux-Deploymenttests und ShellCheck nach abschliessenden Controller-/Installationskorrekturen erneut erfolgreich. GitHub Actions erfolgreich: [Run 48365598421](https://github.com/errorsHurt/mitspur/actions/runs/48365598421), quality und release jeweils success. Commit: 0a2ada34a8c77a6dcab8a9fd516f1af3d6baebde. Alle Pflichtpruefungen liefen auf GitHub erfolgreich, inklusive API-Integration, beiden Browsertests, Linux-Deploymenttests und Security-Gates.

GHCR-Veroeffentlichung durch erfolgreichen authentifizierten Docker-Push im Release-Job bestaetigt. Commit-SHA-Tag und candidate zeigen laut Registry-Antwort auf denselben Digest:

`ghcr.io/errorshurt/mitspur@sha256:432891215f93426a8e3b9bfa0688d748249b4bf748fb2ae220b7081706ef0f32`

Das getestete Image wurde unveraendert aus dem Quality-Job uebernommen. GHCR-Pull vom Wyse und Paket-Lesezugang wurden nicht ausgefuehrt und bleiben Teil der spaeteren Serverfreigabe. Die GHCR-Paketsichtbarkeit wurde nicht unabhaengig verifiziert; die oeffentliche Repository-Sichtbarkeit darf nicht als Nachweis eines oeffentlichen Pakets gelten.

Branch-Schutz nach Sichtbarkeitswechsel erfolgreich eingerichtet: PR-Pflicht, quality-Statuscheck, strikt aktueller Branch, Administratoren eingeschlossen, keine Force-Pushes/Loeschung. Zweiter Approver nicht vorgeschrieben fuer den Einzelentwickler-Workflow. GitHub-Default-Workflowrechte sind read; Actions duerfen keine PR-Reviews freigeben.

Finales lokales Runtime-Image: 250067036 Bytes (ca. 238.5 MiB). Lokaler Teststack nach erfolgreichen Tests gestoppt; Datenvolumes erhalten. Fuer genau diesen Projektpfad wurde die gepruefte Git-safe.directory-Ausnahme eingerichtet.


## Abschluss und naechster Schritt
Die beauftragte lokale/GitHub-Vorbereitung ist umgesetzt. Abschlussdokumentation liegt im Branch docs/bootstrap-results als separater Pull Request zur Benutzerfreigabe; kein automatisches Merge. Der PR enthaelt keine neue Serverinstallation und keine fachliche Erweiterung. Die folgenden Aufgaben bleiben bewusst offen: Serverzugang fuer GHCR, lokale Konfigurationsfreigabe, Datenbank-Digest/Backup-Restore-Abnahme, Caddy/Pi-hole, VPN und dessen Origin-Allowlist, Lastmessung, Live-Update-/Rollback-Test und Timeraktivierung.
