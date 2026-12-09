# Betriebs-Runbook (Befehle erst nach spaeterer Installation)

```sh
sudo -u mitspur-deploy -H appctl status
sudo -u mitspur-deploy -H appctl version
sudo -u mitspur-deploy -H appctl pause
sudo systemctl stop mitspur-deploy.timer
sudo journalctl -u mitspur-deploy.service -n 100 --no-pager
sudo -u mitspur-deploy -H appctl resume
sudo systemctl start mitspur-deploy.service
sudo systemctl enable --now mitspur-deploy.timer
sudo -u mitspur-deploy -H appctl rollback
```

Manuelles Deployment verwendet den zuletzt erfolgreich veroeffentlichten candidate und ist durch dieselben Gates geschuetzt. Rollback geht ausschliesslich zur dokumentierten vorherigen Version mit identischem lokal freigegebenem Schema-Fingerprint. Nach Fehler/Rollback bleibt der Controller pausiert; Ursache beheben, gesunden Zustand pruefen, dann gezielt resume. Nicht einfach alte Images nach Digest starten, wenn Schema-/Datenkompatibilitaet ungeprueft ist.

`appctl cleanup` entfernt nur vom Controller erfasste Mitspur-Image-Referenzen ausser aktiver und vorheriger Version, ohne force. Backups: zwei juengste Dateien. Keine globale Docker-Bereinigung. App-/DB-Logs jeweils maximal 2 x 5 MiB. Fehlgeschlagene Downloads koennen Speicher belegen; Inventar pruefen und nur eindeutig zugeordnete Referenzen gezielt entfernen.

## Restore bei inkompatiblen Migrationen
Automatik pausieren, App stoppen und Wartungsfenster halten. Aktuellen DB-Zustand zusaetzlich sichern. Backup mit `pg_restore --list` pruefen und in einer separaten Testdatenbank mit passendem PostgreSQL-Digest wiederherstellen. Tabellen-/Buchungsinvarianten und App-Version dort testen. Erst nach Freigabe einen konkreten produktiven Restore durchfuehren; niemals automatisches `down -v` oder blindes `pg_restore --clean` auf der einzigen Datenkopie. RPO entspricht letztem Backup, RTO ist noch nicht gemessen.

## Erstabnahme
- Vorher/Nachher: df, free, Docker-Inventar, Portliste, Containerstatus und Beszel-Messwerte erfassen.
- Healthcheck prueft DB-Verbindung via /api/health. Browser-Anmeldung, Suche und Buchung nur mit Testdaten separat pruefen.
- Zwei erfolgreiche Releases deployen; unveraenderte Version muss ohne Pull enden.
- Fehlgeschlagene Healthchecks und kompatiblen Rollback kontrolliert testen; danach Timerstatus pruefen.
- DNS, vertrauenswuerdiges HTTPS und VPN-Gerateberechtigung separat verifizieren.
- Bestehende sechs Homelab-Container und deren Endpunkte muessen weiter funktionieren.
