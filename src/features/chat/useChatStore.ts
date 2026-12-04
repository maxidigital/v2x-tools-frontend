import { create } from 'zustand';
import { reportActivity } from '@/services/activity';
import { FORMATS, type Format } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { useConverterStore } from '@/stores/useConverterStore';
import { useUiStore } from '@/stores/useUiStore';
import { inputResultBlock, inputResultSummary } from './inputResult';
import { tabFromToolResult, toolErrorText, toolsUsedLine, type ToolResult } from './toolResults';

/** A tool the model called during an answer; tabId = the result tab it opened (if any). */
export interface ToolCall {
  name: string;
  done: boolean;
  /** The arguments the model called it with (sent back in the history as a [tools used: …] line). */
  args?: Record<string, unknown> | null;
  error?: string;
  tabId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  /** What the user sees. */
  content: string;
  /** What was sent to the model (content + [Input and result] block), user messages only. */
  sent?: string;
  /** What was sent with it, if anything ("the input (UPER, 45 bytes) and result #3 (JER)"). */
  context?: string;
  tools?: ToolCall[];
  error?: string;
  /** The anonymous free messages ran out: show a sign-in button. */
  needsLogin?: boolean;
}

interface ChatState {
  messages: ChatMessage[];
  streaming: boolean;
  /** Messages left today (null = unlimited / unknown). */
  remaining: number | null;
  /** The last answer was served as an anonymous visitor (free trial messages). */
  anonymous: boolean;
  /** Send the input and the open result along with the next message (one message; then back to the preference). */
  sendInputResult: boolean;
  /** Settings → Chat: send them with every message by default (off unless the user turns it on). */
  alwaysSendInputResult: boolean;
  /** Settings → Chat: show the follow-up suggestions under each answer (on by default). */
  showSuggestions: boolean;
  /** Text waiting in the input box (set by "Ask AI" entry points). */
  draft: string;
  /** The user hid the results panel in Ask mode. */
  outputHidden: boolean;
  /** Narrow screens show one pane at a time: the results instead of the chat (opened from a chip or "Results"). */
  mobileResults: boolean;
  /** Format every message the AI generates or edits is shown in (selector in the composer; remembered per browser). */
  displayFormat: Format;

  setDraft: (d: string) => void;
  setSendInputResult: (v: boolean) => void;
  setAlwaysSendInputResult: (on: boolean) => void;
  setShowSuggestions: (on: boolean) => void;
  setOutputHidden: (v: boolean) => void;
  setMobileResults: (v: boolean) => void;
  setDisplayFormat: (f: Format) => void;
  send: (text: string) => Promise<void>;
  stop: () => void;
  reset: () => void;
}

const FORMAT_KEY = 'v2x-chat-format';
const ALWAYS_KEY = 'v2x-chat-send-input-result';
const SUGGESTIONS_KEY = 'v2x-chat-suggestions';

function savedSuggestions(): boolean {
  try {
    return localStorage.getItem(SUGGESTIONS_KEY) !== '0';
  } catch {
    return true;
  }
}

function savedAlways(): boolean {
  try {
    return localStorage.getItem(ALWAYS_KEY) === '1';
  } catch {
    return false;
  }
}

function savedFormat(): Format {
  try {
    const f = localStorage.getItem(FORMAT_KEY);
    if (f && (FORMATS as string[]).includes(f)) return f as Format;
  } catch {
    // storage blocked: default
  }
  return 'JER';
}

let controller: AbortController | null = null;
const uid = () => crypto.randomUUID();

export const useChatStore = create<ChatState>((set, get) => {
  /** Apply a change to the assistant message being streamed (the last one). */
  const patchLast = (fn: (m: ChatMessage) => ChatMessage) =>
    set((s) => {
      const msgs = s.messages.slice();
      msgs[msgs.length - 1] = fn(msgs[msgs.length - 1]);
      return { messages: msgs };
    });

  return {
    messages: [],
    streaming: false,
    remaining: null,
    anonymous: false,
    sendInputResult: savedAlways(),
    alwaysSendInputResult: savedAlways(),
    showSuggestions: savedSuggestions(),
    draft: '',
    outputHidden: false,
    mobileResults: false,
    displayFormat: savedFormat(),

    setDraft: (draft) => set({ draft }),
    setSendInputResult: (sendInputResult) => set({ sendInputResult }),
    setShowSuggestions: (on) => {
      set({ showSuggestions: on });
      try {
        localStorage.setItem(SUGGESTIONS_KEY, on ? '1' : '0');
      } catch {
        // not remembered: fine
      }
    },
    setAlwaysSendInputResult: (on) => {
      set({ alwaysSendInputResult: on, sendInputResult: on });
      try {
        localStorage.setItem(ALWAYS_KEY, on ? '1' : '0');
      } catch {
        // not remembered: fine
      }
    },
    setOutputHidden: (outputHidden) => set({ outputHidden }),
    setMobileResults: (mobileResults) => set({ mobileResults }),
    setDisplayFormat: (displayFormat) => {
      set({ displayFormat });
      try {
        localStorage.setItem(FORMAT_KEY, displayFormat);
      } catch {
        // not remembered: fine
      }
    },

    reset: () => {
      controller?.abort();
      set({ messages: [], streaming: false, draft: '', sendInputResult: get().alwaysSendInputResult });
    },

    stop: () => controller?.abort(),

    send: async (text) => {
      const content = text.trim();
      if (!content || get().streaming) return;
      const token = useAuthStore.getState().token;

      const block = get().sendInputResult ? inputResultBlock() : null;
      const user: ChatMessage = {
        id: uid(),
        role: 'user',
        content,
        sent: block ? `${block}\n\n${content}` : content,
        context: block ? (inputResultSummary() ?? undefined) : undefined,
      };
      const assistant: ChatMessage = { id: uid(), role: 'assistant', content: '', tools: [] };
      const history = [...get().messages, user];
      set({ messages: [...history, assistant], streaming: true, draft: '', outputHidden: false, sendInputResult: get().alwaysSendInputResult });

      controller = new AbortController();
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            client: 'webtools',
            displayFormat: get().displayFormat,
            messages: history
              .filter((m) => m.role === 'user' || m.content)
              .map((m) => ({ role: m.role, content: m.role === 'user' ? (m.sent ?? m.content) : m.content + toolsUsedLine(m.tools) })),
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          let msg = `The chat did not answer (HTTP ${res.status})`;
          let needsLogin = false;
          try {
            const j = await res.json();
            if (j?.error) msg = j.error;
            needsLogin = j?.code === 'login_required';
          } catch {
            // keep the generic message
          }
          if (needsLogin) set({ remaining: 0, anonymous: true });
          patchLast((m) => ({ ...m, error: msg, needsLogin }));
          return;
        }

        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let nl: number;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line) continue;
            let ev: { type: string; [k: string]: unknown };
            try {
              ev = JSON.parse(line);
            } catch {
              continue;
            }
            handleEvent(ev);
          }
        }
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError'))
          patchLast((m) => ({ ...m, error: 'The connection was interrupted.' }));
      } finally {
        controller = null;
        patchLast((m) => ({ ...m, tools: m.tools?.map((t) => ({ ...t, done: true })) }));
        set({ streaming: false });
      }

      function handleEvent(ev: { type: string; [k: string]: unknown }) {
        switch (ev.type) {
          case 'text':
            patchLast((m) => ({ ...m, content: m.content + String(ev.delta ?? '') }));
            break;
          case 'tool':
            patchLast((m) => ({ ...m, tools: [...(m.tools ?? []), { name: String(ev.name), done: false }] }));
            break;
          case 'tool_result': {
            const r = ev as unknown as ToolResult;
            reportActivity('chat', { tool: r.name, error: r.error ? toolErrorText(r.error) : undefined });
            const tab = r.error ? null : tabFromToolResult(r);
            let tabId: string | undefined;
            if (tab) {
              useConverterStore.getState().addTab(tab);
              tabId = useConverterStore.getState().activeTabId ?? undefined;
            }
            patchLast((m) => {
              const tools = (m.tools ?? []).slice();
              const i = tools.findIndex((t) => t.name === r.name && !t.done);
              const call: ToolCall = { name: r.name, args: r.args, done: true, error: r.error ? toolErrorText(r.error) : undefined, tabId };
              if (i >= 0) tools[i] = call;
              else tools.push(call);
              return { ...m, tools };
            });
            break;
          }
          case 'error':
            patchLast((m) => ({ ...m, error: String(ev.message ?? 'Error') }));
            break;
          case 'done':
            set({ remaining: typeof ev.remaining === 'number' ? ev.remaining : null, anonymous: ev.anonymous === true });
            break;
        }
      }
    },
  };
});

/**
 * Entry point from the rest of the tool ("Ask AI" on an error or a result): switch to Ask with the input and the
 * open result included and either send right away or leave the question in the box.
 */
export function askAi(question: string, { send = false }: { send?: boolean } = {}) {
  useUiStore.getState().setInputMode('ask');
  const chat = useChatStore.getState();
  chat.setSendInputResult(true);
  if (send) void chat.send(question);
  else chat.setDraft(question);
}

// ── Keep the conversation across a login round-trip (same idea as the converter snapshot) ─────────────────
// One-shot sessionStorage snapshot written right before leaving for the login page, restored once on return.
// Also brings the user back to Ask mode. Not persistent history (that comes with saved chats).
const SNAPSHOT_KEY = 'v2x-chat-snapshot';

export function snapshotChat() {
  try {
    const { messages, sendInputResult, draft, outputHidden } = useChatStore.getState();
    if (!messages.length && !draft) return;
    const mode = useUiStore.getState().inputMode;
    sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ messages, sendInputResult, draft, outputHidden, mode }));
  } catch {
    // quota / unavailable: the conversation is just lost, as before
  }
}

(function restoreChatSnapshot() {
  try {
    const raw = sessionStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return;
    sessionStorage.removeItem(SNAPSHOT_KEY);
    const s = JSON.parse(raw) as Partial<ChatState> & { mode?: string };
    useChatStore.setState({
      messages: (s.messages ?? []).map((m) => ({ ...m, tools: m.tools?.map((t) => ({ ...t, done: true })) })),
      sendInputResult: s.sendInputResult ?? savedAlways(),
      draft: s.draft ?? '',
      outputHidden: s.outputHidden ?? false,
      // a fresh quota applies once logged in; the next answer reports it
      remaining: null,
      anonymous: false,
    });
    if (s.mode === 'ask') useUiStore.getState().setInputMode('ask');
  } catch {
    // ignore a corrupt snapshot
  }
})();
