import React from 'react';
import { Clock, HelpCircle, Target, ArrowRight, BookOpen } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { AssessmentSummary } from '../../types';

interface AssessmentCardProps {
  assessment: AssessmentSummary;
  onStart: (assessment: AssessmentSummary) => void;
  isStarting?: boolean;
}

export const AssessmentCard: React.FC<AssessmentCardProps> = ({
  assessment,
  onStart,
  isStarting = false,
}) => {
  const getTypeMeta = (type: string) => {
    switch (type) {
      case 'diagnostic':
        return {
          badge: <Badge variant="brand">Diagnostic Baseline</Badge>,
          accent: 'border-t-4 border-t-brand-400',
        };
      case 'subject_mock':
        return {
          badge: <Badge variant="warning">Subject Mock Drill</Badge>,
          accent: 'border-t-4 border-t-amber-400',
        };
      case 'company_mock':
        return {
          badge: <Badge variant="success">Company Simulation</Badge>,
          accent: 'border-t-4 border-t-emerald-500',
        };
      default:
        return {
          badge: <Badge variant="default">Readiness Assessment</Badge>,
          accent: 'border-t-4 border-t-slate-400',
        };
    }
  };

  const meta = getTypeMeta(assessment.assessment_type);
  const passPct = Number(assessment.pass_percentage);
  const subjects = assessment.subjects || [];
  const visibleSubjects = subjects.slice(0, 4);
  const hiddenCount = Math.max(0, subjects.length - visibleSubjects.length);

  return (
    <Card
      className={`group flex flex-col justify-between bg-white border-slate-800 hover:border-brand-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden ${meta.accent}`}
    >
      <CardContent className="p-5 flex flex-col h-full justify-between gap-4">
        <div className="space-y-3.5">
          {/* Top row: Type badge + Duration pill */}
          <div className="flex items-center justify-between gap-2">
            {meta.badge}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-[11px] font-semibold text-slate-300 shrink-0">
              <Clock className="w-3 h-3 text-brand-400" />
              {assessment.duration_minutes} mins
            </span>
          </div>

          {/* Title & Description */}
          <div>
            <h3 className="text-[16px] font-bold text-slate-100 leading-snug line-clamp-2 group-hover:text-brand-400 transition-colors">
              {assessment.title}
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
              {assessment.description}
            </p>
          </div>

          {/* Compact Metric Bar */}
          <div className="grid grid-cols-2 divide-x divide-slate-800 rounded-xl bg-slate-950 border border-slate-800 py-2.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-200 px-2">
              <HelpCircle className="w-3.5 h-3.5 text-brand-400 shrink-0" />
              <span className="whitespace-nowrap">{assessment.total_questions} Questions</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-200 px-2">
              <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="whitespace-nowrap">{Number.isFinite(passPct) ? passPct : assessment.pass_percentage}% to Pass</span>
            </div>
          </div>

          {/* Core Subjects Covered */}
          {subjects.length > 0 && (
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                <span>Core Subjects Covered</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {visibleSubjects.map((subj) => (
                  <span
                    key={subj}
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-950 text-slate-300 border border-slate-800"
                  >
                    {subj}
                  </span>
                ))}
                {hiddenCount > 0 && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-50 text-brand-400 border border-brand-800"
                    title={subjects.slice(4).join(', ')}
                  >
                    +{hiddenCount} more
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA — single crisp line with rightIcon */}
        <div className="pt-3 border-t border-slate-800 mt-auto">
          <Button
            variant="primary"
            className="w-full whitespace-nowrap"
            isLoading={isStarting}
            rightIcon={<ArrowRight className="w-4 h-4 shrink-0" />}
            onClick={() => onStart(assessment)}
          >
            Start Assessment
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
