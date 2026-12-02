package de.mitspur;

import io.vertx.core.http.HttpServerRequest;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import static de.mitspur.Domain.require;
import static de.mitspur.Models.*;

@Path("/api")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class Api {
    @Inject Auth auth;
    @Inject Database db;
    @Inject Trips trips;
    @Inject Sepa sepa;
    @Context HttpServerRequest request;
    @CookieParam("mitspur_session") String session;

    @GET @Path("/health")
    public Map<String, String> health() {
        db.transaction(connection -> Database.one(connection, "SELECT 1", row -> row.getInt(1)));
        return Map.of("status", "ok", "paymentMode", "mock");
    }

    @GET @Path("/auth/session")
    public Session session() { return auth.session(session); }

    @POST @Path("/auth/register")
    public Response register(Credentials credentials) {
        auth.limit(request.remoteAddress().host());
        return authenticated(auth.register(credentials));
    }

    @POST @Path("/auth/login")
    public Response login(Credentials credentials) {
        auth.limit(request.remoteAddress().host());
        return authenticated(auth.login(credentials, session));
    }

    @POST @Path("/auth/demo")
    public Response demo(DemoLogin input) { return authenticated(auth.demo(input, session)); }

    @POST @Path("/auth/logout")
    public Response logout() {
        auth.logout(session);
        return Response.noContent().header("Set-Cookie", auth.cookie("", 0)).build();
    }

    @PATCH @Path("/auth/profile")
    public OwnProfile profile(ProfileEdit input) { return auth.edit(account(), input); }

    @GET @Path("/rides")
    public List<Ride> search(@QueryParam("origin") String origin, @QueryParam("destination") String destination,
                            @QueryParam("date") String date) {
        return trips.search(origin, destination, date);
    }

    @POST @Path("/rides")
    public Ride offer(Offer input) { return trips.offer(account(), input); }

    @GET @Path("/my/rides")
    public List<Ride> own() { return trips.own(account()); }

    @POST @Path("/rides/{id}/cancel")
    public Ride cancelRide(@PathParam("id") UUID id) { return trips.cancelRide(account(), id); }

    @GET @Path("/bookings")
    public List<Booking> bookings() { return trips.bookings(account()); }

    @POST @Path("/bookings")
    public Booking book(TripRequest input) { return trips.request(account(), input); }

    @GET @Path("/bookings/{id}")
    public Booking booking(@PathParam("id") UUID id) { return trips.booking(account(), id); }

    @POST @Path("/bookings/{id}/accept")
    public Booking accept(@PathParam("id") UUID id) { return trips.change(account(), id, "accept", null); }

    @POST @Path("/bookings/{id}/decline")
    public Booking decline(@PathParam("id") UUID id) { return trips.change(account(), id, "decline", null); }

    @POST @Path("/bookings/{id}/cancel")
    public Booking cancel(@PathParam("id") UUID id) { return trips.change(account(), id, "cancel", null); }

    @POST @Path("/bookings/{id}/checkout")
    public Booking checkout(@PathParam("id") UUID id, Checkout input) {
        require(input != null && input.mandateId() != null, 400, "Bestätige ein Testmandat.");
        return trips.change(account(), id, "checkout", input.mandateId());
    }

    @GET @Path("/bookings/{id}/chat")
    public List<Message> chat(@PathParam("id") UUID id) { return trips.chat(account(), id); }

    @POST @Path("/bookings/{id}/chat")
    public Message message(@PathParam("id") UUID id, ChatInput input) { return trips.message(account(), id, input); }

    @POST @Path("/payments/sepa/mandates")
    public Mandate mandate(Consent input) {
        UUID id = account();
        require(input != null && Boolean.TRUE.equals(input.consent()), 400, "Bestätige das simulierte Lastschriftmandat.");
        return db.transaction(connection -> sepa.authorize(connection, id));
    }

    @GET @Path("/bookings/{id}/payment")
    public Settlement payment(@PathParam("id") UUID id) {
        Booking booking = trips.booking(account(), id);
        return new Settlement(booking.payment(), booking.refund());
    }

    private UUID account() { return auth.requireAccount(session); }

    private Response authenticated(Auth.Login login) {
        return Response.ok(login.user()).header("Set-Cookie", auth.cookie(login.token(), 7 * 86400)).build();
    }
}
