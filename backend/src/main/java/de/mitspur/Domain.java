package de.mitspur;

import jakarta.ws.rs.WebApplicationException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Set;

final class Domain {
    static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");
    static final Set<String> FEATURES = Set.of("trunk_large", "two_seater", "no_trunk", "ac", "non_smoking", "child_seat", "pets_allowed");
    static final Set<String> ACTIVE = Set.of("requested", "accepted", "booked");

    private Domain() {}

    static LocalDate today() { return LocalDate.now(BERLIN); }

    static void require(boolean valid, int status, String message) {
        if (!valid) throw Database.problem(status, message);
    }

    static String text(String value, int min, int max, String field) {
        String normalized = value == null ? "" : value.strip();
        require(normalized.length() >= min && normalized.length() <= max, 400, field + " hat eine ungültige Länge.");
        return normalized;
    }

    static String normalize(String value) {
        return Normalizer.normalize(value == null ? "" : value.strip().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "");
    }

    static int integer(Integer value, int min, int max, String field) {
        require(value != null && value >= min && value <= max, 400, field + " liegt außerhalb des erlaubten Bereichs.");
        return value;
    }

    static BigDecimal decimal(BigDecimal value, String min, String max, String field) {
        require(value != null && value.compareTo(new BigDecimal(min)) >= 0 && value.compareTo(new BigDecimal(max)) <= 0
            && value.scale() <= 3, 400, field + " liegt außerhalb des erlaubten Bereichs.");
        return value;
    }

    static LocalDate date(String value) {
        try { return LocalDate.parse(value); }
        catch (RuntimeException error) { throw Database.problem(400, "Das Datum ist ungültig."); }
    }

    static int seatCents(BigDecimal distanceKm, BigDecimal consumption, BigDecimal fuelPrice, int seats) {
        return distanceKm.multiply(consumption).multiply(fuelPrice)
            .divide(BigDecimal.valueOf(seats + 1L), 0, RoundingMode.DOWN).intValueExact();
    }

    static int refundCents(int payment, LocalDate departure, LocalDate today, boolean driver) {
        long days = ChronoUnit.DAYS.between(today, departure);
        require(days >= 0, 409, "Vergangene Fahrten können nicht mehr storniert werden.");
        return !driver && days < 2 ? (payment + 1) / 2 : payment;
    }
}
