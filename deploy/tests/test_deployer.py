import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

if os.name == 'nt':
    sys.modules.setdefault('fcntl', types.SimpleNamespace())
spec = importlib.util.spec_from_file_location('deployer', Path(__file__).resolve().parents[1] / 'deployer.py')
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)
REPO = 'ghcr.io/errorshurt/mitspur'
OLD = REPO + '@sha256:' + 'a' * 64
NEW = REPO + '@sha256:' + 'b' * 64
HASH = 'c' * 64


def manifest():
    return {'Descriptor': {'digest': 'sha256:' + 'b' * 64, 'platform': {'os': 'linux', 'architecture': 'amd64'}},
            'SchemaV2Manifest': {'layers': [{'size': 100}]}}


class SafetyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.root_patch = patch.object(d, 'ROOT', self.root)
        self.root_patch.start()
        self.cfg = {'image': REPO, 'candidate': 'candidate', 'approved_schema': HASH,
                    'maximum_image_mib': 600}
        self.state = {'active': OLD, 'managed': [OLD]}

    def tearDown(self):
        self.root_patch.stop()
        self.temp.cleanup()

    def test_digest_repository_boundary(self):
        for ref in ['evil@sha256:' + 'a' * 64, REPO + ':latest', REPO + '@sha256:abc']:
            with self.assertRaises(ValueError):
                d.validate_ref(ref, REPO)
        self.assertEqual(d.validate_ref(OLD, REPO), OLD)

    def test_manifest_platform_and_size(self):
        self.assertEqual(d.resolve_manifest(manifest(), REPO), NEW)
        bad = manifest()
        bad['Descriptor']['platform']['architecture'] = 'arm64'
        with self.assertRaises(ValueError):
            d.resolve_manifest(bad, REPO)
        bad = manifest()
        bad['SchemaV2Manifest']['layers'][0]['size'] = 301 * d.MIB
        with self.assertRaises(ValueError):
            d.resolve_manifest(bad, REPO)
        with self.assertRaises(ValueError):
            d.resolve_manifest([manifest()], REPO)

    def test_atomic_state(self):
        d.atomic(self.root / 'state.json', self.state)
        self.assertEqual(d.read(self.root / 'state.json'), self.state)
        self.assertFalse((self.root / 'state.json.tmp').exists())

    def test_paused_never_calls_docker(self):
        (self.root / 'paused').touch()
        with patch.object(d, 'run') as command:
            d.deploy(self.cfg, self.state)
            command.assert_not_called()

    def test_interrupted_deployment_requires_recovery(self):
        d.atomic(self.root / 'pending.json', {'old': OLD, 'new': NEW})
        with patch.object(d, 'run') as command, self.assertRaises(RuntimeError):
            d.deploy(self.cfg, self.state)
        command.assert_not_called()

    def test_unchanged_never_pulls(self):
        with patch.object(d, 'run', return_value=json.dumps(manifest())) as command:
            d.deploy(self.cfg, {'active': NEW})
        self.assertEqual(command.call_count, 1)

    def test_resource_failure_prevents_pull(self):
        with patch.object(d, 'run', return_value=json.dumps(manifest())) as command, \
             patch.object(d, 'resources', side_effect=RuntimeError('disk')), self.assertRaises(RuntimeError):
            d.deploy(self.cfg, self.state)
        self.assertEqual(command.call_count, 1)

    def test_schema_change_never_stops_application(self):
        configuration = json.dumps({'services': {'db': {'image': 'docker.io/library/postgres@sha256:' + 'd' * 64}}})
        with patch.object(d, 'run', return_value=json.dumps(manifest())), \
             patch.object(d, 'resources'), patch.object(d, 'compose', return_value=configuration) as compose, \
             patch.object(d, 'metadata', return_value=({'Size': 100}, {d.SCHEMA: 'different'})), \
             self.assertRaises(RuntimeError):
            d.deploy(self.cfg, self.state)
        self.assertFalse(any('stop' in call.args for call in compose.call_args_list))

    def test_failed_health_restores_old_and_pauses(self):
        configuration = json.dumps({'services': {'db': {'image': 'docker.io/library/postgres@sha256:' + 'd' * 64}}})
        with patch.object(d, 'run', return_value=json.dumps(manifest())), \
             patch.object(d, 'resources'), patch.object(d, 'compose', return_value=configuration), \
             patch.object(d, 'metadata', return_value=({'Size': 100}, {d.SCHEMA: HASH})), \
             patch.object(d, 'backup'), patch.object(d, 'healthy', side_effect=[RuntimeError('health'), None]) as health, \
             self.assertRaises(RuntimeError):
            d.deploy(self.cfg, self.state)
        self.assertEqual([call.args[0] for call in health.call_args_list], [NEW, OLD])
        self.assertTrue((self.root / 'paused').exists())
        self.assertFalse((self.root / 'pending.json').exists())
        self.assertEqual(d.read(self.root / 'state.json')['active'], OLD)

    def test_rollback_rejects_migration(self):
        with patch.object(d, 'metadata', return_value=({}, {d.SCHEMA: 'different'})), \
             patch.object(d, 'compose') as compose, self.assertRaises(RuntimeError):
            d.rollback({'active': NEW, 'previous': OLD}, self.cfg)
        compose.assert_not_called()

    def test_rollback_leaves_scheduler_paused(self):
        with patch.object(d, 'metadata', return_value=({}, {d.SCHEMA: HASH})), \
             patch.object(d, 'compose'), patch.object(d, 'healthy'):
            d.rollback({'active': NEW, 'previous': OLD}, self.cfg)
        self.assertTrue((self.root / 'paused').exists())
        self.assertEqual(d.read(self.root / 'state.json')['active'], OLD)

    def test_cleanup_keeps_active_and_previous(self):
        unused = REPO + '@sha256:' + 'e' * 64
        state = {'active': NEW, 'previous': OLD, 'managed': [OLD, NEW, unused]}
        with patch.object(d, 'run') as command:
            d.cleanup(state, self.cfg)
        command.assert_called_once_with('docker', 'image', 'rm', unused)
        self.assertEqual(state['managed'], [OLD, NEW])


if __name__ == '__main__':
    unittest.main()
