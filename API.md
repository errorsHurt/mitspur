# Mitspur API

Anfragen und Antworten sind JSON. Die Anwendung verwendet eine serverseitige Sitzung mit HttpOnly-Cookie. Authentifizierte Antworten werden mit `Cache-Control: no-store` ausgeliefert. Fehler haben nach Möglichkeit die Form `{ "error": "Nachricht" }`.

| Methode und Pfad | Zweck |
| --- | --- |
| `GET /api/health` | Datenbankbereitschaft und Zahlungsmodus |
| `GET /api/auth/session` | Aktuelle Sitzung, Demo-Flag und heutiges Fahrtdatum |
| `POST /api/auth/register` und `POST /api/auth/login` | Konto mit E-Mail und Passwort |
| `POST /api/auth/logout`, `PATCH /api/auth/profile` | Sitzung beenden oder das eigene Profil bearbeiten |
| `GET /api/rides?origin=&destination=&date=` | Fahrten nach Start, Ziel und Kalendertag filtern |
| `POST /api/rides`, `GET /api/my/rides` | Fahrten anbieten oder eigene Angebote abrufen |
| `POST /api/rides/{id}/cancel` | Eigene Fahrt absagen, offene Anfragen schließen und Buchungen vollständig erstatten |
| `GET /api/bookings`, `POST /api/bookings`, `GET /api/bookings/{id}` | Eigene Anfragen und Buchungen, Anfrage mit Sitzen und Gepäck erstellen |
| `GET /api/bookings/{id}/chat`, `POST /api/bookings/{id}/chat` | Privater Chat zwischen den Beteiligten |
| `POST /api/bookings/{id}/accept`, `POST /api/bookings/{id}/decline` | Anbieter entscheidet über eine Anfrage |
| `POST /api/payments/sepa/mandates` | Testmandat mit `{ "consent": true }` anlegen oder wiederverwenden |
| `POST /api/bookings/{id}/checkout` | Angenommene Anfrage mit `{ "mandateId": "UUID" }` verbindlich buchen |
| `POST /api/bookings/{id}/cancel` | Anfrage oder Buchung durch einen Beteiligten stornieren |
| `GET /api/bookings/{id}/payment` | Simulierten Einzug und ggf. simulierte Erstattung anzeigen |

Geldbeträge werden als ganze Cent ausgegeben. Der Client übermittelt bei der Buchung Platzanzahl und Gepäckmengen, keinen Buchungspreis. Die Zahlung verwendet `method: "sepa_debit"`, `currency: "EUR"` und `provider: "mock"`. Neben vollständigen und teilweisen Erstattungen gibt es einen Entwurf für den sofort erfolgreichen Mock-Einzug. Eine spätere Provider-Anbindung muss asynchrone Zustände, Webhooks, Mandatsbedingungen und Wiederholungen berücksichtigen.
