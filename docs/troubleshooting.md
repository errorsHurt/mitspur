# Fehlerbehebung

- `Podman Machine ist nicht erreichbar`: `podman machine list`, danach vorhandene VM mit `podman machine start` starten. Kein erneutes Init und keine bestehenden Volumes loeschen.
- Fehlender Angular-Builder: im frontend `npm ci`; vorhandenes Lockfile verwenden.
- Java-Version: fuer Builds JAVA_HOME auf vorhandenes JDK 21 setzen.
- Git dubious ownership: Ursache hier ist Erstellung durch CodexSandboxOffline. Erst Eigentum pruefen; falls erforderlich nur fuer diesen Pfad `git -c safe.directory=C:/Users/maxim/Documents/ki-projekt ...` verwenden. Kein globaler Wildcard-Trust.
- Windows-Deployment-Tests: fcntl und Directory-fsync sind Linux-spezifisch; den dokumentierten lokalen Linux-Container verwenden.
- CI Security-Gate rot: betroffene Abhaengigkeit aktualisieren und Tests wiederholen. Keine produktive candidate-Freigabe trotz Fehler.
- GHCR unauthorized: Lesetoken und private Paketberechtigung lokal pruefen; Token nicht in Logs oder Chat kopieren.
- `Schema fingerprint requires local review`: Schema-/Startlogik-Diff reviewen. Hash nicht blind ersetzen. Aenderungen am bestehenden Schema brauchen separates Migrationsfenster.
- `Disk reserve failed`: neue Messung und benoetigte Differenz aus Fehlermeldung dokumentieren. Keine Pi-hole-/Beszel-Daten oder globalen Images loeschen.
- `Interrupted deployment`: Automatik pausiert lassen, pending.json und Journal pruefen. Nur bei gleichem freigegebenem Schema appctl rollback; sonst manuelle Wiederherstellung.
- VPN 403 bei schreibenden Anfragen: aktuelle Single-Origin-CSRF-Regel pruefen. Vor VPN-Aktivierung explizite Allowlist implementieren, nicht abschalten.
