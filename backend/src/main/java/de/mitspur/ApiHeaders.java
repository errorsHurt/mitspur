package de.mitspur;

import jakarta.inject.Inject;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import java.util.Set;

@Provider
public class ApiHeaders implements ContainerRequestFilter, ContainerResponseFilter {
    private static final Set<String> SAFE = Set.of("GET", "HEAD", "OPTIONS");
    @Inject @ConfigProperty(name = "mitspur.origin") String expectedOrigin;

    @Override public void filter(ContainerRequestContext context) {
        String origin = context.getHeaderString("Origin");
        if (!SAFE.contains(context.getMethod()) && origin != null && !origin.equals(expectedOrigin)) {
            context.abortWith(Response.status(403).type("application/json")
                .entity(new Database.ErrorBody("Die Herkunft der Anfrage ist ungültig.")).build());
        }
    }

    @Override public void filter(ContainerRequestContext request, ContainerResponseContext response) {
        response.getHeaders().putSingle("Cache-Control", "no-store");
        response.getHeaders().putSingle("X-Content-Type-Options", "nosniff");
    }
}
