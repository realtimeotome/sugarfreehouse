export interface UpdateLogItem {
  id: string;
  date: string;
  shortDate: string;
  tag: string;
  summary: string;
  detail: string;
}

/**
 * Prepend a new entry to the top of this array whenever you ship an update.
 * Both the desktop Updates widget (latest 3) and the modal (5 + load 10 more) read from here.
 */
export const UPDATE_LOGS: UpdateLogItem[] = [
  {
    id: "upd-018",
    date: "2026.12.19",
    shortDate: "12.19",
    tag: "UI",
    summary: "Crystal glass polish & subtle pointer-tracking light",
    detail: "Refined transparent glass chrome across bars and added an ultra-subtle ambient gradient drift.",
  },
  {
    id: "upd-017",
    date: "2026.12.19",
    shortDate: "12.19",
    tag: "FEAT",
    summary: "Calendar scheduling & in-modal weather switcher",
    detail: "Added per-date event scheduling to the calendar and arrow switching to Seoul live weather.",
  },
  {
    id: "upd-016",
    date: "2026.12.18",
    shortDate: "12.18",
    tag: "API",
    summary: "Connected Open-Meteo live Seoul weather feed",
    detail: "Displays real-time Seoul temperature, condition, humidity, and wind speed with no API key required.",
  },
  {
    id: "upd-015",
    date: "2026.12.17",
    shortDate: "12.17",
    tag: "3D",
    summary: "Added 3D Beach Villa transition & scene slot",
    detail: "Clicking Start or the center desktop area smoothly fades into C:\\SugarFreeHouse\\House.",
  },
  {
    id: "upd-014",
    date: "2026.12.16",
    shortDate: "12.16",
    tag: "INIT",
    summary: "Built SUGARFREEHOUSE OS desktop shell",
    detail: "Set up Next.js App Router and Tailwind CSS with a Frutiger Aero + Apple Glassmorphism aesthetic.",
  },
  {
    id: "upd-013",
    date: "2026.12.15",
    shortDate: "12.15",
    tag: "MUSIC",
    summary: "Added Music glass widget & animated equalizer bars",
    detail: "Included play/pause controls synced with live animated equalizer bars in both widget and modal.",
  },
  {
    id: "upd-012",
    date: "2026.12.14",
    shortDate: "12.14",
    tag: "DESIGN",
    summary: "Unified edge-to-edge top & bottom glass bars",
    detail: "Framed the desktop like a native translucent OS window with a 3-section bottom taskbar.",
  },
  {
    id: "upd-011",
    date: "2026.12.13",
    shortDate: "12.13",
    tag: "UX",
    summary: "Added Wallpaper Mode toggle on top-right X",
    detail: "Clicking X cleanly hides all desktop widgets and the title so you can view the background alone.",
  },
  {
    id: "upd-010",
    date: "2026.12.12",
    shortDate: "12.12",
    tag: "RESP",
    summary: "Responsive grid for desktop, iPad, and iPhone",
    detail: "Ensured zero widget overlap across wide desktop screens, iPad landscape, and iPhone portrait.",
  },
  {
    id: "upd-009",
    date: "2026.12.11",
    shortDate: "12.11",
    tag: "MODAL",
    summary: "Crafted 2000s translucent glass popup windows",
    detail: "Each widget opens a glossy glass window modal with titlebar chrome and keyboard ESC support.",
  },
  {
    id: "upd-008",
    date: "2026.12.10",
    shortDate: "12.10",
    tag: "THEME",
    summary: "Balanced crystal-white, sky-aqua & lime palette",
    detail: "Tuned glass transparency and subtle highlights for a fresh mid-2000s aero atmosphere.",
  },
  {
    id: "upd-007",
    date: "2026.12.09",
    shortDate: "12.09",
    tag: "CLOCK",
    summary: "Added taskbar path bar & live HH:MM clock",
    detail: "Displays C:\\SugarFreeHouse\\Main dynamically alongside a live client-synced clock.",
  },
  {
    id: "upd-006",
    date: "2026.12.08",
    shortDate: "12.08",
    tag: "PLAN",
    summary: "Prepared Blender .glb Beach Villa integration slot",
    detail: "Structured HouseSpaceView to drop in a React Three Fiber canvas as soon as the model is ready.",
  },
  {
    id: "upd-005",
    date: "2026.12.07",
    shortDate: "12.07",
    tag: "ABOUT",
    summary: "Created About me glass profile widget",
    detail: "Added a square avatar frame paired with a crisp four-line status and bio summary.",
  },
  {
    id: "upd-004",
    date: "2026.12.06",
    shortDate: "12.06",
    tag: "ICON",
    summary: "Designed custom glossy Aero weather SVG icons",
    detail: "Created clear, partly cloudy, overcast, rain, snow, and storm icons to match the glass UI.",
  },
  {
    id: "upd-003",
    date: "2026.12.05",
    shortDate: "12.05",
    tag: "FONT",
    summary: "Configured geometric display & monospace typography",
    detail: "Paired Outfit, Plus Jakarta Sans, and JetBrains Mono for crisp OS readability.",
  },
  {
    id: "upd-002",
    date: "2026.12.03",
    shortDate: "12.03",
    tag: "SPEC",
    summary: "Defined OS desktop concept & widget layout",
    detail: "Mapped out the left/right floating widgets around an open central stage for the 3D villa.",
  },
  {
    id: "upd-001",
    date: "2026.12.01",
    shortDate: "12.01",
    tag: "START",
    summary: "Initialized SUGARFREEHOUSE project",
    detail: "Created the repository and started building the personal Frutiger Aero desktop site.",
  },
];
