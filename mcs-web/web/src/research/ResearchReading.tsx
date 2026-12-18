import { Component, memo, useDeferredValue, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import {useWords} from './controls';

// Private notes may contain untrusted excerpts or image links. Keep the raw
// source for comparison, and never resolve resources mentioned in a notebook.
class PreviewBoundary extends Component<{children:ReactNode; fallback:ReactNode}> {
  state = {failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? this.props.fallback : this.props.children;}
}

const Content=memo(function Content({text}:{text:string}){
  return <ReactMarkdown skipHtml unwrapDisallowed disallowedElements={['a','img']}
    remarkPlugins={[remarkMath,remarkGfm]}
    rehypePlugins={[[rehypeKatex,{trust:false,maxSize:30,maxExpand:1000}]]}>
    {text}
  </ReactMarkdown>;
});

export function ResearchReading({text,className='rr-reading'}:{text:string;className?:string}){
  const t=useWords();
  return <div className={'markdown '+className} data-testid="research-reading">
    <PreviewBoundary fallback={<div className="rr-alert">{t('排版失败，请查阅原文。','Preview unavailable. Check the source.')}</div>}>
      <Content text={text}/>
    </PreviewBoundary>
  </div>;
}

// The author can keep the input and the typeset text in view at once.
export function WritingPreview({text}:{text:string}){
  const t=useWords(), [open,setOpen]=useState(false);
  const deferred=useDeferredValue(text);
  return <details className="rr-small-details" data-testid="writing-preview" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{t('预览公式与排版','Preview math and formatting')}</summary>
    {open&&<ResearchReading text={deferred}/>}
  </details>;
}

export function ResearchText({text}:{text:string}){
  const t=useWords(), [read,setRead]=useState(false);
  const formatted=/\$|\*\*|~~|\x60|^[ \t]*(?:#{1,6} |[|>]|[-*+] )/m.test(text);
  return <>
    {formatted&&<div className="rr-row">
      <button type="button" className="rr-text-button" data-testid="toggle-reading"
        aria-pressed={read} onClick={()=>setRead(v=>!v)}>
        {read?t('查看原文','Show source'):t('排版阅读','Read formatted text')}
      </button>
      {read&&<small className="rr-muted">{t('链接与图片已停用','Links and images are disabled')}</small>}
    </div>}
    {read&&formatted?<ResearchReading text={text}/>:<div className="rr-expr">{text}</div>}
  </>;
}
