import type Ionicons from '@expo/vector-icons/Ionicons';

// The website panels' sections (components/admin/AdminApp.tsx TAB_META / NAV and
// components/dashboard/DeveloperApp.tsx TABS), matched by their label. Which
// tabs a person gets is decided by the website (role + permissions); the app
// shows whatever the panel reports.

type IconName = keyof typeof Ionicons.glyphMap;

export const TAB_ICON: Record<string, { on: IconName; off: IconName }> = {
  Dashboard: { on: 'home', off: 'home-outline' },
  Overview: { on: 'home', off: 'home-outline' },
  'Pins Data': { on: 'list', off: 'list-outline' },
  'Buyer leads': { on: 'person-add', off: 'person-add-outline' },
  WhatsApp: { on: 'logo-whatsapp', off: 'logo-whatsapp' },
  Communication: { on: 'chatbubble-ellipses', off: 'chatbubble-ellipses-outline' },
  'Integrations & API': { on: 'code-slash', off: 'code-slash-outline' },
  'Team & Administration': { on: 'id-card', off: 'id-card-outline' },
  'Map Editor': { on: 'map', off: 'map-outline' },
  Developers: { on: 'construct', off: 'construct-outline' },
  'Developer projects': { on: 'business', off: 'business-outline' },
  'Projects Intake': { on: 'cloud-upload', off: 'cloud-upload-outline' },
  Leads: { on: 'chatbubbles', off: 'chatbubbles-outline' },
  Accounts: { on: 'people', off: 'people-outline' },
  Backups: { on: 'server', off: 'server-outline' },
  Blogs: { on: 'newspaper', off: 'newspaper-outline' },
  Employees: { on: 'id-card', off: 'id-card-outline' },
  'Developer API': { on: 'code-slash', off: 'code-slash-outline' },
  'SEO & Health': { on: 'analytics', off: 'analytics-outline' },
  Settings: { on: 'settings', off: 'settings-outline' },
  Profile: { on: 'person', off: 'person-outline' },
  // Added on the website 17–26 Nov 2026.
  'Map & Projects': { on: 'map', off: 'map-outline' },
  'CRM & Leads': { on: 'chatbubbles', off: 'chatbubbles-outline' },
  'Content & SEO': { on: 'newspaper', off: 'newspaper-outline' },
  Subscriptions: { on: 'card', off: 'card-outline' },
  'WhatsApp Inbox': { on: 'chatbox-ellipses', off: 'chatbox-ellipses-outline' },
  'HR & Attendance': { on: 'time', off: 'time-outline' },
  'My Attendance': { on: 'time', off: 'time-outline' },
  'Event registrations': { on: 'ticket', off: 'ticket-outline' },
  'Edit all details': { on: 'create', off: 'create-outline' },
  // Added on the website 29 Nov – 9 Dec 2026.
  Land: { on: 'earth', off: 'earth-outline' },
  Approvals: { on: 'checkmark-circle', off: 'checkmark-circle-outline' },
  'Channel partners': { on: 'briefcase', off: 'briefcase-outline' },
};
// The website can rename or add tabs at any time (and labels may carry emoji
// or counts), so anything not listed above is matched by keyword. A plain
// circle is never shown: the last resort is a folder icon.
const KEYWORD_ICON: [RegExp, { on: IconName; off: IconName }][] = [
  [/dash|overview|home|summary/, { on: 'grid', off: 'grid-outline' }],
  [/map|pin|location|locality|area/, { on: 'map', off: 'map-outline' }],
  [/intake|upload|import|submission/, { on: 'cloud-upload', off: 'cloud-upload-outline' }],
  [/project|listing|propert|inventory|unit/, { on: 'business', off: 'business-outline' }],
  [/developer|builder|compan/, { on: 'construct', off: 'construct-outline' }],
  [/lead|enquir|inquir|call|contact/, { on: 'call', off: 'call-outline' }],
  [/account|user|member|team|people|client|customer/, { on: 'people', off: 'people-outline' }],
  [/employee|staff|agent|broker/, { on: 'id-card', off: 'id-card-outline' }],
  [/backup|database|data|storage/, { on: 'server', off: 'server-outline' }],
  [/blog|article|news|post|content/, { on: 'newspaper', off: 'newspaper-outline' }],
  [/api|code|key|webhook|integration/, { on: 'code-slash', off: 'code-slash-outline' }],
  [/seo|health|analytic|report|stat|insight/, { on: 'analytics', off: 'analytics-outline' }],
  [/notif|alert|message|inbox|chat/, { on: 'notifications', off: 'notifications-outline' }],
  [/brochure|document|file|media|gallery|image/, { on: 'document-text', off: 'document-text-outline' }],
  [/payment|billing|invoice|plan|subscription/, { on: 'card', off: 'card-outline' }],
  [/favou?rite|saved|wishlist/, { on: 'heart', off: 'heart-outline' }],
  [/attendance|leave|payroll|salary|\bhr\b/, { on: 'time', off: 'time-outline' }],
  [/event|registration|ticket/, { on: 'ticket', off: 'ticket-outline' }],
  [/visit|schedule|calendar|booking/, { on: 'calendar', off: 'calendar-outline' }],
  [/setting|config|preference/, { on: 'settings', off: 'settings-outline' }],
  [/profile|me$|my account/, { on: 'person', off: 'person-outline' }],
  [/log|history|activity|audit/, { on: 'time', off: 'time-outline' }],
];
const FALLBACK_ICON = { on: 'folder-open' as IconName, off: 'folder-open-outline' as IconName };

export function iconFor(label: string): { on: IconName; off: IconName } {
  const exact = TAB_ICON[label];
  if (exact) return exact;
  // Strip emoji, counts and punctuation before matching ("📊 Dashboard (3)" → "dashboard").
  const clean = label
    .replace(/[^\p{L}\p{N}\s&]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const titled = Object.keys(TAB_ICON).find((k) => k.toLowerCase() === clean.toLowerCase());
  if (titled) return TAB_ICON[titled]!;
  const l = clean.toLowerCase();
  for (const [re, ic] of KEYWORD_ICON) if (re.test(l)) return ic;
  return FALLBACK_ICON;
}

/** Tabs that get the bottom bar first; the rest go under "More". */
const PRIORITY = ['Overview', 'Dashboard', 'Leads', 'Map Editor', 'Developer projects', 'Accounts', 'Projects Intake'];

/** Bottom bar slots (excluding Profile): up to 4 tabs, or 3 + More. */
export function splitTabs<T extends { label: string }>(tabs: T[]): { primary: T[]; more: T[] } {
  const rank = (l: string) => {
    const i = PRIORITY.indexOf(l);
    return i < 0 ? PRIORITY.length : i;
  };
  const sorted = tabs
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t.label) - rank(b.t.label) || a.i - b.i)
    .map((x) => x.t);
  if (sorted.length <= 4) return { primary: sorted, more: [] };
  const primary = sorted.slice(0, 3);
  // "More" keeps the website's own tab order.
  const more = tabs.filter((t) => !primary.includes(t));
  return { primary, more };
}

/** Short labels for the bottom bar. */
export const SHORT_LABEL: Record<string, string> = {
  'Map Editor': 'Map Editor',
  'Projects Intake': 'Intake',
  'Developer projects': 'Projects',
  'SEO & Health': 'SEO',
  'Developer API': 'API',
  'Integrations & API': 'API',
  'Team & Administration': 'Team',
  Communication: 'WhatsApp',
  'Buyer leads': 'Buyers',
  'CRM & Leads': 'Leads',
  'Map & Projects': 'Map',
  'Content & SEO': 'Content',
  'HR & Attendance': 'HR',
  'Channel partners': 'Partners',
  'My Attendance': 'Attendance',
  'WhatsApp Inbox': 'Inbox',
  'Event registrations': 'Events',
};
