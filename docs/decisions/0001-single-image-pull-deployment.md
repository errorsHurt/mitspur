# ADR 0001: Ein App-Image, lokale Pull-Steuerung
Status: Implementiert als Vorbereitung; Serveraktivierung ausstehend.

Der vorhandene Stack hat Angular, Quarkus und PostgreSQL. Ein statischer SPA-only-Container waere funktional falsch. Angular wird in Quarkus eingebettet; dadurch bilden UI und API eine atomare Release-Einheit. PostgreSQL bleibt lokal separat versioniert.

GitHub Actions baut und scannt; der Wyse zieht nach systemd-Zeitplan. Kein Runner, Jenkins oder Kubernetes auf dem Wyse. Ein einziger kurzlebiger Python-Standardbibliothek-Controller hinter einer Shell-CLI vermeidet zusaetzliche dauerhaft laufende Dienste und fragiles JSON-Parsing in Shell. Compose und ausfuehrbarer Controller werden lokal kontrolliert installiert.

Gleicher Schema-/Startlogik-Hash ist Voraussetzung fuer automatische Updates und Rollback. Geaenderte Migrationen werden bewusst blockiert, bis ein getrenntes Restore-/Migrationsverfahren freigegeben wurde. Der Hash ist eine konservative Sperre, kein Ersatz fuer Kompatibilitaetsreview.
