# KI-Projektstarter

Lokaler Ausgangspunkt für die Entwicklung mit Coding-Agenten unter Windows und Podman. Der kleine HTTP-Dienst dient als Funktionstest für die Entwicklungsumgebung. Die Wahl der Anwendung, ihrer Sprache und einer Datenbank ist offen.

## Lokalen Funktionstest starten

Öffne PowerShell im Projektordner. Auf Windows benötigt Podman eine laufende Podman Machine.

```powershell
podman --version
podman machine list
podman compose version
```

Starte eine vorhandene, gestoppte Maschine mit `podman machine start`. Wenn die Liste leer ist, lege mit `podman machine init` eine Maschine an und starte sie anschließend. `podman compose` nutzt einen installierten Compose-Anbieter wie `podman-compose`.

```powershell
podman compose -p ki-projekt up -d --build
curl.exe --fail --retry 5 --retry-connrefused http://127.0.0.1:18080/
podman compose -p ki-projekt down
```

Der Aufruf soll `podman-ready` zurückgeben. Fehler im laufenden Dienst kannst du mit `podman compose -p ki-projekt logs preview` untersuchen.

## Automatischer Funktionstest

`python scripts/smoke.py` baut und startet den Testcontainer, prüft die HTTP-Antwort und fährt den Container anschließend wieder herunter. Der Test nutzt standardmäßig Port `18082` und das Compose-Projekt `ki-projekt-smoke`.

## Mit einem Coding-Agenten arbeiten

1. Öffne diesen Ordner als Arbeitsordner des Agenten und lass ihn [AGENTS.md](AGENTS.md) lesen.
2. Gib ihm pro Auftrag ein Ziel und überprüfbare Abnahmekriterien. Die [Aufgabenvorlage](.github/ISSUE_TEMPLATE/implementation.md) kannst du auch lokal kopieren.
3. Lass den Agenten die Änderung und den Testlauf zusammenfassen. Prüfe den Diff und teste die Vorschau, bevor du den Branch zusammenführst.

Beispiel für einen ersten Auftrag:

> Lies AGENTS.md. Prüfe den Containerstart aus der README und dokumentiere das Ergebnis. Falls die Umgebung blockiert ist, nenne den fehlgeschlagenen Befehl und die konkrete Fehlermeldung.

## Zweite Umgebung parallel starten

Führe das aus dem Hauptordner aus, nachdem ein erster Git-Commit vorhanden ist. Der neue Ordner enthält einen eigenen Branch. Der Compose-Projektname und der Host-Port unterscheiden sich von der ersten Umgebung.

```powershell
git worktree add -b feature/erste-idee ../ki-projekt-erste-idee main
Set-Location ../ki-projekt-erste-idee
$env:APP_PORT = '18081'
podman compose -p ki-projekt-erste-idee up -d --build
curl.exe --fail --retry 5 --retry-connrefused http://127.0.0.1:18081/
podman compose -p ki-projekt-erste-idee down
Remove-Item Env:APP_PORT
```

## GitHub anbinden

Wenn du ein leeres GitHub-Repository erstellt hast, hinterlege dessen Git-URL als `origin` und pushe `main`.

```powershell
git remote add origin https://github.com/DEIN-KONTO/DEIN-REPO.git
git push -u origin main
```

Der Workflow unter `.github/workflows/smoke.yml` baut und prüft dann den Container auf GitHubs Linux-Runnern mit Docker Compose. Spätere Änderungen können per Pull Request geprüft werden. Der Workflow ist ein Build- und Funktionstest.
