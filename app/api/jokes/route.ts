import { NextResponse } from "next/server";

export const runtime = "edge";

const FALLBACK_JOKES = [
  "Why don't skeletons fight each other? They don't have the guts.",
  "I told my wife she was drawing her eyebrows too high. She looked surprised.",
  "Why did the scarecrow win an award? Because he was outstanding in his field.",
  "I'm reading a book about anti-gravity. It's impossible to put down."
];

type JokeResult = {
  joke: string;
  source: string;
  category?: string;
};

async function fromIcanHaz(term: string | undefined): Promise<JokeResult | null> {
  const endpoint = term
    ? `https://icanhazdadjoke.com/search?term=${encodeURIComponent(term)}`
    : "https://icanhazdadjoke.com/";

  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
      "User-Agent": "agentic-7675ab72 (https://agentic-7675ab72.vercel.app/)"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();

  if (term) {
    if (!data?.results?.length) {
      return null;
    }
    const sorted = data.results.sort((a: { score?: number; length: number }, b: { score?: number; length: number }) => {
      const scoreA = (a.score ?? 0) - Math.abs((term?.length ?? 0) - a.length);
      const scoreB = (b.score ?? 0) - Math.abs((term?.length ?? 0) - b.length);
      return scoreB - scoreA;
    });
    return {
      joke: sorted[0].joke,
      source: "icanhazdadjoke",
      category: "dad"
    };
  }

  return {
    joke: data?.joke ?? "",
    source: "icanhazdadjoke",
    category: "dad"
  };
}

async function fromOfficialJoke(term: string | undefined): Promise<JokeResult | null> {
  const categories = ["general", "programming", "knock-knock"];
  const endpoint = term
    ? "https://official-joke-api.appspot.com/jokes/search?term=" + encodeURIComponent(term)
    : `https://official-joke-api.appspot.com/jokes/${categories[Math.floor(Math.random() * categories.length)]}/random`;

  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) {
    return null;
  }
  const data = await response.json();

  if (term) {
    if (!Array.isArray(data) || !data.length) return null;
    const best = data.sort((a, b) => (b.punchline.length + b.setup.length) - (a.punchline.length + a.setup.length))[0];
    return {
      joke: `${best.setup} ${best.punchline}`.trim(),
      source: "official-joke-api",
      category: best.type ?? "general"
    };
  }

  const [joke] = Array.isArray(data) ? data : [data];
  if (!joke) return null;
  return {
    joke: `${joke.setup} ${joke.punchline}`.trim(),
    source: "official-joke-api",
    category: joke.type ?? "general"
  };
}

async function fromChuckNorris(term: string | undefined): Promise<JokeResult | null> {
  const endpoint = term
    ? `https://api.chucknorris.io/jokes/search?query=${encodeURIComponent(term)}`
    : "https://api.chucknorris.io/jokes/random";
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) {
    return null;
  }
  const data = await response.json();

  if (term) {
    if (!data?.result?.length) return null;
    const choice = data.result[Math.floor(Math.random() * data.result.length)];
    return {
      joke: choice.value,
      source: "chucknorris.io",
      category: choice.categories?.[0] ?? "chuck"
    };
  }

  return {
    joke: data?.value ?? "",
    source: "chucknorris.io",
    category: data?.categories?.[0] ?? "chuck"
  };
}

async function pickBest(term: string | undefined): Promise<JokeResult> {
  const attempts = await Promise.allSettled([
    fromIcanHaz(term),
    fromOfficialJoke(term),
    fromChuckNorris(term)
  ]);

  const valid = attempts
    .filter((entry): entry is PromiseFulfilledResult<JokeResult | null> => entry.status === "fulfilled")
    .map((entry) => entry.value)
    .filter((joke): joke is JokeResult => Boolean(joke && joke.joke));

  if (valid.length) {
    // prefer topical jokes first, then random.
    if (term) {
      const uniqueBySource = new Map(valid.map((j) => [j.source, j]));
      const prioritized = Array.from(uniqueBySource.values());
      prioritized.sort((a, b) => (a.category === "dad" ? -1 : 0) - (b.category === "dad" ? -1 : 0));
      return prioritized[0];
    }
    return valid[Math.floor(Math.random() * valid.length)];
  }

  return {
    joke: FALLBACK_JOKES[Math.floor(Math.random() * FALLBACK_JOKES.length)],
    source: "fallback",
    category: "classic"
  };
}

export async function POST(request: Request) {
  const { topic } = await request.json().catch(() => ({ topic: undefined }));
  const cleanedTopic = typeof topic === "string" ? topic.trim().slice(0, 80) : undefined;
  const joke = await pickBest(cleanedTopic && cleanedTopic.length ? cleanedTopic : undefined);
  return NextResponse.json(
    {
      success: true,
      joke: joke.joke,
      source: joke.source,
      category: joke.category
    },
    { status: 200 }
  );
}

export async function GET() {
  const joke = await pickBest(undefined);
  return NextResponse.json(
    {
      success: true,
      joke: joke.joke,
      source: joke.source,
      category: joke.category
    },
    { status: 200 }
  );
}
