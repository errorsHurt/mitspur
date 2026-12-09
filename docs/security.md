# Sicherheitsmodell

Keine Secrets in Git, Build-Args, Images oder Logs. `.env.example` enthaelt ausschliesslich Platzhalter. Lokale Demopasswoerter in Entwicklungs-Compose sind bekannte Testwerte und keine Produktionszugangsdaten; Produktions-Compose verlangt ein explizites Geheimnis und schaltet Demodaten aus. Keine Bankdaten, SEPA bleibt simuliert.

Gitleaks prueft gesamte erreichbare Git-Historie und Checkout. Trivy blockiert HIGH/CRITICAL in Runtime-Betriebssystempaketen und den tatsaechlich ausgelieferten Java-Abhaengigkeiten im Image; npm audit blockiert HIGH/CRITICAL. Keine pauschalen Scanner-Ausnahmen, kein `continue-on-error`. Zehn moderate npm-Meldungen in Angular-CLI-Tooling sind bekannt; das ist keine Zusicherung eines schwachstellenfreien Projekts. Der gezielte tar-Override 8.1.6 behebt die hohe Build-Tool-Schwachstelle und wurde mit dem Produktionsbuild geprueft.

GitHub Actions sind auf Commit-SHAs gepinnt. Scanner-Binaries sind versioniert und SHA256-geprueft. Basisimage-Tags erhalten aktuelle Sicherheitsupdates beim Build; das fertige getestete Deployment ist durch Digest fixiert. Der getestete Build wird unveraendert in den Release-Job uebertragen. Abhaengigkeits-Lockfiles sind versioniert. PR-Code bekommt kein packages:write und keine Host-Zugangsdaten. Ein kompromittierter Release-Workflow bleibt eine Vertrauensgrenze: Reviews fuer Workflow-/Container-Aenderungen sind zwingend.

Der Pull-Controller ist lokal installiert, root-owned und fuehrt kein aus dem Repository geladenes Deployment-Skript aus. Er laeuft als eigener Benutzer mit Docker-Zugriff. Docker-Socket-Zugriff ist praktisch root-aequivalent und nicht durch systemd-Sandboxing vollstaendig eingeschraenkt; Container duerfen diesen Socket niemals bekommen. Service-Credentials haben ausschliesslich GHCR-Leserechte. App laeuft als UID 10001, read-only, ohne Capabilities, mit begrenzten Logs/RAM/CPU/PIDs. PostgreSQL startet fuer seine Image-Initialisierung mit den notwendigen Image-Standardrechten und wechselt im offiziellen Entrypoint zum DB-Benutzer.

Backups enthalten personenbezogene Daten und Passwort-Hashes: Modus 0600, nur zwei lokale Generationen, nicht in Git. Lokale Backups schuetzen nicht gegen eMMC-Ausfall; vor echten Nutzerdaten ist ein verschluesseltes externes Backupziel mit getesteter Wiederherstellung erforderlich.

Branch-Schutz ist vom GitHub-Tarif abhaengig. Eine dokumentierte PR-Regel ersetzt keine technisch erzwungene Schutzregel. Der Bootstrap-Bericht nennt den tatsaechlich verifizierten Status.

Der urspruengliche Quarkus-3.36.0-Container enthielt unter anderem kritisches Netty. Quarkus 3.40.2 LTS und aktualisierte Alpine-Pakete beseitigen die beim lokalen Scan gefundenen HIGH/CRITICAL-Befunde. Separater Maven-Quellscan scheiterte an HTTP 429; die CI scannt stattdessen die aufgeloesten Runtime-JARs im fertigen Image. Herstellerstatus: https://quarkus.io/releases/
