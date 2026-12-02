# Hinweise für Coding-Agenten

Mitspur ist eine Angular-PWA mit separat entwickelter Quarkus-API und PostgreSQL. Lies `README.md`, `API.md` und das jeweilige Ticket.

- Ändere das Frontend in `frontend/` und die API und Geschäftsregeln in `backend/`. Preise, Berechtigungen, Platzverfügbarkeit und Erstattungen gehören ins Backend.
- Prüfe den Git-Status und berücksichtige Benutzeränderungen.
- Verwende bei parallelen Aufgaben einen eigenen Worktree, Compose-Projektnamen und Host-Port.
- Führe für Änderungen am Buchungsablauf `python scripts/smoke.py` aus. Fehlende Infrastruktur mit der konkreten Fehlermeldung im Ergebnis dokumentieren.
- Verwende Testdaten für Zahlungen und Konten. Keine Zugangsdaten oder `.env` in Git.
- Stimme zusätzliche Technologien mit dem Auftraggeber ab. Für Push, Deployment und das Löschen vorhandener Volumes gilt die im Auftrag erteilte Freigabe.
