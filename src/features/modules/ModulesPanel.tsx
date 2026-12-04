import { useCallback, useEffect, useRef, useState } from "react";
import { FileCode2, FileUp, Loader2, LogIn, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/useAuthStore";
import {
  deleteMyModule,
  discardStaged,
  myModules,
  uploadModule,
  uploadStatus,
  type StoredModule,
  type UploadStatus,
} from "@/services/hubClient";
import { signIn } from "@/components/layout/TopBar";

const EMPTY: UploadStatus = {
  staged: [],
  missing: [],
  errors: [],
  saved: [],
  complete: false,
};

/**
 * The user's own ASN.1 modules: drop one or more .asn files (sent one by one to the upload in parts), see what
 * arrived, which imported modules are still missing (and who imports them) and the errors; once nothing is
 * missing the hub stores them together. Below, the stored modules, with delete. Anonymous: asks to sign in.
 * A right-hand panel (NetBeans-style tab), opened from the user menu.
 */
export function ModulesPanel() {
  const { isAuthenticated } = useAuth();
  const [modules, setModules] = useState<StoredModule[] | null>(null);
  const [status, setStatus] = useState<UploadStatus>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([myModules(), uploadStatus()]);
      setModules(m);
      setStatus(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    setError(null);
    setNotice(null);
    setConfirmId(null);
    void refresh();
  }, [isAuthenticated, refresh]);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    let last: UploadStatus | null = null;
    try {
      for (const f of list) last = await uploadModule(await f.text());
      if (last?.complete) {
        setNotice(
          `Saved ${last.saved.length} module${last.saved.length === 1 ? "" : "s"}.`,
        );
        setStatus(EMPTY);
        setModules(await myModules());
      } else if (last) {
        setStatus(last);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      void refresh();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function discard(module?: string) {
    setBusy(true);
    setError(null);
    try {
      setStatus(await discardStaged(module));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setError(null);
    try {
      await deleteMyModule(id);
      setConfirmId(null);
      setModules(await myModules());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const pending =
    status.staged.length > 0 ||
    status.missing.length > 0 ||
    status.errors.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-border px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <FileCode2 className="h-3.5 w-3.5" /> My modules
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-4 p-5 text-sm">
          <p className="text-muted-foreground">
            Your own ASN.1 modules, private to your account. Upload the files
            one by one or all at once: we tell you which imported modules are
            still missing and store them together when nothing is.
          </p>
          {!isAuthenticated ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
              <p>Sign in to upload and keep your own ASN.1 modules.</p>
              <Button onClick={signIn}>
                <LogIn /> Sign in
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div
                role="button"
                tabIndex={0}
                onClick={() => !busy && input.current?.click()}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") &&
                  !busy &&
                  input.current?.click()
                }
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (!busy) void upload(e.dataTransfer.files);
                }}
                className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
                  dragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/60"
                }`}
              >
                {busy ? (
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                ) : (
                  <FileUp className="h-6 w-6 text-primary" />
                )}
                <span>
                  Drop <code>.asn</code> files here or{" "}
                  <span className="text-primary underline-offset-2 hover:underline">
                    choose files
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  Max 2 MB per file
                </span>
                <input
                  ref={input}
                  type="file"
                  multiple
                  accept=".asn,.asn1,.txt,text/plain"
                  className="hidden"
                  onChange={(e) =>
                    e.target.files && void upload(e.target.files)
                  }
                />
              </div>

              {error && <p className="text-destructive">{error}</p>}
              {notice && (
                <p className="text-emerald-600 dark:text-emerald-400">
                  {notice}
                </p>
              )}

              {pending && (
                <section className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium">Pending upload</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void discard()}
                    >
                      Discard all
                    </Button>
                  </div>
                  {status.staged.length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground">Received</p>
                      <ul className="mt-1 flex flex-wrap gap-1.5">
                        {status.staged.map((m) => (
                          <li
                            key={m}
                            className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs"
                          >
                            {m}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void discard(m)}
                              aria-label={`Remove ${m}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {status.missing.length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Still missing (upload these to finish)
                      </p>
                      <ul className="mt-1 space-y-1">
                        {status.missing.map((m) => (
                          <li key={m.module} className="text-xs">
                            <span className="font-medium text-amber-600 dark:text-amber-400">
                              {m.module}
                            </span>
                            {m.importedBy.length > 0 && (
                              <span className="text-muted-foreground">
                                {" "}
                                · imported by {m.importedBy.join(", ")}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {status.errors.length > 0 && (
                    <ul className="space-y-1">
                      {status.errors.map((e, i) => (
                        <li
                          key={i}
                          className="whitespace-pre-wrap break-words text-xs text-destructive"
                        >
                          {e}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              <section className="space-y-2">
                <h3 className="font-medium">Stored</h3>
                {modules === null ? (
                  <p className="text-xs text-muted-foreground">Loading…</p>
                ) : modules.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No modules yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {modules.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center gap-3 px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{m.moduleId}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {m.elementCount} elements ·{" "}
                            {m.uploadedAt.slice(0, 10)} · {m.oid}
                          </p>
                        </div>
                        {confirmId === m.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={() => void remove(m.id)}
                            >
                              Delete
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => setConfirmId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            onClick={() => setConfirmId(m.id)}
                            aria-label={`Delete ${m.moduleId}`}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
