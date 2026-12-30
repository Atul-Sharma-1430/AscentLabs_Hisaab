export const STORAGE_KEY = 'hisaab_state_v1';
export const THEME_KEY = 'hisaab_theme_v1';

export const AVATAR_COLORS = [
  { bg: '#E3F2EC', fg: '#0F6B4E' },
  { bg: '#FCECE8', fg: '#B8432B' },
  { bg: '#E8EFFB', fg: '#27539E' },
  { bg: '#FBF1DC', fg: '#9C5E08' },
  { bg: '#F1EAF8', fg: '#68399A' },
  { bg: '#E5F4F6', fg: '#0E6A78' },
  { bg: '#FBEAF0', fg: '#A33362' },
  { bg: '#EEF1E6', fg: '#4D6124' },
];

export const DEFAULT_CATEGORIES = ['Hotel', 'Travel', 'Food', 'Other Expenses'];

const LEGACY_CATEGORY_MAP = {
  stay: 'Hotel',
  hotel: 'Hotel',
  travel: 'Travel',
  food: 'Food',
  groceries: 'Groceries',
  fun: 'Activities',
  activities: 'Activities',
  bills: 'Bills',
  other: 'Other Expenses',
  'other expenses': 'Other Expenses',
  settlement: 'Settlement',
};

export function normalizeCategoryLabel(raw = '') {
  const cleaned = String(raw).trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Other Expenses';
  const mapped = LEGACY_CATEGORY_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;
  return cleaned;
}

export function getCanonicalCategory(raw, existingCategories = DEFAULT_CATEGORIES) {
  const normalized = normalizeCategoryLabel(raw);
  const lower = normalized.toLowerCase();
  const match = existingCategories.find((c) => c.toLowerCase() === lower);
  return match || normalized;
}

export function createId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function pickNextColor(existingMembers = []) {
  const used = new Set(existingMembers.map((m) => m.color));
  for (const palette of AVATAR_COLORS) {
    if (!used.has(palette.fg)) return palette.fg;
  }
  return AVATAR_COLORS[existingMembers.length % AVATAR_COLORS.length].fg;
}

export function getAvatarPalette(fgColor) {
  return AVATAR_COLORS.find((p) => p.fg === fgColor) || AVATAR_COLORS[0];
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createPlan({ name, currency = 'INR', members = [] }) {
  return {
    id: createId('grp'),
    name: (name || '').trim() || 'Untitled Plan',
    currency,
    createdAt: Date.now(),
    members: members.map((m, idx) => ({
      id: createId('m'),
      name: m.name.trim(),
      initialBalanceMinor: Math.round(m.initialBalanceMinor || 0),
      color: AVATAR_COLORS[idx % AVATAR_COLORS.length].fg,
    })),
    expenses: [],
  };
}

function migrateGroup(group) {
  const members = (group.members || []).map((m, idx) => ({
    ...m,
    color: m.color || AVATAR_COLORS[idx % AVATAR_COLORS.length].fg,
    initialBalanceMinor: Number.isFinite(m.initialBalanceMinor)
      ? Math.round(m.initialBalanceMinor)
      : 0,
  }));

  const expenses = (group.expenses || []).map((e) => ({
    ...e,
    category: e.type === 'settlement' ? 'Settlement' : normalizeCategoryLabel(e.category),
  }));

  return {
    ...group,
    currency: group.currency || 'INR',
    createdAt: group.createdAt || Date.now(),
    members,
    expenses,
  };
}

function isValidState(parsed) {
  return (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray(parsed.groups) &&
    parsed.groups.every(
      (g) =>
        g &&
        typeof g.id === 'string' &&
        typeof g.name === 'string' &&
        Array.isArray(g.members) &&
        Array.isArray(g.expenses)
    )
  );
}

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 2, activeGroupId: null, groups: [] };
    const parsed = JSON.parse(raw);
    if (!isValidState(parsed)) return { version: 2, activeGroupId: null, groups: [] };
    const groups = parsed.groups.map(migrateGroup);
    const activeExists = groups.some((g) => g.id === parsed.activeGroupId);
    return {
      version: 2,
      activeGroupId: activeExists ? parsed.activeGroupId : null,
      groups,
    };
  } catch {
    return { version: 2, activeGroupId: null, groups: [] };
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

export function loadTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
  }
}
