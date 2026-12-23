"use client";
import { Flag, Heart, Loader2, MessageSquare, Plus, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { REPORT_REASONS, REPORT_REASON_LABELS, safeUrl } from "@/lib/yaya-life";

export function CommunityClient({ signedIn, isMod }: { signedIn: boolean; isMod: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [showPost, setShowPost] = useState(false);
  const [showSpace, setShowSpace] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: string; id: string } | null>(null);
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [postForm, setPostForm] = useState({ spaceId: "", title: "", body: "", resourceUrl: "", isAnnouncement: false });
  const [spaceForm, setSpaceForm] = useState({ name: "", description: "", category: "General", rules: "" });
  const [repForm, setRepForm] = useState({ reason: "harassment", details: "" });

  const load = useCallback(() => {
    const sp = spaceId ? `?spaceId=${spaceId}` : "";
    api(`/api/yaya-life/community${sp}`).then((r) => { setData(r); setErr(""); }).catch((e) => setErr(e.message));
  }, [spaceId]);
  useEffect(() => { load(); }, [load]);

  const act = async (body: Record<string, unknown>, msg?: string) => {
    setBusy(true);
    try {
      await api("/api/yaya-life/community", { method: "POST", json: body });
      if (msg) toast.ok(msg);
      load();
      return true;
    } catch (e: any) { toast.err(e.message); return false; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">YAYA Community</h1>
          <p className="mt-1 text-sm text-white/65">Moderated spaces for collaboration and resource sharing. No unrestricted direct messaging.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isMod && <button className="btn btn-ghost" onClick={() => setShowSpace(true)}><Plus className="h-4 w-4" />New space</button>}
          {signedIn && data?.spaces?.length > 0 && (
            <button className="btn btn-primary" onClick={() => { setPostForm({ ...postForm, spaceId: spaceId || data.spaces[0].id }); setShowPost(true); }}>
              <Plus className="h-4 w-4" />New post
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-brand/25 bg-brand/5 p-4 text-xs leading-5 text-white/80">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p><b>Community guidelines:</b> Be respectful, truthful and encouraging. Never share private phone numbers, addresses or unverified financial claims. Use the flag button to report harassment, spam, fraud or unsafe behaviour.</p>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <LoadingRows /> : (
        <div className="space-y-5">
          {data.spaces.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button className={`btn btn-sm ${spaceId === "" ? "btn-primary" : "btn-ghost"}`} onClick={() => setSpaceId("")}>All spaces</button>
              {data.spaces.map((s: any) => (
                <button key={s.id} className={`btn btn-sm ${spaceId === s.id ? "btn-primary" : "btn-ghost"}`} onClick={() => setSpaceId(s.id)}>{s.name}</button>
              ))}
            </div>
          )}

          {data.spaces.length === 0 ? (
            <EmptyState title="No community spaces yet" hint="Moderators can create spaces (Technology, Business, Career, Leadership, etc.) to open discussions." />
          ) : data.posts.length === 0 ? (
            <EmptyState title="No posts yet" hint="Start the first conversation in this space." />
          ) : (
            <div className="space-y-4">
              {data.posts.map((p: any) => (
                <article key={p.id} className="glass space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge">{p.spaceName}</span>
                      {p.isAnnouncement && <span className="badge badge-ok">Announcement</span>}
                      <span className="text-xs text-white/65">{p.authorName} · {new Date(p.createdAt).toLocaleDateString("en-NG", { dateStyle: "medium" })}</span>
                    </div>
                    {signedIn && (
                      <button className="btn btn-ghost btn-sm" aria-label="Report post" onClick={() => setReportTarget({ type: "post", id: p.id })}>
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <h2 className="text-lg font-bold">{p.title}</h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-white/80">{p.body}</p>
                  {safeUrl(p.resourceUrl) && <a href={safeUrl(p.resourceUrl)} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand hover:underline">Shared resource →</a>}
                  <div className="flex items-center gap-3 border-t border-white/10 pt-3 text-xs">
                    <button className="btn btn-ghost btn-sm" disabled={!signedIn} onClick={() => act({ action: "react", postId: p.id })}>
                      <Heart className={`h-3.5 w-3.5 ${p.reacted ? "fill-current text-brand" : ""}`} />{p.reactions}
                    </button>
                    <span className="inline-flex items-center gap-1 text-white/65"><MessageSquare className="h-3.5 w-3.5" />{p.comments.length} comments</span>
                  </div>
                  {p.comments.length > 0 && (
                    <div className="space-y-2 border-l-2 border-white/10 pl-3 text-sm">
                      {p.comments.map((c: any) => (
                        <div key={c.id} className="rounded-xl bg-white/[.03] px-3 py-2">
                          <p className="text-xs text-white/65">{c.authorName}</p>
                          <p className="text-white/85">{c.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {signedIn && (
                    <div className="flex gap-2">
                      <input className="input !py-2 text-xs" placeholder="Write a comment..." value={commentText[p.id] || ""} onChange={(e) => setCommentText({ ...commentText, [p.id]: e.target.value })} />
                      <button className="btn btn-ghost btn-sm shrink-0" disabled={busy || !(commentText[p.id] || "").trim()} onClick={async () => {
                        if (await act({ action: "comment", postId: p.id, body: commentText[p.id] })) setCommentText({ ...commentText, [p.id]: "" });
                      }}>Post</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={showSpace} onClose={() => setShowSpace(false)} title="Create community space">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "create_space", ...spaceForm }, "Space created")) { setShowSpace(false); setSpaceForm({ name: "", description: "", category: "General", rules: "" }); }
        }}>
          <div><label className="label">Name *</label><input className="input" required value={spaceForm.name} onChange={(e) => setSpaceForm({ ...spaceForm, name: e.target.value })} placeholder="e.g. Technology" /></div>
          <div><label className="label">Description</label><textarea className="input min-h-20" value={spaceForm.description} onChange={(e) => setSpaceForm({ ...spaceForm, description: e.target.value })} /></div>
          <div><label className="label">Space rules</label><textarea className="input min-h-16" value={spaceForm.rules} onChange={(e) => setSpaceForm({ ...spaceForm, rules: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create space</button>
        </form>
      </Modal>

      <Modal open={showPost} onClose={() => setShowPost(false)} title="Create a post">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "create_post", ...postForm }, "Post published")) { setShowPost(false); setPostForm({ spaceId: "", title: "", body: "", resourceUrl: "", isAnnouncement: false }); }
        }}>
          <div><label className="label">Space *</label><select className="input" required value={postForm.spaceId} onChange={(e) => setPostForm({ ...postForm, spaceId: e.target.value })}>{data?.spaces?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="label">Title *</label><input className="input" required value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} /></div>
          <div><label className="label">Message *</label><textarea className="input min-h-28" required minLength={5} value={postForm.body} onChange={(e) => setPostForm({ ...postForm, body: e.target.value })} /></div>
          <div><label className="label">Resource link (optional)</label><input className="input" value={postForm.resourceUrl} onChange={(e) => setPostForm({ ...postForm, resourceUrl: e.target.value })} placeholder="https://..." /></div>
          {isMod && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={postForm.isAnnouncement} onChange={(e) => setPostForm({ ...postForm, isAnnouncement: e.target.checked })} />Pin as announcement</label>}
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Publish post</button>
        </form>
      </Modal>

      <Modal open={!!reportTarget} onClose={() => setReportTarget(null)} title="Report content">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!reportTarget) return;
          setBusy(true);
          try {
            await api("/api/yaya-life/reports", { method: "POST", json: { targetType: reportTarget.type, targetId: reportTarget.id, ...repForm } });
            toast.ok("Report submitted to moderators");
            setReportTarget(null);
            setRepForm({ reason: "harassment", details: "" });
          } catch (e: any) { toast.err(e.message); }
          setBusy(false);
        }}>
          <div><label className="label">Reason</label><select className="input" value={repForm.reason} onChange={(e) => setRepForm({ ...repForm, reason: e.target.value })}>{REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABELS[r]}</option>)}</select></div>
          <div><label className="label">Details</label><textarea className="input min-h-20" value={repForm.details} onChange={(e) => setRepForm({ ...repForm, details: e.target.value })} /></div>
          <button className="btn btn-danger" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit report</button>
        </form>
      </Modal>
    </div>
  );
}
