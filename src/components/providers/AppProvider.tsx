"use client";

import * as React from "react";
import type { GoalId, LanguageId, LevelId, PlanMode, SituationId } from "@/config/site";

export interface UserProfileInput {
  language: LanguageId;
  goal: GoalId;
  level: LevelId;
  diagnosticScore?: number;
  knownTopicSlugs: string[];
  hoursPerDay: number;
  daysPerWeek: number;
  durationWeeks: number;
  targetDate?: string;
  situation: SituationId;
  timezone: string;
}

export interface GuestProblemRecord {
  problemId: string;
  topicSlug: string;
  status: "TODO" | "SOLVED_ALONE" | "SOLVED_WITH_HELP" | "NEED_REVISION";
  timeTakenMinutes?: number;
  notes?: string;
  solvedAt?: string;
  nextRevisionAt?: string;
  revisionStage: 0 | 1 | 2 | 3 | 4;
}

export interface GuestChallengeRecord {
  id: string;
  title: string;
  type: "FINISH_PHASE" | "PROBLEM_COUNT" | "COMPLETE_PLAN";
  targetRef: string;
  targetCount: number;
  startDate: string;
  deadlineDate: string;
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
  isPublic: boolean;
  optInLeaderboard: boolean;
  buddyEmail?: string;
}

export interface GuestActivityDay {
  date: string;
  minutesSpent: number;
  problemsSolved: number;
  resourcesCompleted: number;
  streakFreezeUsed?: boolean;
}

export interface LocalWorkspaceState {
  profile: UserProfileInput | null;
  mode: PlanMode;
  startDate: string;
  completedResourceIds: string[];
  problemProgress: Record<string, GuestProblemRecord>;
  challenges: GuestChallengeRecord[];
  activityByDate: Record<string, GuestActivityDay>;
  streakFreezesLeft: number;
  theme: "light" | "dark";
  rtl: boolean;
  analyticsConsent: boolean | null;
  customScheduleOverrides?: Record<string, string>; // itemId -> YYYY-MM-DD
}

const STORAGE_KEY = "roadmentor_workspace_v1";

const DEFAULT_STATE: LocalWorkspaceState = {
  profile: null,
  mode: "BALANCED",
  startDate: new Date().toISOString().slice(0, 10),
  completedResourceIds: [],
  problemProgress: {},
  challenges: [],
  activityByDate: {},
  streakFreezesLeft: 2,
  theme: "light",
  rtl: false,
  analyticsConsent: null,
  customScheduleOverrides: {},
};

interface AppContextValue {
  state: LocalWorkspaceState;
  hydrated: boolean;
  setProfileAndStart: (profile: UserProfileInput, mode?: PlanMode) => void;
  setMode: (mode: PlanMode) => void;
  toggleResourceDone: (resourceId: string, minutes?: number) => void;
  saveProblemProgress: (record: GuestProblemRecord, estimatedMinutes?: number) => void;
  setScheduleOverrides: (overrides: Record<string, string>) => void;
  addChallenge: (challenge: GuestChallengeRecord) => void;
  cancelChallenge: (id: string) => void;
  setTheme: (theme: "light" | "dark") => void;
  setRtl: (rtl: boolean) => void;
  setAnalyticsConsent: (consent: boolean) => void;
  useStreakFreeze: (dateKey: string) => void;
  resetAllLocal: () => void;
}

const AppContext = React.createContext<AppContextValue | null>(null);

function computeNextRevision(
  status: GuestProblemRecord["status"],
  currentStage: number,
  todayKey: string
): { nextRevisionAt?: string; revisionStage: 0 | 1 | 2 | 3 | 4 } {
  if (status === "TODO") return { nextRevisionAt: undefined, revisionStage: 0 };
  if (status === "SOLVED_ALONE" && currentStage === 0) {
    return { nextRevisionAt: undefined, revisionStage: 4 };
  }
  const offsets = [3, 14, 60];
  const nextStage = Math.min(4, currentStage + 1) as 0 | 1 | 2 | 3 | 4;
  if (nextStage >= 4) {
    return { nextRevisionAt: undefined, revisionStage: 4 };
  }
  const days = offsets[Math.max(0, nextStage - 1)] ?? 3;
  const [y, m, d] = todayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return {
    nextRevisionAt: dt.toISOString().slice(0, 10),
    revisionStage: nextStage,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<LocalWorkspaceState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
        setState({ ...DEFAULT_STATE, ...parsed });
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Auto-sync guest workspace to DB or hydrate from DB when signed in
  React.useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    fetch("/api/user/sync")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.authenticated || !data.user) return;
        const serverUser = data.user;
        if (!serverUser.profile && state.profile) {
          fetch("/api/user/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              profile: state.profile,
              mode: state.mode,
              startDate: state.startDate,
              completedResourceIds: state.completedResourceIds,
              problemProgress: state.problemProgress,
              activityByDate: state.activityByDate,
              challenges: state.challenges,
            }),
          }).catch(() => {});
          return;
        }
        if (serverUser.profile && !state.profile) {
          const problemMap: Record<string, GuestProblemRecord> = {};
          for (const pp of serverUser.problemProgress ?? []) {
            problemMap[pp.problemId] = {
              problemId: pp.problemId,
              topicSlug: pp.topicSlug,
              status: pp.status,
              timeTakenMinutes: pp.timeTakenMinutes ?? undefined,
              notes: pp.notes ?? undefined,
              solvedAt: pp.solvedAt ?? undefined,
              nextRevisionAt: pp.nextRevisionAt ?? undefined,
              revisionStage: pp.revisionStage ?? 0,
            };
          }
          const activityMap: Record<string, GuestActivityDay> = {};
          for (const act of serverUser.activityLogs ?? []) {
            activityMap[act.activityDate] = {
              date: act.activityDate,
              minutesSpent: act.minutesSpent,
              problemsSolved: act.problemsSolved,
              resourcesCompleted: act.resourcesCompleted,
              streakFreezeUsed: act.streakFreezeUsed,
            };
          }
          setState((prev) => ({
            ...prev,
            profile: {
              language: serverUser.profile.language,
              goal: serverUser.profile.goal,
              level: serverUser.profile.level,
              diagnosticScore: serverUser.profile.diagnosticScore ?? undefined,
              knownTopicSlugs: serverUser.profile.knownTopicSlugs ?? [],
              hoursPerDay: serverUser.profile.hoursPerDay,
              daysPerWeek: serverUser.profile.daysPerWeek,
              durationWeeks: serverUser.profile.durationWeeks,
              situation: serverUser.profile.situation,
              timezone: serverUser.profile.timezone || "UTC",
            },
            mode: serverUser.roadmaps?.[0]?.mode ?? prev.mode,
            startDate: serverUser.roadmaps?.[0]?.startDate ?? prev.startDate,
            completedResourceIds: (serverUser.resourceProgress ?? []).map(
              (r: { resourceId: string }) => r.resourceId
            ),
            problemProgress: problemMap,
            activityByDate: activityMap,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
    const root = document.documentElement;
    if (state.theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    root.setAttribute("dir", state.rtl ? "rtl" : "ltr");
  }, [state, hydrated]);

  const todayKey = React.useMemo(() => {
    try {
      const tz =
        state.profile?.timezone ||
        Intl.DateTimeFormat().resolvedOptions().timeZone ||
        "UTC";
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [state.profile?.timezone]);

  const setProfileAndStart = React.useCallback(
    (profile: UserProfileInput, mode: PlanMode = "BALANCED") => {
      setState((prev) => ({
        ...prev,
        profile,
        mode,
        startDate: todayKey,
        customScheduleOverrides: {},
      }));
    },
    [todayKey]
  );

  const setMode = React.useCallback((mode: PlanMode) => {
    setState((prev) => ({ ...prev, mode }));
  }, []);

  const toggleResourceDone = React.useCallback(
    (resourceId: string, minutes = 20) => {
      setState((prev) => {
        const exists = prev.completedResourceIds.includes(resourceId);
        const completedResourceIds = exists
          ? prev.completedResourceIds.filter((id) => id !== resourceId)
          : [...prev.completedResourceIds, resourceId];

        fetch("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "resource",
            resourceId,
            topicSlug: "roadmap",
            completed: !exists,
            durationMinutes: minutes,
          }),
        }).catch(() => {});

        const prevDay = prev.activityByDate[todayKey] ?? {
          date: todayKey,
          minutesSpent: 0,
          problemsSolved: 0,
          resourcesCompleted: 0,
        };
        const updatedDay: GuestActivityDay = {
          ...prevDay,
          minutesSpent: Math.max(
            0,
            prevDay.minutesSpent + (exists ? -minutes : minutes)
          ),
          resourcesCompleted: Math.max(
            0,
            prevDay.resourcesCompleted + (exists ? -1 : 1)
          ),
        };
        return {
          ...prev,
          completedResourceIds,
          activityByDate: { ...prev.activityByDate, [todayKey]: updatedDay },
        };
      });
    },
    [todayKey]
  );

  const saveProblemProgress = React.useCallback(
    (record: GuestProblemRecord, estimatedMinutes = 25) => {
      fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "problem",
          problemId: record.problemId,
          topicSlug: record.topicSlug,
          status: record.status,
          timeTakenMinutes: record.timeTakenMinutes,
          notes: record.notes,
          estimatedMinutes,
        }),
      }).catch(() => {});

      setState((prev) => {
        const existing = prev.problemProgress[record.problemId];
        const wasSolved = existing && existing.status !== "TODO";
        const isSolved = record.status !== "TODO";

        const rev =
          record.status === "SOLVED_WITH_HELP" || record.status === "NEED_REVISION"
            ? computeNextRevision(record.status, existing?.revisionStage ?? 0, todayKey)
            : { nextRevisionAt: undefined, revisionStage: isSolved ? (4 as const) : (0 as const) };

        const finalRecord: GuestProblemRecord = {
          ...record,
          solvedAt: isSolved ? record.solvedAt || new Date().toISOString() : undefined,
          nextRevisionAt: rev.nextRevisionAt,
          revisionStage: rev.revisionStage,
        };

        const prevDay = prev.activityByDate[todayKey] ?? {
          date: todayKey,
          minutesSpent: 0,
          problemsSolved: 0,
          resourcesCompleted: 0,
        };

        const deltaSolved = !wasSolved && isSolved ? 1 : wasSolved && !isSolved ? -1 : 0;
        const deltaMins =
          !wasSolved && isSolved
            ? record.timeTakenMinutes || estimatedMinutes
            : 0;

        return {
          ...prev,
          problemProgress: {
            ...prev.problemProgress,
            [record.problemId]: finalRecord,
          },
          activityByDate: {
            ...prev.activityByDate,
            [todayKey]: {
              ...prevDay,
              problemsSolved: Math.max(0, prevDay.problemsSolved + deltaSolved),
              minutesSpent: Math.max(0, prevDay.minutesSpent + deltaMins),
            },
          },
        };
      });
    },
    [todayKey]
  );

  const setScheduleOverrides = React.useCallback(
    (overrides: Record<string, string>) => {
      setState((prev) => ({ ...prev, customScheduleOverrides: overrides }));
    },
    []
  );

  const addChallenge = React.useCallback((challenge: GuestChallengeRecord) => {
    setState((prev) => ({
      ...prev,
      challenges: [challenge, ...prev.challenges],
    }));
  }, []);

  const cancelChallenge = React.useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) =>
        c.id === id ? { ...c, status: "CANCELLED" } : c
      ),
    }));
  }, []);

  const setTheme = React.useCallback((theme: "light" | "dark") => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setRtl = React.useCallback((rtl: boolean) => {
    setState((prev) => ({ ...prev, rtl }));
  }, []);

  const setAnalyticsConsent = React.useCallback((analyticsConsent: boolean) => {
    setState((prev) => ({ ...prev, analyticsConsent }));
  }, []);

  const useStreakFreeze = React.useCallback((dateKey: string) => {
    setState((prev) => {
      if (prev.streakFreezesLeft <= 0) return prev;
      const existing = prev.activityByDate[dateKey] ?? {
        date: dateKey,
        minutesSpent: 0,
        problemsSolved: 0,
        resourcesCompleted: 0,
      };
      return {
        ...prev,
        streakFreezesLeft: prev.streakFreezesLeft - 1,
        activityByDate: {
          ...prev.activityByDate,
          [dateKey]: { ...existing, streakFreezeUsed: true },
        },
      };
    });
  }, []);

  const resetAllLocal = React.useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        hydrated,
        setProfileAndStart,
        setMode,
        toggleResourceDone,
        saveProblemProgress,
        setScheduleOverrides,
        addChallenge,
        cancelChallenge,
        setTheme,
        setRtl,
        setAnalyticsConsent,
        useStreakFreeze,
        resetAllLocal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useAppState must be used inside AppProvider");
  return ctx;
}

