'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePlannerStore } from '@/store/usePlannerStore';
import { format } from 'date-fns';
import { ArrowUpRight, Calendar, Eye, EyeOff, Sparkles } from 'lucide-react';
import StudyTaskItem from './StudyTaskItem';
import { PlanItem } from '@/types';
import { itemEntranceVariants } from '@/lib/motion';

interface StudyScheduleProps {
  onRateTask?: (task: PlanItem) => void;
  schedule: PlanItem[];
  upcomingSchedule?: PlanItem[];
}

export default function StudySchedule({
  onRateTask,
  schedule,
  upcomingSchedule = [],
}: StudyScheduleProps) {
  const router = useRouter();
  const { toggleTaskComplete, pomodoro } = usePlannerStore();
  const [activeTab, setActiveTab] = useState<'today' | 'upcoming'>('today');
  const [hideCompleted, setHideCompleted] = useState(false);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const matchedSchedule = schedule.filter(
    (task) => !task.scheduled_date || task.scheduled_date.slice(0, 10) === todayStr
  );
  const todaySchedule = matchedSchedule.length > 0 ? matchedSchedule : schedule;

  const displayedList =
    activeTab === 'today'
      ? hideCompleted
        ? todaySchedule.filter((t) => !t.completed)
        : todaySchedule
      : upcomingSchedule;

  const completedCount = todaySchedule.filter((t) => t.completed).length;
  const progressPercent =
    todaySchedule.length > 0
      ? Math.round((completedCount / todaySchedule.length) * 100)
      : 0;

  const handleToggle = (task: PlanItem) => {
    toggleTaskComplete(task.id);
    if (!task.completed && onRateTask) {
      onRateTask(task);
    }
  };

  const handleStartFocus = (task: PlanItem) => {
    router.push(`/focus?taskId=${encodeURIComponent(task.id)}`);
  };

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 overflow-hidden shadow-none light:shadow-sm"
    >
      {/* Clean Minimal Header */}
      <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-white/[0.07] light:border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-base sm:text-lg font-semibold text-zinc-100 light:text-slate-900">
            Study Schedule
          </h2>

          {/* Today / Upcoming Segmented Switch */}
          <div className="inline-flex items-center rounded-lg border border-white/[0.07] bg-zinc-950/60 p-0.5 light:bg-slate-100 light:border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'today'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm light:bg-white light:text-slate-900'
                  : 'text-zinc-400 hover:text-zinc-200 light:text-slate-500 light:hover:text-slate-800'
              }`}
            >
              Today ({todaySchedule.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'upcoming'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm light:bg-white light:text-slate-900'
                  : 'text-zinc-400 hover:text-zinc-200 light:text-slate-500 light:hover:text-slate-800'
              }`}
            >
              Upcoming ({upcomingSchedule.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {activeTab === 'today' && todaySchedule.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setHideCompleted((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer light:bg-slate-50 light:border-slate-200 light:text-slate-600 light:hover:text-slate-900"
                title={hideCompleted ? 'Show completed tasks' : 'Hide completed tasks'}
              >
                {hideCompleted ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{hideCompleted ? 'Show done' : 'Focus view'}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2">
                <span className="text-xs font-mono text-zinc-400 light:text-slate-500 tabular-nums">
                  {completedCount}/{todaySchedule.length}
                </span>
                <div className="w-16 h-1.5 bg-white/[0.06] light:bg-slate-200 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="bg-indigo-400 light:bg-indigo-600 h-full rounded-full"
                  />
                </div>
              </div>
            </>
          )}

          <Link
            href="/planner"
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-white/[0.07] hover:text-white transition-colors light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
          >
            <span>Planner</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
          </Link>
        </div>
      </div>

      {/* Task List */}
      <div className="divide-y divide-white/[0.05] light:divide-slate-100">
        {displayedList.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Calendar className="mx-auto mb-2.5 h-7 w-7 text-zinc-500 light:text-slate-400" />
            <p className="text-sm font-medium text-zinc-200 light:text-slate-800">
              {activeTab === 'today'
                ? hideCompleted && todaySchedule.length > 0
                  ? 'All remaining tasks completed'
                  : 'No sessions scheduled for today'
                : 'No upcoming sessions in the next 14 days'}
            </p>
            <p className="mt-1 text-xs text-zinc-400 light:text-slate-500">
              {activeTab === 'today' && upcomingSchedule.length > 0 && !hideCompleted
                ? `You have ${upcomingSchedule.length} upcoming session${upcomingSchedule.length === 1 ? '' : 's'} lined up.`
                : 'Build or adjust your study blocks anytime in the Planner or AI Assistant.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {activeTab === 'today' && hideCompleted && todaySchedule.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setHideCompleted(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors cursor-pointer light:bg-slate-100 light:border-slate-200 light:text-slate-700"
                >
                  Show completed ({completedCount})
                </button>
              ) : (
                <>
                  <Link
                    href="/planner"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Open Planner
                  </Link>
                  <Link
                    href="/ai"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate with AI
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {displayedList.map((task) => (
              <StudyTaskItem
                key={task.id}
                task={task}
                onToggle={handleToggle}
                onStartFocus={handleStartFocus}
                showDate={activeTab === 'upcoming'}
                isActiveFocus={pomodoro.activeTopic?.id === task.topic.id}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </motion.section>
  );
}
