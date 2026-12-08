import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
from unittest.mock import patch
import zipfile

spec = importlib.util.spec_from_file_location('stream', 'scripts/server-image-stream.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
data = b'synthetic image bytes' * 20000
manifest = {'archiveBytes': len(data), 'archiveSha256': hashlib.sha256(data).hexdigest()}

class Response(io.BytesIO):
    status = 206
    def __init__(self, data, start, total, status=206):
        super().__init__(data)
        self.status = status
        self.headers = {'Content-Length': str(len(data)), 'Content-Range': f'bytes {start}-{start+len(data)-1}/{total}'}

class Opener:
    def __init__(self, data, status=206):
        self.data, self.status = data, status
    def open(self, request, timeout):
        start, end = map(int, request.headers['Range'][6:].split('-'))
        return Response(self.data[start:end+1], start, len(self.data), self.status)

def rejected(action):
    try:
        action()
    except (ValueError, zipfile.BadZipFile):
        return
    raise AssertionError('Invalid transfer accepted')

for method in (0, 8):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', compression=method) as archive:
        archive.writestr('image.json', json.dumps(manifest))
        archive.writestr('image.tar.gz', data)
    zipped = buffer.getvalue()
    remote = module.RemoteZip('https://example.blob.core.windows.net/a?signature=private', len(zipped), Opener(zipped))
    entry, start = module.inspect_archive(remote, manifest)
    output = io.BytesIO()
    with remote.range(start, entry.compress_size) as response:
        assert module.stream_image(response, entry, manifest, output) == len(data)
    assert output.getvalue() == data
    assert remote.metadata_bytes < 1024 * 1024
    payload = zipped[start:start+entry.compress_size]
    rejected(lambda: module.stream_image(io.BytesIO(payload[:-1]), entry, manifest, io.BytesIO()))
    rejected(lambda: module.stream_image(io.BytesIO(payload), entry, {**manifest, 'archiveSha256': '0'*64}, io.BytesIO()))
    rejected(lambda: module.stream_image(io.BytesIO(payload), entry, {**manifest, 'archiveBytes': 1}, io.BytesIO()))
    bad = module.RemoteZip(remote.url, len(zipped), Opener(zipped, 200))
    rejected(lambda: module.inspect_archive(bad, manifest))
for url in ('http://example.blob.core.windows.net/a', 'https://evil.example/a', 'https://a.blob.core.windows.net@evil.example/a', 'https://a.blob.core.windows.net:8443/a'):
    rejected(lambda: module.validate_url(url))
# The target supports Python 3.6. Its pipe capture and unlink calls must
# also work on a newer CI runner without relying on later-only options.
real_run = subprocess.run
real_unlink = Path.unlink


def run36(*args, **kwargs):
    assert 'capture_output' not in kwargs
    return real_run(*args, **kwargs)


def unlink36(path):
    return real_unlink(path)


with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    expired = root / 'expired.pem'
    expired.touch()
    os.utime(str(expired), (1, 1))
    key = root / 'recipient.pem'
    certificate = root / 'public.crt'
    payload = {'url': 'synthetic ticket'}
    with patch.object(subprocess, 'run', run36), patch.object(Path, 'unlink', unlink36):
        with certificate.open('w') as out, contextlib.redirect_stdout(out):
            module.create_recipient(key)
        assert not expired.exists() and key.is_file()
        envelope = subprocess.check_output(['openssl', 'cms', '-encrypt', '-binary', '-outform', 'PEM',
                                            '-aes256', '-recip', str(certificate),
                                            '-keyopt', 'rsa_padding_mode:oaep', '-keyopt', 'rsa_oaep_md:sha256'],
                                           input=json.dumps(payload).encode())
        assert module.open_ticket(key, envelope) == payload and not key.exists()
        # Never mask the key-generation error during cleanup.
        with patch.object(subprocess, 'run', side_effect=subprocess.CalledProcessError(1, 'openssl')):
            try:
                module.create_recipient(key)
            except subprocess.CalledProcessError:
                pass
            else:
                raise AssertionError('Failed recipient generation accepted')
            assert not key.exists()

print('SERVER_STREAM_TESTS_OK')
