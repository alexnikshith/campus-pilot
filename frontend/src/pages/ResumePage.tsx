import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Trash2,
  Upload,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { resumeService } from '../services/platformService';
import { ResumeRecord } from '../types/platform';

const ROLES = [
  'Software Development Engineer (SDE-1)',
  'Full Stack Developer',
  'Backend Engineer',
  'Data Science & ML Engineer',
];

export const ResumePage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selected, setSelected] = useState<ResumeRecord | null>(null);
  const [targetRole, setTargetRole] = useState(ROLES[0]);
  const [mode, setMode] = useState<'pdf' | 'text'>('pdf');
  const [resumeTitle, setResumeTitle] = useState('My_Engineering_Resume.txt');
  const [resumeText, setResumeText] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await resumeService.list();
      setResumes(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    } catch {
      toastError('Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }, [selected, toastError]);

  useEffect(() => {
    loadResumes();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const analyzed = await resumeService.uploadPdf(file, targetRole);
      setResumes((prev) => [analyzed, ...prev]);
      setSelected(analyzed);
      toastSuccess(`Resume analyzed! ATS Score: ${analyzed.ats_score}/100`);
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
      setResumeText('');
      toastSuccess(`ATS Scorecard Ready: ${analyzed.ats_score}/100`);
    } catch {
      toastError('Failed to analyze resume text.');
    } finally {
      setUploading(false);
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

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
            <FileText className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">ATS Resume Rubric & Scanner</h1>
        </div>
        <p className="text-sm text-slate-400">
          Upload a PDF resume or paste text for instant 5-dimension ATS compatibility scoring and role keyword gaps.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & History Column */}
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Role Benchmark</label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('pdf')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${mode === 'pdf' ? 'bg-brand-400 text-white font-semibold' : 'text-slate-400'}`}
                >
                  Upload PDF
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${mode === 'text' ? 'bg-brand-400 text-white font-semibold' : 'text-slate-400'}`}
                >
                  Paste Text
                </button>
              </div>

              {mode === 'pdf' ? (
                <label className="block border-2 border-dashed border-slate-700 hover:border-brand-500 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                  <Upload className="w-8 h-8 text-brand-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-100">
                    {uploading ? 'Scanning PDF...' : 'Click to upload Resume PDF'}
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
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
                  />
                  <Button type="submit" variant="primary" size="sm" className="w-full" isLoading={uploading} leftIcon={<Sparkles className="w-4 h-4" />}>
                    Run ATS Analysis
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
                <p className="text-xs text-slate-500 py-4 text-center">No resume scans yet.</p>
              ) : (
                resumes.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-all ${
                      selected?.id === r.id ? 'bg-brand-500/10 border-brand-500/50' : 'bg-slate-850 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">{r.original_filename}</p>
                      <p className="text-[11px] text-slate-400">{new Date(r.created_at).toLocaleDateString()}</p>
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
                        className="p-1 text-slate-500 hover:text-rose-400"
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
                Upload or paste a resume to view your detailed ATS breakdown.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <h2 className="text-lg font-bold text-slate-100">{selected.original_filename}</h2>
                    <p className="text-xs text-slate-400">
                      Target: {selected.analysis_json?.target_role || targetRole} • {selected.analysis_json?.word_count ?? 0} words
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-3xl font-black text-brand-400">{selected.ats_score ?? 0}</span>
                    <span className="text-sm text-slate-500"> / 100</span>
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

                {/* Detected Skills */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Extracted Technical Skills ({selected.extracted_skills.length})
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.extracted_skills.map((sk) => (
                      <Badge key={sk} variant="brand">{sk}</Badge>
                    ))}
                    {selected.extracted_skills.length === 0 && (
                      <span className="text-xs text-slate-500">No standard technical keywords detected.</span>
                    )}
                  </div>
                </div>

                {/* Strengths & Improvements */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-950/15 border border-emerald-500/25 space-y-2">
                    <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Strengths
                    </h4>
                    {(selected.analysis_json?.strengths || []).map((s, i) => (
                      <p key={i} className="text-xs text-slate-300">• {s}</p>
                    ))}
                  </div>
                  <div className="p-4 rounded-xl bg-amber-950/15 border border-amber-500/25 space-y-2">
                    <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" /> Improvements
                    </h4>
                    {(selected.analysis_json?.improvements || []).map((s, i) => (
                      <p key={i} className="text-xs text-slate-300">• {s}</p>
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
