import { NextRequest, NextResponse } from "next/server";
import { summarizeMeetingTranscript } from "@/lib/server/gemini";
import { MemoryItem } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const transcript = String(body.transcript || "").trim();
    const memories: MemoryItem[] = Array.isArray(body.memories) ? body.memories : [];

    if (!transcript || transcript.length < 10) {
      return NextResponse.json(
        { error: "Meeting transcript is too short to summarize." },
        { status: 400 }
      );
    }

    const result = await summarizeMeetingTranscript({ transcript, memories });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Meeting summary failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
