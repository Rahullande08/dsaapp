"use client";

import * as React from "react";
import { useAppState } from "@/components/providers/AppProvider";
import type { GeneratedPlan, GeneratedPlanItem } from "@/lib/planner/engine";
import { toLocalDateKey } from "@/lib/utils";

export function usePlan() {
  const { state, hydrated, setScheduleOverrides } = useAppState();
  const [plan, setPlan] = React.useState<GeneratedPlan | null>(null);
  const [loading, setLoading] = React.useState(false);

  const todayKey = React.useMemo(
    () => toLocalDateKey(new Date(), state.profile?.timezone),
    [state.profile?.timezone]
  );

  React.useEffect(() => {
    if (!hydrated || !state.profile) {
      setPlan(null);
      return;
    }

    const problemStatusMap: Record<
      string,
      { status: "TODO" | "SOLVED_ALONE" | "SOLVED_WITH_HELP" | "NEED_REVISION"; nextRevisionAt?: string }
    > = {};
    for (const [id, rec] of Object.entries(state.problemProgress)) {
      problemStatusMap[id] = {
        status: rec.status,
        nextRevisionAt: rec.nextRevisionAt,
      };
    }

    let cancelled = false;
    setLoading(true);
    fetch("/api/plan/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: state.profile,
        mode: state.mode,
        startDate: state.startDate,
        completedResourceIds: state.completedResourceIds,
        problemStatusMap,
        scheduleOverrides: state.customScheduleOverrides ?? {},
        withAiSummary: false,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.plan) {
          setPlan(data.plan as GeneratedPlan);
        }
      })
      .catch(() => {
        // Keep previous plan if transient error
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    hydrated,
    state.profile,
    state.mode,
    state.startDate,
    state.completedResourceIds,
    state.problemProgress,
    state.customScheduleOverrides,
  ]);

  const rescheduleRemaining = React.useCallback(async () => {
    if (!plan || !state.profile) return;
    const res = await fetch("/api/plan/reschedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: plan.items,
        todayKey,
        dailyLimitMinutes: plan.dailyLimitMinutes,
        daysPerWeek: state.profile.daysPerWeek,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { overrides: Record<string, string> };
      setScheduleOverrides(data.overrides);
    }
  }, [plan, state.profile, todayKey, setScheduleOverrides]);

  const overdueCount = React.useMemo(() => {
    if (!plan) return 0;
    return plan.items.filter(
      (i) =>
        i.itemType !== "REVISE_PROBLEM" &&
        i.status !== "DONE" &&
        i.scheduledDate < todayKey
    ).length;
  }, [plan, todayKey]);

  const todaysItems = React.useMemo<GeneratedPlanItem[]>(() => {
    if (!plan) return [];
    const exactToday = plan.items.filter(
      (i) =>
        i.itemType !== "REVISE_PROBLEM" &&
        i.scheduledDate === todayKey &&
        i.status !== "DONE"
    );
    if (exactToday.length > 0) return exactToday;
    // Otherwise show earliest upcoming incomplete items so user always has a clear next step
    return plan.items
      .filter((i) => i.itemType !== "REVISE_PROBLEM" && i.status !== "DONE")
      .slice(0, 2);
  }, [plan, todayKey]);

  const reviseItems = React.useMemo<GeneratedPlanItem[]>(() => {
    if (!plan) return [];
    return plan.items
      .filter(
        (i) => i.itemType === "REVISE_PROBLEM" && i.scheduledDate <= todayKey
      )
      .slice(0, 3);
  }, [plan, todayKey]);

  return {
    plan,
    loading: !hydrated || loading,
    todayKey,
    overdueCount,
    todaysItems,
    reviseItems,
    rescheduleRemaining,
  };
}

