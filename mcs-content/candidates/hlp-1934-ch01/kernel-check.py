"""Cross-check contextual records with the authoritative existing Python kernel.
This checks representation/types, not the truth of mathematical declarations.
"""
from pathlib import Path
import importlib.util
import json
import re

root = Path(__file__).resolve().parent
repo = root.parents[2]
spec = importlib.util.spec_from_file_location('mcs_kernel', repo/'mcs-foundations/validation/certification/kernel.py')
kernel = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kernel)
env = json.loads((root/'environment.json').read_text(encoding='utf-8'))
registry = json.loads((root/'construction-registry.json').read_text(encoding='utf-8'))

def parse_type(source):
    tokens = re.findall(r'->|[()]|[A-Za-z][A-Za-z0-9_]*', source)
    pos = 0
    def arrow():
        nonlocal pos
        if tokens[pos] == '(':
            pos += 1; value = arrow(); assert tokens[pos] == ')'; pos += 1
        else:
            value = tokens[pos]; pos += 1
        if pos < len(tokens) and tokens[pos] == '->':
            pos += 1; value = ['->', value, arrow()]
        return value
    result = arrow(); assert pos == len(tokens)
    return result

sig = dict(bases=env['context']['bases'],constants={c['name']:parse_type(c['type']) for c in env['context']['constants']})
records = {r['id']:r for r in registry['records']}
def rebuild(key):
    r = records[key]
    if r['constructor'] == 'app':
        assert [c['position'] for c in r['children']] == ['function','argument']
        return ['app',*[rebuild(c['ref']) for c in r['children']]]
    if r['constructor'] == 'lam':
        assert [c['position'] for c in r['children']] == ['body']
        return ['lam',r['payload'][0],rebuild(r['children'][0]['ref'])]
    assert not r['children']
    return [r['constructor'],*r['payload']]
for r in records.values():
    assert kernel.infer(r['canonical'],sig,tuple(r['gamma'])) == parse_type(r['type'])
    assert rebuild(r['id']) == r['canonical']
result=dict(status='passed',records=len(records),roots=len(registry['roots']),
            checker='existing mcs-nd-subset/1 Python kernel infer',
            scope='types and exact construction reconstruction only',checkerFormallyVerified=False)
(root/'kernel-validation.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result,indent=2))
