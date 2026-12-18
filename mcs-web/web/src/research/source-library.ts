import { excerpt, matcher } from './source-search.ts';
import type { Provider } from './source-requests.ts';

export interface Paper {
  /** Hash of this version and its contents, independent of the time it was fetched. */
  key: string;
  id: string;
  title: string;
  version: string;
  authors: string;
  published: string;
  updated: string;
  origin: 'local' | Provider;
  at: string;
  text: string;
  pdfHash: string;
  pdf?: Blob;
}
export type LocalPaper = Pick<Paper, 'id' | 'title' | 'version' | 'authors' | 'published' | 'text'>;
export interface Receipt {
  url: string;
  provider: Provider;
  at: string;
  keys: string[];
  received: number;
  available: number | null;
}
export interface Library { papers: Paper[]; receipts: Receipt[] }

export function workId(value: string) {
  const id = value.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '');
  if (/^10\.\d{4,9}\//.test(id)) return id.toLowerCase();
  const arxiv = /^(?:arxiv:\s*|https?:\/\/arxiv\.org\/abs\/)?(\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?$/i.exec(id);
  return arxiv ? 'arXiv:' + arxiv[1].toLowerCase() : id;
}

async function hash(input: ArrayBuffer | string) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function paper(fields: Omit<Paper, 'key' | 'at' | 'pdf'>, at: string, pdf?: Blob): Promise<Paper> {
  const key = await hash(JSON.stringify(fields));
  return { ...fields, key, at, ...(pdf ? { pdf } : {}) };
}

export async function importPaper(input: LocalPaper, file?: File) {
  const id = workId(input.id), title = input.title.trim(), version = input.version.trim();
  if (!id || !title || !version) throw new Error('Missing source identity');
  let text = input.text, pdf: Blob | undefined, pdfHash = '';
  if (file) {
    const isPdf = /\.pdf$/i.test(file.name);
    if (file.size > (isPdf ? 50 : 5) * 1024 * 1024 || !file.size) throw new Error('File size');
    const buffer = await file.arrayBuffer();
    if (isPdf) {
      if (new TextDecoder().decode(buffer.slice(0,5)) !== '%PDF-') throw new Error('Invalid PDF');
      pdfHash = await hash(buffer);
      // Drop filename and path metadata. PDFs are kept as bytes, never embedded or posted.
      pdf = file.slice(0, file.size, 'application/pdf');
    } else {
      if (!/\.(txt|md|tex)$/i.test(file.name)) throw new Error('Unsupported format');
      text = new TextDecoder('utf-8', { fatal: true }).decode(buffer) + (text ? '\n' + text : '');
    }
  }
  if (text.includes('\0')) throw new Error('Binary content');
  // Textarea selectionStart/End count LF, even when a file uses CRLF.
  text = text.replace(/\r\n?/g, '\n');
  return paper({ id, title, version, authors: input.authors.trim(), published: input.published.trim(),
    origin: 'local', updated: '', text, pdfHash }, new Date().toISOString(), pdf);
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
}
function list(v: unknown) { return Array.isArray(v) ? v : []; }
function plain(v: unknown) {
  return typeof v === 'string' ? v.replace(/<\/?[A-Za-z][^>]*>/g, ' ').replace(/\s+/g, ' ').replace(/\0/g, '').trim() : '';
}
function publicationDate(v: unknown) {
  const parts = list(list(obj(v)['date-parts'])[0]);
  return parts.slice(0,3).filter(Number.isInteger).map(x => String(x).padStart(2, '0')).join('-');
}

export async function parsePublic(response: { provider: Provider; url: string; at: string; json: unknown }) {
  const { provider, at, url } = response;
  const root = obj(response.json), message = obj(root.message);
  const crossref = provider === 'Crossref';
  const rows = crossref ? message.items : root.data;
  const total = crossref ? message['total-results'] : obj(root.meta).total;
  if (!Array.isArray(rows) || rows.length > 50) throw new Error('Unexpected metadata');
  const papers: Paper[] = [];
  for (const row of rows) {
    const item = crossref ? obj(row) : obj(obj(row).attributes);
    const id = workId(plain(crossref ? item.DOI : item.doi));
    const title = plain(crossref ? list(item.title)[0] : obj(list(item.titles)[0]).title);
    if (!/^10\.\d{4,9}\/\S+$/.test(id) || !title) continue;
    const authors = list(crossref ? item.author : item.creators).map(v => {
      const author = obj(v);
      return plain(author.name) || [plain(author.given), plain(author.family)].filter(Boolean).join(' ');
    }).filter(Boolean).join(', ');
    const abstract = list(item.descriptions).find(v => obj(v).descriptionType === 'Abstract');
    const text = plain(crossref ? item.abstract : obj(abstract).description);
    const published = crossref ? publicationDate(item.published ?? item.issued)
      : Number.isInteger(item.publicationYear) ? String(item.publicationYear) : '';
    // An index deposit date is never a publication date or a theorem version.
    const updated = plain(crossref ? obj(item.deposited)['date-time'] : item.updated);
    const version = plain(item.version);
    papers.push(await paper({ id, title, version, authors, published, updated, origin: provider, text, pdfHash: '' }, at));
  }
  if (rows.length && !papers.length) throw new Error('No readable records');
  const receipt: Receipt = { url, provider, at, keys: papers.map(p => p.key), received: rows.length,
    available: typeof total === 'number' ? total : null };
  return { papers, receipt };
}

export function mergeLibrary(before: Library, papers: Paper[], receipt?: Receipt): Library {
  const byKey = new Map(before.papers.map(p => [p.key, p]));
  for (const p of papers) byKey.set(p.key, p);
  return { papers: [...byKey.values()].sort((a,b) => b.at.localeCompare(a.at)),
    receipts: receipt ? [receipt, ...before.receipts] : before.receipts };
}

export function searchLibrary(library: Library, query: string) {
  const match = matcher(query);
  const hits = [];
  for (const p of library.papers) {
    const { score, at } = match([p.title, p.id, p.authors, p.version].join(' '), p.text);
    if (query.trim() && !score) continue;
    hits.push({ paper: p, score, at, ...excerpt(p.text, at, 280) });
  }
  return hits.sort((a,b) => b.score - a.score || b.paper.at.localeCompare(a.paper.at));
}

export type PaperHit = ReturnType<typeof searchLibrary>[number];

export function describeScope(library: Library) {
  return (['local', 'Crossref', 'DataCite'] as const).map(origin => {
    const records = library.papers.filter(p => p.origin === origin);
    const times = [...records.map(p => p.at), ...library.receipts.filter(r => r.provider === origin).map(r => r.at)];
    return { origin, records: records.length, at: times.sort().at(-1) ?? '' };
  });
}
