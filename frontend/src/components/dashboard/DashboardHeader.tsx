'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import Link from 'next/link';
import { Calendar, Sparkles, Focus, Sun, Moon, LayoutGrid } from 'lucide-react';
import { itemEntranceVariants } from '@/lib/motion';
import SettingsButton from '@/components/settings/SettingsButton';
import { useTheme } from '@/lib/theme';
import AppLogo from '@/components/ui/AppLogo';

interface DashboardHeaderProps {
  userName?: string;
  tasksCount: number;
  completedTasksCount: number;
  reviewsDueCount: number;
}

export default function DashboardHeader({
  userName = 'Student',
  tasksCount = 0,
  completedTasksCount = 0,
  reviewsDueCount = 0,
}: DashboardHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const todayFormatted = format(new Date(), 'EEE, MMM d');
  const remainingTasks = Math.max(0, tasksCount - completedTasksCount);
  const displayName = userName?.trim() ? userName.trim().split(' ')[0] : 'Student';

  const getGreetingSummary = () => {
    if (tasksCount === 0) {
      return reviewsDueCount > 0
        ? `${reviewsDueCount} review${reviewsDueCount === 1 ? '' : 's'} queued · Clear schedule today`
        : 'Quiet workspace · Ready when you are';
    }
    if (remainingTasks === 0) {
      return `All ${tasksCount} sessions wrapped up for today`;
    }
    return `${remainingTasks} session${remainingTasks === 1 ? '' : 's'} left today${
      reviewsDueCount > 0 ? ` · ${reviewsDueCount} review${reviewsDueCount === 1 ? '' : 's'} due` : ''
    }`;
  };

  return (
    <motion.header
      variants={itemEntranceVariants}
      className="flex flex-col gap-4 pb-6 border-b border-white/[0.07] light:border-slate-200/80"
    >
      <div className="flex items-center justify-between gap-4">
        {/* Brand + Calm Greeting */}
        <div className="flex items-center gap-3.5 min-w-0">
          <AppLogo size="md" href="/dashboard" priority />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100 light:text-slate-900 truncate">
                Hey, {displayName}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400 light:bg-emerald-50 light:text-emerald-700 light:border-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 light:bg-emerald-500" />
                Focus Mode
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-400 light:text-slate-500 truncate">
              {todayFormatted} · {getGreetingSummary()}
            </p>
          </div>
        </div>

        {/* Center Minimal Navigation Pills */}
        <nav
          aria-label="Workspace Navigation"
          className="hidden xl:flex items-center gap-1 rounded-xl border border-white/[0.07] bg-zinc-900/50 p-1 light:bg-slate-100/80 light:border-slate-200/80"
        >
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-800/90 px-3 text-xs font-medium text-zinc-100 shadow-sm light:bg-white light:text-slate-900"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-indigo-400 light:text-indigo-600" />
            Overview
          </Link>
          <Link
            href="/planner"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 hover:bg-white/[0.04] light:text-slate-600 light:hover:text-slate-900 light:hover:bg-white/60"
          >
            <Calendar className="h-3.5 w-3.5" />
            Planner
          </Link>
          <Link
            href="/ai"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 hover:bg-white/[0.04] light:text-slate-600 light:hover:text-slate-900 light:hover:bg-white/60"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-400/80 light:text-indigo-600" />
            AI Assistant
          </Link>
          <Link
            href="/focus"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 hover:bg-white/[0.04] light:text-slate-600 light:hover:text-slate-900 light:hover:bg-white/60"
          >
            <Focus className="h-3.5 w-3.5" />
            Focus Room
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Compact nav links for lg..xl screens */}
          <div className="flex xl:hidden items-center gap-1.5">
            <Link
              href="/planner"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-zinc-900/60 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
            >
              <Calendar className="h-3.5 w-3.5 text-zinc-400 light:text-slate-500" />
              Planner
            </Link>
            <Link
              href="/ai"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-zinc-900/60 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-400 light:text-indigo-600" />
              AI Assistant
            </Link>
            <Link
              href="/focus"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-zinc-900/60 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
            >
              <Focus className="h-3.5 w-3.5 text-zinc-400 light:text-slate-500" />
              Focus Room
            </Link>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/[0.08] bg-zinc-900/60 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 light:bg-white light:border-slate-200 light:text-slate-600 light:hover:bg-slate-50 light:hover:text-slate-900"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <SettingsButton />
        </div>
      </div>
    </motion.header>
  );
}
