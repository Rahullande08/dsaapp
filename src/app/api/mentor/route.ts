import { NextResponse } from "next/server";
import { z } from "zod";
import { askTopicMentor } from "@/lib/ai";

const MentorSchema = z.object({
  topicTitle: z.string().min(2),
  topicDescription: z.string().min(2),
  whyItMatters: z.string().min(2),
  language: z.string().default("cpp"),
  goal: z.string().default("dsa-interviews"),
  question: z.string().min(2).max(600),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = MentorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid question" }, { status: 400 });
    }
    const result = await askTopicMentor(
      {
        topicTitle: parsed.data.topicTitle,
        topicDescription: parsed.data.topicDescription,
        whyItMatters: parsed.data.whyItMatters,
        language: parsed.data.language,
        goal: parsed.data.goal,
      },
      parsed.data.question
    );
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Mentor request failed" },
      { status: 500 }
    );
  }
}

