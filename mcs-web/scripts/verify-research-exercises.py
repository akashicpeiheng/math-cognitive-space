"""Independently check the two MCS exercises using the Python standard library.

python3 -I -S scripts/verify-research-exercises.py /path/to/MCS-exercises.zip
This checks the teaching examples, not arbitrary research archives or general proofs.
It reads ZIP members in memory. No attachments are extracted, imported or executed.
"""
import hashlib
import io
import itertools
import json
import sys
import zipfile
from fractions import Fraction
from pathlib import Path


def require(ok, what):
    if not ok:
        raise ValueError(what)


def unpack(content):
    with zipfile.ZipFile(io.BytesIO(content)) as z:
        files = z.infolist()
        names = [item.filename for item in files]
        require(len(names) == len(set(names)) <= 200, '文件重复或超出样例数量')
        require(sum(i.file_size for i in files) < 8 * 1024 ** 2, '展开后超出样例大小')
        return {i.filename: z.read(i) for i in files}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def key(item):
    return item['id'] + '@' + item['version']


def read_problem(files):
    raw = files['manifest.json']
    require(files['manifest.sha256'].decode().split() == [digest(raw), 'manifest.json'], '清单摘要不符')
    m = json.loads(raw)
    require(m['schema'] == 'mcs-research-package/1' and not m['missing'], '样例缺少依赖')
    paths = {f['path'] for f in m['files']}
    require(len(paths) == len(m['files']) and set(files) == paths | {'manifest.json', 'manifest.sha256'}, '清单范围不符')
    for f in m['files']:
        block = files[f['path']]
        require(len(block) == f['bytes'] and digest(block) == f['sha256'], '文件校验失败 ' + f['path'])
    for mode in ('initialize', 'focus', 'resume'):
        require(files['prompts/' + mode + '.md'].strip(), '缺少任务提示词 ' + mode)
    index = {key(a): a for a in m['assets']}
    require(len(index) == len(m['assets']), '重复的资产版本')
    for asset in index.values():
        require(asset['path'] in paths and set(asset['refs']) <= index.keys(), '引用缺口 ' + key(asset))
    q = index[m['questionId']]
    require(q['kind'] == 'question', '原问题定位失败')
    return m, index, json.loads(files[q['dataPath']])['seed']


def exchanges(bundle, kind, original, index):
    def read_changes(files, count):
        m = json.loads(files['changes.json'])
        require(m['schema'] == 'mcs-research-changes/1', '未知成果格式')
        for name in ('projectId', 'revision', 'questionId'):
            require(m[name] == original[name], '成果与源问题不匹配 ' + name)
        items = m['changes']
        require(len(items) == count and len(files) == count + 1, '成果数目有误')
        available = set(index)
        for item in items:
            require(key(item) not in available and set(item['refs']) <= available, '外部引用缺口 ' + key(item))
            require(digest(files[item['path']]) == item['sha256'], '成果正文校验失败 ' + item['path'])
            available.add(key(item))
        return items
    experiment, = read_changes(unpack(bundle[kind + '-return.zip']), 1)
    prefix = kind + '-workspace/'
    folder = {k[len(prefix):]: v for k, v in bundle.items() if k.startswith(prefix)}
    same, draft = read_changes(folder, 2)
    require(same == experiment and experiment['kind'] == 'experiment', 'ZIP 与工作目录中的算例不一致')
    require(draft['kind'] == 'proof' and draft['evidence'] == 'NOT-CLAIMED' and key(same) in draft['refs'],
            '一般论证的证据等级或引用错误')
    return experiment['data']['seed']


def quotient_chain(table, order):
    """Use every representative of every pair of classes to check the quotient."""
    sizes = [order]
    require(len(table) == order, '起始阶数不符')
    while len(table) > 1:
        n = len(table)
        require(all(len(row) == n and all(type(x) is int and 0 <= x < n for x in row) for row in table),
                '乘法不封闭')
        for x, y, z in itertools.product(range(n), repeat=3):
            require(table[table[x][y]][z] == table[x][table[y][z]], '不满足结合律')
        classes = {}
        for x, row in enumerate(table):
            classes.setdefault(tuple(row), []).append(x)
        parts = list(classes.values())
        require(len(parts) == n - 1, '不是恰好合并一对相同行')
        label = {x: i for i, group in enumerate(parts) for x in group}
        def multiply(left, right):
            images = {label[table[x][y]] for x in left for y in right}
            require(len(images) == 1, '换代表元会改变乘积类')
            return images.pop()
        table = [[multiply(a, b) for b in parts] for a in parts]
        sizes.append(len(table))
    return ' → '.join(map(str, sizes))


def gradient(seed, singular):
    """Solve each two-dimensional B(w, ·) = df exactly, independently of MCS."""
    params = seed['geometry']
    (a, b), (c, d) = [list(map(Fraction, row)) for row in params['matrix']]
    u, v = map(Fraction, params['df'])
    require(b == c, '双线性型不对称')
    det = a*d - b*c
    if singular:
        require(det == 0 and a != 0, '预期秩为一')
        x, y = u/a, Fraction(0)
        # Nonzero row and zero determinant give nullity one.
        require(b*x + d*y == v and -a*b + c*a == 0 and -b*b + d*a == 0, '特解或核方向错误')
        require((x, y, -b, a) == (3, 0, -2, 1), '奇异型输入已变化')
        return 'w = (3, 0) + t(−2, 1)，模核唯一'
    require(det != 0, '预期非退化')
    x, y = (d*u - c*v)/det, (a*v - b*u)/det
    require((x, y, u*x + v*y) == (-2, 1, -4), '下降方向的算例不符')
    return 'w = (−2, 1)，df(w) = −4'


def main(path):
    require(path.stat().st_size < 2 * 1024 ** 2, '超出样例包大小')
    bundle = unpack(path.read_bytes())
    for kind, filename in [('algebra', 'semigroup-3-2-1.zip'), ('geometry', 'gradient-mod-kernel.zip')]:
        m, index, initial = read_problem(unpack(bundle[filename]))
        returned = exchanges(bundle, kind, m, index)
        require(initial['kind'] == returned['kind'] == kind, '算例类型错误')
        if kind == 'algebra':
            results = [quotient_chain(seed['algebra']['table'], n) for seed, n in ((initial, 3), (returned, 4))]
        else:
            results = [gradient(initial, True), gradient(returned, False)]
        print(filename, len(index), '项资产，文件与引用相符')
        print('  ' + '  ·  '.join(results))
    print('两项有限实验及其增量复算通过。一般论证仍待独立复核。')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('python3 -I -S verify-research-exercises.py MCS-exercises.zip')
    try:
        main(Path(sys.argv[1]))
    except (OSError, ValueError, TypeError, KeyError, ArithmeticError, zipfile.BadZipFile) as err:
        sys.exit('复验失败 · ' + str(err))

