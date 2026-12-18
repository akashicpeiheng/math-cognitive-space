import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { ResearchAsset } from './assets';
import type { Focus } from './source-evidence';
import type { Paper, Receipt } from './source-library';

export type SourceContext = Focus & { add: (asset: ResearchAsset) => void };
export type SavePapers = (papers: Paper[], receipt?: Receipt) => Promise<void>;

export function useText() {
  const { locale } = useI18n();
  return (zh: string, en: string) => locale === 'zh' ? zh : en;
}

export function Field({ label, value, edit, placeholder, rows, disabled, max = 500, type = 'text' }: {
  label: string; value: string; edit: (value: string) => void; placeholder?: string;
  rows?: number; disabled?: boolean; max?: number; type?: string;
}) {
  const props = { className: 'rr-field', value, disabled, placeholder, maxLength: max, autoComplete: 'off',
    spellCheck: false, onChange: (e: { currentTarget: { value: string } }) => edit(e.currentTarget.value) };
  return <label>{label}{rows ? <textarea rows={rows} {...props}/> : <input type={type} {...props}/>}</label>;
}

// Abort when leaving the pane. Ignore stale responses even for transports
// that resolve after abort. No background retries.
export function useSourceTask() {
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);
  function stop() {
    active.current?.abort();
    active.current = null;
    setState('idle');
  }
  async function run<T>(work: (signal: AbortSignal) => Promise<T>, accept: (result: T) => void) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setState('busy');
    const timer = setTimeout(() => {
      if (active.current !== controller) return;
      controller.abort();
      active.current = null;
      setState('error');
    }, 90000);
    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    try {
      const result = await work(controller.signal);
      if (!controller.signal.aborted) {
        setState('idle');
        accept(result);
      }
    } catch {
      if (!controller.signal.aborted) setState('error');
    } finally {
      clearTimeout(timer);
      if (active.current === controller) active.current = null;
    }
  }
  return { run, stop, busy: state === 'busy', error: state === 'error' };
}
