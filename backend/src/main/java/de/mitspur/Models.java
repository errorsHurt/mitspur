package de.mitspur;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

final class Models {
    private Models() {}

    record Profile(UUID id, String name, String bio, String photo) {}
    record OwnProfile(UUID id, String name, String bio, String photo, String email) {}
    record Session(OwnProfile user, boolean demo, LocalDate today) {}
    record Credentials(String email, String password, String name) {}
    record ProfileEdit(String name, String bio, String photo) {}
    record DemoLogin(String account) {}
    record Offer(String origin, String destination, String date, String departureTime, String arrivalTime,
                 String pickup, String dropoff, String description,
                 BigDecimal distanceKm, BigDecimal consumption, BigDecimal fuelPrice, Integer seats, List<String> features) {}
    record Ride(UUID id, Profile driver, String origin, String destination, LocalDate date, String departureTime,
                String arrivalTime, String pickup,
                String dropoff, String description, BigDecimal distanceKm, BigDecimal consumption,
                BigDecimal fuelPrice, int seats, List<String> features, int seatCents, int availableSeats, String status) {}
    record Luggage(Integer carryOn, Integer largeCase, Integer backpack) {}
    record TripRequest(UUID rideId, Integer seats, Luggage luggage) {}
    record Booking(UUID id, Ride ride, Profile passenger, String role, String status, int seats, Luggage luggage,
                   int totalCents, OffsetDateTime createdAt, String cancelledBy, Payment payment, Refund refund,
                   boolean canCancel, int cancellationQuoteCents) {}
    record ChatInput(String body) {}
    record Message(UUID id, UUID senderId, String body, OffsetDateTime sentAt) {}
    record Consent(Boolean consent) {}
    record Checkout(UUID mandateId) {}
    record Mandate(UUID id, String method, String provider, String status, OffsetDateTime acceptedAt) {}
    record Payment(UUID id, int amountCents, String currency, String method, String provider, String status) {}
    record Refund(UUID id, int amountCents, String currency, String provider, String status) {}
    record Settlement(Payment payment, Refund refund) {}
}
