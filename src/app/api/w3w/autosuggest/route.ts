import { NextRequest, NextResponse } from "next/server";

interface W3WSuggestion {
  country: string;
  nearestPlace: string;
  words: string;
  rank?: number;
  distanceToFocusKm?: number;
  language?: string;
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.WHAT3WORDS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { configured: false, suggestions: [] },
      { status: 200 }
    );
  }

  const rawInput = request.nextUrl.searchParams.get("input") ?? "";
  const input = rawInput.trim().replace(/^\/+/, "");

  if (!input) {
    return NextResponse.json(
      { configured: true, suggestions: [] },
      { status: 200 }
    );
  }

  try {
    const params = new URLSearchParams({
      input,
      "clip-to-country": "GB",
      key: apiKey,
    });

    const upstream = await fetch(
      `https://api.what3words.com/v3/autosuggest?${params.toString()}`,
      {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    );

    const data = (await upstream.json().catch(() => null)) as {
      suggestions?: W3WSuggestion[];
      error?: { code?: string; message?: string };
    } | null;

    if (!upstream.ok) {
      return NextResponse.json(
        {
          configured: true,
          suggestions: [],
          error: data?.error?.message ?? "what3words autosuggest request failed",
        },
        { status: upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502 }
      );
    }

    const suggestions = Array.isArray(data?.suggestions)
      ? data.suggestions.map((item) => ({
          words: item.words,
          nearestPlace: item.nearestPlace,
          country: item.country,
          rank: item.rank,
        }))
      : [];

    return NextResponse.json(
      { configured: true, suggestions },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reach what3words API";
    return NextResponse.json(
      { configured: true, suggestions: [], error: message },
      { status: 502 }
    );
  }
}
