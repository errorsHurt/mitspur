package de.mitspur;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.InvalidKeySpecException;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

import static de.mitspur.Database.*;
import static de.mitspur.Domain.*;
import static de.mitspur.Models.*;

@ApplicationScoped
public class Auth {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final String MOCK_PASSWORD = "Mitspur-Demo-2026";
    private static final String DUMMY_HASH = passwordHash("unknown-account");
    private static final Map<String, String> DEMO_NAMES = Map.of("lea", "Lea M.", "jonas", "Jonas K.", "mira", "Mira S.", "alex", "Alex R.");
    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();
    private record Attempt(int count, long expires) {}

    @Inject Database db;
    @ConfigProperty(name = "mitspur.demo") boolean demo;
    @ConfigProperty(name = "mitspur.origin") String origin;

    record Login(OwnProfile user, String token) {}

    void limit(String address) {
        long now = System.currentTimeMillis();
        attempts.entrySet().removeIf(entry -> entry.getValue().expires() < now);
        Attempt attempt = attempts.compute(address, (key, previous) ->
            previous == null ? new Attempt(1, now + 60_000) : new Attempt(previous.count() + 1, previous.expires()));
        require(attempt.count() <= 20, 429, "Zu viele Anmeldeversuche. Warte kurz.");
    }

    UUID account(String token) {
        if (token == null || !token.matches("[A-Za-z0-9_-]{43}")) return null;
        return db.transaction(connection -> one(connection,
            "SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > now()",
            row -> id(row, "account_id"), tokenHash(token)));
    }

    UUID requireAccount(String token) {
        UUID id = account(token);
        require(id != null, 401, "Melde dich zuerst an.");
        return id;
    }

    Session session(String token) {
        UUID id = account(token);
        return new Session(id == null ? null : db.transaction(connection -> own(connection, id)), demo, today());
    }

    Login register(Credentials input) {
        require(input != null, 400, "Angaben fehlen.");
        String email = email(input.email());
        String name = text(input.name(), 2, 60, "Anzeigename");
        require(input.password() != null && input.password().length() >= 10 && input.password().length() <= 128,
            400, "Das Passwort braucht 10 bis 128 Zeichen.");
        String hash = passwordHash(input.password());
        UUID id = UUID.randomUUID();
        return db.transaction(connection -> {
            update(connection, "INSERT INTO accounts (id, email, password_hash, name) VALUES (?, ?, ?, ?)", id, email, hash, name);
            return newSession(connection, id, null);
        });
    }

    Login login(Credentials input, String previous) {
        require(input != null, 400, "Angaben fehlen.");
        String email = email(input.email());
        record Account(UUID id, String hash) {}
        Account account = db.transaction(connection -> one(connection, "SELECT id, password_hash FROM accounts WHERE email = ?",
            row -> new Account(id(row, "id"), row.getString("password_hash")), email));
        boolean valid = matches(input.password(), account == null ? DUMMY_HASH : account.hash());
        require(valid && account != null, 401, "E-Mail-Adresse oder Passwort ist falsch.");
        return db.transaction(connection -> newSession(connection, account.id(), previous));
    }

    Login demo(DemoLogin input, String previous) {
        require(demo && input != null && input.account() != null && DEMO_NAMES.containsKey(input.account()),
            404, "Das Demo-Konto ist nicht verfügbar.");
        return db.transaction(connection -> newSession(connection, demoId(input.account()), previous));
    }

    OwnProfile edit(UUID id, ProfileEdit input) {
        require(input != null, 400, "Angaben fehlen.");
        String name = text(input.name(), 2, 60, "Anzeigename");
        String bio = text(input.bio(), 0, 600, "Beschreibung");
        String photo = text(input.photo(), 0, 600_000, "Profilbild");
        require(photo.isEmpty() || photo.matches("data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}"),
            400, "Verwende ein kleines Bild im PNG-, JPEG- oder WebP-Format.");
        return db.transaction(connection -> {
            update(connection, "UPDATE accounts SET name = ?, bio = ?, photo = ? WHERE id = ?", name, bio, photo, id);
            return own(connection, id);
        });
    }

    void logout(String token) {
        if (token != null) db.transaction(connection -> update(connection, "DELETE FROM sessions WHERE token_hash = ?", tokenHash(token)));
    }

    String cookie(String token, int age) {
        return "mitspur_session=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + age
            + (origin.startsWith("https:") ? "; Secure" : "");
    }

    void seed(Connection connection) throws SQLException {
        String hash = passwordHash(MOCK_PASSWORD);
        for (var entry : DEMO_NAMES.entrySet()) {
            update(connection, "INSERT INTO accounts (id, email, password_hash, name) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
                demoId(entry.getKey()), entry.getKey() + "@mitspur.test", hash, entry.getValue());
        }
    }

    static UUID demoId(String handle) { return UUID.nameUUIDFromBytes(("mitspur-demo-" + handle).getBytes(StandardCharsets.UTF_8)); }

    static Profile profile(Connection connection, UUID id) throws SQLException {
        return one(connection, "SELECT id, name, bio, photo FROM accounts WHERE id = ?", row ->
            new Profile(id, row.getString("name"), row.getString("bio"), row.getString("photo")), id);
    }

    private static OwnProfile own(Connection connection, UUID id) throws SQLException {
        return one(connection, "SELECT id, name, bio, photo, email FROM accounts WHERE id = ?", row ->
            new OwnProfile(id, row.getString("name"), row.getString("bio"), row.getString("photo"), row.getString("email")), id);
    }

    private static Login newSession(Connection connection, UUID id, String previous) throws SQLException {
        String token = ENCODER.encodeToString(RANDOM.generateSeed(32));
        update(connection, "DELETE FROM sessions WHERE expires_at <= now() OR token_hash = ?", previous == null ? "" : tokenHash(previous));
        update(connection, "INSERT INTO sessions VALUES (?, ?, now() + interval '7 days')", tokenHash(token), id);
        return new Login(own(connection, id), token);
    }

    private static String email(String value) {
        String email = text(value, 3, 254, "E-Mail-Adresse").toLowerCase(Locale.ROOT);
        require(email.matches("[^\\s@]+@[^\\s@.]+(?:\\.[^\\s@.]+)+"), 400, "Gib eine gültige E-Mail-Adresse ein.");
        return email;
    }

    private static String tokenHash(String value) {
        try { return ENCODER.encodeToString(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }

    private static String passwordHash(String password) {
        byte[] salt = RANDOM.generateSeed(16);
        return ENCODER.encodeToString(salt) + ":" + ENCODER.encodeToString(derive(password, salt));
    }

    private static boolean matches(String password, String hash) {
        if (password == null || password.length() > 128) return false;
        String[] parts = hash.split(":");
        var decoder = Base64.getUrlDecoder();
        return MessageDigest.isEqual(derive(password, decoder.decode(parts[0])), decoder.decode(parts[1]));
    }

    private static byte[] derive(String password, byte[] salt) {
        var spec = new PBEKeySpec(password.toCharArray(), salt, 600_000, 256);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); }
        catch (NoSuchAlgorithmException | InvalidKeySpecException error) { throw new IllegalStateException(error); }
        finally { spec.clearPassword(); }
    }
}
