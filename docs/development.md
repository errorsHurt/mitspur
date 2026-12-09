# CLI-Entwicklung

Projekt: `C:\Users\maxim\Documents\ki-projekt`. Codex CLI 0.175.0 ist im npm-Benutzerpfad installiert. GitHub CLI ist als errorsHurt authentifiziert. Keine IDE erforderlich.

```powershell
Set-Location C:\Users\maxim\Documents\ki-projekt
codex "Lies AGENTS.md. Implementiere das folgende Feature mit Abnahmekriterien, Tests und Dokumentation; erstelle danach einen Pull Request: ..."
git status --short --branch
gh pr checks
gh run list
```

Workflow: Requirement -> Analyse -> Planung -> Implementierung -> Tests -> Review -> Dokumentation -> Pull Request -> Benutzerfreigabe -> Main-Pipeline -> spaeter automatisches Pull-Deployment. Vor Beginn Benutzerarbeit und bestehenden Branch pruefen. Neue Feature-Branches `feat/<thema>`, Fehlerkorrekturen `fix/<thema>`, Infrastruktur `chore/<thema>`. Kein automatisches Merge ohne Freigabe.

```powershell
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
Push-Location frontend
npx.cmd tsc --noEmit
Pop-Location
$env:JAVA_HOME='C:\development\java\jdk-21.0.9+10'
mvn.cmd -B -f backend/pom.xml verify
podman machine start
python scripts/smoke.py
npm.cmd ci --prefix e2e
```

Playwright prueft eine bereits gestartete Testumgebung: `cd e2e`, `npx playwright install chromium`, `npm test`. Fuer abweichende Ports `APP_URL` setzen. API-Integration erzeugt Testkonten und ist ausschliesslich fuer Testdatenbanken bestimmt.

Die Deployment-Tests verwenden Linux-Dateisystemsemantik und fcntl. Unter Windows:

```powershell
podman run --rm -v "${PWD}:/work:ro" -w /work docker.io/library/python:3.13-alpine python -m unittest discover -s deploy/tests -v
```

Die Pipeline lintet Shell-Skripte mit ShellCheck und prueft Python-Deployment-Verhalten. Strikte Angular/TypeScript-Kompilierung ist kein vollstaendiges ESLint-Setup. Java-Unit-Tests existieren im Ausgangsstand nicht; Maven-Erfolg darf nicht als ausgefuehrte Fachtests beschrieben werden.

Vorhandene Skills angular-developer, impeccable und openai-docs decken Framework-/UI-/CLI-Beratung ab. Deshalb keine zwoelf duplizierten Rollen-Skills und keine weiteren Installationen. Projektspezifische Regeln und Arbeitsablaeufe stehen in AGENTS.md und diesem Runbook.

CLI-Referenz: https://learn.chatgpt.com/docs/developer-commands?surface=cli

Die bekannte Sandbox-Eigentuemerschaft wurde geprueft; fuer genau C:/Users/maxim/Documents/ki-projekt ist nun eine Git-safe.directory-Ausnahme gesetzt. Kein Wildcard-Trust.
