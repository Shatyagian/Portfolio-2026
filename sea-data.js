// Central content map for the sea-chart homepage.
// Positions, course order, card sides, sheet contents, and rooms live here.
// Scene code reads this file; edit copy here without touching sea-app.js.
window.SEA_DATA = {
  brand: {
    name: "Shatya Gian Harana Suranto",
    short: "Shatya Gian",
    role: "Creative Digital Marketing",
    location: "Jakarta, Indonesia",
    year: "2026",
    heroLine1: "This is Shatya\u2019s",
    heroLine2: "portfolio.",
    heroDek: "Video editor & graphic designer \u2014 each project on an island of its own.",
    email: "shatyagian@gmail.com",
    cv: "assets/documents/CV-Shatya-Gian-Harana-Suranto-2026.pdf",
    portfolioPdf: "Shatya-Gian-Portfolio-Behance.pdf"
  },

  // The sailing order. Cards alternate sides; the island is framed opposite.
  course: ["home", "cinema", "shorts", "cinematic", "design", "catalog", "results", "experience", "contact"],

  regions: [
    "Home waters",
    "The cutting channel",
    "Short-form shallows",
    "Cinematic reach",
    "The design coast",
    "Print atelier",
    "The measuring light",
    "Maker\u2019s house",
    "The shore"
  ],

  stops: [
    {
      id: "home",
      label: "Home island",
      type: "home",
      nav: "Home",
      x: 0, z: 0, r: 5.2,
      side: "r",
      region: "Home waters",
      kicker: "The maker",
      title: "Creative Digital Marketing",
      formula: "raw footage \u2192 a story people feel",
      stat: "4+ yrs",
      statLabel: "crafting visual stories",
      statSource: "Video editing, graphic design, and digital marketing across brands and agencies since 2020.",
      body: "I turn raw footage into stories that hold attention, then design the visuals that make a brand feel consistent everywhere it shows up.",
      image: "assets/images/img-001.webp?v=2",
      imageAlt: "Shatya Gian at a dental industry event",
      actions: [
        { label: "Start a project", href: "#contact", primary: true },
        { label: "Open CV", href: "assets/documents/CV-Shatya-Gian-Harana-Suranto-2026.pdf", external: true }
      ],
      room: {
        title: "The maker\u2019s desk",
        line: "A quiet room with one portrait, one chart, and a door to the shore.",
        objects: [
          { id: "portrait", label: "Portrait", kind: "peek", image: "assets/images/img-001.webp?v=2", alt: "Shatya Gian at a dental industry event", title: "Shatya Gian", line: "Video editor and graphic designer based in Jakarta.", action: "Open the chart", mode: "chart" },
          { id: "charts", label: "The chart", kind: "mode", mode: "chart", title: "The chart", line: "Nine islands, one sailing order." },
          { id: "door", label: "Door to the shore", kind: "goto", goto: "contact", title: "The shore", line: "A short walk to the contact pier." }
        ]
      }
    },
    {
      id: "cinema",
      label: "Cinema hut",
      type: "cinema",
      nav: "Video work",
      x: 26, z: -12, r: 4.6,
      side: "r",
      region: "The cutting channel",
      kicker: "Featured film",
      title: "Teaser Presimposium",
      formula: "a dental event \u2192 a story worth watching",
      stat: "4 cuts",
      statLabel: "built around one keynote story",
      statSource: "Conference teaser series for MKG & IPROSIK 2026 / Presimposium Semarang.",
      body: "A featured cut for a dental-industry conference, shaped to introduce the event with pace, clarity, and a sense of occasion.",
      media: [
        { kind: "video", key: "teaser", poster: "assets/images/Teaser.jpg", label: "Play Teaser Presimposium" },
        { kind: "video", key: "teaserAbout1", poster: "assets/images/img-009.webp", label: "Play teaser cut 1" },
        { kind: "video", key: "teaserAbout2", poster: "assets/images/teaser2.jpg", label: "Play teaser cut 2" }
      ],
      room: {
        title: "The cutting room",
        line: "Three cuts on the desk. Pick one and the room tells you what it is.",
        objects: [
          { id: "screen", label: "Main screen", kind: "video", video: "teaser", title: "Teaser Presimposium", line: "The featured conference cut." },
          { id: "reel-a", label: "Reel 01", kind: "video", video: "teaserAbout1", title: "Cut 01", line: "A faster opening beat." },
          { id: "reel-b", label: "Reel 02", kind: "video", video: "teaserAbout2", title: "Cut 02", line: "A second pacing pass." }
        ]
      }
    },
    {
      id: "shorts",
      label: "Short-form reef",
      type: "reef",
      nav: "Short-form",
      x: 48, z: 10, r: 5.8,
      side: "l",
      region: "Short-form shallows",
      kicker: "Short-form",
      title: "Made for the scroll",
      formula: "one moment \u2192 a reel people finish",
      stat: "6 reels",
      statLabel: "event recaps & AI promos",
      statSource: "Short-form video series produced for MKG Indonesia social channels.",
      body: "Event recaps and AI promo videos built for pace, rhythm, and the first two seconds.",
      media: [
        { kind: "video", key: "recap1", poster: "assets/images/recap1.jpg", label: "Video Recap 01" },
        { kind: "video", key: "recap2", poster: "assets/images/recap2.jpg", label: "Video Recap 02" },
        { kind: "video", key: "recap3", poster: "assets/images/recap3.jpg", label: "Video Recap 03" },
        { kind: "video", key: "vid5", poster: "assets/images/ai1.jpg", label: "AI Promotion 01" },
        { kind: "video", key: "vid6", poster: "assets/images/ai2.jpg", label: "AI Promotion 02" },
        { kind: "video", key: "vid7", poster: "assets/images/ai3.jpg", label: "AI Promotion 03" }
      ],
      room: {
        title: "The reel shelf",
        line: "Six small reels on one shelf. The phone plays whatever you touch.",
        objects: [
          { id: "phone", label: "Recap phone", kind: "video", video: "recap1", title: "Video Recap 01", line: "An event cut built for the first two seconds." },
          { id: "ai-reel", label: "AI promo reel", kind: "video", video: "vid5", title: "AI Promotion 01", line: "A short AI-assisted social cut." },
          { id: "shelf", label: "All six reels", kind: "sheet", title: "Short-form shelf", line: "Recaps and AI promos in one list." }
        ]
      }
    },
    {
      id: "cinematic",
      label: "Cinematic islets",
      type: "cinematic",
      nav: "Cinematic",
      x: 18, z: 30, r: 4.2,
      side: "r",
      region: "Cinematic reach",
      kicker: "Cinematic / on set",
      title: "Slower cuts, wider frames",
      formula: "a room full of people \u2192 a film",
      stat: "2 films",
      statLabel: "cinematic teaser & on-set work",
      statSource: "Presimposium Semarang teaser and a YouTube film-assistant credit.",
      body: "Longer-form work where pacing, mood, and sound do the heavy lifting.",
      media: [
        { kind: "video", key: "teaser2", poster: "assets/images/teaser2.jpg", label: "Teaser Presimposium 2" },
        { kind: "link", href: "https://youtu.be/Nr9gobMHl2A?si=lGM7P5-KUnNgFOkK", poster: "https://img.youtube.com/vi/Nr9gobMHl2A/hqdefault.jpg", label: "Film assistant \u2014 watch on YouTube", meta: "On-set \u00b7 Film assistant" }
      ],
      room: {
        title: "The screening hut",
        line: "One screen, one camera case, one window onto a set.",
        objects: [
          { id: "screen", label: "Cinematic screen", kind: "video", video: "teaser2", title: "Teaser Presimposium 2", line: "A slower, moodier conference cut." },
          { id: "camera", label: "Camera case", kind: "sheet", title: "On-set notes", line: "The film-assistant credit and the wider-frame approach." },
          { id: "window", label: "Set window", kind: "peek", image: "https://img.youtube.com/vi/Nr9gobMHl2A/hqdefault.jpg", alt: "Film assistant YouTube thumbnail", title: "Film assistant", line: "A YouTube credit from the set.", href: "https://youtu.be/Nr9gobMHl2A?si=lGM7P5-KUnNgFOkK", action: "Watch on YouTube" }
        ]
      }
    },
    {
      id: "design",
      label: "Design coast",
      type: "design",
      nav: "Design",
      x: -28, z: 18, r: 5.6,
      side: "l",
      region: "The design coast",
      kicker: "Graphic design",
      title: "Design that sells the story",
      formula: "a brand need \u2192 a visual system",
      stat: "4 cases",
      statLabel: "marketplace, print, event, automation",
      statSource: "Selected graphic design and digital-marketing work for MKG Indonesia.",
      body: "Marketplace visuals, print collateral, event visuals, and automated reply flows \u2014 built to look sharp and work hard.",
      cases: [
        { title: "Marketplace Visual", meta: "Campaign visuals", desc: "Live-shopping and product campaign visuals designed to keep a storefront clear, consistent, and ready to sell.", images: [
          { src: "assets/images/stream1.jpg", alt: "Live-shopping stream visual 1" },
          { src: "assets/images/stream2.jpg", alt: "Live-shopping stream visual 2" },
          { src: "assets/images/stream3.jpg", alt: "Live-shopping stream visual 3" }
        ]},
        { title: "Visual Cetak", meta: "Print / layout", desc: "Printed catalog pages laid out for readability, product clarity, and a clean brand feel.", images: [
          { src: "assets/images/catalog.webp", alt: "Printed catalog page 1" },
          { src: "assets/images/catalog1.webp", alt: "Printed catalog page 2" },
          { src: "assets/images/catalog2.webp", alt: "Printed catalog page 3" }
        ]},
        { title: "Event ISID 2026", meta: "Event visual", desc: "A 3D booth concept and on-ground event visual made to stand out in a busy exhibition hall.", images: [
          { src: "assets/images/img-033.webp", alt: "3D booth concept shown in a design application" },
          { src: "assets/images/Untitled-2.webp", alt: "ISID 2026 event documentation" }
        ]},
        { title: "Automation Chat", meta: "DM flow", desc: "Instagram DM automation that welcomes people, answers fast, and keeps the conversation moving.", images: [
          { src: "assets/images/img-046.webp", alt: "Automated Instagram direct-message response" },
          { src: "assets/images/img-048.webp", alt: "Instagram welcome-message automation" },
          { src: "assets/images/img-050.webp", alt: "Instagram response flow on mobile" }
        ]}
      ],
      room: {
        title: "The design studio",
        line: "Four pinned boards: marketplace, print, event, and a chat flow.",
        objects: [
          { id: "market", label: "Marketplace board", kind: "zoom", image: "assets/images/stream1.jpg", alt: "Live-shopping stream visual 1", title: "Marketplace Visual", line: "Campaign visuals for a busy storefront." },
          { id: "print", label: "Print board", kind: "zoom", image: "assets/images/catalog.webp", alt: "Printed catalog page 1", title: "Visual Cetak", line: "Clean print layout and product rhythm." },
          { id: "event", label: "Event board", kind: "zoom", image: "assets/images/img-033.webp", alt: "3D booth concept shown in a design application", title: "Event ISID 2026", line: "A booth concept for a crowded hall." },
          { id: "chat", label: "Chat phone", kind: "zoom", image: "assets/images/img-046.webp", alt: "Automated Instagram direct-message response", title: "Automation Chat", line: "A welcome flow that answers fast." }
        ]
      }
    },
    {
      id: "catalog",
      label: "Catalog house",
      type: "catalog",
      nav: "Catalog",
      x: -48, z: -8, r: 4.8,
      side: "r",
      region: "Print atelier",
      kicker: "Editorial / print",
      title: "Twelve pages, one system.",
      formula: "products \u2192 a catalog people can browse",
      stat: "12 pages",
      statLabel: "in one product catalog",
      statSource: "Maklon catalog for Prima Dental / MKG Indonesia. Drag the corner or use the arrows.",
      body: "The Maklon catalog for Prima Dental / MKG Indonesia \u2014 layout, typography, and product rhythm built as one system.",
      catalog: { srcBase: "assets/catalog/page-", count: 12, label: "Maklon catalog" },
      room: {
        title: "The print atelier",
        line: "One open book, one loose page, one desk full of type decisions.",
        objects: [
          { id: "book", label: "Open catalog", kind: "catalog", title: "Maklon catalog", line: "Twelve pages, six spreads, one system." },
          { id: "page", label: "Loose page", kind: "zoom", image: "assets/catalog/page-01.webp", alt: "Maklon catalog page 1", title: "Page 01", line: "The opening spread." },
          { id: "desk", label: "Layout desk", kind: "sheet", title: "Catalog notes", line: "Type, product rhythm, and the printed result." }
        ]
      }
    },
    {
      id: "results",
      label: "The lighthouse",
      type: "lighthouse",
      nav: "Results",
      x: -18, z: -34, r: 4.4,
      side: "l",
      region: "The measuring light",
      kicker: "Instagram results",
      title: "Attention, measured.",
      formula: "content \u2192 measurable growth",
      stat: "118,109",
      statLabel: "total views in 60 days",
      statSource: "Instagram Insights for @mkg_indonesia, 20 Sep\u201319 Nov 2026. Views +16.5%.",
      body: "A short look at what moved. The full IPK breakdown lives on the performance page.",
      metrics: [
        { value: 118109, format: "comma", label: "Total views", note: "+16.5%" },
        { value: 23207, format: "comma", label: "Accounts reached", note: "+80.4%" },
        { value: 2061, format: "comma", label: "Followers", note: "" },
        { value: 2913, format: "comma", label: "Profile visits", note: "60 days" }
      ],
      actions: [
        { label: "See the full performance page", href: "performance.html", primary: true }
      ],
      room: {
        title: "The lamp room",
        line: "The beam sweeps four numbers across the water.",
        objects: [
          { id: "views", label: "Views dial", kind: "sheet", title: "118,109 views", line: "Total views in 60 days, up 16.5%." },
          { id: "followers", label: "Follower counter", kind: "sheet", title: "2,061 followers", line: "The account at the end of the reporting window." },
          { id: "window", label: "Report window", kind: "peek", title: "Performance page", line: "The full IPK breakdown.", href: "performance.html", action: "Open performance" }
        ]
      }
    },
    {
      id: "experience",
      label: "The house",
      type: "house",
      nav: "Experience",
      x: 46, z: -34, r: 5.0,
      side: "r",
      region: "Maker\u2019s house",
      kicker: "Experience",
      title: "The road so far.",
      formula: "practice \u2192 a steady craft",
      stat: "2022\u2014now",
      statLabel: "MKG Indonesia / PT. Daya Agung Mandiri",
      statSource: "Content creation, design, video, social, and AI-assisted workflows.",
      body: "A handful of roles that shaped how I think about visuals, stories, and the people who watch them.",
      experience: [
        { role: "Creative Digital Marketing", place: "MKG Indonesia, PT. Daya Agung Mandiri", year: "2022 \u2014 Present", note: "Owned content creation, graphic design, video production, social media, and web/automation workflows." },
        { role: "Freelance Video Editor", place: "AKV Production \u00b7 PT. Aldana Perkasa", year: "2023 \u2014 2024", note: "Edited video projects for agency and production needs." },
        { role: "Video Editor & Data Entry", place: "Taman Safari Indonesia, Bogor", year: "2021", note: "Internship focused on video editing and structured data work." }
      ],
      tools: ["Premiere Pro", "After Effects", "Lightroom", "Photoshop", "Illustrator", "CapCut"],
      certs: [
        { src: "assets/images/img-064.webp", alt: "BNSP Multimedia certificate issued in 2023", label: "BNSP multimedia", year: "2023" },
        { src: "assets/images/img-063.webp", alt: "P2KPTK2 Multimedia competence training certificate issued in 2022", label: "P2KPTK2 training", year: "2022" }
      ],
      room: {
        title: "The house",
        line: "A desk, a tool wall, and two certificates on the near wall.",
        objects: [
          { id: "desk", label: "Work desk", kind: "sheet", title: "Experience", line: "Three roles that shaped the craft." },
          { id: "tools", label: "Tool wall", kind: "sheet", title: "Tools", line: "Premiere, After Effects, Lightroom, Photoshop, Illustrator, CapCut." },
          { id: "cert", label: "BNSP certificate", kind: "zoom", image: "assets/images/img-064.webp", alt: "BNSP Multimedia certificate issued in 2023", title: "BNSP multimedia", line: "Issued in 2023." }
        ]
      }
    },
    {
      id: "contact",
      label: "Credits pier",
      type: "pier",
      nav: "Contact",
      x: 8, z: 48, r: 4.6,
      side: "l",
      region: "The shore",
      kicker: "Contact",
      title: "Let\u2019s make something people remember.",
      formula: "your idea \u2192 a visual that lands",
      stat: "Open",
      statLabel: "for collaborations & roles",
      statSource: "Based in Jakarta, Indonesia. Available for video, design, and digital marketing work.",
      body: "A video, a campaign, a brand that needs a visual voice \u2014 I\u2019d love to hear about it.",
      links: [
        { label: "Email", value: "shatyagian@gmail.com", href: "mailto:shatyagian@gmail.com" },
        { label: "WhatsApp", value: "+62 882-9323-7643", href: "https://wa.me/6288293237643" },
        { label: "Behance", value: "shatyagian1", href: "https://www.behance.net/shatyagian1/projects" },
        { label: "LinkedIn", value: "Profile", href: "https://www.linkedin.com/in/shatya-gian-harana-suranto" },
        { label: "Resume", value: "Open PDF", href: "assets/documents/CV-Shatya-Gian-Harana-Suranto-2026.pdf" },
        { label: "Recent work", value: "@mkg_indonesia", href: "https://www.instagram.com/mkg_indonesia/" }
      ],
      room: {
        title: "The pier office",
        line: "A letter, a phone, and a map of the islands you have visited.",
        objects: [
          { id: "letter", label: "Message letter", kind: "sheet", title: "Leave a note", line: "The contact form is ready below." },
          { id: "phone", label: "Phone", kind: "peek", title: "WhatsApp", line: "+62 882-9323-7643", href: "https://wa.me/6288293237643", action: "Open WhatsApp" },
          { id: "map", label: "Chart map", kind: "mode", mode: "chart", title: "The chart", line: "See every island from above." }
        ]
      }
    }
  ]
};
