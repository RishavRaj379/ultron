import { NextRequest, NextResponse } from "next/server";

// Free-tier compatible deep voice fallback ("Adam") if user's library voice returns 402
const FALLBACK_VOICE_ID = "pNInz6obpgDQGcFmaJgB";

async function callElevenLabs(voiceId: string, apiKey: string, text: string) {
  return fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}/stream?optimize_streaming_latency=3`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.8,
          style: 0.35,
          use_speaker_boost: true,
        },
      }),
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || FALLBACK_VOICE_ID;

    if (!apiKey) {
      return NextResponse.json(
        { error: "ELEVENLABS_API_KEY is not configured." },
        { status: 503 }
      );
    }

    const { text } = await req.json();
    const cleanText = String(text || "").trim();
    if (!cleanText) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 });
    }

    let upstream = await callElevenLabs(voiceId, apiKey, cleanText);

    // If custom library voice requires a paid plan (402) or isn't found (404), fall back to Adam
    if ((upstream.status === 402 || upstream.status === 404) && voiceId !== FALLBACK_VOICE_ID) {
      upstream = await callElevenLabs(FALLBACK_VOICE_ID, apiKey, cleanText);
    }

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => "ElevenLabs TTS failed");
      return NextResponse.json(
        { error: `ElevenLabs error (${upstream.status}): ${errText}` },
        { status: upstream.status || 502 }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "TTS streaming failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
