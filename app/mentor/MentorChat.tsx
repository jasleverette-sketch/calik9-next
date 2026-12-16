"use client";

import { useEffect, useRef, useState } from "react";

type Source = { n: number; title: string; kind: string; link: string };
type Msg = { role: "user" | "assistant"; content: string; sources?: Source[]; error?: string };

const STARTERS = [
  "People book evaluations but don't buy. What do I check first?",
  "How should I price and package my first training program?",
  "Walk me through how Jas runs a consultation call",
  "I'm working seven days a week. What do I delegate first?",
  "What should my first month of content look like?",
];

export default function MentorChat({ signedIn }: { signedIn: boolean }) {
  const [ok, setOk] = useState(signedIn);
  const [code, setCode] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setCodeErr("");
    const r = await fetch("/api/mentor/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (j?.ok) setOk(true);
    else setCodeErr(j?.error || "That didn't go through. Try again.");
  }

  async function ask(text: string) {
    const question = text.trim();
    if (question.length < 3 || busy) return;
    const history = msgs.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setQ("");
    setBusy(true);
    const patch = (fn: (a: Msg) => Msg) => setMsgs((m) => [...m.slice(0, -1), fn(m[m.length - 1])]);
    try {
      const r = await fetch("/api/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      if (r.status === 401) setOk(false);
      if (!r.body) throw new Error();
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
          if (m.error) patch((a) => ({ ...a, error: m.error }));
          if (m.sources) {
            setLeft(m.remaining);
            patch((a) => ({ ...a, sources: m.sources }));
          }
          if (m.t) {
            text += m.t;
            const t = text;
            patch((a) => ({ ...a, content: t }));
          }
        }
      }
    } catch {
      patch((a) => ({ ...a, error: "That answer didn't come through. Try again." }));
    } finally {
      setBusy(false);
    }
  }

  if (!ok) {
    return (
      <form onSubmit={login} className="bg-white rounded-[6px] shadow-lg p-7 max-md:p-5 max-w-[520px]">
        <h2 className="font-display text-[36px] leading-none text-ink mb-2">Mentee access</h2>
        <p className="text-gray-muted mb-4">Enter the access code from your cohort welcome email.</p>
        <label htmlFor="mentor-code" className="sr-only">Access code</label>
        <div className="flex gap-3 flex-wrap">
          <input
            id="mentor-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            className="flex-[1_1_200px] min-h-[52px] rounded-[4px] border border-blue-100 px-4 text-[16px] text-ink outline-none focus:ring-4 focus:ring-blue-200"
            placeholder="Access code"
          />
          <button type="submit" className="btn btn-blue min-h-[52px]">Enter</button>
        </div>
        {codeErr && <p className="text-red-700 font-semibold mt-3">{codeErr}</p>}
      </form>
    );
  }

  return (
    <div>
      {msgs.length === 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              className="font-ui text-[14px] font-semibold text-white/85 border border-white/30 rounded-full px-4 min-h-[44px] text-left hover:bg-white/10 hover:text-white transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-4" aria-live="polite">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="self-end max-w-[85%] bg-blue-500 text-white rounded-[6px] px-5 py-3 font-body text-[16px] border border-white/15">
              {m.content}
            </div>
          ) : (
            <div key={i} className="bg-white text-ink rounded-[6px] shadow-lg p-6 max-md:p-5">
              {!m.content && !m.error && <p className="text-gray-muted">Going through the guide and Jas&apos;s calls…</p>}
              {m.content && <div className="whitespace-pre-wrap text-[17px] leading-relaxed">{m.content}</div>}
              {m.error && <p className="text-red-700 font-semibold mt-2">{m.error}</p>}
              {m.sources && m.sources.length > 0 && m.content && (
                <details className="mt-4 border-t border-border pt-3">
                  <summary className="font-ui text-[13px] font-bold tracking-[2px] uppercase text-blue-500 cursor-pointer min-h-[32px]">
                    Sources ({m.sources.length})
                  </summary>
                  <ol className="mt-2 grid gap-1 text-[14px] text-gray-muted">
                    {m.sources.map((s) => (
                      <li key={s.n}>
                        [{s.n}] {s.kind}: {s.title}
                        {s.link && (
                          <>
                            {" "}
                            <a href={s.link} target="_blank" rel="noopener noreferrer" className="text-blue-500 font-semibold">
                              watch
                            </a>
                          </>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          ),
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex gap-3 flex-wrap mt-6"
      >
        <label htmlFor="mentor-q" className="sr-only">Your question</label>
        <textarea
          id="mentor-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(q);
            }
          }}
          rows={2}
          maxLength={1500}
          placeholder={msgs.length ? "Ask a follow-up" : "Ask about your training, sales, content, team or numbers"}
          className="flex-[1_1_320px] min-h-[64px] resize-y rounded-[4px] bg-white text-ink font-body text-[16px] leading-snug px-4 py-3 outline-none focus:ring-4 focus:ring-blue-400/50"
        />
        <button type="submit" disabled={busy} className="btn btn-gold btn-lg min-h-[64px] disabled:opacity-60">
          {busy ? "Thinking" : "Ask"}
        </button>
      </form>
      {left !== null && left <= 10 && (
        <p className="font-ui text-[13px] text-white/60 mt-3">{left} questions left today.</p>
      )}
      {msgs.length > 0 && (
        <button type="button" onClick={() => setMsgs([])} className="font-ui text-[13px] font-bold tracking-[2px] uppercase text-white/70 mt-4 min-h-[44px] hover:text-white">
          Start a new conversation
        </button>
      )}
    </div>
  );
}
