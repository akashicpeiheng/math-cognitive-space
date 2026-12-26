import {textPrefix} from './assets.ts';
import type { ResearchAsset } from './assets.ts';
import type { Passage, retrieve } from './source-search.ts';

// The worker accepts domain operations only. No URL, HTTP method, headers,
// free-form prompt, entire snapshot or file can be specified by the caller.
export type DigestJob = {
  mode:'digest';port:string;model:string;english:boolean;segments:{id:string;text:string}[];signature:string;structured?:boolean;
};
export type SourceJob = PublicInput | DigestJob | {
  mode: 'model'; port: string; model: string; english: boolean; excerpts: Passage[];
};
export type SourceTransport = (job: SourceJob, signal: AbortSignal) => Promise<unknown>;

export const localPorts = ['1234', '8080'] as const;
export function localEndpoint(port: string) {
  if (!localPorts.some(p => p === port)) throw new Error('Unsupported local port');
  return 'http://127.0.0.1:' + port + '/v1/chat/completions';
}

export interface AssistantOptions {
  enabled: boolean;
  port: string;
  model: string;
  english: boolean;
}

export function validModel(model: unknown): model is string {
  return typeof model === 'string' && model.length > 0 && model.length <= 180 && !/[\s\x00-\x1F]/.test(model);
}

export async function suggest(
  selection: ReturnType<typeof retrieve>, options: AssistantOptions, signal: AbortSignal, send: SourceTransport,
): Promise<ResearchAsset> {
  const { enabled, model, port, english } = options;
  signal.throwIfAborted();
  if (!enabled || !selection.hasTarget || !selection.passages.length || !validModel(model))
    throw new Error('Local AI unavailable');
  localEndpoint(port);
  const excerpts = selection.passages.map(p => {
    if (p.kind === 'file') throw new Error('Files excluded');
    return { projectId: p.projectId, revision: p.revision, key: p.key, kind: p.kind, title: p.title,
      evidence: p.evidence, start: p.start, end: p.end, line: p.line, text: p.text };
  });
  const raw = await send({ mode: 'model', port, model, english, excerpts }, signal) as { content?: unknown; model?: unknown };
  signal.throwIfAborted();
  const reply = raw?.content;
  if (typeof reply !== 'string' || !reply.trim() || reply.includes('\0') || reply.length > 64000)
    throw new Error('No usable response');
  const returnedModel = typeof raw.model === 'string' ? textPrefix(raw.model,180) : '';
  const at = new Date().toISOString();
  const citations = excerpts.map(p => p.projectId + ' / ' + p.revision + ' · ' + p.key
    + ' [' + p.start + ',' + p.end + ') · ' + p.evidence);
  return {
    id: 'suggestion-' + crypto.randomUUID(), version: '1', kind: 'attempt', evidence: 'NOT-CLAIMED',
    title: (english ? 'Local AI candidate · ' : '本机 AI 候选 · ') + excerpts[0].title.replace(/\s+/g, ' '),
    body: (english ? 'Unverified candidate. Check all assumptions.\n' : '未核验候选，须逐项核对假设。\n')
      + reply.trim() + (english ? '\n\nInputs\n' : '\n\n输入选段\n') + citations.join('\n'),
    refs: [...new Set(excerpts.map(p => p.key))],
    source: 'Local AI · ' + model + ' · ' + at,
    data: { schema: 'mcs-local-suggestion/1', model, returnedModel, at, excerpts, verified: false },
  };
}

export type Provider = 'Crossref' | 'DataCite';
export const subjects = ['mathematics', 'algebra', 'geometry'] as const;
export type PublicInput =
  | { mode: 'index'; subject: typeof subjects[number] }
  | { mode: 'search'; provider: Provider; terms: string };

export function validTerms(terms: string) {
  return typeof terms === 'string' && !!terms.trim() && terms.length <= 300 && !/[\x00-\x1F\x7F]/.test(terms);
}

// Index refreshes have no free-text argument. Use a bounded, dated slice and
// do not follow server-provided links or silently request subsequent pages.
export function publicUrl(input: PublicInput) {
  const params = new URLSearchParams();
  if (input.mode === 'index') {
    if (!subjects.includes(input.subject)) throw new Error('Unknown subject');
    params.set('query.bibliographic', input.subject);
    params.set('sort', 'updated');
    params.set('order', 'desc');
    params.set('rows', '50');
  } else {
    if (input.mode !== 'search' || !validTerms(input.terms)) throw new Error('Invalid query');
    if (input.provider === 'DataCite') {
      params.set('query', input.terms);
      params.set('page[size]', '20');
      return 'https://api.datacite.org/dois?' + params;
    }
    if (input.provider !== 'Crossref') throw new Error('Unknown provider');
    params.set('query.bibliographic', input.terms);
    params.set('rows', '20');
  }
  return 'https://api.crossref.org/works?' + params;
}

/** Previewing has no side effects. Every edit/cancel invalidates the one-shot approval. */
export function previewPublic(input: PublicInput) {
  const url = publicUrl(input);
  const provider = input.mode === 'index' ? 'Crossref' : input.provider;
  let open = true;
  return Object.freeze({
    url, provider,
    cancel() { open = false; },
    async confirm(current: PublicInput, signal: AbortSignal, send: SourceTransport) {
      if (!open) throw new Error('Expired preview');
      open = false;
      signal.throwIfAborted();
      const job: PublicInput = current.mode === 'index'
        ? { mode: 'index', subject: current.subject }
        : { mode: current.mode, provider: current.provider, terms: current.terms };
      if (url !== publicUrl(job)) throw new Error('Changed request');
      const json = await send(job, signal);
      signal.throwIfAborted();
      return { provider, url, json, at: new Date().toISOString() };
    },
  });
}
