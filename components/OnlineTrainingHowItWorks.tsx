import Image from "next/image";

// "How online training works": live Zoom coaching with a demo dog and
// real-time feedback, why it works better than people expect, and the support
// between sessions. Used on /online-training-program2 and /academy-menu.
// Photos: /images/funnel/jas-zoom.jpg and academy-jas-teaching.jpg are real
// Zoom-session photos; /images/online/course-*.jpg are real course thumbnails.

const STEPS = [
  {
    title: "Watch It Done With a Demo Dog",
    body: "Your trainer shows every exercise on camera with a Cali K9 demo dog, step by step: where your hands go, how to hold the leash, when to reward. You see exactly what it should look like before you try it.",
  },
  {
    title: "Do It Live With Your Dog",
    body: "Then it's your turn. You run the same exercise with your own dog while your trainer watches through your camera, the same way they would standing next to you.",
  },
  {
    title: "Get Coached in Real Time",
    body: "Play-by-play feedback as it happens: shorten the leash, reward a second sooner, turn your shoulders, try again. Mistakes get fixed in seconds, not at next week's session.",
  },
  {
    title: "Train Around Real Household Distractions",
    body: "The doorbell, the kids, the other pets, food on the counter, the delivery driver. These are the moments that cause problems, and you practice through them right where they happen.",
  },
  {
    title: "Take It Outside",
    body: "Bring your phone to the sidewalk, the park, your street or wherever your dog struggles. Your trainer coaches you in the exact environment you need help with.",
  },
];

const WHY = [
  {
    title: "Your dog learns where it lives",
    body: "Dogs don't automatically carry what they learn from one place to another. Training in your home and neighborhood builds the behavior where you need it.",
  },
  {
    title: "You become the trainer",
    body: "Your dog listens to whoever is holding the leash. Online, that's always you, so the results stay when the session ends.",
  },
  {
    title: "No stressful trips",
    body: "Reactive, anxious or fearful dogs start calm at home instead of arriving stressed at a facility full of other dogs.",
  },
  {
    title: "Coaching that fits your week",
    body: "No driving, no waiting room. It's easier to train more often, and consistency is what changes behavior.",
  },
];

const COURSE_VIDEOS = [
  { src: "/images/online/course-body-language.jpg", title: "Reading Dog's Body Language" },
  { src: "/images/online/course-box-sit.jpg", title: "Box, Sit & Walk Around" },
  { src: "/images/online/course-wall-heeling.jpg", title: "Wall Heeling" },
  { src: "/images/online/course-distractions.jpg", title: "Introduction to Distractions" },
];

const SUPPORT = [
  {
    title: "WhatsApp Video Feedback",
    body: "Film a quick clip of your dog, send it, and get your trainer's feedback on what to adjust.",
    icon: "video",
  },
  {
    title: "Text Support",
    body: "A question comes up mid-walk or before your next session? Text the team and get an answer.",
    icon: "chat",
  },
  {
    title: "Online Community",
    body: "Train alongside other Cali K9 owners: share wins, ask questions and see how others solved the same problems.",
    icon: "people",
  },
];

function Icon({ name }: { name: string }) {
  const common = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "video")
    return (
      <svg {...common}>
        <rect x="2" y="6" width="14" height="12" rx="2" />
        <path d="M16 10l6-3v10l-6-3" />
      </svg>
    );
  if (name === "chat")
    return (
      <svg {...common}>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2a5 5 0 0 1 5.5 5.8" />
    </svg>
  );
}

export default function OnlineTrainingHowItWorks() {
  return (
    <>
      {/* ── How a live Zoom session works ── */}
      <section className="py-16 max-md:py-10 bg-white" id="how-online-training-works">
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              How Online Training Works
            </span>
            <h2 className="font-display text-[clamp(28px,4vw,44px)] leading-[0.95] text-ink max-w-[820px] mx-auto">
              LIVE COACHING ON ZOOM, LIKE YOUR TRAINER IS IN YOUR LIVING ROOM
            </h2>
            <p className="font-body text-base text-gray-muted max-w-[640px] mx-auto mt-4">
              This isn&rsquo;t watching videos and hoping for the best. Every live session is hands-on
              coaching with real-time feedback, so you feel as supported as you would with a trainer
              beside you at home or at the park.
            </p>
          </div>

          <div className="grid grid-cols-[1fr_minmax(0,460px)] gap-12 items-start max-lg:grid-cols-1 max-lg:gap-8">
            <ol className="list-none p-0 m-0 flex flex-col gap-6">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4 items-start">
                  <span className="shrink-0 w-10 h-10 rounded-full bg-blue-500 text-white font-display text-xl flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-body text-[17px] font-bold text-ink mb-1">{s.title}</h3>
                    <p className="font-body text-[15px] text-gray-muted leading-relaxed">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex flex-col gap-4 max-lg:max-w-[560px] max-lg:mx-auto max-lg:w-full">
              <figure className="m-0">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden shadow-md">
                  <Image
                    src="/images/funnel/academy-jas-teaching.jpg"
                    alt="Jas Leverette coaching clients live from his laptop"
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 560px, 460px"
                  />
                </div>
                <figcaption className="font-ui text-[11px] font-bold tracking-[1.5px] uppercase text-gray-muted mt-2">
                  Jas coaching clients live
                </figcaption>
              </figure>
              <figure className="m-0">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden shadow-md">
                  <Image
                    src="/images/funnel/jas-zoom.jpg"
                    alt="Jas Leverette in front of a screen full of clients and their dogs on a Zoom session"
                    fill
                    className="object-cover object-top"
                    sizes="(max-width: 1024px) 560px, 460px"
                  />
                </div>
                <figcaption className="font-ui text-[11px] font-bold tracking-[1.5px] uppercase text-gray-muted mt-2">
                  Clients and their dogs on a live Zoom session
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* ── Why it works ── */}
      <section className="py-16 max-md:py-10" style={{ background: "linear-gradient(135deg, #0A1F3C 0%, #122E85 60%, #1A3FAB 100%)" }}>
        <div className="max-w-[1040px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-amber-400 block mb-3">
              &ldquo;Can Online Training Really Work for My Dog?&rdquo;
            </span>
            <h2 className="font-display text-[clamp(28px,4vw,44px)] leading-[0.95] text-white max-w-[800px] mx-auto">
              FOR MOST DOGS, IT&rsquo;S THE BEST WAY TO TRAIN
            </h2>
            <p className="font-body text-base text-white/70 max-w-[640px] mx-auto mt-4">
              Most owners assume online training is second best. In reality, training at home with a
              coach watching gives you things a facility visit can&rsquo;t.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
            {WHY.map((w) => (
              <div key={w.title} className="bg-white/[0.07] border border-white/[0.15] rounded-xl p-6">
                <h3 className="font-body text-[17px] font-bold text-white mb-2">
                  <span className="text-amber-400 mr-2">&#10003;</span>
                  {w.title}
                </h3>
                <p className="font-body text-[15px] text-white/70 leading-relaxed">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Between sessions ── */}
      <section className="py-16 max-md:py-10 bg-white">
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Support Between Sessions
            </span>
            <h2 className="font-display text-[clamp(28px,4vw,44px)] leading-[0.95] text-ink max-w-[760px] mx-auto">
              YOU&rsquo;RE NEVER TRAINING ALONE
            </h2>
          </div>

          <h3 className="font-ui text-[13px] font-bold tracking-[2px] uppercase text-ink mb-4">
            Step-by-step course videos
          </h3>
          <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 mb-12">
            {COURSE_VIDEOS.map((v) => (
              <figure key={v.src} className="m-0">
                <div className="relative aspect-video rounded-lg overflow-hidden shadow-md bg-black">
                  <Image src={v.src} alt={`Cali K9 course video: ${v.title}`} fill className="object-cover" sizes="(max-width: 1024px) 50vw, 270px" />
                </div>
                <figcaption className="font-body text-[13.5px] text-ink/75 mt-2">{v.title}</figcaption>
              </figure>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1">
            {SUPPORT.map((s) => (
              <div key={s.title} className="border border-border rounded-xl p-6 bg-cream">
                <div className="w-12 h-12 rounded-full bg-blue-500 text-white flex items-center justify-center mb-4">
                  <Icon name={s.icon} />
                </div>
                <h3 className="font-body text-[17px] font-bold text-ink mb-1">{s.title}</h3>
                <p className="font-body text-[15px] text-gray-muted leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
          <p className="font-body text-[13px] text-gray-muted text-center mt-6">
            Live sessions and support options vary by program. Your coach will walk you through what&rsquo;s included in yours.
          </p>
        </div>
      </section>
    </>
  );
}
