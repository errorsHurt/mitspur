package de.mitspur;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import java.math.BigDecimal;
import java.sql.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.*;
import static de.mitspur.Database.*;
import static de.mitspur.Domain.*;
import static de.mitspur.Models.*;

@ApplicationScoped
public class Trips {
    private static final String RIDES = """
        SELECT r.*, a.name, a.bio, a.photo, r.seats - COALESCE((
            SELECT SUM(b.seats) FROM bookings b WHERE b.ride_id = r.id AND b.status = 'booked'), 0) AS available_seats
        FROM rides r JOIN accounts a ON a.id = r.driver_id
        """;
    private record Hold(UUID id, UUID rideId, UUID passengerId, int seats, Luggage luggage,
                        int total, String status, OffsetDateTime created, String cancelledBy) {}

    @Inject Database db;
    @Inject Auth auth;
    @Inject Sepa sepa;
    @ConfigProperty(name = "mitspur.demo") boolean demo;

    void seed(@Observes StartupEvent event) {
        if (!demo) return;
        db.transaction(connection -> {
            auth.seed(connection);
            insertDemo(connection, "lea", "Berlin", "Leipzig", 190, "6.4", "1.75", 2, 1, "09:00", "11:15", "Hauptbahnhof", "Zentrum",
                List.of("trunk_large", "non_smoking"), "Hi! Ich fahre regelmäßig nach Leipzig. Treffpunkt und Gepäck stimmen wir im Chat ab.");
            insertDemo(connection, "jonas", "Hamburg", "Bremen", 126, "7.1", "1.76", 3, 1, "10:30", "11:45", "Altona", "Hauptbahnhof",
                List.of("trunk_large", "ac"), "Ich habe Platz für größere Koffer. Die genaue Abholung stimmen wir gemeinsam ab.");
            insertDemo(connection, "mira", "Köln", "Düsseldorf", 45, "5.3", "1.73", 1, 2, "14:00", "14:45", "Ehrenfeld", "Innenstadt",
                List.of("two_seater", "non_smoking"), "Kurze, entspannte Fahrt in Richtung Düsseldorf.");
            return null;
        });
    }

    List<Ride> search(String origin, String destination, String day) {
        String start = normalize(text(origin, 0, 100, "Start")), finish = normalize(text(destination, 0, 100, "Ziel"));
        LocalDate date = day == null || day.isBlank() ? null : Domain.date(day);
        return db.transaction(connection -> list(connection, RIDES + """
             WHERE r.status = 'open' AND r.departure >= ? AND (CAST(? AS date) IS NULL OR r.departure = ?)
             ORDER BY r.departure, r.seat_cents, r.id
            """, Trips::ride, today(), date, date).stream()
            .filter(ride -> ride.availableSeats() > 0 && normalize(ride.origin()).contains(start)
                && normalize(ride.destination()).contains(finish)).limit(100).toList());
    }

    List<Ride> own(UUID driver) {
        return db.transaction(connection -> list(connection, RIDES + " WHERE r.driver_id = ? ORDER BY r.departure DESC", Trips::ride, driver));
    }

    Ride offer(UUID driver, Offer input) {
        require(input != null, 400, "Angaben fehlen.");
        String start = text(input.origin(), 2, 100, "Start"), finish = text(input.destination(), 2, 100, "Ziel");
        require(!normalize(start).equals(normalize(finish)), 400, "Start und Ziel müssen sich unterscheiden.");
        LocalDate departure = Domain.date(input.date());
        require(!departure.isBefore(today()), 400, "Das Datum liegt in der Vergangenheit.");
        LocalTime departureTime = parseTime(input.departureTime(), true, "Abfahrtszeit");
        LocalTime arrivalTime = parseTime(input.arrivalTime(), false, "Ankunftszeit");
        int seats = integer(input.seats(), 1, 8, "Mitfahrplätze");
        BigDecimal distance = decimal(input.distanceKm(), "1", "15000", "Streckenlänge");
        BigDecimal consumption = decimal(input.consumption(), "0.1", "60", "Verbrauch");
        BigDecimal price = decimal(input.fuelPrice(), "0.01", "20", "Kraftstoffpreis");
        require(input.features() != null && input.features().size() <= FEATURES.size()
            && input.features().stream().allMatch(item -> item != null && FEATURES.contains(item)), 400, "Ungültige Fahrzeugmerkmale.");
        List<String> features = input.features().stream().distinct().toList();
        require(!features.contains("two_seater") || seats == 1, 400, "Ein Zweisitzer hat höchstens einen freien Mitfahrplatz.");
        require(!features.contains("trunk_large") || !features.contains("no_trunk"), 400, "Die Angaben zum Kofferraum widersprechen sich.");
        String pickup = text(input.pickup(), 0, 100, "Treffpunkt"), dropoff = text(input.dropoff(), 0, 100, "Ausstieg");
        String description = text(input.description(), 0, 2000, "Beschreibung");
        UUID id = UUID.randomUUID();
        return db.transaction(connection -> {
            insertRide(connection, id, driver, start, finish, departure, departureTime, arrivalTime, pickup, dropoff,
                description, distance, consumption, price, seats, features);
            return byId(connection, id);
        });
    }

    Ride cancelRide(UUID driver, UUID id) {
        return db.transaction(connection -> {
            lockRide(connection, id);
            Ride ride = byId(connection, id);
            require(driver.equals(ride.driver().id()), 403, "Nur der Anbieter kann die Fahrt absagen.");
            if (ride.status().equals("cancelled")) return ride;
            require(!ride.date().isBefore(today()), 409, "Vergangene Fahrten können nicht mehr abgesagt werden.");
            for (Hold hold : list(connection, "SELECT * FROM bookings WHERE ride_id = ?", Trips::hold, id)) {
                cancel(connection, hold, ride, true);
            }
            update(connection, "UPDATE rides SET status = 'cancelled' WHERE id = ?", id);
            return byId(connection, id);
        });
    }

    List<Booking> bookings(UUID user) {
        return db.transaction(connection -> {
            var entries = list(connection, """
                SELECT b.* FROM bookings b JOIN rides r ON r.id = b.ride_id
                WHERE b.passenger_id = ? OR r.driver_id = ? ORDER BY b.created_at DESC LIMIT 100
                """, Trips::hold, user, user);
            List<Booking> result = new ArrayList<>();
            for (Hold entry : entries) result.add(view(connection, entry, byId(connection, entry.rideId()), user));
            return result;
        });
    }

    Booking booking(UUID user, UUID id) {
        return db.transaction(connection -> {
            Hold hold = holdById(connection, id);
            Ride ride = byId(connection, hold.rideId());
            access(user, hold, ride);
            return view(connection, hold, ride, user);
        });
    }

    Booking request(UUID passenger, TripRequest input) {
        require(input != null && input.rideId() != null && input.luggage() != null, 400, "Wähle Fahrt, Plätze und Gepäck.");
        int seats = integer(input.seats(), 1, 8, "Plätze");
        int carryOn = integer(input.luggage().carryOn(), 0, 20, "Handgepäckkoffer");
        int largeCase = integer(input.luggage().largeCase(), 0, 20, "Reisekoffer");
        int backpack = integer(input.luggage().backpack(), 0, 20, "Rucksäcke");
        return db.transaction(connection -> {
            lockRide(connection, input.rideId());
            Ride ride = byId(connection, input.rideId());
            require(!ride.driver().id().equals(passenger), 409, "Eigene Fahrten kannst du nicht buchen.");
            require(ride.status().equals("open") && !ride.date().isBefore(today()) && ride.availableSeats() >= seats,
                409, "Für diese Fahrt sind nicht genug Plätze verfügbar.");
            UUID id = UUID.randomUUID();
            update(connection, """
                INSERT INTO bookings(id, ride_id, passenger_id, seats, carry_on, large_case, backpack, total_cents, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'requested')
                """, id, ride.id(), passenger, seats, carryOn, largeCase, backpack, seats * ride.seatCents());
            return view(connection, holdById(connection, id), ride, passenger);
        });
    }

    Booking change(UUID user, UUID id, String action, UUID mandate) {
        return db.transaction(connection -> {
            Hold existing = holdById(connection, id);
            lockRide(connection, existing.rideId());
            Hold hold = holdById(connection, id);
            Ride ride = byId(connection, hold.rideId());
            access(user, hold, ride);
            boolean driver = ride.driver().id().equals(user);
            switch (action) {
                case "accept", "decline" -> {
                    require(driver, 403, "Nur der Anbieter kann die Anfrage beantworten.");
                    require(Set.of("requested", "accepted").contains(hold.status()) && ride.status().equals("open")
                        && !ride.date().isBefore(today()), 409, "Die Anfrage kann nicht mehr geändert werden.");
                    require(!action.equals("accept") || ride.availableSeats() >= hold.seats(), 409, "Es fehlen freie Plätze.");
                    update(connection, "UPDATE bookings SET status = ? WHERE id = ?", action.equals("accept") ? "accepted" : "declined", id);
                }
                case "checkout" -> {
                    require(!driver, 403, "Nur Mitfahrende können die Buchung abschließen.");
                    if (hold.status().equals("booked")) return view(connection, hold, ride, user);
                    require(hold.status().equals("accepted") && ride.status().equals("open") && !ride.date().isBefore(today()),
                        409, "Der Anbieter muss deine Anfrage zuerst annehmen.");
                    require(ride.availableSeats() >= hold.seats(), 409, "Inzwischen sind zu wenige Plätze frei.");
                    sepa.debit(connection, id, user, mandate, hold.total());
                    update(connection, "UPDATE bookings SET status = 'booked' WHERE id = ?", id);
                }
                case "cancel" -> {
                    if (hold.status().equals("cancelled")) return view(connection, hold, ride, user);
                    require(ACTIVE.contains(hold.status()) && !ride.date().isBefore(today()), 409, "Die Anfrage kann nicht mehr storniert werden.");
                    cancel(connection, hold, ride, driver);
                }
                default -> throw problem(404, "Die Aktion wurde nicht gefunden.");
            }
            return view(connection, holdById(connection, id), byId(connection, ride.id()), user);
        });
    }

    List<Message> chat(UUID user, UUID id) {
        return db.transaction(connection -> {
            Hold hold = holdById(connection, id);
            access(user, hold, byId(connection, hold.rideId()));
            return list(connection, """
                SELECT * FROM (SELECT * FROM messages WHERE booking_id = ? ORDER BY sent_at DESC, id DESC LIMIT 200) last
                ORDER BY sent_at, id
                """, Trips::message, id);
        });
    }

    Message message(UUID user, UUID id, ChatInput input) {
        require(input != null, 400, "Nachricht fehlt.");
        String body = text(input.body(), 1, 2000, "Nachricht");
        return db.transaction(connection -> {
            Hold hold = holdById(connection, id);
            lockRide(connection, hold.rideId());
            hold = holdById(connection, id);
            Ride ride = byId(connection, hold.rideId());
            access(user, hold, ride);
            require(ACTIVE.contains(hold.status()) && !ride.date().isBefore(today()), 409, "Dieser Chat ist geschlossen.");
            UUID messageId = UUID.randomUUID();
            update(connection, "INSERT INTO messages(id, booking_id, sender_id, body) VALUES (?, ?, ?, ?)", messageId, id, user, body);
            return one(connection, "SELECT * FROM messages WHERE id = ?", Trips::message, messageId);
        });
    }

    private void cancel(Connection connection, Hold hold, Ride ride, boolean driver) throws SQLException {
        if (!ACTIVE.contains(hold.status())) return;
        if (hold.status().equals("booked")) {
            Settlement settlement = sepa.lookup(connection, hold.id());
            sepa.refund(connection, settlement.payment(), refundCents(hold.total(), ride.date(), today(), driver));
        }
        update(connection, "UPDATE bookings SET status = 'cancelled', cancelled_by = ? WHERE id = ?",
            driver ? "driver" : "passenger", hold.id());
    }

    private Booking view(Connection connection, Hold hold, Ride ride, UUID user) throws SQLException {
        boolean driver = ride.driver().id().equals(user);
        Settlement settlement = sepa.lookup(connection, hold.id());
        Payment payment = settlement == null ? null : settlement.payment();
        boolean canCancel = ACTIVE.contains(hold.status()) && !ride.date().isBefore(today());
        int quote = canCancel && payment != null ? refundCents(payment.amountCents(), ride.date(), today(), driver) : 0;
        return new Booking(hold.id(), ride, Auth.profile(connection, hold.passengerId()), driver ? "driver" : "passenger",
            hold.status(), hold.seats(), hold.luggage(), hold.total(), hold.created(), hold.cancelledBy(), payment,
            settlement == null ? null : settlement.refund(), canCancel, quote);
    }

    private static void access(UUID user, Hold hold, Ride ride) {
        require(user.equals(hold.passengerId()) || user.equals(ride.driver().id()), 403, "Du hast keinen Zugriff auf diese Anfrage.");
    }

    private static void lockRide(Connection connection, UUID ride) throws SQLException {
        UUID found = one(connection, "SELECT id FROM rides WHERE id = ? FOR UPDATE", row -> id(row, "id"), ride);
        require(found != null, 404, "Die Fahrt wurde nicht gefunden.");
    }

    private static Ride byId(Connection connection, UUID id) throws SQLException {
        Ride ride = one(connection, RIDES + " WHERE r.id = ?", Trips::ride, id);
        require(ride != null, 404, "Die Fahrt wurde nicht gefunden.");
        return ride;
    }

    private static Hold holdById(Connection connection, UUID id) throws SQLException {
        Hold hold = one(connection, "SELECT * FROM bookings WHERE id = ?", Trips::hold, id);
        require(hold != null, 404, "Die Anfrage wurde nicht gefunden.");
        return hold;
    }

    private static Ride ride(ResultSet row) throws SQLException {
        var driver = new Profile(id(row, "driver_id"), row.getString("name"), row.getString("bio"), row.getString("photo"));
        return new Ride(id(row, "id"), driver, row.getString("origin"), row.getString("destination"),
            row.getObject("departure", LocalDate.class), timeString(row, "departure_time"), timeString(row, "arrival_time"),
            row.getString("pickup"), row.getString("dropoff"), row.getString("description"),
            row.getBigDecimal("distance_km"), row.getBigDecimal("consumption"), row.getBigDecimal("fuel_price"),
            row.getInt("seats"), List.of((String[]) row.getArray("features").getArray()), row.getInt("seat_cents"),
            row.getInt("available_seats"), row.getString("status"));
    }

    private static Hold hold(ResultSet row) throws SQLException {
        return new Hold(id(row, "id"), id(row, "ride_id"), id(row, "passenger_id"), row.getInt("seats"),
            new Luggage(row.getInt("carry_on"), row.getInt("large_case"), row.getInt("backpack")), row.getInt("total_cents"),
            row.getString("status"), row.getObject("created_at", OffsetDateTime.class), row.getString("cancelled_by"));
    }

    private static Message message(ResultSet row) throws SQLException {
        return new Message(id(row, "id"), id(row, "sender_id"), row.getString("body"), row.getObject("sent_at", OffsetDateTime.class));
    }

    private static void insertDemo(Connection connection, String handle, String from, String to, int km, String consumption,
                                   String fuel, int seats, int days, String departureTime, String arrivalTime,
                                   String pickup, String dropoff, List<String> features, String description) throws SQLException {
        UUID key = UUID.nameUUIDFromBytes(("mitspur-demo-" + handle + "-" + today()).getBytes(java.nio.charset.StandardCharsets.UTF_8));
        insertRide(connection, key, Auth.demoId(handle), from, to, today().plusDays(days), LocalTime.parse(departureTime),
            arrivalTime == null ? null : LocalTime.parse(arrivalTime), pickup, dropoff, description,
            BigDecimal.valueOf(km), new BigDecimal(consumption), new BigDecimal(fuel), seats, features);
    }

    private static void insertRide(Connection connection, UUID id, UUID driver, String from, String to, LocalDate departure,
                                   LocalTime departureTime, LocalTime arrivalTime,
                                   String pickup, String dropoff, String description, BigDecimal distance, BigDecimal consumption,
                                   BigDecimal price, int seats, List<String> features) throws SQLException {
        update(connection, """
            INSERT INTO rides(id, driver_id, origin, destination, departure, departure_time, arrival_time, pickup, dropoff, description, distance_km, consumption,
            fuel_price, seats, features, seat_cents, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
            ON CONFLICT (id) DO UPDATE SET departure_time = COALESCE(rides.departure_time, EXCLUDED.departure_time),
                arrival_time = COALESCE(rides.arrival_time, EXCLUDED.arrival_time)
            """, id, driver, from, to, departure, departureTime, arrivalTime, pickup, dropoff, description, distance, consumption, price, seats,
            features.toArray(String[]::new), seatCents(distance, consumption, price, seats));
    }

    private static LocalTime parseTime(String value, boolean required, String label) {
        if (value == null || value.isBlank()) {
            require(!required, 400, label + " fehlt.");
            return null;
        }
        try { return LocalTime.parse(value); }
        catch (java.time.format.DateTimeParseException error) { throw problem(400, "Ungültige " + label.toLowerCase(Locale.ROOT) + "."); }
    }

    private static String timeString(ResultSet row, String column) throws SQLException {
        LocalTime value = row.getObject(column, LocalTime.class);
        return value == null ? null : value.toString();
    }
}
