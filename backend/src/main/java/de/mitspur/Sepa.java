package de.mitspur;

import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.UUID;
import static de.mitspur.Database.*;
import static de.mitspur.Domain.require;
import static de.mitspur.Models.*;

@ApplicationScoped
public class Sepa {
    private static final String PROVIDER = "mock";
    private static final String METHOD = "sepa_debit";
    private static final String CURRENCY = "EUR";

    Mandate authorize(Connection connection, UUID account) throws SQLException {
        update(connection, "INSERT INTO sepa_mandates(id, account_id) VALUES (?, ?) ON CONFLICT (account_id) DO NOTHING",
            UUID.randomUUID(), account);
        return one(connection, "SELECT id, accepted_at FROM sepa_mandates WHERE account_id = ?", row ->
            new Mandate(id(row, "id"), METHOD, PROVIDER, "active", row.getObject("accepted_at", OffsetDateTime.class)), account);
    }

    void debit(Connection connection, UUID booking, UUID account, UUID mandate, int cents) throws SQLException {
        UUID ownedMandate = one(connection, "SELECT id FROM sepa_mandates WHERE id = ? AND account_id = ?",
            row -> id(row, "id"), mandate, account);
        require(ownedMandate != null, 409, "Für die Buchung ist ein eigenes Testmandat erforderlich.");
        update(connection, "INSERT INTO sepa_debits(id, booking_id, mandate_id, amount_cents) VALUES (?, ?, ?, ?) ON CONFLICT (booking_id) DO NOTHING",
            UUID.randomUUID(), booking, mandate, cents);
    }

    void refund(Connection connection, Payment debit, int cents) throws SQLException {
        update(connection, "INSERT INTO sepa_refunds(id, debit_id, amount_cents) VALUES (?, ?, ?) ON CONFLICT (debit_id) DO NOTHING",
            UUID.randomUUID(), debit.id(), cents);
    }

    Settlement lookup(Connection connection, UUID booking) throws SQLException {
        return one(connection, """
            SELECT d.id, d.amount_cents, r.id AS refund_id, r.amount_cents AS refund_cents
            FROM sepa_debits d LEFT JOIN sepa_refunds r ON r.debit_id = d.id WHERE d.booking_id = ?
            """, row -> {
                UUID refundId = id(row, "refund_id");
                int paymentCents = row.getInt("amount_cents"), refundCents = row.getInt("refund_cents");
                String status = refundId == null ? "succeeded" : refundCents == paymentCents ? "refunded" : "partially_refunded";
                Payment debit = new Payment(id(row, "id"), paymentCents, CURRENCY, METHOD, PROVIDER, status);
                Refund refund = refundId == null ? null : new Refund(refundId, refundCents, CURRENCY, PROVIDER, "succeeded");
                return new Settlement(debit, refund);
            }, booking);
    }
}
