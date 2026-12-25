import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { resumeService } from '../services/platformService';
import { ResumeRecord, ResumeRoleOption } from '../types/platform';

const FALLBACK_ROLES: ResumeRoleOption[] = [
  { department: 'CSE / IT & Software', role: 'Software Development Engineer (SDE-1)', skills: [] },
  { department: 'CSE / IT & Software', role: 'Full Stack Developer', skills: [] },
  { department: 'CSE / IT & Software', role: 'Backend Engineer', skills: [] },
  { department: 'CSE / IT & Software', role: 'Frontend Developer', skills: [] },
  { department: 'CSE / IT & Software', role: 'Mobile App Developer (Android / Flutter)', skills: [] },
  { department: 'CSE / IT & Software', role: 'QA / Test Automation Engineer', skills: [] },
  { department: 'Data, AI & Security', role: 'Data Science & ML Engineer', skills: [] },
  { department: 'Data, AI & Security', role: 'AI / GenAI Engineer', skills: [] },
  { department: 'Data, AI & Security', role: 'Data Analyst / BI Engineer', skills: [] },
  { department: 'Data, AI & Security', role: 'Cybersecurity Analyst', skills: [] },
  { department: 'Cloud & DevOps', role: 'Cloud & DevOps Engineer', skills: [] },
  { department: 'Cloud & DevOps', role: 'Site Reliability Engineer (SRE)', skills: [] },
  { department: 'ECE (Electronics & Comm.)', role: 'Embedded Systems Engineer (ECE)', skills: [] },
  { department: 'ECE (Electronics & Comm.)', role: 'VLSI / RTL Design Engineer (ECE)', skills: [] },
  { department: 'ECE (Electronics & Comm.)', role: 'Signal Processing & Telecom Engineer (ECE)', skills: [] },
  { department: 'ECE (Electronics & Comm.)', role: 'IoT & Firmware Engineer (ECE)', skills: [] },
  { department: 'EEE (Electrical & Electronics)', role: 'Power Systems Engineer (EEE)', skills: [] },
  { department: 'EEE (Electrical & Electronics)', role: 'Electrical Design & Control Engineer (EEE)', skills: [] },
  { department: 'EEE (Electrical & Electronics)', role: 'EV & Power Electronics Engineer (EEE)', skills: [] },
  { department: 'Mechanical & Robotics', role: 'Mechanical Design Engineer (CAD/CAE)', skills: [] },
  { department: 'Mechanical & Robotics', role: 'Robotics & Automation Engineer', skills: [] },
  { department: 'Civil & Structural', role: 'Civil & Structural Engineer', skills: [] },
  { department: 'Product & Business', role: 'Product Analyst / Associate PM', skills: [] },
  { department: 'Product & Business', role: 'Business / Technology Consultant', skills: [] },
];

export const ResumePage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [roles, setRoles] = useState<ResumeRoleOption[]>(FALLBACK_ROLES);
  const [selected, setSelected] = useState<ResumeRecord | null>(null);
  const [targetRole, setTargetRole] = useState(FALLBACK_ROLES[0].role);
  const [compareRole, setCompareRole] = useState(FALLBACK_ROLES[0].role);
  const [mode, setMode] = useState<'pdf' | 'text'>('pdf');
  const [resumeTitle, setResumeTitle] = useState('My_Engineering_Resume.txt');
  const [resumeText, setResumeText] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);

  const groupedRoles = useMemo(() => {
    const map = new Map<string, ResumeRoleOption[]>();
    for (const r of roles) {
      const group = map.get(r.department) || [];
      group.push(r);
      map.set(r.department, group);
    }
    return Array.from(map.entries());
  }, [roles]);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const [list, roleCatalog] = await Promise.all([
        resumeService.list(),
        resumeService.listRoles().catch(() => FALLBACK_ROLES),
      ]);
      setResumes(list);
      if (roleCatalog.length > 0) setRoles(roleCatalog);
      if (list.length > 0) {
        setSelected((prev) => {
          const next = prev ? list.find((item) => item.id === prev.id) || list[0] : list[0];
          setCompareRole(next.analysis_json?.target_role || targetRole);
          return next;
        });
      }
    } catch {
      toastError('Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }, [targetRole, toastError]);

  useEffect(() => {
    loadResumes();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectResume = (r: ResumeRecord) => {
    setSelected(r);
    setCompareRole(r.analysis_json?.target_role || targetRole);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const analyzed = await resumeService.uploadPdf(file, targetRole);
      setResumes((prev) => [analyzed, ...prev]);
      setSelected(analyzed);
      setCompareRole(analyzed.analysis_json?.target_role || targetRole);
      toastSuccess(`Resume analyzed for ${targetRole}! Score: ${analyzed.ats_score}/100`);
    } catch {
      toastError('Upload failed. Ensure it is a valid text-based PDF under 5 MB.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAnalyzeText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resumeText.trim().length < 40) {
      toastError('Please paste at least 40 characters of resume content.');
      return;
    }
    setUploading(true);
    try {
      const analyzed = await resumeService.analyzeText({
        title: resumeTitle.trim() || 'Resume.txt',
        resume_text: resumeText,
        target_role: targetRole,
      });
      setResumes((prev) => [analyzed, ...prev]);
      setSelected(analyzed);
      setCompareRole(analyzed.analysis_json?.target_role || targetRole);
      setResumeText('');
      toastSuccess(`ATS Scorecard Ready: ${analyzed.ats_score}/100`);
    } catch {
      toastError('Failed to analyze resume text.');
    } finally {
      setUploading(false);
    }
  };

  const handleReanalyze = async () => {
    if (!selected) return;
    setReanalyzing(true);
    try {
      const updated = await resumeService.reanalyze(selected.id, compareRole);
      setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelected(updated);
      toastSuccess(`Re-scored for ${compareRole}: ${updated.ats_score}/100`);
    } catch {
      toastError('Failed to re-score resume for this role.');
    } finally {
      setReanalyzing(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await resumeService.remove(id);
      setResumes((prev) => prev.filter((r) => r.id !== id));
      if (selected?.id === id) setSelected(null);
      toastSuccess('Resume deleted.');
    } catch {
      toastError('Failed to delete resume.');
    }
  };

  const fitBadgeVariant = (verdict?: string) => {
    if (verdict === 'Strong Match' || verdict === 'Good Match') return 'success';
    if (verdict === 'Moderate Match') return 'warning';
    return 'danger';
  };

  const matchedSkills = selected?.analysis_json?.matched_role_skills || [];
  const missingSkills = selected?.analysis_json?.missing_role_skills || [];
  const extraSkills =
    selected?.analysis_json?.extra_skills ||
    (selected?.extracted_skills || []).filter((s) => !matchedSkills.includes(s));
  const matchPct =
    selected?.analysis_json?.role_skill_match_pct ??
    (matchedSkills.length + missingSkills.length > 0
      ? Math.round((matchedSkills.length / (matchedSkills.length + missingSkills.length)) * 100)
      : 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
            <FileText className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">ATS Resume Rubric &amp; Scanner</h1>
        </div>
        <p className="text-sm text-slate-400">
          Compare your resume skills against {roles.length} campus placement roles across CSE/IT, AI, Cloud, ECE, EEE, Mechanical, Civil &amp; Product.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & History Column */}
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Target Role Benchmark ({roles.length} roles across all depts)
                </label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                >
                  {groupedRoles.map(([dept, items]) => (
                    <optgroup key={dept} label={dept}>
                      {items.map((item) => (
                        <option key={item.role} value={item.role}>
                          {item.role}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('pdf')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${mode === 'pdf' ? 'bg-brand-400 text-white' : 'text-slate-400'}`}
                >
                  Upload PDF
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${mode === 'text' ? 'bg-brand-400 text-white' : 'text-slate-400'}`}
                >
                  Paste Text
                </button>
              </div>

              {mode === 'pdf' ? (
                <label className="block border-2 border-dashed border-slate-700 hover:border-brand-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-950/50">
                  <Upload className="w-8 h-8 text-brand-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-100">
                    {uploading ? 'Scanning PDF & matching role skills...' : 'Click to upload Resume PDF'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Magic-byte validated • Max 5 MB</p>
                  <input type="file" accept=".pdf" onChange={handleFileUpload} disabled={uploading} className="hidden" />
                </label>
              ) : (
                <form onSubmit={handleAnalyzeText} className="space-y-3">
                  <Input label="Label" value={resumeTitle} onChange={(e) => setResumeTitle(e.target.value)} />
                  <textarea
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    rows={6}
                    placeholder="Paste your full resume text here (education, skills, projects, experience, contact info)..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                  />
                  <Button type="submit" variant="primary" size="sm" className="w-full" isLoading={uploading} leftIcon={<Sparkles className="w-4 h-4" />}>
                    Run Role-Based ATS Analysis
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Saved Scans ({resumes.length})</h3>
              {loading ? (
                <Skeleton className="h-20 w-full" />
              ) : resumes.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No resume scans yet.</p>
              ) : (
                resumes.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => handleSelectResume(r)}
                    className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-all ${
                      selected?.id === r.id
                        ? 'bg-brand-50 border-brand-400'
                        : 'bg-slate-950 border-slate-800 hover:border-brand-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">{r.original_filename}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {r.analysis_json?.target_role || 'General'} • {new Date(r.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={Number(r.ats_score) >= 75 ? 'success' : Number(r.ats_score) >= 50 ? 'warning' : 'danger'}>
                        {r.ats_score ?? 0}
                      </Badge>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(r.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-500"
                        aria-label="Delete resume"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Scorecard Column */}
        <div className="lg:col-span-7">
          {!selected ? (
            <Card>
              <CardContent className="p-12 text-center text-slate-400 text-sm">
                Upload or paste a resume to compare skills against your target department job role.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-100 truncate">{selected.original_filename}</h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <Badge variant="brand">{selected.analysis_json?.target_role || targetRole}</Badge>
                      {selected.analysis_json?.department && (
                        <Badge variant="outline">{selected.analysis_json.department}</Badge>
                      )}
                      {selected.analysis_json?.fit_verdict && (
                        <Badge variant={fitBadgeVariant(selected.analysis_json.fit_verdict)}>
                          {selected.analysis_json.fit_verdict}
                        </Badge>
                      )}
                      <span className="text-[11px] text-slate-400">{selected.analysis_json?.word_count ?? 0} words</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-3xl font-black text-brand-400">{selected.ats_score ?? 0}</span>
                    <span className="text-sm text-slate-400"> / 100</span>
                  </div>
                </div>

                {/* Instant Re-score for Another Role */}
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-brand-400" /> Compare Role:
                  </span>
                  <select
                    value={compareRole}
                    onChange={(e) => setCompareRole(e.target.value)}
                    className="flex-1 rounded-lg bg-white border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                  >
                    {groupedRoles.map(([dept, items]) => (
                      <optgroup key={dept} label={dept}>
                        {items.map((item) => (
                          <option key={item.role} value={item.role}>
                            {item.role}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={reanalyzing}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={handleReanalyze}
                  >
                    Re-score
                  </Button>
                </div>

                {/* Role Skill Comparison */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Role Skill Comparison ({matchedSkills.length}/{matchedSkills.length + missingSkills.length} required skills)
                    </h4>
                    <span className="text-xs font-black text-brand-400">{matchPct}% Match</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        matchPct >= 70 ? 'bg-emerald-500' : matchPct >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${matchPct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Matched Skills ({matchedSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {matchedSkills.length > 0 ? (
                          matchedSkills.map((sk) => (
                            <Badge key={sk} variant="success">{sk}</Badge>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">No core role skills matched yet.</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Missing Role Skills ({missingSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {missingSkills.length > 0 ? (
                          missingSkills.map((sk) => (
                            <Badge key={sk} variant="danger">{sk}</Badge>
                          ))
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-medium">All core skills matched!</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dimension Bars */}
                {selected.analysis_json?.dimension_scores && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {Object.entries(selected.analysis_json.dimension_scores).map(([key, val]) => {
                      const pct = Math.round((val.score / val.max) * 100);
                      return (
                        <div key={key} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-slate-300 capitalize">{key.replace('_', ' ')}</span>
                            <span className="font-bold text-slate-100">{val.score}/{val.max}</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Other Detected Skills */}
                {extraSkills.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Additional Skills Detected ({extraSkills.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {extraSkills.map((sk) => (
                        <Badge key={sk} variant="default">{sk}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strengths & Improvements */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <h4 className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Strengths
                    </h4>
                    {(selected.analysis_json?.strengths || []).map((s, i) => (
                      <p key={i} className="text-xs text-slate-200">• {s}</p>
                    ))}
                  </div>
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <h4 className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" /> Improvements
                    </h4>
                    {(selected.analysis_json?.improvements || []).map((s, i) => (
                      <p key={i} className="text-xs text-slate-200">• {s}</p>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
