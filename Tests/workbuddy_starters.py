"""Inspect the 1.1.1+ marketplace card and round-trip sample outlines through the packaged CLI.

This checks the package, not text generation or the behavior of a hosted client.
"""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

root = Path(__file__).resolve().parent.parent
(root / 'work').mkdir(exist_ok=True)
node = shutil.which('node')
assert node

with ZipFile(sys.argv[1]) as archive, tempfile.TemporaryDirectory(dir=root / 'work') as temp:
    manifest = json.loads(archive.read('.codebuddy-plugin/plugin.json'))
    agent = archive.read('agents/domu-planner.md').decode()
    skill = archive.read('skills/domu-mindmap/SKILL.md').decode()
    prompts = manifest['quickPrompts']
    assert manifest['defaultInitPrompt'] == prompts[0]
    assert len(prompts) == len(manifest['tags']) == 3
    assert 40 <= len(manifest['displayDescription']['zh']) <= 50
    assert manifest['description'] in agent and ('version: "' + manifest['version'] + '"') in skill
    print('PASS bilingual default, display limits and version consistency')
    for language in ('zh', 'en'):
        starters = [p[language].strip() for p in prompts]
        assert all(starters) and len(set(starters)) == 3
        assert len({t[language].strip() for t in manifest['tags'] if t[language].strip()}) == 3
        assert manifest['displayDescription'][language] in archive.read('README.md').decode()
        text = ' '.join(starters).casefold()
        assert not any(word in text for word in ('a1', 'b1', '验收', 'acceptance', '主题 id', 'topic id', '小林', 'rehearsal', 'mcp', 'revision'))
        print('PASS three distinct, jargon-free starters', language)

    base = Path(temp)
    tools = base / 'scripts'
    tools.mkdir()
    for name in ('domu.cjs', 'operations.js', 'model.js', 'locale.js', 'exchange.cjs'):
        (tools / name).write_bytes(archive.read('skills/domu-mindmap/scripts/' + name))

    def request(**body):
        result = subprocess.run([node, str(tools / 'domu.cjs'), '-'], cwd=base,
                                input=json.dumps(body, ensure_ascii=False).encode(),
                                capture_output=True, check=True, timeout=12)
        return json.loads(result.stdout)

    for topic, branch, leaf in [
        ('社区读书会', '活动创意', '带一本想交换的书'),
        ('植物笔记', '叶片', '观察叶脉'),
        ('办摄影展', '第一步', '确定展览主题'),
    ]:
        outline = f'# {topic}\n- {branch}\n  - {leaf}'
        created = request(action='create', outline=outline, output=topic + '.branchmap')
        assert created['verified'] and created['state'] == 'created_copy'
        result = request(action='read', source=created['output'])
        tree = result['tree']
        assert tree['title'] == topic and tree['children'][0]['title'] == branch
        assert tree['children'][0]['children'][0]['title'] == leaf
        print('PASS editable outline round trip', topic)
