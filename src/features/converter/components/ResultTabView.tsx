import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { CodeView } from '@/components/CodeView';
import { detectFormat } from '@/lib/formatDetect';
import { splitComments } from '@/lib/comments';
import { ResolvedLabel } from './ResolvedLabel';
import { parseBinary } from '@/lib/binary';
import { useConverterStore } from '@/stores/useConverterStore';
import type { ResultTab } from '@/types';

/** A single result: original input (top) over decoded output (bottom), resizable. */
export function ResultTabView({ tab, fontSize }: { tab: ResultTab; fontSize: number }) {
  // `#` lines (what it was for, the operation) above the payload; generate has no payload, only them
  const { comments, body } = splitComments(tab.originalInput);
  const inputFormat = detectFormat(body) ?? 'UPER';
  const setTabEncoding = useConverterStore((s) => s.setTabEncoding);
  const binary = tab.format === 'UPER' || tab.format === 'WER' ? parseBinary(tab.content) : null;

  return (
    <PanelGroup direction="vertical" className="h-full">
      <Panel defaultSize={28} minSize={0} collapsible className="flex flex-col">
        <div className="px-3 py-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          Input
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {comments.length > 0 && (
            <div className="space-y-0.5 px-3 pb-1 font-mono text-muted-foreground" style={{ fontSize }}>
              {comments.map((c, i) => (
                <p key={i} className="whitespace-pre-wrap break-words">
                  # {c}
                </p>
              ))}
            </div>
          )}
          {body.trim() && <CodeView value={body} format={inputFormat} readOnly fontSize={fontSize} />}
        </div>
      </Panel>
      <PanelResizeHandle className="h-px bg-border transition-colors data-[resize-handle-state=hover]:bg-primary" />
      <Panel minSize={20} className="flex flex-col">
        <div className="flex flex-wrap items-center gap-x-2 px-3 py-1 text-[11px] text-muted-foreground">
          <span className="uppercase tracking-wide">Output · {tab.format}</span>
          <ResolvedLabel info={tab.info} />
          {binary && (
            <span className="ml-auto flex items-center gap-1" role="group" aria-label="Show the bytes as">
              {(['hex', 'base64'] as const).map((enc) => (
                <button
                  key={enc}
                  type="button"
                  onClick={() => setTabEncoding(tab.id, enc)}
                  aria-pressed={binary.encoding === enc}
                  className={
                    'rounded px-1.5 py-0.5 ' +
                    (binary.encoding === enc ? 'bg-muted font-medium text-foreground' : 'hover:text-foreground')
                  }
                >
                  {enc === 'hex' ? 'Hex' : 'Base64'}
                </button>
              ))}
            </span>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          <CodeView value={tab.content} format={tab.format} readOnly fontSize={fontSize} />
        </div>
      </Panel>
    </PanelGroup>
  );
}
