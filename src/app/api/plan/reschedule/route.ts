import { NextResponse } from "next/server";
import { z } from "zod";
import { computeRescheduleOverrides } from "@/lib/planner/engine";

const RescheduleSchema = z.object({
  items: z.array(z.any()),
  todayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dailyLimitMinutes: z.number().positive(),
  daysPerWeek: z.number().int().min(1).max(7),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const overrides = computeRescheduleOverrides(
      parsed.data.items,
      parsed.data.todayKey,
      parsed.data.dailyLimitMinutes,
      parsed.data.daysPerWeek
    );
    return NextResponse.json({ overrides });
  } catch {
    return NextResponse.json({ error: "Reschedule failed" }, { status: 500 });
  }
}

