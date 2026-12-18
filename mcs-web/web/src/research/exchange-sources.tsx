import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Vault } from '../../../shared/vault.mjs';
import { getLocalVault, listLocalVaults, localBlob } from '../vault-local';
import { listResearchSnapshots } from './repository';
import { assetKey, type ResearchSnapshot } from './assets';
import { check, digest } from './exchange-archive';
import { directoryPicker, linkedDirectory, rememberDirectory, unlinkDirectory } from './exchange-directory';
import { exchangeLimits, openResearchDirectory, openResearchFiles, openResearchSnapshot, openResearchZip, type Incoming, type ReadDirectory } from './exchange';
import { isAttachment, localStudySubset, openFolderSelection } from './exchange-input';
import { reachable, scopeKeys } from './exchange-model';
import { kindLabel, message, toggle, useExchangeText } from './exchange-view';

export type Source = { label: string; load: () => Promise<Incoming>; directory?: boolean; once?: boolean };
type Open = (source: Source) => void;

export function FolderSelection({ open, confirm=false, disabled=false }: {
  open: Open; confirm?: boolean; disabled?: boolean;
}) {
  const input=useRef<HTMLInputElement>(null), t=useExchangeText();
  if(!('webkitdirectory' in HTMLInputElement.prototype))return null;
  return <>
    <input type="file" hidden multiple {...{webkitdirectory:''}} ref={input} onChange={e=>{
      const entries=Array.from(e.target.files??[]);
      e.target.value='';
      if(entries.length)open({label:entries[0].webkitRelativePath.split('/')[0],once:true,
        load:()=>openFolderSelection(entries)});
    }}/>
    <button className={'rr-button'+(confirm?' is-primary':'')} type="button" disabled={disabled} onClick={()=>input.current?.click()}>
      {confirm?t('重选目录并整合到新分支','Reselect folder and integrate'):t('一次性读取目录','Read a folder once')}
    </button>
  </>;
}

const studyKey = (s: ResearchSnapshot) => JSON.stringify([s.projectId, s.revision]);
const textKeys = (s: ResearchSnapshot) => new Set(s.assets.filter(a => !isAttachment(a)).map(assetKey));

function LocalStudyPicker({ source, open }: { source: ResearchSnapshot; open: Open }) {
  const t = useExchangeText();
  const [question, setQuestion] = useState(source.questionId);
  const [premisesOnly, setPremisesOnly] = useState(false);
  const [query, setQuery] = useState(''), [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [chosen, setChosen] = useState(() => textKeys(source));
  const range = useMemo(() => {
    const keys = question && premisesOnly ? reachable(source.assets, [question]) : scopeKeys(source, question);
    return source.assets.filter(a => keys.has(assetKey(a)));
  }, [source, question, premisesOnly]);
  const search = query.trim().toLowerCase();
  const matches = search ? range.filter(a =>
    [a.title, assetKey(a), a.kind, kindLabel(a.kind, t)].some(value => value.toLowerCase().includes(search))) : range;
  const limit = exchangeLimits.assets, pages = Math.ceil(matches.length / limit);
  const batch = matches.slice(page * limit, (page + 1) * limit);
  const selected = batch.filter(a => chosen.has(assetKey(a)));
  const files = selected.filter(isAttachment).length;
  // A displayed preview can outlive its source controls. Never integrate an
  // earlier batch after the user has changed the scope or withdrawn consent.
  const selection = JSON.stringify([question, selected.map(assetKey)]);
  const active = useRef(selection);
  useLayoutEffect(() => {
    active.current = selection;
    return () => { active.current = ''; };
  }, [selection]);

  function chooseText(include: boolean) {
    const next = new Set(chosen);
    for (const asset of batch) {
      if (include && !isAttachment(asset)) next.add(assetKey(asset));
      else next.delete(assetKey(asset));
    }
    setChosen(next);
  }

  function preview() {
    if (!selected.length) return;
    setExpanded(false);
    const section = pages > 1 ? t('第 ' + (page + 1) + ' 批', 'Batch ' + (page + 1)) : '';
    open({ label: [source.title, section].filter(Boolean).join(' · '), load: async () => {
      const studies = await listResearchSnapshots();
      check(active.current === selection, '来源选材已变化，请重新预览研究', 'Source selection changed. Preview the study again');
      const fresh = studies.find(s => studyKey(s) === studyKey(source)) ?? studies.find(s => s.projectId === source.projectId);
      check(fresh, '所选研究已变化，请重新列出本机研究', 'Study changed. Refresh the study list');
      return openResearchSnapshot(localStudySubset(fresh, question, selected));
    } });
  }

  return <div className="rr-stack rx-study-picker">
    <div className="rr-row rx-select">
      <label>{t('来源问题', 'Source question')}
        <select className="rr-field" value={question} onChange={e => {
          setQuestion(e.target.value); setPage(0); setPremisesOnly(false);
          setChosen(textKeys(source));
        }}>
          <option value="">{t('全部问题与独立材料', 'All questions and standalone material')}</option>
          {source.assets.filter(a => a.kind === 'question').map(a =>
            <option key={assetKey(a)} value={assetKey(a)}>{a.title} · {assetKey(a)}</option>)}
        </select>
      </label>
      {question && <select className="rr-field" aria-label={t('选材范围', 'Material scope')} value={premisesOnly ? 'premises' : 'related'}
        onChange={e => { setPremisesOnly(e.target.value === 'premises'); setPage(0); }}>
        <option value="related">{t('问题、依赖与相关成果', 'Question, prerequisites and related work')}</option>
        <option value="premises">{t('仅问题与所引版本', 'Question and prerequisites only')}</option>
      </select>}
      <input type="search" className="rr-field" aria-label={t('筛选来源资产', 'Filter source assets')}
        placeholder={t('标题、类型或标识', 'Title, kind or ID')} value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
    </div>
    {pages > 1 && <div className="rr-row">
      <button type="button" className="rr-button" disabled={!page} onClick={() => setPage(page - 1)}>{t('上一批', 'Previous batch')}</button>
      <span>{t('批次', 'Batch')} {page + 1} / {pages} · {page * limit + 1}–{page * limit + batch.length} / {matches.length}</span>
      <button type="button" className="rr-button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{t('下一批', 'Next batch')}</button>
    </div>}
    <div className="rr-row rx-pick-actions">
      <button type="button" className="rx-more" aria-expanded={expanded} disabled={!batch.length} onClick={() => setExpanded(!expanded)}>
        {expanded ? t('收起选材', 'Hide selection') : t('逐项选材', 'Choose items')}
      </button>
      <span role="status">{batch.length ? t('本批已选 ' + selected.length + ' / ' + batch.length + ' 项，含 ' + files + ' 个附件',
        selected.length + ' / ' + batch.length + ' selected, including ' + files + ' attachments') : t('无匹配材料', 'No matches')}</span>
      <button type="button" className="rr-button" disabled={!selected.length} onClick={preview}>{t('预览研究', 'Preview study')}</button>
    </div>
    {expanded && batch.length > 0 && <>
      <div className="rr-row">
        <button type="button" className="rr-button" onClick={() => chooseText(true)}>{t('只选本批正文', 'Select batch without attachments')}</button>
        <button type="button" className="rr-button" onClick={() => chooseText(false)}>{t('清空本批', 'Clear batch')}</button>
      </div>
      <div className="rx-list" role="group" aria-label={t('本批材料', 'Batch items')} key={page}>
        {batch.map(a => <div key={assetKey(a)} className="rx-line rx-entry">
          <label><input type="checkbox" checked={chosen.has(assetKey(a))} onChange={() => setChosen(toggle(chosen, assetKey(a)))} />
            <span>{a.title}{isAttachment(a) && t(' · 含附件', ' · Attachment')}</span>
          </label>
          <span className="rr-muted">{kindLabel(a.kind, t)} · {assetKey(a)}</span>
        </div>)}
      </div>
    </>}
    <p className="rr-muted">{t('仅预览当前筛选和批次内勾选的材料。附件需逐项勾选，整合前可再次核对。',
      'Preview includes only checked matches in this batch. Choose attachments individually and review before integrating.')}</p>
  </div>;
}

function LocalLibrary({ open }: { open: Open }) {
  const t = useExchangeText();
  const [studies, setStudies] = useState<ResearchSnapshot[]>(), [vaults, setVaults] = useState<Vault[]>();
  const [vaultId, setVaultId] = useState(''), [study, setStudy] = useState(''), [fileId, setFileId] = useState('');
  const [error, setError] = useState('');
  const vault = vaults?.find(v => v.id === vaultId), item = vault?.files.find(f => f.id === fileId);
  const chosen = studies?.find(s => studyKey(s) === study);
  async function list(kind: 'studies' | 'vaults') {
    setError('');
    try {
      if (kind === 'studies') {
        const next = await listResearchSnapshots();
        setStudies(next);
        setStudy(previous => next.some(s => studyKey(s) === previous) ? previous : '');
      } else {
        const next = await listLocalVaults();
        setVaults(next);
        const current = next.find(v => v.id === vaultId);
        if (!current) setVaultId('');
        if (!current?.files.some(f => f.id === fileId && !f.missing)) setFileId('');
      }
    } catch (e) { setError(message(e, t)); }
  }
  function readVault() {
    if (!vault || !item) return;
    open({ label: item.title || item.path.split('/').pop()!, load: async () => {
      const entry = (await getLocalVault(vault.id))?.files.find(f => f.id === item.id);
      check(entry && !entry.missing && entry.size <= exchangeLimits.file,
        '文件已失效或超过 12 MiB', 'File missing or over 12 MiB');
      const file = await localBlob(entry.sha256, entry.size);
      check(await digest(new Uint8Array(await file.arrayBuffer())) === entry.sha256, '本机资料摘要不符', 'Local vault digest mismatch');
      return openResearchFiles([{ path: entry.path.split('/').pop()!, file, type: entry.mime }]);
    } });
  }
  return <details className="rx-library">
    <summary>{t('从本机研究或笔记库选取', 'Choose from local studies or notebooks')}</summary>
    <div className="rr-stack">
      <div className="rr-row rx-select">
        <button type="button" className="rr-button" onClick={() => list('studies')}>{t('列出本机研究', 'List studies')}</button>
        {studies && (studies.length ?
          <select className="rr-field" value={study} aria-label={t('研究版本', 'Study revision')} onChange={e => setStudy(e.target.value)}>
            <option value="">{t('选择研究版本', 'Select a revision')}</option>
            {studies.map(s => <option key={studyKey(s)} value={studyKey(s)}>{s.title} · {s.revision}</option>)}
          </select>
        : <span>{t('暂无本机研究', 'No local studies')}</span>)}
      </div>
      {chosen && <LocalStudyPicker key={studyKey(chosen)} source={chosen} open={open} />}
      <div className="rr-row rx-select">
        <button type="button" className="rr-button" onClick={() => list('vaults')}>{t('列出本机笔记库', 'List notebooks')}</button>
        {vaults && (vaults.length ? <>
          <select className="rr-field" value={vaultId} aria-label={t('本机笔记库', 'Local notebook')}
            onChange={e => { setVaultId(e.target.value); setFileId(''); }}>
            <option value="">{t('选择笔记库', 'Select notebook')}</option>
            {vaults.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          {vault && <select className="rr-field" value={fileId} aria-label={t('笔记或附件', 'Note or attachment')} onChange={e => setFileId(e.target.value)}>
            <option value="">{t('选择笔记或附件', 'Select note or attachment')}</option>
            {vault.files.filter(f => !f.missing).map(f => <option key={f.id} value={f.id}>{f.path}</option>)}
          </select>}
          <button type="button" className="rr-button" disabled={!item} onClick={readVault}>{t('预览资料', 'Preview file')}</button>
        </> : <span>{t('暂无本机笔记库', 'No local notebooks')}</span>)}
      </div>
    </div>
    {error && <div role="alert" className="rr-alert">{error}</div>}
  </details>;
}

export function ExchangeSources({ snapshot, open, clearDirectory }: {
  snapshot: ResearchSnapshot; open: Open; clearDirectory: () => void;
}) {
  const t = useExchangeText();
  const zip = useRef<HTMLInputElement>(null), files = useRef<HTMLInputElement>(null);
  const [handle, setHandle] = useState<ReadDirectory>();
  const [notice, setNotice] = useState(''), [pending, setPending] = useState(false);
  const link = JSON.stringify([snapshot.projectId, snapshot.questionId]);
  const picker = directoryPicker();
  useEffect(() => {
    let active = true;
    setPending(true);
    linkedDirectory(link).then(dir => { if (active) setHandle(dir); }).catch(() => {
      if (active) setNotice(t('此浏览器可能无法记住目录，可本次读取或导入 ZIP。', 'Directory storage unavailable. Read once or open a ZIP.'));
    }).finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [link]);

  function scan(dir: ReadDirectory) {
    open({ label: dir.name, directory: true, load: () => openResearchDirectory(dir) });
  }

  async function choose() {
    if (!picker) return;
    setPending(true);
    try {
      const next = await picker({ mode: 'read' });
      setHandle(next);
      setNotice('');
      try { await rememberDirectory(link, next); }
      catch {
        await unlinkDirectory(link).catch(() => {});
        setNotice(t('本次可读取，关闭后需重新选择。', 'Available for this session. Choose again after reopening.'));
      }
      scan(next);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setNotice(message(e, t));
    } finally { setPending(false); }
  }
  async function forget() {
    setPending(true);
    clearDirectory();
    setHandle(undefined);
    try { await unlinkDirectory(link); setNotice(''); }
    catch { setNotice(t('已停止本次读取。浏览器未确认清除句柄，可在网站权限中撤销。', 'Reading stopped. Storage removal was not confirmed. Revoke access in browser settings.')); }
    finally { setPending(false); }
  }

  return <>
    <div className="rr-row">
      <input type="file" hidden accept=".zip,application/zip" ref={zip} onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) open({ label: file.name, load: () => openResearchZip(file) });
      }} />
      <button type="button" className="rr-button is-primary" onClick={() => zip.current?.click()}>
        {t('打开研究包或成果 ZIP', 'Open study or results ZIP')}
      </button>
      <input type="file" hidden multiple ref={files} onChange={e => {
        const picks = Array.from(e.target.files || []);
        e.target.value = '';
        if (picks.length) open({ label: picks.length === 1 ? picks[0].name : t(picks.length + ' 个文件', picks.length + ' files'),
          load: () => openResearchFiles(picks.map(file => ({ file, path: file.name }))) });
      }} />
      <button type="button" className="rr-button" onClick={() => files.current?.click()}>
        {t('选手稿、数据或附件', 'Add drafts, data or attachments')}
      </button>
    </div>
    <p className="rr-muted">{t('可直接选 Markdown，也可连同 changes.json 选择成果文件。单文件最多 12 MiB，合计 48 MiB。附件只保存原始字节。',
      'Choose Markdown, or select results together with changes.json. Up to 12 MiB per file and 48 MiB total. Attachments are stored as bytes only.')}</p>
    <div className="rx-folder">
      <div className="rr-row">
        <strong>{t('只读目录', 'Read-only folder')}{handle && ' · ' + handle.name}</strong>
        {picker && <button type="button" className="rr-button" disabled={pending} onClick={choose}>
          {handle ? t('重新选择', 'Choose again') : t('关联工作目录', 'Link folder')}
        </button>}
        <FolderSelection open={open} disabled={pending}/>
        {handle && <>
          <button type="button" className="rr-button" disabled={pending} onClick={() => scan(handle)}>{t('重新扫描', 'Rescan')}</button>
          <button type="button" className="rr-button" disabled={pending} onClick={forget}>{t('解除关联', 'Unlink')}</button>
        </>}
      </div>
      <p className="rr-muted">{picker ? t('仅在选择或检查更新时读取本目录及子目录中的 Markdown、清单和所列文件。此浏览器会尝试为当前问题记住目录。',
        'Reads Markdown, manifests and listed files in this folder and subfolders only on selection or rescan. This browser will try to remember the folder for this question.')
        : t('当前浏览器不支持保存目录关联，可以选择 ZIP 或单独的文件。', 'Persistent folder links are unavailable. ZIP and individual file imports are supported.')}</p>
      {'webkitdirectory' in HTMLInputElement.prototype&&<p className="rr-muted">{t('一次性读取不保存权限。整合前请再选一次原目录，以核对文件变化。',
        'One-time reads never store permission. Select the same folder again before integrating to check for changes.')}</p>}
      {notice && <div role="status">{notice}</div>}
    </div>
    <LocalLibrary open={open} />
  </>;
}
