CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    name TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, account_id UUID NOT NULL REFERENCES accounts(id),
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS rides (
    id UUID PRIMARY KEY, driver_id UUID NOT NULL REFERENCES accounts(id),
    origin TEXT NOT NULL, destination TEXT NOT NULL, departure DATE NOT NULL,
    departure_time TIME, arrival_time TIME,
    pickup TEXT NOT NULL, dropoff TEXT NOT NULL, description TEXT NOT NULL,
    distance_km NUMERIC NOT NULL, consumption NUMERIC NOT NULL, fuel_price NUMERIC NOT NULL,
    seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 8),
    features TEXT[] NOT NULL, seat_cents INTEGER NOT NULL CHECK (seat_cents >= 0),
    status TEXT NOT NULL CHECK (status IN ('open', 'cancelled'))
);
ALTER TABLE rides ADD COLUMN IF NOT EXISTS departure_time TIME;
ALTER TABLE rides ADD COLUMN IF NOT EXISTS arrival_time TIME;
CREATE INDEX IF NOT EXISTS rides_departure_idx ON rides (departure);
CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY, ride_id UUID NOT NULL REFERENCES rides(id), passenger_id UUID NOT NULL REFERENCES accounts(id),
    seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 8), carry_on INTEGER NOT NULL, large_case INTEGER NOT NULL, backpack INTEGER NOT NULL,
    total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
    status TEXT NOT NULL CHECK (status IN ('requested', 'accepted', 'declined', 'booked', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), cancelled_by TEXT
);
CREATE INDEX IF NOT EXISTS bookings_by_ride ON bookings (ride_id);
CREATE UNIQUE INDEX IF NOT EXISTS active_booking_by_passenger ON bookings (ride_id, passenger_id)
    WHERE status IN ('requested', 'accepted', 'booked');
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY, booking_id UUID NOT NULL REFERENCES bookings(id), sender_id UUID NOT NULL REFERENCES accounts(id),
    body TEXT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_by_booking ON messages (booking_id, sent_at);
CREATE TABLE IF NOT EXISTS sepa_mandates (
    id UUID PRIMARY KEY, account_id UUID NOT NULL UNIQUE REFERENCES accounts(id),
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sepa_debits (
    id UUID PRIMARY KEY, booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id),
    mandate_id UUID NOT NULL REFERENCES sepa_mandates(id), amount_cents INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sepa_refunds (
    id UUID PRIMARY KEY, debit_id UUID NOT NULL UNIQUE REFERENCES sepa_debits(id),
    amount_cents INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
