#!/usr/bin/env bash
# Builds the downloadable bundle: dist/tradeguard-skill-<version>.zip + SHA256SUMS.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(tr -d '[:space:]' < VERSION)
DIST=dist
NAME="tradeguard-skill-${VERSION}"

mkdir -p "$DIST"
rm -f "$DIST/$NAME.zip" "$DIST/SHA256SUMS"

python3 - "$VERSION" "$DIST" "$NAME" <<'PY'
import hashlib
import pathlib
import sys
import zipfile

version, dist, name = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3]
root = pathlib.Path('.')
skip_dirs = {'.git', '.github', 'dist', 'node_modules', '__pycache__', '.pytest_cache', 'tests'}
archive = dist / f'{name}.zip'

files = sorted(
    path for path in root.rglob('*')
    if path.is_file()
    and not any(part in skip_dirs for part in path.parts)
    and path.name != '.DS_Store'
)

with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as bundle:
    for path in files:
        bundle.write(path, pathlib.Path(name) / path)

digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(dist / 'SHA256SUMS').write_text(f'{digest}  {archive.name}\n')
print(f'built {archive} ({archive.stat().st_size} bytes)')
print(f'sha256 {digest}')
PY

ls -lh "$DIST"
