# Infrastrukturinventar

Lesend erfasst am 2026-12-09, keine Serveraenderung.

| Merkmal | Messwert |
|---|---|
| Host | srv-muc-01 / 192.168.178.30 / maxi |
| Architektur | x86_64 |
| RAM | 1554 MiB gesamt; 574 MiB genutzt; 980 MiB verfuegbar |
| Swap | keiner |
| Root-Dateisystem | 6.6 GiB; 4.6 GiB belegt; 1.7 GiB frei |
| Inodes | 442640 gesamt; 300304 frei |
| Docker / Compose | 29.10.1 / v5.8.1 |
| Docker Images | 7, zusammen 1.547 GB |
| Container-Schreibschichten | 66.54 MB |
| Buildcache | 74.9 MB; bleibt unangetastet |

Aktiv: Pi-hole, Caddy, Dockge, Beszel, Beszel-Agent und zusaetzlich link-monitor. Keine benannten Docker-Volumes; vorhandene Dienste verwenden Bind-Mounts. Caddy-Datei `/opt/docker/caddy/Caddyfile`, Daten und Konfiguration ebenfalls unter `/opt/docker/caddy/`. Netzwerke: caddy_default, pihole_default, beszel_default, dockge_default, bridge, host, none.

LAN-Ports: DNS 53, Caddy 80/443, Dockge 5001, Pi-hole 8080/8443, Beszel 8090; SSH 22 auf allen Interfaces. Keine Aenderung daran. Vorbereitete App: nur Loopback 18080, DB ohne Port. Caddy erreicht `mitspur-app-1:8080` im vorhandenen caddy_default-Netzwerk.

## Lokales HTTPS (vorbereitet)
Geplante URL: **https://mitspur.lab**; noch nicht eingerichtet/verifiziert. Vorher `Caddyfile` und Pi-hole-Konfiguration datiert sichern. Den Fragmentinhalt aus `deploy/Caddyfile.fragment` genau einmal hinzufuegen. Vollstaendige Datei mit `docker exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` pruefen. Erst bei Erfolg `docker exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile`. Bei Fehler gesicherte Datei wiederherstellen und erneut validieren. Die App muss zuvor erreichbar sein.

Pi-hole hat bereits fuenf .lab-Hostzuordnungen. Mitspur in der vorhandenen DNS-Verwaltung als `192.168.178.30 mitspur.lab` ergaenzen, bestehende Liste erhalten. DNS per `Resolve-DnsName mitspur.lab -Server 192.168.178.30` pruefen. Interne Caddy-CA auf autorisierten Clients vertrauenswuerdig installieren; Zertifikatpruefung nicht mit `-k` umgehen.

## VPN (noch offen)
Die Serverpruefung fand weder tailscale/wg-Binaerdateien noch passende systemd-Units. Ein Router-VPN ist damit nicht ausgeschlossen. Kein VPN installiert oder authentifiziert. Endgueltige VPN-URL ist **noch nicht bekannt**.

Vorgesehener Weg: Tailscale auf dem Host, nur gezielter Loopback-Endpunkt `http://127.0.0.1:18080`. Keine Subnet-Routes, kein Exit-Node, kein Funnel. Vor Serve Tailnet-Grants auf autorisierte Benutzer/Geraete und ausschliesslich diesen Host-Port 443 einschraenken; bestehende Allow-all-Regeln koennen die Einschraenkung sonst aushebeln. Auf einem zweiten, nicht autorisierten Geraet Ablehnung pruefen. Dann nach Konfliktpruefung `sudo tailscale serve --bg http://127.0.0.1:18080`. LAN-Caddy bindet 192.168.178.30:443; Serve darf nur Tailscale-Adressen bedienen.

Wichtig: Die aktuelle API akzeptiert genau APP_ORIGIN. Gleichzeitige lokale und separate ts.net-Origin benoetigen vor Aktivierung eine explizite, getestete Origin-Allowlist. Keine Wildcards, kein Abschalten von CSRF-Pruefungen, keine Proxy-Umschreibung beliebiger Origins. Tailscale-URL und Grants muessen nach Anmeldung konkret dokumentiert werden.

Quellen: https://tailscale.com/docs/features/tailscale-serve und https://tailscale.com/docs/features/access-control
