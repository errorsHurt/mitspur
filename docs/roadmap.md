# Roadmap

1. Lokale und GitHub-Qualitaetspruefungen abschliessen; bestehende uncommittete Anwendungsarbeit nachvollziehbar sichern.
2. Mittlere npm-Meldungen in Angular-CLI-Abhaengigkeiten nach Upstream-Fixes aktualisieren; keine erzwungene Angular-Downgrade-Automatik.
3. Serverinstallation separat freigeben. Messwerte aktualisieren, exakten PostgreSQL-Digest scannen, GHCR-Lesetoken lokal einrichten.
4. Erstdeployment mit echten RAM-/Platzmessungen unter Last; Caddy und DNS absichern, Restore-Probe in isolierter Testdatenbank.
5. Tailscale-Account und restriktive Grants pruefen, konkreten HTTPS-VPN-Host festlegen, Origin-Allowlist implementieren und testen.
6. Automatischen Update-/Rollback-Zyklus und Dienstkontinuitaet verifizieren; erst dann Timer aktivieren.
7. Versionierte Datenbankmigrationen mit Expand/Contract-Strategie und externem Backupziel einfuehren, bevor produktive Daten wachsen.
8. Fachliche Unit-Tests fuer Preis-/Erstattungsgrenzen und umfangreichere Browser-Buchungstests ergaenzen; aktuelle Integrationstests ersetzen nicht alle Fachtests.
