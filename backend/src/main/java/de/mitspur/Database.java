package de.mitspur;

import io.agroal.api.AgroalDataSource;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@ApplicationScoped
public class Database {
    @Inject AgroalDataSource source;

    interface Transaction<T> { T run(Connection connection) throws SQLException; }
    interface Row<T> { T read(ResultSet row) throws SQLException; }

    void onStart(@Observes @jakarta.annotation.Priority(100) StartupEvent event) throws IOException {
        try (var schema = getClass().getResourceAsStream("/schema.sql")) {
            if (schema == null) throw new IOException("Missing schema.sql");
            String sql = new String(schema.readAllBytes(), StandardCharsets.UTF_8);
            transaction(connection -> {
                update(connection, "SELECT pg_advisory_xact_lock(8022026)");
                try (var statement = connection.createStatement()) {
                    for (String command : sql.split(";")) {
                        if (!command.isBlank()) statement.execute(command);
                    }
                }
                return null;
            });
        }
    }

    <T> T transaction(Transaction<T> work) {
        try (Connection connection = source.getConnection()) {
            connection.setAutoCommit(false);
            try {
                T output = work.run(connection);
                connection.commit();
                return output;
            } catch (SQLException | RuntimeException error) {
                try { connection.rollback(); } catch (SQLException rollback) { error.addSuppressed(rollback); }
                throw error;
            }
        } catch (SQLException error) {
            if ("23505".equals(error.getSQLState())) throw problem(409, "Der Eintrag existiert bereits.");
            throw new IllegalStateException("PostgreSQL operation failed", error);
        }
    }

    static int update(Connection connection, String sql, Object... args) throws SQLException {
        try (var statement = bind(connection, sql, args)) {
            boolean resultSet = statement.execute();
            return resultSet ? 0 : statement.getUpdateCount();
        }
    }

    static <T> List<T> list(Connection connection, String sql, Row<T> mapper, Object... args) throws SQLException {
        try (var statement = bind(connection, sql, args); var result = statement.executeQuery()) {
            List<T> rows = new ArrayList<>();
            while (result.next()) rows.add(mapper.read(result));
            return rows;
        }
    }

    static <T> T one(Connection connection, String sql, Row<T> mapper, Object... args) throws SQLException {
        return list(connection, sql, mapper, args).stream().findFirst().orElse(null);
    }

    private static PreparedStatement bind(Connection connection, String sql, Object... args) throws SQLException {
        var statement = connection.prepareStatement(sql);
        try {
            for (int i = 0; i < args.length; i++) {
                Object value = args[i];
                if (value instanceof String[] array) statement.setArray(i + 1, connection.createArrayOf("text", array));
                else statement.setObject(i + 1, value);
            }
            return statement;
        } catch (SQLException | RuntimeException error) {
            statement.close();
            throw error;
        }
    }

    static UUID id(ResultSet row, String column) throws SQLException {
        return row.getObject(column, UUID.class);
    }

    static WebApplicationException problem(int status, String message) {
        return new WebApplicationException(Response.status(status)
            .type("application/json").entity(new ErrorBody(message)).build());
    }

    record ErrorBody(String error) {}
}
