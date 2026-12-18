"use client";

import { useRef, useState } from "react";
import Link from "next/link";

type Source = { n: number; title: string; kind: string; date: string; link: string };

const IDEAS = [
  "My dog pulls on the leash and lunges at other dogs",
  "How do I stop zoomies in the house?",
  "Why shouldn't I treat my dog like a person?",
];

export default function AskJas() {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const ctl = useRef<AbortController | null>(null);

  async function ask(text: string) {
    const question = text.trim();
    if (question.length < 3 || busy) return;
    ctl.current?.abort();
    ctl.current = new AbortController();
    setBusy(true);
    setAsked(question);
    setAnswer("");
    setSources([]);
    setError("");
    try {
      const r = await fetch("/api/ask-jas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question }),
        signal: ctl.current.signal,
      });
      if (!r.body) throw new Error("no body");
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const l = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (!l.trim()) continue;
          const m = JSON.parse(l);
          if (m.error) {
            if (m.code === "limit") setLimit(true);
            else setError(m.error);
          }
          if (m.sources) {
            setSources(m.sources);
            setRemaining(m.remaining);
          }
          if (m.t) {
            text += m.t;
            setAnswer(text);
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("That answer didn't come through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex gap-3 flex-wrap"
      >
        <label htmlFor="ask-q" className="sr-only">
          Your question
        </label>
        <textarea
          id="ask-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(q);
            }
          }}
          maxLength={600}
          rows={2}
          placeholder="Example: my 2 year old shepherd barks and lunges at the door when guests come over"
          className="flex-[1_1_320px] min-h-[64px] resize-y rounded-xl bg-white text-ink font-body text-[16px] leading-snug px-4 py-3 outline-none focus:ring-4 focus:ring-blue-400/50"
        />
        <button type="submit" disabled={busy || limit} className="btn btn-gold btn-lg min-h-[64px] disabled:opacity-60">
          {busy ? "Thinking" : "Ask Jas"}
        </button>
      </form>

      <div className="flex flex-wrap gap-2 mt-4">
        {IDEAS.map((idea) => (
          <button
            key={idea}
            type="button"
            onClick={() => {
              setQ(idea);
              ask(idea);
            }}
            disabled={busy || limit}
            className="font-ui text-[14px] font-semibold text-white/85 border border-white/30 rounded-full px-4 min-h-[44px] hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50"
          >
            {idea}
          </button>
        ))}
      </div>

      {(asked || limit) && (
        <div className="mt-8 bg-white rounded-xl shadow-lg p-7 max-md:p-5 text-ink" aria-live="polite">
          {asked && (
            <p className="font-ui text-[13px] font-bold tracking-[2px] uppercase text-blue-500 mb-3">You asked: {asked}</p>
          )}
          {limit ? (
            <div>
              <h2 className="font-display text-[40px] leading-[0.95] mb-2">That&apos;s it for today</h2>
              <p className="text-gray-muted mb-5">
                Ask Jas is free. Come back tomorrow for more, or get Jas&apos;s full step-by-step system in the Cali K9 Academy.
              </p>
              <div className="flex gap-3 flex-wrap">
                <Link href="/academy-menu" className="btn btn-blue">Explore the Academy</Link>
                <Link href="/evaluation-with-behavior-specialist" className="btn btn-outline">Book an Evaluation</Link>
              </div>
            </div>
          ) : (
            <>
              {busy && !answer && <p className="text-gray-muted">Going through Jas&apos;s videos…</p>}
              {answer && <div className="whitespace-pre-wrap text-[17px] leading-relaxed">{answer}</div>}
              {error && <p className="text-red-700 font-semibold mt-2">{error}</p>}
              {!busy && answer && (
                <p className="font-ui text-[13px] text-gray-muted mt-5">
                  {remaining !== null && remaining <= 3
                    ? remaining > 0
                      ? `${remaining} question${remaining === 1 ? "" : "s"} left today. `
                      : "That was your last question for today. "
                    : ""}
                  This guidance comes from Jas&apos;s videos and isn&apos;t a substitute for an in-person evaluation or a vet.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {sources.length > 0 && !limit && (
        <div className="mt-6">
          <h2 className="font-display text-white text-[32px] leading-none mb-3">Where Jas said it</h2>
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
            {sources.map((s) => (
              <li key={s.n} className="bg-white/10 border border-white/15 rounded-xl p-4 text-white">
                <span className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-200 block mb-1">
                  [{s.n}] {s.kind}
                </span>
                <span className="font-body text-[15px] leading-snug block">{s.title}</span>
                {s.link && (
                  <a href={s.link} target="_blank" rel="noopener noreferrer" className="font-ui text-[14px] font-bold text-amber-400 mt-2 inline-block">
                    Watch the clip →
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
