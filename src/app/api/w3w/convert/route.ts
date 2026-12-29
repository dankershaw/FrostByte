import { NextRequest, NextResponse } from "next/server";

interface W3WConvertResponse {
  words?: string;
  nearestPlace?: string;
  country?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.WHAT3WORDS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  const latParam = request.nextUrl.searchParams.get("lat");
  const lngParam = request.nextUrl.searchParams.get("lng");
  const wordsParam = request.nextUrl.searchParams.get("words");

  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { configured: true, error: "Invalid lat or lng coordinates." },
        { status: 400 }
      );
    }

    try {
      const params = new URLSearchParams({
        coordinates: `${lat},${lng}`,
        key: apiKey,
      });

      const upstream = await fetch(
        `https://api.what3words.com/v3/convert-to-3wa?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        }
      );

      const data = (await upstream.json().catch(() => null)) as W3WConvertResponse | null;

      if (!upstream.ok || !data?.words) {
        return NextResponse.json(
          {
            configured: true,
            error: data?.error?.message ?? "Failed to convert coordinates to 3 word address.",
          },
          { status: upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502 }
        );
      }

      return NextResponse.json(
        {
          configured: true,
          words: data.words,
          nearestPlace: data.nearestPlace ?? "",
          country: data.country ?? "",
          coordinates: data.coordinates ?? { lat, lng },
        },
        { status: 200 }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reach what3words API";
      return NextResponse.json(
        { configured: true, error: message },
        { status: 502 }
      );
    }
  }

  if (wordsParam !== null) {
    const cleanedWords = wordsParam.trim().replace(/^\/+/, "").toLowerCase();
    if (!cleanedWords) {
      return NextResponse.json(
        { configured: true, error: "words parameter must not be empty." },
        { status: 400 }
      );
    }

    try {
      const params = new URLSearchParams({
        words: cleanedWords,
        key: apiKey,
      });

      const upstream = await fetch(
        `https://api.what3words.com/v3/convert-to-coordinates?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        }
      );

      const data = (await upstream.json().catch(() => null)) as W3WConvertResponse | null;

      if (!upstream.ok || !data?.coordinates) {
        return NextResponse.json(
          {
            configured: true,
            error: data?.error?.message ?? "Failed to convert 3 word address to coordinates.",
          },
          { status: upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502 }
        );
      }

      return NextResponse.json(
        {
          configured: true,
          words: data.words ?? cleanedWords,
          nearestPlace: data.nearestPlace ?? "",
          country: data.country ?? "",
          coordinates: data.coordinates,
        },
        { status: 200 }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reach what3words API";
      return NextResponse.json(
        { configured: true, error: message },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    {
      configured: true,
      error: "Provide either lat & lng or words query parameters.",
    },
    { status: 400 }
  );
}
