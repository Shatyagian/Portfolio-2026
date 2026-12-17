// Content for the Playmaker-style homepage.
// Real content is carried over from sea-data.js; anything marked dummy:true
// is placeholder copy/imagery to replace later (client wordmarks, studio
// captions, one testimonial). Edit here without touching studio.js.
window.STUDIO_DATA = {
  brand: {
    name: "Shatya Gian Harana Suranto",
    short: "Shatya Gian",
    wordmark: "Shatya Gian",
    roleLines: ["Video Editing, Graphic Design", "and Digital Marketing"],
    location: "Jakarta, Indonesia",
    est: "2020",
    email: "shatyagian@gmail.com",
    phoneDisplay: "+62 882-9323-7643",
    whatsapp: "https://wa.me/6288293237643",
    cv: "assets/documents/CV-Shatya-Gian-Harana-Suranto-2026.pdf",
    socials: [
      { label: "Instagram", href: "https://www.instagram.com/mkg_indonesia/" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/shatya-gian-harana-suranto" },
      { label: "Behance", href: "https://www.behance.net/shatyagian1/projects" }
    ],
    intro: "I exist to be a creative ally to the brands I work with. Through video editing, graphic design and digital marketing, I help teams turn raw footage and rough ideas into stories and visuals people actually remember.",
    heroImage: "assets/images/img-001.webp?v=2",
    heroImageAlt: "Shatya Gian at a dental industry event",
    heroCaption: "Presimposium Semarang — on set"
  },

  // Text wordmarks until real client logos are supplied.
  clients: [
    { name: "MKG Indonesia", dummy: true },
    { name: "Prima Dental", dummy: true },
    { name: "Taman Safari", dummy: true },
    { name: "AKV Production", dummy: true },
    { name: "ISID 2026", dummy: true },
    { name: "IPROSIK 2026", dummy: true }
  ],

  services: [
    "Video Editing",
    "Short-Form Video",
    "Cinematic Teasers",
    "Graphic Design",
    "Print & Catalog",
    "Event Visuals",
    "DM Automation",
    "Social Media Results"
  ],

  process: [
    { title: "Brief", text: "We start with the footage, the goal and the audience. I listen, ask questions and map what success looks like before a single cut is made." },
    { title: "Shape", text: "The story gets its structure — pacing, key moments and the visual direction that will hold the whole piece together." },
    { title: "Make", text: "Editing, design and refinement happen here: cuts, type, rhythm and polish, iterated until it feels inevitable." },
    { title: "Deliver", text: "Final files for every channel — vertical, square and widescreen — plus the assets and notes your team needs to keep going." }
  ],

  metrics: [
    { value: 118109, format: "comma", label: "Total views", note: "+16.5%" },
    { value: 23207, format: "comma", label: "Accounts reached", note: "+80.4%" },
    { value: 2061, format: "comma", label: "Followers", note: "" },
    { value: 2913, format: "comma", label: "Profile visits", note: "60 days" }
  ],
  metricsSource: "Instagram Insights for @mkg_indonesia, 20 Sep–19 Nov 2026.",

  experience: [
    { role: "Creative Digital Marketing", place: "MKG Indonesia, PT. Daya Agung Mandiri", year: "2022 — Present", note: "Owned content creation, graphic design, video production, social media, and web/automation workflows." },
    { role: "Freelance Video Editor", place: "AKV Production · PT. Aldana Perkasa", year: "2023 — 2024", note: "Edited video projects for agency and production needs." },
    { role: "Video Editor & Data Entry", place: "Taman Safari Indonesia, Bogor", year: "2021", note: "Internship focused on video editing and structured data work." }
  ],
  tools: ["Premiere Pro", "After Effects", "Lightroom", "Photoshop", "Illustrator", "CapCut"],
  certs: [
    { src: "assets/images/img-064.webp", alt: "BNSP Multimedia certificate issued in 2023", label: "BNSP multimedia", year: "2023" },
    { src: "assets/images/img-063.webp", alt: "P2KPTK2 Multimedia competence training certificate issued in 2022", label: "P2KPTK2 training", year: "2022" }
  ],

  projects: [
    {
      slug: "teaser-presimposium",
      title: "Teaser Presimposium",
      oneliner: "A dental-industry conference, cut like a story worth watching",
      tags: ["Video Editing", "Conference Teaser"],
      ratio: "landscape",
      image: "assets/images/img-032.webp",
      alt: "Exhibition banners being installed at a dental conference",
      body: "A featured cut for MKG & IPROSIK 2026 / Presimposium Semarang, shaped to introduce the event with pace, clarity and a sense of occasion. Three cuts, one keynote story.",
      videos: [
        { key: "teaser", label: "Play Teaser Presimposium" },
        { key: "teaserAbout1", label: "Play teaser cut 01" },
        { key: "teaserAbout2", label: "Play teaser cut 02" }
      ],
      quote: { text: "Pace, clarity and a real sense of occasion — exactly what the event needed.", dummy: true }
    },
    {
      slug: "video-recap",
      title: "Video Recap",
      oneliner: "Event moments, cut for the first two seconds",
      tags: ["Short-Form", "Event Recap"],
      ratio: "portrait",
      image: "assets/images/img-003.webp",
      alt: "On set with audio gear during production",
      body: "Short-form recaps built from event footage for MKG Indonesia social channels — crowd energy, key moments and tight rhythm, ready to watch in one breath.",
      videos: [
        { key: "recap1", label: "Play Video Recap 01" },
        { key: "recap2", label: "Play Video Recap 02" },
        { key: "recap3", label: "Play Video Recap 03" }
      ]
    },
    {
      slug: "ai-promotion",
      title: "AI Promotion",
      oneliner: "Short AI-assisted promos made to stop the scroll",
      tags: ["Short-Form", "AI-Assisted"],
      ratio: "portrait",
      image: "assets/images/img-043.webp",
      alt: "AI-assisted commemorative poster design",
      body: "A trio of short AI-assisted promo cuts for social distribution, each built around a different hook and pacing.",
      videos: [
        { key: "vid5", label: "Play AI Promotion 01" },
        { key: "vid6", label: "Play AI Promotion 02" },
        { key: "vid7", label: "Play AI Promotion 03" }
      ]
    },
    {
      slug: "cinematic",
      title: "Slower cuts, wider frames",
      oneliner: "Longer-form work where mood and pacing do the heavy lifting",
      tags: ["Cinematic", "On Set"],
      ratio: "landscape",
      image: "assets/images/img-004.webp",
      alt: "Film crew at work with a gimbal camera on set",
      body: "A moodier, slower conference teaser, plus on-set film-assistant work — the end of the craft where atmosphere matters more than speed.",
      videos: [{ key: "teaser2", label: "Play Teaser Presimposium 2" }],
      links: [
        { label: "Film assistant — watch on YouTube", href: "https://youtu.be/Nr9gobMHl2A?si=lGM7P5-KUnNgFOkK", meta: "On-set · Film assistant" }
      ]
    },
    {
      slug: "marketplace-visual",
      title: "Marketplace Visual",
      oneliner: "Campaign visuals that keep a storefront ready to sell",
      tags: ["Graphic Design", "Campaign Visuals"],
      ratio: "landscape",
      image: "assets/images/stream1.jpg",
      alt: "Live-shopping stream visual 1",
      body: "Live-shopping and product campaign visuals designed to keep a storefront clear, consistent and ready to sell.",
      gallery: [
        { src: "assets/images/stream1.jpg", alt: "Live-shopping stream visual 1" },
        { src: "assets/images/stream2.jpg", alt: "Live-shopping stream visual 2" },
        { src: "assets/images/stream3.jpg", alt: "Live-shopping stream visual 3" },
        { src: "assets/images/stream4.jpg", alt: "Live-shopping stream visual 4" },
        { src: "assets/images/stream5.jpg", alt: "Live-shopping stream visual 5" }
      ]
    },
    {
      slug: "visual-cetak",
      title: "Visual Cetak",
      oneliner: "Print layout with rhythm, clarity and room to breathe",
      tags: ["Graphic Design", "Print / Layout"],
      ratio: "portrait",
      image: "assets/images/catalog.webp",
      alt: "Printed catalog page 1",
      body: "Printed catalog pages laid out for readability, product clarity and a clean brand feel.",
      gallery: [
        { src: "assets/images/catalog.webp", alt: "Printed catalog page 1" },
        { src: "assets/images/catalog1.webp", alt: "Printed catalog page 2" },
        { src: "assets/images/catalog2.webp", alt: "Printed catalog page 3" }
      ]
    },
    {
      slug: "event-isid",
      title: "Event ISID 2026",
      oneliner: "A booth concept built to stand out in a busy hall",
      tags: ["Event Visual", "3D Concept"],
      ratio: "portrait",
      image: "assets/images/img-033.webp",
      alt: "3D booth concept shown in a design application",
      body: "A 3D booth concept and on-ground event visual made to stand out in a crowded exhibition hall.",
      gallery: [
        { src: "assets/images/img-033.webp", alt: "3D booth concept shown in a design application" },
        { src: "assets/images/Untitled-2.webp", alt: "ISID 2026 event documentation" }
      ]
    },
    {
      slug: "automation-chat",
      title: "Automation Chat",
      oneliner: "A DM flow that welcomes people and keeps the chat moving",
      tags: ["DM Automation", "Social"],
      ratio: "landscape",
      image: "assets/images/img-046.webp",
      alt: "Automated Instagram direct-message response",
      body: "Instagram DM automation that welcomes people, answers fast and keeps the conversation moving.",
      gallery: [
        { src: "assets/images/img-046.webp", alt: "Automated Instagram direct-message response" },
        { src: "assets/images/img-048.webp", alt: "Instagram welcome-message automation" },
        { src: "assets/images/img-050.webp", alt: "Instagram response flow on mobile" }
      ]
    },
    {
      slug: "maklon-catalog",
      title: "Maklon Catalog",
      oneliner: "Twelve pages, one system",
      tags: ["Editorial", "Print"],
      ratio: "landscape",
      image: "assets/catalog/page-01.webp",
      alt: "Maklon catalog page 1",
      body: "The Maklon catalog for Prima Dental / MKG Indonesia — layout, typography and product rhythm built as one system. Drag the corner or use the arrows to browse all twelve pages.",
      catalog: { count: 12, label: "Maklon catalog" }
    },
    {
      slug: "instagram-results",
      title: "Attention, measured",
      oneliner: "Content → measurable growth for @mkg_indonesia",
      tags: ["Social Media", "Results"],
      ratio: "portrait",
      image: "assets/images/img-057.webp",
      alt: "Instagram performance visual",
      body: "A short look at what moved on @mkg_indonesia — 118,109 total views in 60 days, up 16.5%. The full IPK breakdown lives on the performance page.",
      metrics: true,
      links: [
        { label: "See the full performance page", href: "performance.html", meta: "Full IPK breakdown" }
      ]
    }
  ],

  // Cycling gallery for the Studio section. Existing photos; captions are dummy.
  studioGallery: [
    { src: "assets/images/img-001.webp?v=2", caption: "On set at an industry event", dummy: true },
    { src: "assets/images/img-003.webp", caption: "Behind the camera", dummy: true },
    { src: "assets/images/img-004.webp", caption: "Reviewing the cut", dummy: true },
    { src: "assets/images/img-005.webp", caption: "Colour and sound pass", dummy: true },
    { src: "assets/images/img-026.webp", caption: "Design in progress", dummy: true },
    { src: "assets/images/img-032.webp", caption: "Event coverage day", dummy: true },
    { src: "assets/images/img-037.webp", caption: "The desk, 9pm", dummy: true },
    { src: "assets/images/img-043.webp", caption: "Print proofing", dummy: true },
    { src: "assets/images/img-045.webp", caption: "Social content batch", dummy: true },
    { src: "assets/images/img-052.webp", caption: "Out in the field", dummy: true },
    { src: "assets/images/img-054.webp", caption: "Client visit", dummy: true },
    { src: "assets/images/img-059.webp", caption: "After the render", dummy: true }
  ]
};
