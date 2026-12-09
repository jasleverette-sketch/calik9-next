// Real 5-star Google reviews from Cali K9's Google Business listings
// (Cali K9 of Bay Area, San Jose; Cali K9 Los Angeles, North Hollywood), pulled Dec 2026.
// Quotes are verbatim; "…" marks trimmed parts. Names are first name + last initial.
// Don't rewrite them. Add new ones from Google, never invent.

export type GoogleReview = { name: string; place?: string; text: string };

export const GOOGLE_REVIEWS: GoogleReview[] = [
  {
    name: "Kelsy H.",
    place: "San Jose, CA",
    text: "I have a one year-old rescue GSD/Malinois that I adopted in November and has since developed some reactivity and aggression with dogs and people. We started the CaliK9 program about six weeks ago. … I can’t believe how well he’s doing! … Hamza (our trainer) is incredibly calm, knowledgeable and supportive.",
  },
  {
    name: "Hanna K.",
    place: "North Hollywood, CA",
    text: "The tools and guidance we have been provided have shown day and night difference in some of the things I was struggling with. My dogs are showing more engagement and focus, and our walks have gotten so much easier. … 10/10 very happy with my decision to sign up for training with CaliK9",
  },
  {
    name: "Debra S.",
    place: "San Jose, CA",
    text: "I’m very happy with the private trainings. I appreciate that they know all the different ways to motivate my Malinois. Now, he can go to my work, cafes, hotels, campgrounds, digital nomad life. … All of the trainers are highly educated and naturals.",
  },
  {
    name: "David M.",
    place: "North Hollywood, CA",
    text: "They were patient, knowledgeable, and really took the time to understand our dog and what we needed help with. The training made a noticeable difference in our dog’s behavior, and we learned a lot about how to communicate with and work with our dog at home.",
  },
  {
    name: "Althea R.",
    place: "North Hollywood, CA",
    text: "My mixed large breed dog (Malinois, German Shepherd, Staffy, Pit, and Mastiff!) hit 16 months old; the “teenage” high intensity was becoming scary and sometimes unmanageable. … Just three weeks of sessions with Devin….I now have much more confidence to continue effective communication with my dog using the right tools and methods!",
  },
  {
    name: "Manish R.",
    place: "San Jose, CA",
    text: "Hamzah is an awesome trainer and has helped train both of my pitt mixes. He has given me tools to work with which gives me confidence in a distracted environment to handle my dogs well. He listens, debugs, and makes an effort to understand.",
  },
];

// Extra real reviews used on /testimonials (the masterclass page shows these two as screenshots).
export const MORE_GOOGLE_REVIEWS: GoogleReview[] = [
  {
    name: "Antonio C.",
    text: "I’ve been with Cali K9 for about a year, and the results have been incredible. I learned how to properly communicate with my dog, and now we can walk calmly without pulling or reacting to other dogs.",
  },
  {
    name: "Robert W.",
    place: "North Hollywood, CA",
    text: "I had the most educational session with my cali k9 trainer. The training information that was shared with me has helped me tremendously with training me dog. I’ll be signing up again as a returning client. Thank you guys for all the experience you bring when it comes to training all types of breeds.",
  },
  {
    name: "Adrián",
    place: "North Hollywood, CA",
    text: "We completed the elite in-person package with trainer Isaiah (Zay) at the North Hollywood location. Haki learned the basics of the Cali K9 system and built a solid foundation of training. Zay is an amazing trainer and helped me become a better handler and grow in my dog training discipline. … Training with Cali K9 has given me a peace of mind that I can’t put a price on!",
  },
];
