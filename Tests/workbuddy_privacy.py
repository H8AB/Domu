"""Exercise the submitted ZIP in an isolated task, without a profile, network or installed client."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
(root / 'work').mkdir(exist_ok=True)
marker = 'SyntheticPrivateMarker'
node = shutil.which('node')
assert node
prefix = 'skills/domu-mindmap/'
scripts = {'domu.cjs', 'model.js', 'locale.js', 'delivery.cjs', 'layout.js', 'print.cjs', 'exchange.cjs', 'viewer.cjs', 'operations.js'}
expected = {'.codebuddy-plugin/plugin.json', 'README.md', 'avatars/domu.png',
            'agents/domu-planner.md', prefix + 'SKILL.md'} | {prefix + 'scripts/' + s for s in scripts}
with tempfile.TemporaryDirectory(dir=root / 'work') as tmp:
    base = Path(tmp)
    task = base / 'synthetic-project'
    task.mkdir()
    with zipfile.ZipFile(sys.argv[1]) as archive:
        assert archive.testzip() is None and not archive.comment
        assert len(archive.namelist()) == len(expected) and set(archive.namelist()) == expected
        metadata = json.loads(archive.read('.codebuddy-plugin/plugin.json'))
        assert metadata['author'] == {'name':'Domu'} and 'homepage' not in metadata
        for info in archive.infolist():
            assert not info.extra and not info.comment and info.date_time == (1980,1,1,0,0,0)
            if info.filename.endswith('.png'):
                continue
            content = archive.read(info).decode('utf-8').lower()
            assert all(token not in content for token in ('users.noreply.', 'github.com/', '/users/', '/home/', 'file://'))
        archive.extractall(base / 'package')
    print('PASS expected members, no personal profile, no bundled logs')
    cli = base / 'package' / prefix / 'scripts/domu.cjs'
    (task / 'bad.json').write_text(marker,encoding='utf-8')
    with zipfile.ZipFile(task / 'bad.xmind','w') as z:
        z.writestr('content.json',marker)
    long_name = marker + 'x' * 270 + '.branchmap'
    cases = {
        'long-input': dict(action='read',source=long_name),
        'long-output': dict(action='create',outline='# Garden',output=long_name),
        'malformed-json': dict(action='read',source='bad.json'),
        'malformed-xmind': dict(action='read',source='bad.xmind'),
        'type-error': dict(action='create',outline={marker:1},output='a.branchmap'),
        'missing-file': dict(action='read',source=marker+'.json'),
        'invalid-topic': dict(action='read',outline='# Garden',topicId=marker),
        'bad-path': dict(action='read',source='../'+marker+'.json'),
        'missing-input': dict(action='create'),
        'bad-request': None,
    }
    for name, request in cases.items():
        proc = subprocess.run([node,str(cli),'-'],input=json.dumps(request).encode(),
                              cwd=task,capture_output=True,timeout=15)
        obj = json.loads(proc.stdout)
        assert proc.returncode != 0 and not proc.stderr
        assert set(obj) == {'state','verified','live','error'}
        assert obj['state'] == 'error' and obj['verified'] is False and obj['live'] is False
        message = obj['error']
        assert message and not any(w in message for w in (marker, str(base), task.name, ' at ', 'node:'))
        if name.startswith('long-'):
            assert '文件名' in message or '路径' in message
        print('PASS',name)
    assert not list((task/'output').glob('*'))
