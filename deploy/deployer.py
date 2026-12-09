#!/usr/bin/env python3
"""Locally installed control plane. Never executes repository-supplied deployment code."""
import contextlib
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from urllib.request import urlopen

ROOT = Path('/opt/docker/mitspur')
CONFIG = Path('/etc/mitspur')
DIGEST = re.compile(r'^sha256:[0-9a-f]{64}$')
SCHEMA = 'de.mitspur.schema'
MIB = 1024 * 1024


def run(*args, capture=True, **kwargs):
    return subprocess.run(args, check=True, text=True, capture_output=capture, **kwargs).stdout


def read(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default


def atomic(path, value):
    temp = path.with_suffix(path.suffix + '.tmp')
    with temp.open('w') as stream:
        json.dump(value, stream, indent=2)
        stream.flush()
        os.fsync(stream.fileno())
    temp.replace(path)
    fd = os.open(path.parent, os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def validate_ref(ref, repository):
    prefix = repository + '@'
    if not ref.startswith(prefix) or not DIGEST.fullmatch(ref[len(prefix):]):
        raise ValueError('Image must use the approved repository and immutable SHA256 digest')
    return ref


def resolve_manifest(manifest, repository):
    if not isinstance(manifest, dict):
        raise ValueError('Only a single linux/amd64 image manifest is accepted')
    descriptor = manifest.get('Descriptor', {})
    platform = descriptor.get('platform', {})
    if platform.get('architecture') != 'amd64' or platform.get('os') != 'linux':
        raise ValueError('Expected linux/amd64 candidate')
    ref = validate_ref(repository + '@' + descriptor.get('digest', ''), repository)
    layers = manifest.get('SchemaV2Manifest', {}).get('layers') or manifest.get('OCIManifest', {}).get('layers')
    if not layers or sum(layer['size'] for layer in layers) > 300 * MIB:
        raise ValueError('Missing layer sizes or candidate exceeds 300 MiB compressed pull budget')
    return ref


def compose(ref, *args, **kwargs):
    env = {**os.environ, 'APP_IMAGE': ref}
    return run('docker', 'compose', '--project-name', 'mitspur', '--env-file',
               str(CONFIG / 'server.env'), '-f', str(CONFIG / 'compose.yaml'),
               *args, env=env, **kwargs)


def metadata(ref):
    info = json.loads(run('docker', 'image', 'inspect', ref))[0]
    return info, info.get('Config', {}).get('Labels', {}) or {}


def resources(cfg, include_pull=True):
    required = cfg['minimum_disk_mib'] + cfg['backup_budget_mib']
    if include_pull:
        required += cfg['pull_budget_mib']
    free = shutil.disk_usage(ROOT).free // MIB
    docker_root = run('docker', 'info', '--format', '{{.DockerRootDir}}').strip()
    docker_free = shutil.disk_usage(docker_root).free // MIB
    # Separate filesystems must each conservatively accommodate the full budget.
    if min(free, docker_free) < required:
        raise RuntimeError(f'Disk reserve failed: available {min(free, docker_free)} MiB, required {required} MiB')
    memory = dict(line.split(':', 1) for line in Path('/proc/meminfo').read_text().splitlines())
    available = int(memory['MemAvailable'].split()[0]) // 1024
    # On updates existing containers already consume their budget. Account for it once.
    if read(ROOT / 'state.json', {}).get('active'):
        required_ram = 256
    else:
        required_ram = cfg['minimum_available_ram_mib']
    if available < required_ram:
        raise RuntimeError(f'RAM reserve failed: available {available} MiB, required {required_ram} MiB')


def healthy(ref, cfg):
    compose(ref, 'up', '-d', '--no-build', '--wait', '--wait-timeout', '150')
    with urlopen(cfg['health_url'], timeout=10) as response:
        if response.status != 200 or json.load(response).get('status') != 'ok':
            raise RuntimeError('HTTP/database smoke failed')
    actual = compose(ref, 'ps', '-q', 'app').strip()
    expected_id = metadata(ref)[0]['Id']
    if run('docker', 'inspect', '--format', '{{.Image}}', actual).strip() != expected_id:
        raise RuntimeError('Running image does not match requested digest')


def backup(ref, cfg):
    size = int(compose(ref, 'exec', '-T', 'db', 'psql', '-U', 'mitspur', '-d', 'mitspur',
                       '-Atc', "SELECT pg_database_size('mitspur')").strip())
    if size > cfg['backup_budget_mib'] * MIB:
        raise RuntimeError('Database exceeds reviewed backup budget; deployment stopped')
    dest = ROOT / ('backup-' + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime()) + '.dump')
    env = {**os.environ, 'APP_IMAGE': ref}
    with dest.open('wb') as stream:
        subprocess.run(['docker', 'compose', '--project-name', 'mitspur', '--env-file',
                        str(CONFIG / 'server.env'), '-f', str(CONFIG / 'compose.yaml'),
                        'exec', '-T', 'db', 'pg_dump', '-U', 'mitspur', '-d', 'mitspur', '-Fc'],
                       stdout=stream, stderr=subprocess.PIPE, env=env, check=True)
    if not dest.stat().st_size:
        raise RuntimeError('Empty backup')
    print('Consistent backup:', dest.name, flush=True)


def cleanup(state, cfg):
    keep = {state.get('active'), state.get('previous')}
    managed = state.get('managed', [])
    retained = []
    for ref in managed:
        validate_ref(ref, cfg['image'])
        if ref not in keep:
            try:
                run('docker', 'image', 'rm', ref)  # No --force, no global prune.
            except subprocess.CalledProcessError:
                retained.append(ref)
        else:
            retained.append(ref)
    state['managed'] = retained
    atomic(ROOT / 'state.json', state)
    for path in sorted(ROOT.glob('backup-*.dump'))[:-2]:
        path.unlink()


def rollback(state, cfg):
    pending = read(ROOT / 'pending.json', {})
    target = pending.get('old') or state.get('previous')
    current = pending.get('new') or state.get('active')
    if not target or not current:
        raise RuntimeError('No rollback pair; manual recovery required')
    for ref in (target, current):
        validate_ref(ref, cfg['image'])
        if metadata(ref)[1].get(SCHEMA) != cfg['approved_schema']:
            raise RuntimeError('Rollback across different schema fingerprints is forbidden')
    compose(current, 'stop', 'app')
    healthy(target, cfg)
    atomic(ROOT / 'state.json', {'active': target, 'previous': current,
                                'managed': list(set(state.get('managed', []) + [target, current])),
                                'updated': time.time()})
    (ROOT / 'pending.json').unlink(missing_ok=True)
    (ROOT / 'paused').touch()
    print('Rollback healthy; automatic deployment remains paused', flush=True)


def deploy(cfg, state):
    if (ROOT / 'paused').exists():
        print('Paused; no deployment')
        return
    if (ROOT / 'pending.json').exists():
        raise RuntimeError('Interrupted deployment: inspect pending.json and use appctl rollback or manual recovery')
    manifest = json.loads(run('docker', 'manifest', 'inspect', '--verbose', cfg['image'] + ':' + cfg['candidate']))
    candidate = resolve_manifest(manifest, cfg['image'])
    old = state.get('active')
    if candidate == old:
        print('Unchanged:', candidate)
        return
    resources(cfg)
    # Compose supplies the reviewed DB digest, never the release image.
    configuration = json.loads(compose(candidate, 'config', '--format', 'json'))
    database = configuration['services']['db']['image']
    validate_ref(database, 'docker.io/library/postgres')
    run('docker', 'pull', database)
    run('docker', 'pull', candidate)
    state['managed'] = list(dict.fromkeys(state.get('managed', []) + [candidate]))
    atomic(ROOT / 'state.json', state)
    info, labels = metadata(candidate)
    if info['Size'] > cfg['maximum_image_mib'] * MIB:
        raise RuntimeError('Unpacked application exceeds reviewed image budget')
    if labels.get(SCHEMA) != cfg['approved_schema']:
        raise RuntimeError('Schema fingerprint requires local review before deployment')
    if old and metadata(old)[1].get(SCHEMA) != labels.get(SCHEMA):
        raise RuntimeError('Schema-changing release requires a manual migration/restore window')
    resources(cfg, include_pull=False)
    compose(candidate, 'config', '--quiet')
    atomic(ROOT / 'pending.json', {'old': old, 'new': candidate})
    try:
        if old:
            compose(old, 'stop', 'app')
            backup(old, cfg)
        healthy(candidate, cfg)
    except Exception:
        (ROOT / 'paused').touch()
        if old:
            # Equal, locally approved fingerprints were checked before the first mutation.
            healthy(old, cfg)
            (ROOT / 'pending.json').unlink(missing_ok=True)
            print('Deployment failed; previous version restored; scheduler paused', flush=True)
        else:
            compose(candidate, 'stop', 'app')
            print('Initial deployment failed; paused for manual inspection', flush=True)
        raise
    state = {'active': candidate, 'previous': old, 'updated': time.time(),
             'managed': list(dict.fromkeys(state.get('managed', []) + [candidate]))}
    atomic(ROOT / 'state.json', state)
    (ROOT / 'pending.json').unlink()
    print('Deployment healthy:', candidate, flush=True)
    cleanup(state, cfg)


def main():
    os.umask(0o077)
    action = sys.argv[1] if len(sys.argv) == 2 else 'status'
    if action not in {'deploy', 'status', 'version', 'logs', 'pause', 'resume', 'rollback', 'cleanup'}:
        raise ValueError('Use deploy|status|version|logs|pause|resume|rollback|cleanup')
    cfg = read(CONFIG / 'config.json')
    if not cfg or not re.fullmatch(r'[0-9a-f]{64}', cfg['approved_schema']):
        raise ValueError('Local configuration is incomplete; review schema fingerprint')
    with (ROOT / 'deploy.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if action != 'deploy':
                raise RuntimeError('Another operation holds the lock; requested action was not applied')
            print('Another appctl operation holds the lock')
            return
        state = read(ROOT / 'state.json', {})
        if action in ('status', 'version'):
            print(json.dumps({**state, 'paused': (ROOT / 'paused').exists(),
                              'pending': read(ROOT / 'pending.json')}, indent=2))
        elif action == 'logs':
            run('journalctl', '-u', 'mitspur-deploy.service', '-n', '100', '--no-pager', capture=False)
        elif action == 'pause':
            (ROOT / 'paused').touch()
        elif action == 'resume':
            if (ROOT / 'pending.json').exists():
                raise RuntimeError('Resolve interrupted deployment before resuming')
            (ROOT / 'paused').unlink(missing_ok=True)
        elif action == 'rollback':
            rollback(state, cfg)
        elif action == 'cleanup':
            if (ROOT / 'pending.json').exists():
                raise RuntimeError('No cleanup during interrupted deployment')
            cleanup(state, cfg)
        else:
            deploy(cfg, state)


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        # Do not echo commands, config, environment or registry credentials.
        print(f'External command failed (exit {error.returncode}); deployment stopped', file=sys.stderr)
        sys.exit(1)
    except Exception as error:
        print(f'Deployment stopped: {error}', file=sys.stderr)
        sys.exit(1)
