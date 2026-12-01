'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Play, Sparkles, Clock } from 'lucide-react';
import { usePlannerStore } from '@/store/usePlannerStore';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import KpiGrid from '@/components/dashboard/KpiGrid';
import StudySchedule from '@/components/dashboard/StudySchedule';
import ReviewQueue from '@/components/dashboard/ReviewQueue';
import PomodoroStation from '@/components/dashboard/PomodoroStation';
import MasteryPanel from '@/components/dashboard/MasteryPanel';
import StreakWidget from '@/components/streak/StreakWidget';
import StudyResources from '@/components/recommendations/StudyResources';
import ConfidenceSlider from '@/components/slider/ConfidenceSlider';
import MobileDashboard from '@/components/dashboard/MobileDashboard';
import { useAuth } from '@/hooks/useAuth';
import { PlanItem, ReviewItemOut, TodayTaskOut } from '@/types';

function mapTasksToPlanItems(tasks: TodayTaskOut[]): PlanItem[] {
  return tasks.map((task) => ({
    id: task.id,
    topic_id: task.topic_id,
    topic: {
      id: task.topic?.id || task.topic_id,
      subject: task.topic?.subject || 'General',
      name: task.topic?.name || task.topic_id,
      priority: 'HIGH',
      difficulty: task.topic?.difficulty || 3,
      confidence_score: 3,
    },
    scheduled_date: task.scheduled_date,
    scheduled_time: task.scheduled_time,
    duration_minutes: task.duration_minutes,
    completed: task.completed,
    priority_tag: task.priority_tag as 'High' | 'Weak Area' | 'Spaced Revision' | 'Regular',
  }));
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, status } = useAuth();
  const {
    userProfile,
    todayTasks,
    upcomingTasks,
    streak,
    readinessScore,
    reviewQueue,
    markTaskComplete,
    fetchDashboardSummary,
    isDashboardLoaded,
  } = usePlannerStore();

  const [ratingTopic, setRatingTopic] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (status === 'authenticated' && user) {
      fetchDashboardSummary();
    }
  }, [status, user, fetchDashboardSummary]);

  const todaySchedule = todayTasks;
  const totalPlannedMinutesCalc = todaySchedule.reduce((sum, task) => sum + task.duration_minutes, 0);
  const completedMinutesCalc = todaySchedule
    .filter((task) => task.completed)
    .reduce((sum, task) => sum + task.duration_minutes, 0);

  const daysUntilExam = userProfile?.exam_date
    ? Math.max(
        0,
        Math.ceil(
          (new Date(userProfile.exam_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const handleRateTask = (task: PlanItem) => {
    const todayTask = todayTasks.find((t) => t.id === task.id);
    const taskName = todayTask?.topic?.name || task.topic?.name || task.topic_id;
    setRatingTopic({ id: task.id, name: taskName });
  };

  const handleSelectReview = (item: ReviewItemOut) => {
    setRatingTopic({ id: item.id, name: item.topic_name });
  };

  const handleConfidenceSubmit = () => {
    if (ratingTopic) {
      markTaskComplete(ratingTopic.id);
      setRatingTopic(null);
    }
  };

  const scheduleForComponents = mapTasksToPlanItems(todaySchedule);
  const upcomingForComponents = mapTasksToPlanItems(upcomingTasks);
  const nextUpTask = todaySchedule.find((t) => !t.completed) || null;

  if (!isDashboardLoaded) {
    return (
      <div className="relative min-h-screen bg-[#09090B] light:bg-slate-50 text-zinc-100 light:text-slate-900 overflow-x-hidden">
        <div className="relative z-10 mx-auto min-h-screen flex items-center justify-center px-4 animate-fade-in">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-400/25 border-t-indigo-400" />
            <p className="text-zinc-400 light:text-slate-500 font-medium text-xs tracking-wide">
              Preparing your focus space...
            </p>
          </div>
        </div>
      </div>
    );
  }

  const allTasks = [...todayTasks, ...upcomingTasks];
  const subjectMap = allTasks.reduce((acc, t) => {
    const subj = t.topic?.subject || 'General';
    if (!acc[subj]) acc[subj] = { total: 0, completed: 0 };
    acc[subj].total += 1;
    if (t.completed) acc[subj].completed += 1;
    return acc;
  }, {} as Record<string, { total: number; completed: number }>);

  const masterySubjects = Object.entries(subjectMap).map(([subject, stats]) => ({
    subject,
    percentage: Math.round((stats.completed / stats.total) * 100),
  }));

  return (
    <div className="relative min-h-screen bg-[#09090B] light:bg-slate-50 text-zinc-100 light:text-slate-900 overflow-x-hidden">
      {/* Subtle Ambient Top Glow (Calm, Low-Contrast) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(99,102,241,0.10),transparent)] light:bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(99,102,241,0.06),transparent)]"
      />

      {/* ===== MOBILE DASHBOARD (< 1024px) ===== */}
      <div className="block lg:hidden">
        <MobileDashboard
          user={user}
          userProfile={userProfile}
          todayTasks={todaySchedule}
          upcomingTasks={upcomingTasks}
          completedTodayMinutes={completedMinutesCalc}
          totalPlannedTodayMinutes={totalPlannedMinutesCalc}
          daysUntilExam={daysUntilExam}
          streak={streak}
          reviewQueueCount={reviewQueue.length}
          onRateTask={handleRateTask}
        />
      </div>

      {/* ===== DESKTOP MINIMAL FOCUS WORKSPACE (>= 1024px) ===== */}
      <div className="hidden lg:block relative z-10 w-full max-w-[1440px] mx-auto px-6 xl:px-10 py-6 xl:py-8 space-y-6 animate-fade-in">
        <DashboardHeader
          userName={user?.full_name || userProfile?.name || 'Student'}
          tasksCount={todaySchedule.length}
          completedTasksCount={todaySchedule.filter((task) => task.completed).length}
          reviewsDueCount={reviewQueue.length}
        />

        <KpiGrid
          userProfile={userProfile}
          schedule={scheduleForComponents}
          completedMinutes={completedMinutesCalc}
          totalPlannedMinutes={totalPlannedMinutesCalc}
          daysUntilExam={daysUntilExam}
          streakCount={streak?.current_streak ?? 0}
          retentionPercent={readinessScore?.probability ?? 0}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-start">
          {/* Primary Focus Column */}
          <main className="lg:col-span-8 space-y-5">
            {/* Calm "Up Next" 1-Click Deep Focus Strip */}
            {nextUpTask ? (
              <section
                aria-label="Next Study Session"
                className="rounded-2xl border border-indigo-500/20 light:border-indigo-200 bg-gradient-to-r from-indigo-500/[0.08] via-zinc-900/60 to-zinc-900/50 light:from-indigo-50/90 light:via-white light:to-white p-5 flex items-center justify-between gap-4 shadow-none light:shadow-sm"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300 light:text-indigo-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 light:bg-indigo-600" />
                      Up Next
                    </span>
                    <span className="text-xs text-zinc-500 light:text-slate-400">·</span>
                    <span className="text-xs font-medium text-zinc-300 light:text-slate-600">
                      {nextUpTask.topic?.subject || 'General'}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-semibold text-zinc-100 light:text-slate-900 truncate">
                    {nextUpTask.topic?.name || nextUpTask.topic_id}
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 light:text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {nextUpTask.scheduled_time} · {nextUpTask.duration_minutes} min deep focus
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => router.push(`/focus?taskId=${encodeURIComponent(nextUpTask.id)}`)}
                  className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer shadow-sm"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Focus</span>
                </button>
              </section>
            ) : todaySchedule.length === 0 ? (
              <section className="rounded-2xl border border-dashed border-white/[0.1] light:border-slate-300 bg-zinc-900/30 light:bg-white/70 p-5 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-zinc-200 light:text-slate-800">
                    Your focus queue is clear
                  </p>
                  <p className="text-xs text-zinc-400 light:text-slate-500">
                    Generate an adaptive study block with AI or add one in the Planner.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => router.push('/ai')}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Plan with AI</span>
                </button>
              </section>
            ) : null}

            <StudySchedule
              onRateTask={handleRateTask}
              schedule={scheduleForComponents}
              upcomingSchedule={upcomingForComponents}
            />

            <ReviewQueue onSelectReview={handleSelectReview} items={reviewQueue} />
          </main>

          {/* Quiet Focus Rail */}
          <aside className="lg:col-span-4 space-y-5">
            <PomodoroStation />
            <StreakWidget streak={streak} completedMinutesToday={completedMinutesCalc} />
            <MasteryPanel subjects={masterySubjects} />
            <StudyResources />
          </aside>
        </div>
      </div>

      <AnimatePresence>
        {ratingTopic && (
          <ConfidenceSlider
            topicName={ratingTopic.name}
            onSubmit={handleConfidenceSubmit}
            onClose={() => setRatingTopic(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
