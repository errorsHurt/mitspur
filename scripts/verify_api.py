"""Check the first release flow against a fresh or reusable local demo stack."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from http.cookiejar import CookieJar
import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, Request
from uuid import uuid4
from datetime import date, timedelta
from time import sleep


class Client:
    def __init__(self, base):
        self.base = base.rstrip("/")
        self.opener = build_opener(HTTPCookieProcessor(CookieJar()))

    def call(self, path, body=None, method=None):
        data = None if body is None else json.dumps(body).encode()
        request = Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"})
        with self.opener.open(request, timeout=5) as response:
            if response.status == 204:
                return None
            if response.headers.get_content_type() in ("application/json", "application/manifest+json"):
                return json.load(response)
            return response.read().decode()

    def status(self, code, path, body=None):
        try:
            self.call(path, body)
        except HTTPError as error:
            assert error.code == code, (path, code, error.code, error.read())
        else:
            raise AssertionError((path, code, "unexpected success"))


def wait_ready(client):
    for _ in range(40):
        try:
            assert client.call("/api/health") == {"status": "ok", "paymentMode": "mock"}
            return
        except (URLError, ConnectionError, TimeoutError):
            sleep(1)
    raise RuntimeError("Die Mitspur-API ist nicht erreichbar.")


def register(client, name):
    email = "test-" + uuid4().hex + "@mitspur.test"
    password = "Test-" + uuid4().hex
    user = client.call("/api/auth/register", {"name": name, "email": email, "password": password})
    assert user["email"] == email
    client.call("/api/auth/logout", {})
    client.status(401, "/api/auth/login", {"email": email, "password": "wrong-password"})
    assert client.call("/api/auth/login", {"email": email, "password": password})["id"] == user["id"]
    return user


def run(base):
    driver, rider, friend, outsider = [Client(base) for _ in range(4)]
    wait_ready(driver)
    html = driver.call("/")
    assert "mitspur-app" in html
    manifest = driver.call("/manifest.webmanifest")
    assert manifest["display"] == "standalone"
    assert {"192x192", "512x512"} <= {icon["sizes"] for icon in manifest["icons"]}
    assert "assetGroups" in driver.call("/ngsw.json")
    driver.status(401, "/api/bookings")

    driver_user = register(driver, "Test Fahrerin")
    rider_user = register(rider, "Test Mitfahrer")
    friend.call("/api/auth/register", {"name": "Zweite Mitfahrt", "email": uuid4().hex + "@mitspur.test", "password": "test-password-123"})
    edited = rider.call("/api/auth/profile", {"name": "Test Profil", "bio": "Unterwegs", "photo": ""}, "PATCH")
    assert edited["id"] == rider_user["id"] and edited["bio"] == "Unterwegs"
    today = date.fromisoformat(driver.call("/api/auth/session")["today"])
    fixture = {
        "origin": "Köln " + uuid4().hex[:8], "destination": "Düsseldorf",
        "date": (today + timedelta(days=1)).isoformat(), "departureTime": "10:00", "arrivalTime": "11:30", "pickup": "Bahnhof", "dropoff": "",
        "description": "Platz für einen Koffer", "distanceKm": 100, "consumption": 6, "fuelPrice": 1.75,
        "seats": 1, "features": ["trunk_large", "non_smoking"],
    }

    ride = driver.call("/api/rides", fixture)
    assert ride["driver"]["id"] == driver_user["id"] and ride["seatCents"] == 525
    found = rider.call("/api/rides?" + urlencode({"origin": fixture["origin"].replace("ö", "o"), "destination": "DÜSSELDORF", "date": fixture["date"]}))
    assert [item["id"] for item in found] == [ride["id"]]
    request = {"rideId": ride["id"], "seats": 1, "luggage": {"carryOn": 1, "largeCase": 0, "backpack": 2}}
    driver.status(409, "/api/bookings", request)
    booking = rider.call("/api/bookings", request)
    other_booking = friend.call("/api/bookings", request)
    assert booking["status"] == "requested" and booking["luggage"]["backpack"] == 2

    path = "/api/bookings/" + booking["id"]
    other_path = "/api/bookings/" + other_booking["id"]
    outsider.status(401, path + "/chat")
    friend.status(403, path + "/chat")
    rider.status(403, path + "/accept", {})
    message = rider.call(path + "/chat", {"body": "Passt ein Handgepäckkoffer?"})
    assert driver.call(path + "/chat")[0]["id"] == message["id"]
    driver.call(path + "/chat", {"body": "Ja, das passt."})

    rider_mandate = rider.call("/api/payments/sepa/mandates", {"consent": True})["id"]
    rider.status(409, path + "/checkout", {"mandateId": rider_mandate})
    assert driver.call(path + "/accept", {})["status"] == "accepted"
    assert driver.call(other_path + "/accept", {})["status"] == "accepted"
    friend_mandate = friend.call("/api/payments/sepa/mandates", {"consent": True})["id"]
    rider.status(409, path + "/checkout", {"mandateId": friend_mandate})
    settled = rider.call(path + "/checkout", {"mandateId": rider_mandate})
    assert settled["status"] == "booked" and settled["payment"]["provider"] == "mock"
    assert settled["ride"]["availableSeats"] == 0 and settled["payment"]["amountCents"] == 525
    assert rider.call(path + "/checkout", {"mandateId": rider_mandate})["payment"]["id"] == settled["payment"]["id"]
    friend.status(409, other_path + "/checkout", {"mandateId": friend_mandate})
    cancelled = rider.call(path + "/cancel", {})
    assert cancelled["refund"]["amountCents"] == 263 and cancelled["ride"]["availableSeats"] == 1
    assert rider.call(path + "/cancel", {})["refund"]["id"] == cancelled["refund"]["id"]

    friend.call(other_path + "/checkout", {"mandateId": friend_mandate})
    driver.call("/api/rides/" + ride["id"] + "/cancel", {})
    assert friend.call(other_path + "/payment")["refund"]["amountCents"] == 525

    future = driver.call("/api/rides", {**fixture, "date": (today + timedelta(days=2)).isoformat()})
    early = rider.call("/api/bookings", {**request, "rideId": future["id"]})
    early_path = "/api/bookings/" + early["id"]
    driver.call(early_path + "/accept", {})
    rider.call(early_path + "/checkout", {"mandateId": rider_mandate})
    assert rider.call(early_path + "/cancel", {})["refund"]["amountCents"] == 525
    driver.call("/api/rides/" + future["id"] + "/cancel", {})
    shared = driver.call("/api/rides", {**fixture, "origin": "Rennen " + uuid4().hex[:8]})
    first = rider.call("/api/bookings", {**request, "rideId": shared["id"]})
    second = friend.call("/api/bookings", {**request, "rideId": shared["id"]})
    candidates = [(rider, first, rider_mandate), (friend, second, friend_mandate)]
    for _, candidate, _ in candidates:
        driver.call("/api/bookings/" + candidate["id"] + "/accept", {})

    def try_checkout(candidate):
        client, booking, mandate = candidate
        try:
            client.call("/api/bookings/" + booking["id"] + "/checkout", {"mandateId": mandate})
            return 200
        except HTTPError as error:
            return error.code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(try_checkout, candidates)) == [200, 409]
    driver.call("/api/rides/" + shared["id"] + "/cancel", {})
    print("Mitspur geprüft: PWA-Build, Konto, Suche, Chat, Buchung, Überbuchungsschutz und Storno.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:18080")
    run(parser.parse_args().base_url)
