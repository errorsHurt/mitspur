# Architektur

Mitspur ist eine Angular-21.2-PWA (TypeScript 5.9, RxJS 7.8, CSS) mit Quarkus 3.40.2 LTS (Ausgangsstand 3.36.0), Java 21 und PostgreSQL 17. Der vorhandene Stand verwendet inzwischen getrennte Angular-Feature-Komponenten und Signals. Routing und gemeinsame Dialoge werden in der App-Shell verbunden. REST-Zugriffe liegen unter `frontend/src/app/core/`.

Ein Multi-Stage-Container baut Angular und die Quarkus-API getrennt und kopiert die statischen Dateien in Quarkus. Ein einziges Laufzeitimage liefert Frontend und API unter derselben Origin aus. Damit gibt es keine teilweise veroeffentlichten Frontend-/Backend-Releases. PostgreSQL ist ein separat betriebenes, lokal auf einen Digest festgelegtes Infrastrukturimage.

Geschaeftsregeln fuer Preise, Plaetze, Berechtigungen, Buchung, Chat und simulierte SEPA-Vorgaenge liegen im Backend. `Database.java` fuehrt `schema.sql` beim Start transaktional aus. Es gibt noch kein versioniertes Migrationssystem. Automatische Releases mit geaendertem Schema-Fingerprint werden deshalb verweigert.

Caddy terminiert spaeter internes HTTPS. Die App besitzt einen Loopback-Endpunkt und ist am vorhandenen Caddy-Netzwerk angeschlossen. Die Datenbank hat nur ein internes Netzwerk, keinen Host-Port. Der gemeinsame Proxy-Netzwerkzugang ist eine bestehende Homelab-Vertrauensgrenze, keine vollstaendige Isolation gegen kompromittierte Caddy-Peers.

Der Server fuehrt ausschliesslich bereits gebaute Images aus. GitHub-hosted Runner bauen, testen und scannen. systemd startet alle fuenf Minuten einen kurzlebigen, lokal installierten Pull-Controller. Das Repository liefert keine zur Laufzeit heruntergeladenen Shell- oder Compose-Dateien.
