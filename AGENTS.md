# Hinweise für Coding-Agenten

Mitspur ist eine Angular-PWA mit separat entwickelter Quarkus-API und PostgreSQL. Lies `README.md`, `API.md` und das jeweilige Ticket.

- Ändere das Frontend in `frontend/` und die API und Geschäftsregeln in `backend/`. Preise, Berechtigungen, Platzverfügbarkeit und Erstattungen gehören ins Backend.
- Prüfe den Git-Status und berücksichtige Benutzeränderungen.
- Verwende bei parallelen Aufgaben einen eigenen Worktree, Compose-Projektnamen und Host-Port.
- Führe für Änderungen am Buchungsablauf `python scripts/smoke.py` aus. Fehlende Infrastruktur mit der konkreten Fehlermeldung im Ergebnis dokumentieren.
- Verwende Testdaten für Zahlungen und Konten. Keine Zugangsdaten oder `.env` in Git.
- Stimme zusätzliche Technologien mit dem Auftraggeber ab. Für Push, Deployment und das Löschen vorhandener Volumes gilt die im Auftrag erteilte Freigabe.

## CLI-first Arbeitsvertrag

- Kontext und aktuelle Grenzen: docs/architecture.md, docs/requirements.md, docs/bootstrap-report.md.
- Workflow: Requirement -> Analyse -> Planung -> Implementierung -> Tests -> Review -> Dokumentation -> PR -> Benutzerfreigabe -> Deployment.
- Vor jeder Aenderung git status und relevante Diffs lesen. Uncommittete Benutzerarbeit erhalten; keine Resets, Force-Pushes oder automatischen Merges.
- Fachlogik bleibt im Backend. Angular 21, striktes TypeScript, vorhandene Feature-Struktur und RxJS/Signals-Konventionen erhalten. Kleine nachvollziehbare Refactorings, keine Frameworkwechsel ohne konkreten Bedarf.
- Definition of Done: Abnahmekriterien erfuellt, relevante Build-/Typ-/API-/Browser-/Security-Pruefungen bestanden, Sicherheitsfolgen und Datenkompatibilitaet reviewt, Dokumentation aktualisiert und PR erstellt. Nicht ausgefuehrte Tests klar nennen.
- Commands: npm ci und npm run build in frontend; mvn -B verify in backend (Java 21); python scripts/smoke.py; npm test in e2e gegen isolierte Testumgebung. Linux-Deploymenttests siehe docs/development.md.
- Keine echten Konten/Bankdaten in Tests. Keine Secrets ausgeben, versionieren oder in Build-Args setzen. .env, Dumps und Datenverzeichnisse bleiben lokal.
- Schema-/Database.java-Aenderungen: Migration, Backup, Vor-/Rueckwaertskompatibilitaet und Wiederherstellung dokumentieren. Lokalen approved_schema-Wert nie automatisch umgehen. Kein Rollback ueber irreversible Migrationen.
- Feature-Branches und klare Commits; PR beschreibt Problem, resultierendes Verhalten, Tests und verbleibende Risiken. Benutzer entscheidet ueber Merge.
- Deployment ausschliesslich nach erfolgreichen Main-Gates. Server baut nichts. Nur Digest-Images; Deployment-Konfiguration und Skripte lokal reviewen/installieren.
- Keine globalen Docker-Prunes, fremden Volumes, oeffentlichen Portfreigaben, privilegierten CI-SSH-Kommandos oder ungeprueften curl-pipe-shell-Installationen.
- Aktuelle Freigabe ist nur lokal und GitHub. Keine Serverinstallation, Caddy-/DNS-/VPN-Aenderung oder Timeraktivierung ohne neue Freigabe.
- Erlaubt: lesende Analyse, lokale isolierte Tests, gezielte autorisierte Projektkorrekturen und GitHub-Vorbereitung im vom Benutzer freigegebenen oeffentlichen Repository. Sicherheits-/Authentifizierungsblocker konkret melden; unabhaengige Arbeit fortsetzen.
