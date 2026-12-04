"""Create a local content snapshot; never install it or overwrite an old export."""
from pathlib import Path
from hashlib import sha256
import io
import json
import zipfile

root = Path(__file__).resolve().parent
repo = root.parents[2]
prefix = 'mcs-content/candidates/hlp-1934-ch01/'
payloads = {}
for path in sorted(root.rglob('*')):
    relative = path.relative_to(root)
    if (not path.is_file() or any(p in {'exports', '__pycache__'} for p in relative.parts)
            or path.suffix not in {'.md', '.json', '.mjs', '.py'}):
        continue
    payloads[prefix + relative.as_posix()] = path.read_bytes()
protocol = repo / 'mcs-content/CONTEXTUAL-OBJECTS.md'
payloads['mcs-content/CONTEXTUAL-OBJECTS.md'] = protocol.read_bytes()
payloads['IMPORT.md'] = '''# 第 I 章本地内容快照

这是1934年版《Inequalities》第I章的独立内容包，未发布。

先读 mcs-content/candidates/hlp-1934-ch01/README.md，阅读入口是该目录的
nodes/08-map.md。原PDF、扫描图及个人数据均不在此包中。

若要在Obsidian查看形式对象，请使用支持mcs-object/2的本次插件构建，并在独立
测试库中将包内 objects、nodes、relations 的内容分别复制至：

- mcs-content/objects/hlp-1934-ch01/
- mcs-content/nodes/hlp-1934-ch01/
- mcs-content/relations/hlp-1934-ch01/

保留expressions子目录，再在“打开形式对象与阅读节点”中点“读取当前库的mcs-content”。
复制时保留已有文件；本快照没有附带插件二进制，也不会自动改写活动库或发布网站。
与旧活动库合并读取的验证见 integration-validation.json。

manifest.json逐文件记录SHA-256；在解压目录运行 python verify-export.py 核对。
原检查脚本check.mjs及kernel-check.py依赖MCS仓库共享实现，需在相应仓库布局中运行。
数学证据、机器证明未展开项及人工复核状态见EVIDENCE.md和VALIDATION.md。
'''.encode('utf-8')
payloads['verify-export.py'] = b'''from pathlib import Path
from hashlib import sha256
import json
root=Path(__file__).resolve().parent
m=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
for e in m['files']:
    p=(root/e['path']).resolve()
    if not p.is_relative_to(root): raise ValueError('Path outside snapshot')
    data=p.read_bytes()
    if len(data)!=e['bytes'] or sha256(data).hexdigest()!=e['sha256']:
        raise ValueError('Hash mismatch: '+e['path'])
print('Verified',len(m['files']),'files; this checks integrity, not mathematical truth.')
'''
manifest = {'schema': 'hlp-export-manifest/1', 'scope': '1934 Chapter I only',
            'files': [{'path': name, 'bytes': len(data), 'sha256': sha256(data).hexdigest()}
                      for name, data in sorted(payloads.items())]}
payloads['manifest.json'] = (json.dumps(manifest, ensure_ascii=False, indent=2)+'\n').encode('utf-8')
buffer = io.BytesIO()
with zipfile.ZipFile(buffer, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for name, data in sorted(payloads.items()):
        assert not name.startswith('/') and '..' not in Path(name).parts
        info = zipfile.ZipInfo(name, date_time=(2026, 11, 3, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
data = buffer.getvalue()
digest = sha256(data).hexdigest()
out = root/'exports'
out.mkdir(exist_ok=True)
target = out/('hlp-1934-ch01-mcs-'+digest[:12]+'.zip')
if target.exists():
    assert target.read_bytes() == data, 'An existing different export must not be overwritten'
else:
    with target.open('xb') as stream:
        stream.write(data)
with zipfile.ZipFile(target) as archive:
    assert archive.testzip() is None
    assert set(archive.namelist()) == set(payloads)
    for name, original in payloads.items():
        assert archive.read(name) == original, name
report = {'schema': 'hlp-export-validation/1', 'status': 'passed',
          'archive': target.name, 'sha256': digest, 'bytes': len(data),
          'files': len(payloads), 'uncompressedBytes': sum(map(len, payloads.values())),
          'check': 'Every ZIP entry read back and compared byte for byte; CRC verified',
          'includesOriginalPdf': False, 'includesPersonalData': False}
(out/'validation.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(json.dumps(report, indent=2))
