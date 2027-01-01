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
    assert all(token in prompts[0]['zh'] for token in ('GPU 产业链','代表企业','主要进展','技术瓶颈'))
    assert all(word not in prompts[0]['zh'] for word in ('该问什么','看什么数据','？'))
    assert 'one key question' not in prompts[0]['en']
    for doc in (agent,skill):
        assert '每个主分支都有答案' in doc and '每个主分支用一个具体问题' not in doc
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
    for name in ('domu.cjs', 'operations.js', 'model.js', 'locale.js', 'exchange.cjs', 'delivery.cjs', 'layout.js', 'print.cjs', 'viewer.cjs'):
        (tools / name).write_bytes(archive.read('skills/domu-mindmap/scripts/' + name))

    def request(**body):
        result = subprocess.run([node, str(tools / 'domu.cjs'), '-'], cwd=base,
                                input=json.dumps(body, ensure_ascii=False).encode(),
                                capture_output=True, check=True, timeout=12)
        return json.loads(result.stdout)

    for topic, branch, leaf in [
        ('GPU 产业链', '整机互连', '英伟达 NVL72 连接 72 颗 GPU'),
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

    # A short reply can redirect any starter. Only references need conversation history.
    assert '沿用原意图' not in agent and '最新一句' in agent and '最新一句' in skill
    assert 'highlightFirst' in skill and '标出第一步' not in prompts[2]['zh']
    cases = [
        ('plan', prompts[0]['zh'], 'content'),
        ('plan', prompts[0]['en'], 'content'),
        ('notes', '我要分析GPU产业链发展情况，可以从哪些角度展开', 'content'),
        ('plan', '介绍杭州的茶文化', 'content'),
        ('plan', '城市旅游资源', 'content'),
        ('plan', '西湖有哪些景点？', 'content'),
        ('plan', '对比绿茶和红茶', 'content'),
        ('plan', '不要规划，直接介绍湿地生态', 'content'),
        ('plan', '介绍一下城市规划的概念', 'content'),
        ('plan', 'Explain photosynthesis', 'content'),
        ('notes', '我想了解候鸟迁徙', 'content'),
        ('content', '如何准备一场茶文化介绍？', 'plan'),
        ('notes', '把办展拆成三个步骤', 'plan'),
        ('content', '不要介绍了，帮我安排两天行程', 'plan'),
        ('plan', '我想学游泳', 'plan'),
        ('plan', '城市规划', 'content'),
        ('plan', '学校的历史', 'content'),
        ('content', '帮我做一份周末行程', 'plan'),
        ('notes', '直接介绍候鸟，别拆步骤', 'content'),
        ('content', 'Plan a field trip', 'plan'),
        ('plan', '先介绍茶文化，再规划一次茶旅', 'both'),
        ('plan', '以下是笔记：叶片进行光合作用', 'notes'),
        ('plan', '跨画布搜同名主题', 'map'),
        ('notes', '只读当前选区', 'map'),
        ('plan', '展开第一步', 'followup'),
        ('content', '继续', 'followup'),
        ('notes', '帮我', 'unclear'),
    ]
    for previous, sentence, expected in cases:
        r = request(action='intent', latestRequest=sentence, previousIntent=previous)
        assert r['advisory'] and not r['live'] and r['intent'] == expected, (sentence, r)
    print('PASS', len(cases), 'turns across content, plans, notes, maps, mixed requests and follow-ups')

    def reject(**body):
        proc = subprocess.run([node, str(tools / 'domu.cjs'), '-'], cwd=base,
                              input=json.dumps(body).encode(), capture_output=True, timeout=12)
        assert proc.returncode and json.loads(proc.stdout)['state'] == 'error'
        assert not (base / 'output' / body['output']).exists()

    topic = dict(latestRequest='介绍杭州的茶文化', previousIntent='plan')
    reject(action='create', **topic, outline='# 茶文化\n- 确定受众\n- 搜集资料\n- 撰写文章\n- 校对',
           output='wrong.branchmap')
    created = request(action='create', **topic, outline='# 茶文化\n- 茶种\n  - 龙井\n- 品饮',
                      output='subject.branchmap')
    assert created['intent'] == 'content' and 'highlight' not in created
    result = request(action='read', source=created['output'])['tree']
    assert [n['title'] for n in result['children']] == ['茶种', '品饮']
    assert not any('fill' in n for n in result['children'])
    print('PASS content stays on topic, writing-process mismatch blocked before save')

    style = dict(fill='#2164C4', color='#2164C4', ink='#FFFFFF', bold=True, shape='round')
    created = request(action='create', latestRequest='如何准备一场茶文化介绍',
                      outline='# 分享会\n- 确认听众\n- 准备茶具', highlightFirst=True, output='plan.branchmap')
    assert created['verified'] and created['intent'] == 'plan'
    nodes = request(action='read', source=created['output'])['tree']['children']
    assert nodes[0]['title'] == created['highlight']['title'] == '确认听众'
    assert all(nodes[0][k] == created['highlight'][k] == v for k,v in style.items())
    assert 'fill' not in nodes[1]
    custom = dict(fill='#558843', color='#004400', ink='#FFFFFF', bold=False, shape='pill', fontSize=20)
    pages = [{'root': {'title': '活动', 'children': [{'title': '准备', **custom}]}}]
    saved = request(action='create', pages=pages, output='custom.branchmap')
    child = request(action='read', source=saved['output'])['tree']['children'][0]
    assert all(child[k] == v for k,v in custom.items())
    request2 = request(action='create', pages=[{'root': {'title': '空白'}}, *pages], sheetId='sheet-2',
                       highlightFirst=True, output='two.branchmap')
    assert request2['highlight']['sheetId'] == 'sheet-2'
    pages[0]['root']['children'][0]['fill'] = 'blue'
    reject(action='create', pages=pages, output='invalid.branchmap')
    reject(action='create', outline='# 空白', highlightFirst=True, output='empty.branchmap')
    print('PASS highlight receipt, custom styles, sheet selection and invalid input')
