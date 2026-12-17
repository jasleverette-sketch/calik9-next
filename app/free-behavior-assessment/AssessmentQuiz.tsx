"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readAttribution } from "@/lib/attribution";
import { nextOccurrence, SESSIONS } from "@/lib/masterclass-sessions";
import { DOG_TYPES, SESSION_KEY, resolveDogType, type SessionResult } from "./results/content";

// After the contact gate, the visitor is sent to one of three real result
// pages: /ba/results/{pushy|fearful|untrained} (short alias of /free-behavior-assessment/results).
// Nothing about paid programs or the call is shown inside the assessment.
const RESULT_BASE = "/ba/results"; // short URL (same page as /free-behavior-assessment/results)

const TOTAL_STEPS = 12;

type Step = number | "contact";

const SINGLE_SELECT: Record<number, { eyebrow: string; q: string; sub?: string; options: string[] }> = {
  1: {
    eyebrow: "Primary Challenge",
    q: "Which dog do you have?",
    sub: "Pick the one that sounds most like your dog today.",
    options: [
      "Pushy & overconfident — jumps, pulls, ignores commands, tests boundaries",
      "Fearful, anxious, or reactive — nervous or on edge around people or dogs",
      "Good dog, just never properly trained — friendly but no recall, still pulls",
      "A mix of several of these, and I want it handled fast",
    ],
  },
  4: {
    eyebrow: "Severity & Urgency",
    q: "How urgent is this for you right now?",
    options: [
      "Manageable — I just want to improve things",
      "Frustrating — it's affecting daily life",
      "Serious safety concern",
      "Crisis — I need help now",
    ],
  },
  5: {
    eyebrow: "Previous Training Experience",
    q: "Have you tried training before?",
    options: [
      "Never trained formally",
      "Self-taught with videos or books",
      "Group classes before",
      "Private trainer before — it didn't stick",
      "Board and train before — dog reverted once home",
    ],
  },
  6: {
    eyebrow: "Desired Outcome",
    q: "What does success look like for you?",
    options: [
      "Basic listening & manners",
      "Reliable off-leash freedom",
      "A calm, non-reactive dog",
      "A dog I can confidently bring anywhere",
    ],
  },
  7: {
    eyebrow: "Owner Experience Level",
    q: "How would you describe your dog experience?",
    options: [
      "First-time dog owner",
      "Owned dogs before, no formal training",
      "Some training experience",
      "Very experienced",
    ],
  },
  8: {
    eyebrow: "Preferred Learning Format",
    q: "How do you like to learn?",
    options: [
      "Follow videos at my own pace",
      "Live group classes",
      "Structured coaching with accountability",
      "Whatever gets results fastest",
    ],
  },
  10: {
    eyebrow: "Availability",
    q: "How much time can you commit each week?",
    options: [
      "Under 30 minutes a day",
      "30–60 minutes a day",
      "1–2 hours a day",
      "As much as it takes",
    ],
  },
  11: {
    eyebrow: "Budget / Investment Readiness",
    q: "What's your budget range for solving this?",
    options: ["Under $200", "$200 – $500", "$500 – $1,500", "Whatever it takes"],
  },
};

const BEHAVIOR_PROBLEMS = [
  "Pulling on leash",
  "Jumping on people",
  "Barking / reactivity",
  "Aggression",
  "Separation anxiety",
  "Not listening / ignoring commands",
  "Potty training",
  "Other",
];

const AGES = [
  "Puppy (0–6 months)",
  "Young (6 months – 2 years)",
  "Adult (2–7 years)",
  "Senior (7+ years)",
];

const fieldClass =
  "w-full font-body text-[15px] text-ink bg-white border-[1.5px] border-border rounded-lg px-4 py-3.5 outline-none focus:border-blue-500 transition-colors";

const labelClass =
  "block font-ui text-[11.5px] font-bold tracking-[1px] uppercase text-gray-muted mb-2";

function OptionButton({
  selected,
  square,
  onClick,
  children,
}: {
  selected?: boolean;
  square?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3.5 text-left px-4.5 py-4 border-[1.5px] rounded-xl font-body text-[15px] font-medium transition-colors cursor-pointer ${
        selected
          ? "border-blue-500 bg-blue-50 text-ink"
          : "border-border bg-white text-ink/80 hover:border-blue-500 hover:bg-blue-50"
      }`}
    >
      <span
        className={`w-[18px] h-[18px] shrink-0 border-[1.5px] ${square ? "rounded-[5px]" : "rounded-full"} ${
          selected ? "bg-blue-500 border-blue-500" : "border-gray-muted"
        }`}
        aria-hidden="true"
      />
      {children}
    </button>
  );
}

function ContinueButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`btn btn-blue w-full ${className}`}>
      Continue &rarr;
    </button>
  );
}

// mode "results" (default): the contact step just reveals the result page.
// mode "masterclass" (/free-masterclass/assessment): the contact step also
// registers them for the next live masterclass through /api/masterclass/register
// (tags mc-registered + mc-form-assessment), and the result page confirms the seat.
// mode "registered" (/free-masterclass/thank-you): they already registered
// through the GHL form, so the contact step is pre-filled from GHL's saved
// contact (localStorage "_ud") and the result page confirms the seat. Tagged
// quiz-entry-masterclass-thank-you. No Lead pixel (the thank-you page fired it).
type QuizMode = "results" | "masterclass" | "registered";

const GHL_LOCATION_ID = "9RVPGbjB6dCgPVsRbKEE";

// The contact GHL's form embed saved on this domain when they registered.
function ghlStickyContact(): { name: string; email: string; phone: string } | null {
  try {
    const raw = window.localStorage.getItem("_ud");
    const u = raw
      ? (JSON.parse(raw) as { full_name?: string; first_name?: string; last_name?: string; email?: string; phone?: string; location_id?: string })
      : null;
    if (!u || u.location_id !== GHL_LOCATION_ID || !u.email) return null;
    return {
      name: u.full_name || [u.first_name, u.last_name].filter(Boolean).join(" "),
      email: u.email,
      phone: u.phone || "",
    };
  } catch {
    return null;
  }
}

export default function AssessmentQuiz({ mode = "results" }: { mode?: QuizMode } = {}) {
  const registerForMasterclass = mode === "masterclass";
  const alreadyRegistered = mode === "registered";
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [problems, setProblems] = useState<string[]>([]);
  const [age, setAge] = useState("");
  const [dogName, setDogName] = useState("");
  const [breed, setBreed] = useState("");
  const [location, setLocation] = useState("");
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);
  // Inline "required" errors for Q2 (dog's name) and Q3 (at least one problem).
  const [stepError, setStepError] = useState<"dogName" | "problems" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<Step[]>([]);

  // Warm the three result pages so the reveal is instant.
  useEffect(() => {
    if (step === "contact") {
      for (const t of DOG_TYPES) router.prefetch(`${RESULT_BASE}/${t}`);
    }
  }, [step, router]);

  const goNext = (from: Step) => {
    setHistory((h) => [...h, from]);
    if (typeof from === "number") {
      const next = from < TOTAL_STEPS ? from + 1 : "contact";
      // Already registered: fill the contact step from GHL's saved contact.
      if (next === "contact" && alreadyRegistered) {
        const c = ghlStickyContact();
        if (c) {
          setFirstName((v) => v || c.name);
          setEmail((v) => v || c.email);
          setPhone((v) => v || c.phone);
        }
      }
      setStep(next);
    }
  };

  const goBack = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setStep(prev);
  };

  const pick = (q: number, v: number) => {
    setAnswers((a) => ({ ...a, [q]: v }));
    goNext(q);
  };

  const toggleProblem = (p: string) => {
    setProblems((list) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]));
    setStepError((e) => (e === "problems" ? null : e));
  };

  // Internal only — never shown to the visitor. Sent to GHL so the team can
  // see which program the answers point to. Driven by primary challenge
  // (Q1), urgency (Q4) and budget (Q11).
  const tier = (): "academy" | "elite" | "vip" => {
    // quiz-academy is ONLY for "Under $200" (option 1). Every other budget
    // ($200–$500, $500–$1,500, Whatever it takes) is elite or vip by score,
    // so GHL never routes them down the quiz-academy branch.
    if (answers[11] === 1) return "academy";
    const total = (answers[1] || 0) + (answers[4] || 0) + (answers[11] || 0);
    if (total <= 7) return "elite";
    return "vip";
  };

  const submitContact = async () => {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    // Full name is required: at least a first and a last name.
    const nameParts = firstName.trim().split(/\s+/).filter(Boolean);
    // Mobile is required: a 10-digit US number (a leading 1 is fine).
    const phoneDigits = phone.replace(/\D/g, "");
    const phoneOk = phoneDigits.length === 10 || (phoneDigits.length === 11 && phoneDigits.startsWith("1"));
    const missing: string[] = [];
    if (nameParts.length < 2) missing.push("your full name (first and last)");
    if (!emailOk) missing.push("a valid email");
    if (!phoneOk) missing.push("a valid mobile number");
    if (missing.length) {
      setContactError(`Please enter ${missing.length === 1 ? missing[0] : missing.slice(0, -1).join(", ") + " and " + missing[missing.length - 1]}.`);
      return;
    }
    setContactError(null);
    setSubmitting(true);

    const fullName = nameParts.join(" ");
    const e164 = phoneDigits.length === 10 ? `+1${phoneDigits}` : `+${phoneDigits}`;
    const attribution = readAttribution();

    // Masterclass mode: reserve the seat first and wait for GHL to confirm it,
    // so nobody is told they're registered when they aren't. The quiz answers
    // are sent after, so the two contact upserts never race each other.
    let registration: SessionResult["masterclass"];
    if (registerForMasterclass) {
      try {
        const res = await fetch("/api/masterclass/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stage: "register",
            form: "assessment",
            name: fullName,
            email: email.trim(),
            phone: e164,
            session: SESSIONS[0].id,
            smsConsent: consent,
            attribution,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { session?: string };
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        registration = { session: json.session || "", registeredAt: Date.now() };
      } catch {
        setContactError("We couldn't reserve your seat just now. Please check your connection and try again.");
        setSubmitting(false);
        return;
      }
    }

    // Base pixel (init + PageView) loads globally in the root layout.
    const w = window as typeof window & { fbq?: (...args: unknown[]) => void };
    if (typeof w.fbq === "function") {
      if (alreadyRegistered) {
        // The thank-you page already counted this person as a Lead.
        w.fbq("trackCustom", "AssessmentCompleted");
      } else {
        w.fbq("track", "Lead");
        if (registerForMasterclass) w.fbq("track", "CompleteRegistration");
      }
    }
    if (alreadyRegistered) {
      try {
        registration = { session: nextOccurrence(SESSIONS[0]).full, registeredAt: Date.now() };
      } catch {
        registration = { session: "", registeredAt: Date.now() };
      }
    }

    const opt = (q: number) => (answers[q] ? SINGLE_SELECT[q]?.options[answers[q] - 1] : undefined);
    const type = resolveDogType({
      primary: answers[1],
      problems,
      previousTraining: answers[5],
      outcome: answers[6],
      offLeash: answers[12],
    });

    // Personalization for the result page — first name + qualification
    // signals. Session-only, never in the URL.
    const session: SessionResult = {
      firstName: nameParts[0],
      lastName: nameParts.slice(1).join(" "),
      fullName: nameParts.join(" "),
      email: email.trim(),
      phone: phoneDigits.length === 10 ? `+1${phoneDigits}` : `+${phoneDigits}`,
      dogName: dogName.trim(),
      type,
      urgency: opt(4),
      budget: opt(11),
      problems,
      ...(registration ? { masterclass: registration } : {}),
      at: Date.now(),
    };
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // private mode etc. — result page still renders, just not personalized
    }

    // Send the assessment to GHL (contact + tags + note + custom fields).
    // Fire-and-forget so the result page never waits on the network.
    const payload = {
      name: nameParts.join(" "),
      email: email.trim(),
      phone: phoneDigits.length === 10 ? `+1${phoneDigits}` : `+${phoneDigits}`,
      tier: tier(),
      resultType: type,
      attribution,
      ...(alreadyRegistered ? { entry: "masterclass-thank-you" } : {}),
      answers: {
        dogType: opt(1),
        dogName: dogName.trim(),
        age,
        breed,
        problems,
        urgency: opt(4),
        previousTraining: opt(5),
        outcome: opt(6),
        ownerExperience: opt(7),
        learningFormat: opt(8),
        location,
        timePerWeek: opt(10),
        budget: opt(11),
        offLeash: answers[12],
      },
    };
    try {
      fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // never block the result page
    }

    router.push(`${RESULT_BASE}/${type}`);
  };

  const progressN = typeof step === "number" ? step : TOTAL_STEPS;
  const pct = Math.round((progressN / TOTAL_STEPS) * 100);
  const stepLabel = step === "contact" ? "Results Ready" : `Question ${step} of ${TOTAL_STEPS}`;

  const single = typeof step === "number" ? SINGLE_SELECT[step] : undefined;

  return (
    <div className="max-w-[680px] mx-auto bg-white border border-border rounded-[18px] shadow-lg p-10 max-md:p-6">
      {/* Progress */}
      <div className="flex justify-between font-ui text-[11px] font-bold tracking-[1px] uppercase text-gray-muted mb-2">
        <span>{stepLabel}</span>
        <span>{pct}%</span>
      </div>
      <div
        className="h-[5px] rounded-full bg-cream overflow-hidden mb-7"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-blue-500 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      {/* Single-select questions — auto-advance on click */}
      {single && typeof step === "number" && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            {single.eyebrow}
          </div>
          <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
            {single.q}
          </h3>
          {single.sub && <p className="font-body text-[13px] text-gray-muted mb-5">{single.sub}</p>}
          <div className={`flex flex-col gap-2.5 ${single.sub ? "" : "mt-5"}`}>
            {single.options.map((opt, i) => (
              <OptionButton key={opt} onClick={() => pick(step, i + 1)}>
                {opt}
              </OptionButton>
            ))}
          </div>
        </div>
      )}

      {/* Step 2: age + breed */}
      {step === 2 && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            Dog Age &amp; Breed
          </div>
          <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
            Tell us about your dog
          </h3>
          <p className="font-body text-[13px] text-gray-muted mb-5">
            This helps us match you with the right approach.
          </p>
          <label className={labelClass} htmlFor="quiz-age">
            Dog&rsquo;s age
          </label>
          <select
            id="quiz-age"
            className={`${fieldClass} mb-4`}
            value={age}
            onChange={(e) => setAge(e.target.value)}
          >
            <option value="">Select age range</option>
            {AGES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <label className={labelClass} htmlFor="quiz-dog-name">
            Dog&rsquo;s name
          </label>
          <input
            id="quiz-dog-name"
            className={`${fieldClass} mb-4`}
            type="text"
            autoComplete="off"
            placeholder="e.g. Max"
            required
            aria-invalid={stepError === "dogName"}
            value={dogName}
            onChange={(e) => {
              setDogName(e.target.value);
              if (stepError === "dogName") setStepError(null);
            }}
          />
          <label className={labelClass} htmlFor="quiz-breed">
            Breed (or closest match)
          </label>
          <input
            id="quiz-breed"
            className={`${fieldClass} mb-4`}
            type="text"
            placeholder="e.g. German Shepherd, mixed breed, not sure"
            value={breed}
            onChange={(e) => setBreed(e.target.value)}
          />
          <ContinueButton
            onClick={() => {
              if (!dogName.trim()) {
                setStepError("dogName");
                return;
              }
              setStepError(null);
              goNext(2);
            }}
          />
          {stepError === "dogName" && (
            <p className="font-body text-[12.5px] text-red-500 mt-2.5 text-center" role="alert">
              Please enter your dog&rsquo;s name.
            </p>
          )}
        </div>
      )}

      {/* Step 3: multi-select behavior problems */}
      {step === 3 && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            Current Behavior Problems
          </div>
          <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-5">
            Which of these are you seeing? (select all that apply)
          </h3>
          <div className="flex flex-col gap-2.5">
            {BEHAVIOR_PROBLEMS.map((p) => (
              <OptionButton key={p} square selected={problems.includes(p)} onClick={() => toggleProblem(p)}>
                {p}
              </OptionButton>
            ))}
          </div>
          <ContinueButton
            onClick={() => {
              if (problems.length === 0) {
                setStepError("problems");
                return;
              }
              setStepError(null);
              goNext(3);
            }}
            className="mt-4"
          />
          {stepError === "problems" && (
            <p className="font-body text-[12.5px] text-red-500 mt-2.5 text-center" role="alert">
              Please select at least one. Choose &ldquo;Other&rdquo; if yours isn&rsquo;t listed.
            </p>
          )}
        </div>
      )}

      {/* Step 9: location (free text, optional) */}
      {step === 9 && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            Location
          </div>
          <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
            Where are you located?
          </h3>
          <p className="font-body text-[13px] text-gray-muted mb-5">
            Optional &mdash; so we can point you to in-person options if you&rsquo;re near one.
          </p>
          <label className={labelClass} htmlFor="quiz-location">
            City &amp; state
          </label>
          <input
            id="quiz-location"
            className={`${fieldClass} mb-4`}
            type="text"
            autoComplete="address-level2"
            placeholder="e.g. San Jose, CA"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <ContinueButton onClick={() => goNext(9)} />
        </div>
      )}

      {/* Step 12: off-leash scale */}
      {step === 12 && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            Off-Leash Engagement
          </div>
          <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
            Rate your dog&rsquo;s off-leash obedience today, in a busy park or highly stimulating
            environment
          </h3>
          <p className="font-body text-[13px] text-gray-muted mb-5">
            1 = fully distracted, disengaged, and out of control &middot; 10 = fully obedient and
            engaged
          </p>
          <div className="flex gap-1.5 max-md:gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => pick(12, n)}
                className="flex-1 aspect-square flex items-center justify-center border-[1.5px] border-border rounded-lg bg-white font-ui text-[15px] max-md:text-[12px] font-bold text-ink/80 hover:border-blue-500 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-between font-ui text-[10.5px] font-semibold tracking-[0.5px] uppercase text-gray-muted mt-2.5">
            <span>Out Of Control</span>
            <span>Fully Engaged</span>
          </div>
        </div>
      )}

      {/* Contact gate — the only thing between Q12 and the result */}
      {step === "contact" && (
        <div>
          <div className="font-ui text-[12px] font-bold tracking-[2px] uppercase text-blue-500 mb-2.5">
            Assessment Complete
          </div>
          {alreadyRegistered ? (
            <>
              <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
                Your Personalized Results Are Ready.
              </h3>
              <p className="font-body text-[13px] text-gray-muted mb-5">
                Confirm where to send your video plan and we&rsquo;ll show you your dog type right now.
              </p>
            </>
          ) : registerForMasterclass ? (
            <>
              <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
                Last Step: Reserve Your Free Seat.
              </h3>
              <p className="font-body text-[13px] text-gray-muted mb-5">
                We&rsquo;ll send your Zoom link and your personalized video plan, then show you your
                dog type right now.
              </p>
            </>
          ) : (
            <>
              <h3 className="font-display text-[26px] max-md:text-[22px] text-ink leading-tight mb-1.5">
                Your Personalized Results Are Ready.
              </h3>
              <p className="font-body text-[13px] text-gray-muted mb-5">
                Tell us where to send a copy and we&rsquo;ll show you your dog type right now.
              </p>
            </>
          )}
          <label className={labelClass} htmlFor="quiz-name">
            Full name
          </label>
          <input
            id="quiz-name"
            className={`${fieldClass} mb-4`}
            type="text"
            autoComplete="name"
            placeholder="First and last name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <label className={labelClass} htmlFor="quiz-email">
            Email
          </label>
          <input
            id="quiz-email"
            className={`${fieldClass} mb-4`}
            type="email"
            autoComplete="email"
            placeholder="you@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label className={labelClass} htmlFor="quiz-phone">
            Mobile (we&rsquo;ll text you a copy of your results)
          </label>
          <input
            id="quiz-phone"
            className={`${fieldClass} mb-4`}
            type="tel"
            required
            inputMode="tel"
            autoComplete="tel"
            placeholder="(555) 555-5555"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          {registerForMasterclass && (
            <label className="flex items-start gap-2.5 mb-4 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 shrink-0 accent-blue-500"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span className="font-body text-[12px] text-gray-muted leading-snug">
                I consent to receive occasional marketing communication from Cali K9. Message &amp; data
                rates may apply. Reply &ldquo;stop&rdquo; to unsubscribe at any time.
              </span>
            </label>
          )}
          <button
            type="button"
            onClick={submitContact}
            disabled={submitting}
            className={`btn w-full disabled:opacity-70 ${registerForMasterclass ? "btn-gold" : "btn-blue"}`}
          >
            {registerForMasterclass
              ? submitting
                ? "Reserving your seat…"
                : "Reserve My Seat & See My Results →"
              : alreadyRegistered && !submitting
                ? "Show Me My Results & Video Plan →"
              : submitting
                ? "Loading your results…"
                : "Show Me My Results →"}
          </button>
          {registerForMasterclass && (
            <p className="font-ui text-[11px] tracking-[1.2px] uppercase text-gray-muted/80 text-center mt-3">
              100% Free &middot; No Credit Card Required
            </p>
          )}
          <p className="font-body text-[11.5px] text-gray-muted leading-snug text-center mt-3">
            By continuing, you agree to our{" "}
            <a href="/terms-of-service" target="_blank" rel="noopener" className="underline hover:text-ink">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="/privacy-policy" target="_blank" rel="noopener" className="underline hover:text-ink">
              Privacy Policy
            </a>{" "}
            and to receive texts from Cali K9. Message &amp; data rates may apply. Reply STOP to opt out.
          </p>
          {contactError && (
            <p className="font-body text-[12.5px] text-red-500 mt-2.5 text-center" role="alert">
              {contactError}
            </p>
          )}
        </div>
      )}

      {step !== 1 && (
        <button
          type="button"
          onClick={goBack}
          className="block mx-auto font-body text-[12.5px] text-gray-muted underline mt-5 cursor-pointer bg-transparent border-none"
        >
          &larr; Back
        </button>
      )}
    </div>
  );
}
