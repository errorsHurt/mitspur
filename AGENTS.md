# Hinweise für Coding-Agenten

## Projektstand

Dieses Repository enthält eine lokale Entwicklungsgrundlage mit Podman Compose und einen kleinen HTTP-Funktionstest. Der Ordner `smoke/` enthält die Testantwort. Produktanforderungen und Anwendungsarchitektur werden mit dem Projektauftrag festgelegt.

## Arbeitsablauf

- Lies `README.md` und das jeweilige Ticket. Halte die Änderung auf die dort beschriebenen Abnahmekriterien begrenzt.
- Prüfe den Git-Status, bevor du Dateien änderst. Berücksichtige vorhandene Benutzeränderungen.
- Verwende bei parallelen Aufgaben einen eigenen Worktree, Compose-Projektnamen und Host-Port pro Aufgabe.
- Führe den automatischen Funktionstest mit `python scripts/smoke.py` aus. Wenn Podman fehlt oder der Zugriff blockiert ist, nenne den Befehl und den Fehler im Ergebnis.
- Fasse Änderungen, ausgeführte Prüfungen und offene Punkte im Pull Request oder in der Abschlussmeldung zusammen.
- Halte Zugangsdaten und lokale `.env`-Dateien aus Git heraus. Nutze lokale Testdaten. Frage vor einem Push, Deployment oder vor dem Löschen von Volumes nach, falls die Aktion im Auftrag noch nicht freigegeben wurde.
