"""Fingerprint schema and startup migration runner; changes require local approval."""
from hashlib import sha256
from pathlib import Path
root = Path(__file__).resolve().parents[1]
h = sha256()
for name in ("backend/src/main/resources/schema.sql", "backend/src/main/java/de/mitspur/Database.java"):
    h.update(name.encode() + b"\0")
    h.update((root / name).read_bytes().replace(b"\r\n", b"\n"))
print(h.hexdigest())
