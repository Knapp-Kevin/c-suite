"""Offline Git verification of C-Suite skill sources, independent of the runtime loader."""
import json
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
OFFICERS = set('alex marcus priya elena nadia adrian morgan daniel samira'.split())


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def load(path):
    def unique(items):
        obj = dict(items)
        require(len(obj) == len(items), f'Duplicate field in {path}')
        return obj
    return json.loads(path.read_bytes(), object_pairs_hook=unique)


def git(directory, *args, data=b''):
    return run(['git', *args], cwd=directory, input=data, capture_output=True, check=True).stdout.decode().strip()


def tree_id(directory, entries):
    groups, lines = {}, []
    for path, blob in entries.items():
        name, slash, rest = path.partition('/')
        if slash:
            groups.setdefault(name, {})[rest] = blob
        else:
            lines.append(f'100644 blob {blob}\t{name}\0')
    for name, children in groups.items():
        lines.append(f'040000 tree {tree_id(directory, children)}\t{name}\0')
    return git(directory, 'mktree', '-z', '--missing', data=''.join(lines).encode())


def audit(root, directory):
    packages = load(root / 'skills/registry.json')['packages']
    pins, files, adaptations = {}, 0, []
    base = root / 'skills/packages'
    require(not base.is_symlink(), 'Linked package directory')
    for p in packages:
        key = p['id']
        folder = base / key / p['version']
        require(key not in pins and folder.relative_to(base).parts == (key, p['version'])
                and '..' not in folder.parts and folder.relative_to(root).as_posix() == p['path'], key)
        require(not folder.parent.is_symlink() and not folder.is_symlink(), key)
        require(p['executable'] is False and p['sourceRef'].strip() and p['license'] == 'MIT', key)
        blobs = {}
        for f in folder.rglob('*'):
            require(not f.is_symlink(), f'Unexpected link {f}')
            if f.is_dir():
                continue
            require(f.is_file(), f'Unexpected file type {f}')
            blobs[f.relative_to(folder).as_posix()] = git(directory, 'hash-object', '--stdin', data=f.read_bytes())
        expected = {item['path']: item['gitBlobSha1'] for item in p['files']}
        require(len(expected) == len(p['files']) and blobs == expected, f'File inventory mismatch {key}')
        require('SKILL.md' in p['entrypoints'] and set(p['entrypoints']) <= blobs.keys(), key)
        require(tree_id(directory, blobs) == p['sourceTree'], f'Git tree mismatch {key}')
        license_text = (folder / 'LICENSE').read_text(encoding='utf-8')
        require(all(x in license_text for x in ('MIT License', 'Copyright', 'Permission is hereby granted')), key)
        if p['sourceRepository'] != 'Knapp-Kevin/skillz':
            provenance = load(folder / 'PROVENANCE.json')
            original = {k[9:]: v for k, v in blobs.items() if k.startswith('upstream/')}
            require(provenance['sourceRepository'] == p['sourceRepository'] and
                    provenance['revision'] == p['sourceRevision'] and
                    provenance['localVersion'] == p['version'] and
                    provenance['sourceTree'] == p['upstreamTree'] == tree_id(directory, original) and
                    provenance['originalSkillBlob'] == original['SKILL.md'] != blobs['SKILL.md'] and
                    provenance['licenseBlob'] == blobs['LICENSE'] and
                    provenance['license'] == p['license'] and provenance['author'].strip() and
                    provenance['adaptation'].strip(), f'Adaptation mismatch {key}')
            adaptations.append(key)
        files += len(blobs)
        pins[key] = (p['version'], p['sourceTree'])
    require({f.relative_to(root).as_posix() for f in base.glob('*/*')} ==
            {p['path'] for p in packages}, 'Unregistered package')
    bindings = set()
    for name in ('stacks', 'crossover'):
        agents = load(root / f'agents/{name}.json')['agents']
        require(set(agents) == OFFICERS, name)
        for officer, methods in agents.items():
            for item in methods:
                pair = officer, item['id']
                require(pair not in bindings and pins.get(item['id']) == (item['version'], item['sourceTree']), pair)
                require(name == 'stacks' or item['reason'].strip(), pair)
                bindings.add(pair)
    require({key for _, key in bindings} == set(pins), 'Unassigned skill')
    return dict(packages=len(pins), files=files, bindings=len(bindings), adaptations=adaptations,
                scope='local Git identity and metadata only', promotion='NOT_AUTHORIZED')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        git(tmp, 'init', '--quiet', '--object-format=sha1')
        print(json.dumps(audit(ROOT, tmp), indent=2))
