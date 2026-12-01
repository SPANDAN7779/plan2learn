'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowUpRight, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { usePomodoro } from '@/hooks/usePomodoro';
import { itemEntranceVariants, buttonTapProps } from '@/lib/motion';

export default function PomodoroStation() {
  const router = useRouter();
  const {
    pomodoro,
    startPomodoro,
    pausePomodoro,
    resumePomodoro,
    resetPomodoro,
    switchSession,
  } = usePomodoro();

  useEffect(() => {
    router.prefetch('/focus');
  }, [router]);

  const isStudy = pomodoro.sessionType === 'STUDY';
  const isRunning = pomodoro.status === 'RUNNING';
  const minutes = Math.floor(pomodoro.secondsRemaining / 60);
  const seconds = pomodoro.secondsRemaining % 60;
  const progress =
    pomodoro.totalSeconds > 0
      ? (pomodoro.totalSeconds - pomodoro.secondsRemaining) / pomodoro.totalSeconds
      : 0;

  const timeDisplay = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const handleTogglePlay = () => {
    if (isRunning) {
      pausePomodoro();
    } else if (pomodoro.status === 'PAUSED') {
      resumePomodoro();
    } else {
      startPomodoro();
    }
  };

  const handleEnterFocus = () => {
    router.push('/focus');
  };

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 hover:border-white/[0.12] light:hover:border-slate-300 p-5 transition-colors duration-200 shadow-none light:shadow-sm"
    >
      {/* Mode Switch + Status */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative flex rounded-lg bg-zinc-950/70 p-0.5 border border-white/[0.06] light:bg-slate-100 light:border-slate-200">
          <button
            type="button"
            onClick={() => {
              if (!isStudy) switchSession();
            }}
            className={`relative px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 z-10 cursor-pointer ${
              isStudy
                ? 'text-zinc-100 light:text-slate-900'
                : 'text-zinc-400 hover:text-zinc-200 light:text-slate-500 light:hover:text-slate-800'
            }`}
          >
            {isStudy && (
              <motion.div
                layoutId="dashboard-pomodoro-tab-pill"
                className="absolute inset-0 bg-zinc-800 border border-white/[0.08] rounded-md shadow-sm -z-10 light:bg-white light:border-slate-200"
              />
            )}
            Focus 25m
          </button>
          <button
            type="button"
            onClick={() => {
              if (isStudy) switchSession();
            }}
            className={`relative px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 z-10 cursor-pointer ${
              !isStudy
                ? 'text-amber-200 light:text-amber-800'
                : 'text-zinc-400 hover:text-zinc-200 light:text-slate-500 light:hover:text-slate-800'
            }`}
          >
            {!isStudy && (
              <motion.div
                layoutId="dashboard-pomodoro-tab-pill"
                className="absolute inset-0 bg-amber-500/15 border border-amber-400/20 rounded-md shadow-sm -z-10 light:bg-amber-50 light:border-amber-200"
              />
            )}
            Break 5m
          </button>
        </div>

        <button
          type="button"
          onClick={handleEnterFocus}
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer light:text-indigo-600 light:hover:text-indigo-500"
          title="Open Fullscreen Focus Room"
        >
          <span>Full Room</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Minimal Digital Timer */}
      <div className="mt-5 mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 light:text-slate-400">
            {isStudy ? pomodoro.activeTopic?.subject || 'Deep Work' : 'Recovery'}
          </div>
          <div className="mt-0.5 text-sm font-medium text-zinc-200 light:text-slate-800 truncate">
            {isStudy ? pomodoro.activeTopic?.name || 'Focus Session' : 'Short Break'}
          </div>
        </div>

        <div className="font-mono text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-100 light:text-slate-900 tabular-nums leading-none shrink-0">
          {timeDisplay}
        </div>
      </div>

      {/* Hairline Progress */}
      <div className="h-1 w-full rounded-full bg-white/[0.06] light:bg-slate-100 overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${
            isStudy
              ? 'bg-indigo-400 light:bg-indigo-600'
              : 'bg-amber-400 light:bg-amber-500'
          }`}
          initial={{ width: '0%' }}
          animate={{ width: `${Math.min(progress * 100, 100)}%` }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        />
      </div>

      {/* Tactile Controls */}
      <div className="mt-4 flex items-center gap-2">
        <motion.button
          {...buttonTapProps}
          type="button"
          onClick={handleTogglePlay}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            isRunning
              ? 'bg-white/[0.08] text-zinc-100 hover:bg-white/[0.12] border border-white/[0.08] light:bg-slate-100 light:text-slate-900 light:border-slate-200'
              : isStudy
              ? 'bg-indigo-600 text-white hover:bg-indigo-500'
              : 'bg-amber-500/20 text-amber-200 border border-amber-400/25 hover:bg-amber-500/30 light:bg-amber-100 light:text-amber-900 light:border-amber-300'
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="h-3.5 w-3.5 fill-current" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{pomodoro.status === 'PAUSED' ? 'Resume' : 'Start Timer'}</span>
            </>
          )}
        </motion.button>

        {(pomodoro.status !== 'IDLE' || !isStudy) && (
          <motion.button
            {...buttonTapProps}
            type="button"
            onClick={resetPomodoro}
            title="Reset timer"
            aria-label="Reset timer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-200 cursor-pointer light:bg-white light:border-slate-200 light:text-slate-600 light:hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </motion.button>
        )}

        <motion.button
          {...buttonTapProps}
          type="button"
          onClick={switchSession}
          title="Switch Focus / Break"
          aria-label="Switch session"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-200 cursor-pointer light:bg-white light:border-slate-200 light:text-slate-600 light:hover:bg-slate-50"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </motion.button>
      </div>
    </motion.section>
  );
}
