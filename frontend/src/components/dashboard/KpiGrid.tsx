'use client';

import React from 'react';
import { Clock, Flame, Target, Calendar } from 'lucide-react';
import MetricCard from './MetricCard';
import { PlanItem, UserProfile } from '@/types';

interface KpiGridProps {
  userProfile: UserProfile | null;
  schedule: PlanItem[];
  completedMinutes: number;
  totalPlannedMinutes: number;
  daysUntilExam: number;
  streakCount: number;
  retentionPercent?: number;
}

export default function KpiGrid({
  userProfile,
  schedule,
  completedMinutes,
  totalPlannedMinutes,
  daysUntilExam,
  streakCount,
  retentionPercent = 0,
}: KpiGridProps) {
  const formatHoursMinutes = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  };

  const studyTimeFormatted =
    completedMinutes > 0 ? formatHoursMinutes(completedMinutes) : '0m';
  const studyProgress =
    totalPlannedMinutes > 0
      ? Math.round((completedMinutes / totalPlannedMinutes) * 100)
      : 0;

  const completedTasks = schedule.filter((t) => t.completed).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 xl:gap-4">
      {/* 1. Today's Focus */}
      <MetricCard
        label="Focus Today"
        value={studyTimeFormatted}
        highlightText={totalPlannedMinutes > 0 ? `/ ${formatHoursMinutes(totalPlannedMinutes)}` : undefined}
        context={
          totalPlannedMinutes > 0
            ? `${completedTasks}/${schedule.length} sessions · ${studyProgress}%`
            : 'No sessions scheduled today'
        }
        progress={studyProgress}
        icon={Clock}
        badge={
          totalPlannedMinutes > 0
            ? {
                text:
                  studyProgress >= 100
                    ? 'Goal Done'
                    : `${Math.max(0, totalPlannedMinutes - completedMinutes)}m left`,
                variant: studyProgress >= 100 ? 'emerald' : 'zinc',
              }
            : undefined
        }
      />

      {/* 2. Consistency Streak */}
      <MetricCard
        label="Consistency"
        value={`${streakCount}d`}
        context={streakCount > 0 ? 'Daily momentum active' : 'Finish 1 session to begin'}
        icon={Flame}
        badge={{
          text: streakCount > 0 ? 'On Streak' : 'Start Today',
          variant: streakCount > 0 ? 'emerald' : 'zinc',
        }}
      />

      {/* 3. Exam / Goal Countdown */}
      <MetricCard
        label="Target Countdown"
        value={userProfile?.exam_date ? (daysUntilExam > 0 ? `D-${daysUntilExam}` : 'Today') : '—'}
        context={
          userProfile?.score_goal
            ? `Goal: ${userProfile.score_goal}% target`
            : userProfile?.exam_date
            ? 'Target date locked'
            : 'Set target in Settings'
        }
        icon={Calendar}
        badge={
          userProfile?.exam_date
            ? {
                text: new Date(userProfile.exam_date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                }),
                variant: daysUntilExam > 0 && daysUntilExam <= 21 ? 'amber' : 'zinc',
              }
            : undefined
        }
      />

      {/* 4. Exam Readiness */}
      <MetricCard
        label="Readiness"
        value={retentionPercent > 0 ? `${retentionPercent}%` : '—'}
        context={retentionPercent > 0 ? 'Active recall & coverage' : 'Builds as you complete sessions'}
        icon={Target}
        badge={
          retentionPercent > 0
            ? {
                text: retentionPercent >= 80 ? 'Optimal' : retentionPercent >= 60 ? 'On Track' : 'Building',
                variant: retentionPercent >= 80 ? 'emerald' : 'blue',
              }
            : undefined
        }
      />
    </div>
  );
}
