import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { studyPlanService } from '../services/platformService';
import { StudyPlan, StudyPlanStats, StudyPlanTask } from '../types/platform';

const SUBJECT_OPTIONS = [
  'Operating Systems',
  'Data Structures & Algorithms',
  'DBMS',
  'Computer Networks',
  'Programming Fundamentals',
  'Aptitude',
];

export const StudyPlanPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [stats, setStats] = useState<StudyPlanStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  // Generate Modal
  const [showGenerate, setShowGenerate] = useState(false);
  const [durationDays, setDurationDays] = useState(14);
  const [dailyMinutes, setDailyMinutes] = useState(90);
  const [targetRole, setTargetRole] = useState('Software Development Engineer (SDE-1)');

  // Custom Task Modal
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskSubject, setTaskSubject] = useState('Data Structures & Algorithms');
  const [taskTopic, setTaskTopic] = useState('');
  const [taskDate, setTaskDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [taskMins, setTaskMins] = useState(45);
  const [savingTask, setSavingTask] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [activePlan, statsData] = await Promise.all([
        studyPlanService.getActive(),
        studyPlanService.getStats(),
      ]);
      setPlan(activePlan);
      setStats(statsData);
    } catch {
      toastError('Failed to load study roadmap.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await studyPlanService.generate({
        target_role: targetRole,
        duration_days: durationDays,
        daily_minutes: dailyMinutes,
      });
      setPlan(created);
      setShowGenerate(false);
      toastSuccess('Personalized deterministic study plan generated!');
      const updatedStats = await studyPlanService.getStats();
      setStats(updatedStats);
    } catch {
      toastError('Could not generate study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggle = async (task: StudyPlanTask) => {
    setTogglingId(task.id);
    try {
      await studyPlanService.toggleTask(task.id);
      await loadData();
      toastSuccess(task.status === 'completed' ? 'Task reopened' : 'Task completed!');
    } catch {
      toastError('Could not update task status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleAddTask = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!plan || !taskTitle.trim() || !taskTopic.trim()) {
      toastError('Enter both a task title and topic.');
      return;
    }
    setSavingTask(true);
    try {
      await studyPlanService.addTask(plan.id, {
        title: taskTitle.trim(),
        description: taskDesc.trim() || 'Focused placement preparation task.',
        subject: taskSubject,
        topic: taskTopic.trim(),
        scheduled_date: taskDate,
        estimated_minutes: taskMins,
      });
      setShowAddTask(false);
      setTaskTitle('');
      setTaskDesc('');
      setTaskTopic('');
      toastSuccess('Custom task added to roadmap.');
      await loadData();
    } catch {
      toastError('Failed to add task.');
    } finally {
      setSavingTask(false);
    }
  };

  const groupedTasks = useMemo(() => {
    if (!plan) return [] as [string, StudyPlanTask[]][];
    const filtered = plan.tasks.filter((t) => subjectFilter === 'all' || t.subject === subjectFilter);
    const map = new Map<string, StudyPlanTask[]>();
    filtered.forEach((t) => {
      const list = map.get(t.scheduled_date) || [];
      list.push(t);
      map.set(t.scheduled_date, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [plan, subjectFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <CalendarRange className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
              Deterministic Study Planner
            </h1>
          </div>
          <p className="text-sm text-slate-400">
            Adaptive daily study schedule built deterministically from your diagnostic assessment gaps.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {plan && (
            <Button variant="outline" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowAddTask(true)}>
              Add Task
            </Button>
          )}
          <Button variant="primary" size="sm" leftIcon={<Sparkles className="w-4 h-4" />} onClick={() => setShowGenerate(true)}>
            {plan ? 'Regenerate Plan' : 'Generate Study Plan'}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Roadmap Progress</span>
              <TrendingUp className="w-4 h-4 text-brand-400" />
            </div>
            <p className="text-2xl font-black text-slate-100">{stats?.completion_percentage ?? 0}%</p>
            <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-brand-400 rounded-full transition-all"
                style={{ width: `${Math.min(100, stats?.completion_percentage ?? 0)}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Tasks Completed</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400">
              {stats?.completed_tasks ?? 0}
              <span className="text-sm text-slate-500 font-medium"> / {stats?.total_tasks ?? 0}</span>
            </p>
            <span className="text-[11px] text-slate-500">{stats?.pending_tasks ?? 0} remaining</span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Today&apos;s Load</span>
              <Target className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-slate-100">
              {stats?.today_completed_count ?? 0}
              <span className="text-sm text-slate-500 font-medium"> / {stats?.today_tasks_count ?? 0}</span>
            </p>
            <span className="text-[11px] text-slate-500">Scheduled for today</span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Study Streak</span>
              <Flame className="w-4 h-4 text-orange-400" />
            </div>
            <p className="text-2xl font-black text-orange-400">{stats?.streak_days ?? 0} Days</p>
            <span className="text-[11px] text-slate-500">Daily momentum</span>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : !plan ? (
        <Card className="border-dashed border-slate-700">
          <CardContent className="p-12 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center">
              <CalendarRange className="w-7 h-7 text-brand-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-100">No Active Study Plan Yet</h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Generate a personalized daily roadmap prioritized automatically from your latest diagnostic assessment performance and target role.
            </p>
            <Button variant="primary" leftIcon={<Sparkles className="w-4 h-4" />} onClick={() => setShowGenerate(true)}>
              Generate My Roadmap
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Active Plan Summary Banner */}
          <Card className="bg-slate-900 border-brand-800">
            <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">Active Plan</Badge>
                  <Badge variant="outline">{plan.target_role}</Badge>
                </div>
                <h2 className="text-lg font-bold text-slate-100">{plan.title}</h2>
                <p className="text-xs text-slate-400">
                  {plan.start_date} to {plan.end_date} • {plan.total_tasks} tasks scheduled
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSubjectFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    subjectFilter === 'all' ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-800 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  All
                </button>
                {Array.from(new Set(plan.tasks.map((t) => t.subject))).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                      subjectFilter === subj ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-800 text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Daily Schedule Groups */}
          <div className="space-y-4">
            {groupedTasks.map(([dateKey, dayTasks]) => (
              <div key={dateKey} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-300 px-1">
                  <span className="w-2 h-2 rounded-full bg-brand-400" />
                  <span>{dateKey}</span>
                  <span className="text-slate-500 font-normal">
                    ({dayTasks.filter((t) => t.status === 'completed').length}/{dayTasks.length} done)
                  </span>
                </div>
                <div className="grid gap-2.5">
                  {dayTasks.map((task) => {
                    const isDone = task.status === 'completed';
                    return (
                      <div
                        key={task.id}
                        className={`p-4 rounded-2xl border transition-all flex items-start justify-between gap-4 ${
                          isDone
                            ? 'bg-emerald-950/15 border-emerald-500/25'
                            : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggle(task)}
                          disabled={togglingId === task.id}
                          className="mt-0.5 text-slate-400 hover:text-emerald-400 transition-colors shrink-0"
                          aria-label={isDone ? 'Reopen task' : 'Complete task'}
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h4 className={`text-sm font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-100'}`}>
                              {task.title}
                            </h4>
                            <Badge variant={isDone ? 'success' : 'brand'}>{task.subject}</Badge>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">{task.description}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-slate-400 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{task.estimated_minutes}m</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Generate Plan Modal */}
      <Modal
        isOpen={showGenerate}
        onClose={() => setShowGenerate(false)}
        title="Generate Deterministic Study Plan"
        description="Uses your latest diagnostic assessment breakdown to weight weak subjects highest."
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowGenerate(false)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={generating} onClick={handleGenerate}>
              Generate Roadmap
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Target Placement Role"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Duration (Days)"
              type="number"
              min={3}
              max={60}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
            />
            <Input
              label="Daily Target (Minutes)"
              type="number"
              min={30}
              max={360}
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
            />
          </div>
        </div>
      </Modal>

      {/* Add Custom Task Modal */}
      <Modal
        isOpen={showAddTask}
        onClose={() => setShowAddTask(false)}
        title="Add Custom Study Task"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowAddTask(false)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={savingTask} onClick={handleAddTask}>
              Save Task
            </Button>
          </div>
        }
      >
        <form onSubmit={handleAddTask} className="space-y-3">
          <Input label="Task Title" required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g., Solve 5 Dynamic Programming problems" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject</label>
              <select
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Input label="Topic" required value={taskTopic} onChange={(e) => setTaskTopic(e.target.value)} placeholder="e.g., Memoization" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Scheduled Date" type="date" required value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
            <Input label="Estimated Minutes" type="number" min={10} max={360} value={taskMins} onChange={(e) => setTaskMins(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Description</label>
            <textarea
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              rows={2}
              placeholder="Optional study notes or checklist..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
