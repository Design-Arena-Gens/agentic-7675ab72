"use client";

import { FormEvent, useEffect, useState } from "react";

type Message = {
  id: string;
  role: "user" | "agent";
  content: string;
  subtitle?: string;
};

const initialAgentMessage: Message = {
  id: "intro",
  role: "agent",
  content: "Hi! I'm your joke agent. Ask me for a joke about any topic and I'll fetch the best one I can find.",
  subtitle: "Ready when you are"
};

function MessageBubble({ message }: { message: Message }) {
  return (
    <div
      className={`message message-${message.role}`}
      aria-live={message.role === "agent" ? "polite" : undefined}
    >
      <div className="message-role">{message.role === "agent" ? "Agent" : "You"}</div>
      <div className="message-content">{message.content}</div>
      {message.subtitle ? <div className="message-subtitle">{message.subtitle}</div> : null}
    </div>
  );
}

async function requestJoke(topic?: string) {
  const response = await fetch("/api/jokes", {
    method: topic ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json"
    },
    body: topic ? JSON.stringify({ topic }) : undefined
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Failed to fetch joke");
  }
  return (await response.json()) as {
    joke: string;
    source: string;
    category?: string;
  };
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([initialAgentMessage]);
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let abort = false;
    (async () => {
      try {
        setLoading(true);
        const result = await requestJoke();
        if (abort) return;
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "agent",
            content: result.joke,
            subtitle: `${result.category ?? "surprise"} · ${result.source}`
          }
        ]);
      } catch (err) {
        if (!abort) {
          console.error(err);
        }
      } finally {
        if (!abort) {
          setLoading(false);
        }
      }
    })();
    return () => {
      abort = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = topic.trim();
    if (!trimmed) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed
    };

    setMessages((prev) => [...prev, userMessage]);
    setTopic("");
    setError(null);
    setLoading(true);

    try {
      const result = await requestJoke(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "agent",
          content: result.joke,
          subtitle: `${result.category ?? "wildcard"} · ${result.source}`
        }
      ]);
    } catch (err) {
      setError("Sorry, I couldn't reach my comedy sources. Try again in a moment.");
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "agent",
          content: "My bad, the punchline got lost in transit."
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <section className="chat-card">
        <header className="chat-header">
          <div className="chat-title">Joke Agent</div>
          <div className="chat-subtitle">Comedy-on-demand. Powered by three joke APIs and a dash of fallback wit.</div>
        </header>

        <div className="messages" role="log" aria-live="polite">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {loading ? (
            <div className="message message-agent loading">
              <div className="message-role">Agent</div>
              <div className="dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span className="sr-only">Fetching a fresh joke…</span>
            </div>
          ) : null}
        </div>

        <form className="composer" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Ask for a topic: space pirates, debugging, coffee…"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            disabled={loading}
            aria-label="Joke topic"
          />
          <button type="submit" disabled={loading}>
            {loading ? "Working" : "Get joke"}
          </button>
        </form>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </section>
    </main>
  );
}
