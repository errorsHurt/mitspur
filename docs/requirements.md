# Anforderungen und Abnahme

## Fachlicher Bestand
Mitfahrangebote, Suche, Kostenaufteilung, Platzanfragen, Chat, Annahme, Buchung und simulierte Erstattungen. Keine echten Bankdaten. Teilstrecken-Matching aus frueheren Beschreibungen ist kein nachgewiesenes vollstaendiges Produktmerkmal und darf nicht als fertig behauptet werden.

## Plattform
- Oeffentliches Repository unter errorsHurt (nach expliziter Benutzerfreigabe fuer verfuegbaren Branch-Schutz); PR-basierte Entwicklung und manuelle Freigabe.
- Build, strikte Typpruefung, API-Integration, Chromium-Desktop/Mobil-Smoke, Deployment-Fehlerszenarien und Security-Gates.
- Ein getestetes Image; nur Main darf nach allen Gates GHCR-SHA-Tag und zuletzt candidate veroeffentlichen.
- Laufzeit ausschliesslich immutable Digests; lokale Compose-Konfiguration und lokales Schema-Approval.
- Keine Builds auf dem Wyse, keine neuen Orchestratoren, keine globalen Prunes, keine Datenbankports.
- Vor Updates: Platz/RAM, konsistentes Backup, Healthcheck; bei kompatiblem Schema Rollback und Pause.
- HTTPS im LAN und zukuenftig gezielter VPN-Zugriff ohne oeffentliche Portfreigaben.

## Aktuell autorisierter Umfang
Am 2026-12-09 hat der Benutzer nach der lesenden Serveranalyse ausschliesslich lokale und GitHub-Vorbereitung gewaehlt. Installation, DNS-/Caddy-Aenderungen, systemd-Aktivierung und VPN-Anmeldung auf dem Wyse sind daher nicht Bestandteil der aktuellen Ausfuehrung. End-to-End-Abnahme des Servers bleibt offen.
