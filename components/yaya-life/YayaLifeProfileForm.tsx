"use client";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";

type Project = { title: string; description: string; url: string };
type Profile = {
  headline: string;
  bio: string;
  location: string;
  industry: string;
  yearsExperience: number;
  employmentStatus: string;
  workArrangement: string;
  portfolioUrl: string;
  websiteUrl: string;
  linkedinUrl: string;
  githubUrl: string;
  certifications: string[];
  projects: Project[];
  achievementsSummary: string;
  availableForCollab: boolean;
  availableForOpportunities: boolean;
  skills: string[];
  interests: string[];
  visibility: "private" | "community" | "public";
  status: "draft" | "published";
};

const empty: Profile = {
  headline: "",
  bio: "",
  location: "",
  industry: "",
  yearsExperience: 0,
  employmentStatus: "",
  workArrangement: "",
  portfolioUrl: "",
  websiteUrl: "",
  linkedinUrl: "",
  githubUrl: "",
  certifications: [],
  projects: [],
  achievementsSummary: "",
  availableForCollab: false,
  availableForOpportunities: false,
  skills: [],
  interests: [],
  visibility: "private",
  status: "draft",
};

export function YayaLifeProfileForm() {
  const toast = useToast();
  const [profile, setProfile] = useState<Profile>(empty);
  const [skills, setSkills] = useState("");
  const [interests, setInterests] = useState("");
  const [certs, setCerts] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api("/api/yaya-life/profile")
      .then((r) => {
        const p = { ...empty, ...(r.profile ?? {}) };
        setProfile(p);
        setSkills((p.skills ?? []).join(", "));
        setInterests((p.interests ?? []).join(", "));
        setCerts((p.certifications ?? []).join(", "));
      })
      .catch((e) => toast.err(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await api("/api/yaya-life/profile", {
        method: "PATCH",
        json: {
          ...profile,
          yearsExperience: Number(profile.yearsExperience) || 0,
          skills: skills.split(",").map((v) => v.trim()).filter(Boolean),
          interests: interests.split(",").map((v) => v.trim()).filter(Boolean),
          certifications: certs.split(",").map((v) => v.trim()).filter(Boolean),
          projects: profile.projects.filter((x) => x.title.trim()),
        },
      });
      toast.ok("YAYA Life profile saved");
    } catch (e: any) {
      toast.err(e.message);
    }
    setBusy(false);
  };

  if (loading) return <div className="skeleton h-96 rounded-2xl" />;

  return (
    <div className="space-y-6 rounded-2xl border border-white/10 bg-white/[.03] p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Professional headline</label>
          <input className="input" maxLength={120} value={profile.headline} onChange={(e) => setProfile({ ...profile, headline: e.target.value })} placeholder="e.g. Graphic designer and aspiring product manager" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Short biography</label>
          <textarea className="input min-h-28" maxLength={1200} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} placeholder="Briefly describe your strengths, work, and goals." />
        </div>
        <div>
          <label className="label">Industry / field</label>
          <input className="input" maxLength={80} value={profile.industry} onChange={(e) => setProfile({ ...profile, industry: e.target.value })} placeholder="e.g. Software, Design, Accounting" />
        </div>
        <div>
          <label className="label">Location (city or state)</label>
          <input className="input" maxLength={120} value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} placeholder="e.g. Port Harcourt, Rivers" />
        </div>
        <div>
          <label className="label">Years of experience</label>
          <input className="input" type="number" min={0} max={70} value={profile.yearsExperience} onChange={(e) => setProfile({ ...profile, yearsExperience: Number(e.target.value) })} />
        </div>
        <div>
          <label className="label">Employment status</label>
          <select className="input" value={profile.employmentStatus} onChange={(e) => setProfile({ ...profile, employmentStatus: e.target.value })}>
            <option value="">Prefer not to say</option>
            <option value="student">Student</option>
            <option value="intern">Intern</option>
            <option value="employed">Employed</option>
            <option value="self_employed">Self-employed / founder</option>
            <option value="freelancer">Freelancer</option>
            <option value="seeking">Open to work / seeking</option>
          </select>
        </div>
        <div>
          <label className="label">Preferred work arrangement</label>
          <select className="input" value={profile.workArrangement} onChange={(e) => setProfile({ ...profile, workArrangement: e.target.value })}>
            <option value="">Any / not specified</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
            <option value="flexible">Flexible</option>
          </select>
        </div>
        <div>
          <label className="label">Skills (comma-separated)</label>
          <input className="input" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="React, UI design, writing" />
        </div>
        <div>
          <label className="label">Interests (comma-separated)</label>
          <input className="input" value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Technology, entrepreneurship, volunteering" />
        </div>
        <div>
          <label className="label">Certifications (comma-separated)</label>
          <input className="input" value={certs} onChange={(e) => setCerts(e.target.value)} placeholder="e.g. Google UX, ICAN" />
        </div>
      </div>

      <div className="border-t border-white/10 pt-5">
        <h2 className="mb-3 text-sm font-bold">Links & portfolio</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Portfolio URL</label><input className="input" value={profile.portfolioUrl} onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })} placeholder="https://..." /></div>
          <div><label className="label">Personal website</label><input className="input" value={profile.websiteUrl} onChange={(e) => setProfile({ ...profile, websiteUrl: e.target.value })} placeholder="https://..." /></div>
          <div><label className="label">LinkedIn profile</label><input className="input" value={profile.linkedinUrl} onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })} placeholder="https://linkedin.com/in/..." /></div>
          <div><label className="label">GitHub profile</label><input className="input" value={profile.githubUrl} onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })} placeholder="https://github.com/..." /></div>
        </div>
      </div>

      <div className="border-t border-white/10 pt-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold">Portfolio projects</h2>
          {profile.projects.length < 12 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfile({ ...profile, projects: [...profile.projects, { title: "", description: "", url: "" }] })}>
              <Plus className="h-3.5 w-3.5" />Add project
            </button>
          )}
        </div>
        <div className="space-y-3">
          {profile.projects.map((proj, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-white/10 bg-white/[.02] p-3 sm:grid-cols-[1fr_1fr_auto]">
              <input className="input" placeholder="Project title" maxLength={100} value={proj.title} onChange={(e) => setProfile({ ...profile, projects: profile.projects.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)) })} />
              <input className="input" placeholder="Link (https://...)" maxLength={500} value={proj.url} onChange={(e) => setProfile({ ...profile, projects: profile.projects.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)) })} />
              <button type="button" className="btn btn-ghost btn-sm text-red-300" aria-label="Remove project" onClick={() => setProfile({ ...profile, projects: profile.projects.filter((_, i) => i !== idx) })}>
                <Trash2 className="h-4 w-4" />
              </button>
              <input className="input sm:col-span-3" placeholder="Short description (optional)" maxLength={400} value={proj.description} onChange={(e) => setProfile({ ...profile, projects: profile.projects.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)) })} />
            </div>
          ))}
          {profile.projects.length === 0 && <p className="text-xs text-white/65">No projects added yet.</p>}
        </div>
      </div>

      <div className="border-t border-white/10 pt-5">
        <label className="label">Key achievements summary</label>
        <textarea className="input min-h-20" maxLength={800} value={profile.achievementsSummary} onChange={(e) => setProfile({ ...profile, achievementsSummary: e.target.value })} placeholder="Highlight notable milestones, awards, or contributions." />
      </div>

      <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
        <div>
          <label className="label">Profile visibility</label>
          <select className="input" value={profile.visibility} onChange={(e) => setProfile({ ...profile, visibility: e.target.value as Profile["visibility"] })}>
            <option value="private">Private (only you)</option>
            <option value="community">Community (signed-in members)</option>
            <option value="public">Public (visible in Talent Directory)</option>
          </select>
        </div>
        <div>
          <label className="label">Publication status</label>
          <select className="input" value={profile.status} onChange={(e) => setProfile({ ...profile, status: e.target.value as Profile["status"] })}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
        <label className="flex items-center gap-2.5 text-sm text-white/80">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={profile.availableForOpportunities} onChange={(e) => setProfile({ ...profile, availableForOpportunities: e.target.checked })} />
          Available for opportunities
        </label>
        <label className="flex items-center gap-2.5 text-sm text-white/80">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={profile.availableForCollab} onChange={(e) => setProfile({ ...profile, availableForCollab: e.target.checked })} />
          Open to collaboration
        </label>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[.02] p-3 text-xs leading-5 text-white/65">
        <b className="text-white/80">Privacy & safeguarding:</b> Your personal phone number, email address, home address, date of birth, guardian information, and church records are never shown in the Talent Directory.
      </div>

      <button className="btn btn-primary" disabled={busy} onClick={save}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        Save profile
      </button>
    </div>
  );
}
