#!/bin/sh
# Run only after reviewing this directory. No downloads, builds or service activation.
set -eu
[ "$(id -u)" = 0 ] || { echo "Run with sudo in an interactive SSH session" >&2; exit 1; }
cd "$(dirname "$0")"
id mitspur-deploy >/dev/null 2>&1 || useradd --system --home-dir /var/lib/mitspur-deploy --create-home --shell /usr/sbin/nologin mitspur-deploy
usermod -aG docker mitspur-deploy
install -d -m 0750 -o root -g mitspur-deploy /etc/mitspur
install -d -m 0700 -o mitspur-deploy -g mitspur-deploy /opt/docker/mitspur /var/lib/mitspur-deploy
install -d -m 0755 /usr/local/lib/mitspur
# Configuration updates require an explicit local review; never overwrite existing config.
[ -e /etc/mitspur/compose.yaml ] || install -m 0640 -g mitspur-deploy compose.yaml /etc/mitspur/compose.yaml
[ -e /etc/mitspur/server.env ] || install -m 0640 -g mitspur-deploy server.env.example /etc/mitspur/server.env
[ -e /etc/mitspur/config.json ] || install -m 0640 -g mitspur-deploy config.example.json /etc/mitspur/config.json
# Stop scheduler before replacing executable control code; leave paused for review.
systemctl stop mitspur-deploy.timer 2>/dev/null || true
if systemctl is-active --quiet mitspur-deploy.service; then echo 'Deployment active; retry after completion' >&2; exit 1; fi
stamp=$(date -u +%Y%m%dT%H%M%SZ)
[ ! -f /usr/local/lib/mitspur/deployer.py ] || cp -p /usr/local/lib/mitspur/deployer.py "/usr/local/lib/mitspur/deployer.py.$stamp.bak"
for target in /usr/local/bin/appctl /etc/systemd/system/mitspur-deploy.service /etc/systemd/system/mitspur-deploy.timer; do
    [ ! -f "$target" ] || cp -p "$target" "$target.$stamp.bak"
done
install -m 0755 deployer.py /usr/local/lib/mitspur/deployer.py
install -m 0755 appctl /usr/local/bin/appctl
install -m 0644 mitspur-deploy.service mitspur-deploy.timer /etc/systemd/system/
touch /opt/docker/mitspur/paused
chown mitspur-deploy:mitspur-deploy /opt/docker/mitspur/paused
systemctl daemon-reload
echo 'Installed but paused. Review config, registry credentials and resource budget before activation.'
