import { NextRequest, NextResponse } from "next/server";
import { summarizeMeeting } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { transcript?: string };
    const transcript = body.transcript?.trim();
    if (!transcript || transcript.length < 10) {
      return NextResponse.json(
        { error: "Transcript is too short to summarize." },
        { status: 400 }
      );
    }

    const result = await summarizeMeeting(transcript);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to summarize meeting";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
