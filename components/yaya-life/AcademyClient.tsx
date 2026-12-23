"use client";
import { Award, BookOpen, CheckCircle2, ExternalLink, Loader2, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { ACADEMY_CATEGORIES, safeUrl } from "@/lib/yaya-life";

export function AcademyClient({ signedIn, canManage }: { signedIn: boolean; canManage: boolean }) {
  const toast = useToast();
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [category, setCategory] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "Technology", instructorName: "", durationLabel: "", level: "beginner", certificateAvailable: false });
  const [lessonForm, setLessonForm] = useState({ title: "", content: "", videoUrl: "", resourceUrl: "", durationMinutes: 15 });

  const load = useCallback(() => {
    const sp = new URLSearchParams();
    if (category) sp.set("category", category);
    api(`/api/yaya-life/academy?${sp}`).then((r) => { setRows(r.rows); setErr(""); }).catch((e) => setErr(e.message));
  }, [category]);

  useEffect(() => { load(); }, [load]);

  const openCourse = async (id: string) => {
    try {
      const r = await api(`/api/yaya-life/academy/${id}`);
      setDetail(r);
    } catch (e: any) { toast.err(e.message); }
  };

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/yaya-life/academy", { method: "POST", json: form });
      toast.ok("Course created");
      setShowCreate(false);
      setForm({ title: "", description: "", category: "Technology", instructorName: "", durationLabel: "", level: "beginner", certificateAvailable: false });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const courseAction = async (courseId: string, body: Record<string, unknown>) => {
    setBusy(true);
    try {
      await api(`/api/yaya-life/academy/${courseId}`, { method: "POST", json: body });
      toast.ok("Updated");
      await openCourse(courseId);
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Skills Academy</h1>
          <p className="mt-1 text-sm text-white/65">Practical courses and learning progress. Completed courses automatically log to your Development Passport.</p>
        </div>
        {canManage && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />New course</button>}
      </div>

      <div className="glass p-4">
        <select className="input sm:max-w-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {ACADEMY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !rows ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No courses available yet" hint="Academy administrators can publish courses and lessons here." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((c) => (
            <article key={c.id} className="glass flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge">{c.category}</span>
                <span className="badge capitalize">{c.level}</span>
                {c.enrollmentStatus === "completed" && <span className="badge badge-ok">Completed</span>}
              </div>
              <div>
                <h2 className="text-lg font-bold">{c.title}</h2>
                <p className="text-xs text-white/65">Instructor: {c.instructorName}{c.durationLabel ? ` · ${c.durationLabel}` : ""}</p>
              </div>
              <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{c.description}</p>
              {c.enrolled && (
                <div>
                  <div className="mb-1 flex justify-between text-xs text-white/70"><span>Progress</span><span>{c.progressPercent}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-brand" style={{ width: `${c.progressPercent}%` }} /></div>
                </div>
              )}
              <button className="btn btn-primary btn-sm mt-auto w-fit" onClick={() => openCourse(c.id)}>
                <BookOpen className="h-3.5 w-3.5" />{c.enrolled ? "Continue learning" : "View course"}
              </button>
            </article>
          ))}
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.course?.title || "Course"} wide>
        {detail && (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-white/80">{detail.course.description}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="badge">{detail.course.category}</span>
              <span className="badge capitalize">{detail.course.level}</span>
              <span className="badge">Instructor: {detail.course.instructorName}</span>
              {!detail.course.accredited && <span className="badge">Non-accredited programme</span>}
            </div>
            {signedIn && !detail.enrollment && (
              <button className="btn btn-primary" disabled={busy} onClick={() => courseAction(detail.course.id, { action: "enroll" })}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}Enrol in course
              </button>
            )}
            {detail.enrollment?.certificateCode && (
              <div className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand/10 p-3 text-sm text-brand">
                <Award className="h-4 w-4" />Completion reference: <span className="font-mono font-bold">{detail.enrollment.certificateCode}</span>
              </div>
            )}
            <div className="space-y-2">
              <h3 className="font-bold">Lessons ({detail.lessons.length})</h3>
              {detail.lessons.map((l: any) => (
                <div key={l.id} className="rounded-xl bg-white/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{l.order}. {l.title} {l.durationMinutes ? <span className="text-xs text-white/65">({l.durationMinutes} min)</span> : null}</p>
                    {detail.enrollment && (
                      <button className={`btn btn-sm ${l.completed ? "btn-primary" : "btn-ghost"}`} disabled={busy} onClick={() => courseAction(detail.course.id, { action: "toggle_lesson", lessonId: l.id })}>
                        <CheckCircle2 className="h-3.5 w-3.5" />{l.completed ? "Done" : "Mark done"}
                      </button>
                    )}
                  </div>
                  {l.content && <p className="mt-2 whitespace-pre-line text-sm text-white/75">{l.content}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {safeUrl(l.videoUrl) && <a href={safeUrl(l.videoUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Watch video <ExternalLink className="h-3 w-3" /></a>}
                    {safeUrl(l.resourceUrl) && <a href={safeUrl(l.resourceUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Resource <ExternalLink className="h-3 w-3" /></a>}
                  </div>
                </div>
              ))}
              {detail.lessons.length === 0 && <p className="text-xs text-white/65">No lessons added yet.</p>}
            </div>
            {detail.course.canManage && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <h3 className="text-sm font-bold">Add lesson</h3>
                <input className="input" placeholder="Lesson title" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
                <textarea className="input min-h-20" placeholder="Lesson content" value={lessonForm.content} onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })} />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className="input" placeholder="Video URL (optional)" value={lessonForm.videoUrl} onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })} />
                  <input className="input" placeholder="Resource URL (optional)" value={lessonForm.resourceUrl} onChange={(e) => setLessonForm({ ...lessonForm, resourceUrl: e.target.value })} />
                </div>
                <button className="btn btn-primary btn-sm" disabled={busy || !lessonForm.title.trim()} onClick={async () => {
                  await courseAction(detail.course.id, { action: "add_lesson", ...lessonForm });
                  setLessonForm({ title: "", content: "", videoUrl: "", resourceUrl: "", durationMinutes: 15 });
                }}>Add lesson</button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create a course" wide>
        <form onSubmit={createCourse} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Course title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="label">Instructor *</label><input className="input" required value={form.instructorName} onChange={(e) => setForm({ ...form, instructorName: e.target.value })} /></div>
            <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{ACADEMY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="label">Level</label><select className="input" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
            <div><label className="label">Duration</label><input className="input" placeholder="e.g. 4 weeks" value={form.durationLabel} onChange={(e) => setForm({ ...form, durationLabel: e.target.value })} /></div>
          </div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.certificateAvailable} onChange={(e) => setForm({ ...form, certificateAvailable: e.target.checked })} />Issue non-accredited completion reference code</label>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create course</button>
        </form>
      </Modal>
    </div>
  );
}
