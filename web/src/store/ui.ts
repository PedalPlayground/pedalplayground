import { create } from "zustand";
import { track } from "../lib/analytics";

export type Mode = "playground" | "signal" | "list";

/**
 * Signal Path and Equipment List are hidden for the Playground launch. Off hides the mode rail and keeps the app on
 * the Playground; their code and the data they edit stay in place, so turning this back on brings them back.
 */
export const SHOW_MODES = false;
/** The Cables tool (wiring plugs together) is in progress: on in local dev only until it's ready. */
export const SHOW_CABLES = import.meta.env.DEV;

/**
 * The Supporter plan (called pro in code). Turned on 2026-11-30. Off hides it: no Become a Supporter button, plan badges, upgrade dialogs, plan details, or Pro step in the tour,
 * and nothing is gated in the app (avatar search and shared-board copies open to everyone). The billing code and
 * database stay in place, so turning this on brings it all back. Note the database still enforces the free playground
 * limit until `plan_limits` is changed.
 */
export const SHOW_PRO = true;
export type Tool = "hand" | "select";
export type Units = "in" | "mm";
export type Theme = "system" | "light" | "dark";
/** Which dark look to use when dark mode is on: the regular dark grays, or true black for OLED screens. */
export type DarkStyle = "dark" | "oled";
/** Why the upgrade dialog opened; changes its headline. */
/** Why the upgrade dialog opened. "founding" opens it on the one-time Founding Supporter option. */
export type UpgradeReason = "menu" | "limit" | "save" | "avatar" | "copy" | "cables" | "founding";

/** A shared playground open from a link: shown view-only until the viewer makes a copy. */
export interface SharedView {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  /** The owner's username, when they have one. */
  ownerName: string | null;
}

interface UiState {
  mode: Mode;
  /** Set while a shared playground is open view-only. Edits, saving and autosave are off until it's copied or left. */
  viewing: SharedView | null;
  /** A `?p=` link is loading: the canvas stays hidden so your own board doesn't flash first. */
  openingShared: boolean;
  /** A drag of gear is under way, so floating helpers (the little menu under the selection) stay out of the way. */
  dragging: boolean;
  /** An arrow-key nudge just happened (clears after a moment), so the selection UI steps aside briefly too. */
  nudging: boolean;
  setViewing: (v: SharedView | null) => void;
  tool: Tool;
  units: Units;
  theme: Theme;
  darkStyle: DarkStyle;
  setDarkStyle: (d: DarkStyle) => void;
  /** Dragged items snap to other items' edges and centers. */
  snapping: boolean;
  setSnapping: (on: boolean) => void;
  /** What the board shows outside Signal Flow (which always shows cables and plugs). */
  show: BoardLayers;
  setShow: (layer: keyof BoardLayers, on: boolean) => void;
  upgrade: UpgradeReason | null;
  /** The pedal search panel; the canvas closes it as soon as the user starts arranging. */
  /** Image key of the pedal used as the user's avatar. */
  avatar: string;
  setAvatar: (key: string) => void;
  searchOpen: boolean;
  /** The pedal whose plugs are being edited (its edges take clicks to add and drag plugs), or null. */
  plugEditing: string | null;
  setPlugEditing: (id: string | null) => void;
  /** The Cables tool: plugs on every pedal take clicks to wire them together, and cables can be picked and removed. */
  cablesOpen: boolean;
  setCablesOpen: (open: boolean) => void;
  /** The docked Space Between drawer (larger screens). */
  spacingOpen: boolean;
  setSpacingOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  /** The panel is picking a replacement for the selected product instead of adding a new one. */
  replacing: boolean;
  setReplacing: (replacing: boolean) => void;
  /** The panel is editing the selected custom pedal or pedalboard. */
  editing: boolean;
  setEditing: (editing: boolean) => void;
  setMode: (m: Mode) => void;
  setTool: (t: Tool) => void;
  setUnits: (u: Units) => void;
  setTheme: (t: Theme) => void;
  openUpgrade: (reason: UpgradeReason) => void;
  /** The New Board dialog (name, type and genres) that opens before a signed-in user's fresh board. */
  newPlaygroundOpen: boolean;
  setNewPlaygroundOpen: (open: boolean) => void;
  /** The Terms, Disclaimer and Privacy window. */
  legalOpen: boolean;
  openLegal: () => void;
  closeLegal: () => void;
  closeUpgrade: () => void;
  /** The first-visit tour of the editor. Opens on its own once; Settings can replay it. */
  tourOpen: boolean;
  startTour: () => void;
  endTour: () => void;
}

const savedUnits = (): Units => {
  try {
    return localStorage.getItem("pp:units") === "mm" ? "mm" : "in";
  } catch {
    return "in";
  }
};

const savedSnapping = (): boolean => {
  try {
    return localStorage.getItem("pp:snap") !== "off";
  } catch {
    return true;
  }
};

/** Layers of the board that can be hidden from the default view. */
export interface BoardLayers {
  cables: boolean;
  plugs: boolean;
  boards: boolean;
}
const SHOW_KEY = "pp:show";
const savedShow = (): BoardLayers => {
  const all = { cables: true, plugs: true, boards: true };
  try {
    return { ...all, ...JSON.parse(localStorage.getItem(SHOW_KEY) ?? "{}") };
  } catch {
    return all;
  }
};

const TOUR_KEY = "pp:tour";

/** True once the tour has been finished or skipped on this device. */
export const tourSeen = (): boolean => {
  try {
    return localStorage.getItem(TOUR_KEY) === "done";
  } catch {
    return true; // without storage we couldn't remember a skip, so don't show it on every visit
  }
};

export const DEFAULT_AVATAR = "boss-ds1";

const savedAvatar = (): string => {
  try {
    return localStorage.getItem("pp:avatar") || DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
};

const savedTheme = (): Theme => {
  try {
    const t = localStorage.getItem("pp:theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
};

const savedDarkStyle = (): DarkStyle => {
  try {
    return localStorage.getItem("pp:dark") === "oled" ? "oled" : "dark";
  } catch {
    return "dark";
  }
};

/** Applies the dark style to <html> (index.html also does this before first paint). */
export function applyDarkStyle(d: DarkStyle) {
  const root = document.documentElement;
  if (d === "oled") root.setAttribute("data-dark", "oled");
  else root.removeAttribute("data-dark");
}

/** Applies the theme to <html>; "system" removes the override so the OS preference wins. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

export const useUi = create<UiState>((set) => ({
  mode: "playground",
  viewing: null,
  openingShared: typeof window !== "undefined" && new URLSearchParams(window.location.search).has("p"),
  dragging: false,
  nudging: false,
  setViewing: (viewing) => set({ viewing, searchOpen: false, replacing: false, editing: false }),
  tool: "select",
  units: savedUnits(),
  theme: savedTheme(),
  darkStyle: savedDarkStyle(),
  setDarkStyle: (darkStyle) => {
    try {
      localStorage.setItem("pp:dark", darkStyle);
    } catch {
      /* storage unavailable */
    }
    applyDarkStyle(darkStyle);
    set({ darkStyle });
  },
  show: savedShow(),
  setShow: (layer, on) =>
    set((u) => {
      const show = { ...u.show, [layer]: on };
      try {
        localStorage.setItem(SHOW_KEY, JSON.stringify(show));
      } catch {
        /* storage unavailable */
      }
      return { show };
    }),
  snapping: savedSnapping(),
  setSnapping: (snapping) => {
    try {
      localStorage.setItem("pp:snap", snapping ? "on" : "off");
    } catch {
      /* storage unavailable */
    }
    set({ snapping });
  },
  upgrade: null,
  avatar: savedAvatar(),
  setAvatar: (avatar) => {
    try {
      localStorage.setItem("pp:avatar", avatar);
    } catch {
      /* storage unavailable */
    }
    set({ avatar });
  },
  searchOpen: false,
  plugEditing: null,
  setPlugEditing: (plugEditing) =>
    set(plugEditing ? { plugEditing, cablesOpen: false, searchOpen: false, replacing: false, editing: false, spacingOpen: false } : { plugEditing }),
  cablesOpen: false,
  setCablesOpen: (cablesOpen) =>
    set(cablesOpen ? { cablesOpen, plugEditing: null, searchOpen: false, replacing: false, editing: false, spacingOpen: false } : { cablesOpen }),
  spacingOpen: false,
  setSpacingOpen: (spacingOpen) => set(spacingOpen ? { spacingOpen, searchOpen: false, replacing: false, editing: false } : { spacingOpen }),
  // Add Gear waits while plugs are being edited (only Done ends that).
  setSearchOpen: (searchOpen) =>
    set((u) => {
      if (searchOpen && (u.plugEditing || u.cablesOpen)) return {};
      if (searchOpen && !u.searchOpen) track("panel_open", { panel: "Add Gear" });
      return { searchOpen, replacing: false, editing: false };
    }),
  replacing: false,
  setReplacing: (replacing) => set({ replacing, editing: false, searchOpen: replacing }),
  editing: false,
  setEditing: (editing) => set({ editing, replacing: false, searchOpen: editing }),
  setMode: (mode) => set({ mode: SHOW_MODES ? mode : "playground" }),
  setTool: (tool) => set({ tool }),
  setUnits: (units) => {
    try {
      localStorage.setItem("pp:units", units);
    } catch {
      /* storage unavailable */
    }
    set({ units });
  },
  newPlaygroundOpen: false,
  setNewPlaygroundOpen: (newPlaygroundOpen) => set({ newPlaygroundOpen }),
  legalOpen: false,
  openLegal: () => set({ legalOpen: true }),
  closeLegal: () => set({ legalOpen: false }),
  openUpgrade: (upgrade) => {
    if (!SHOW_PRO) return;
    track("upgrade_opened", { reason: upgrade });
    set({ upgrade });
  },
  closeUpgrade: () => set({ upgrade: null }),
  tourOpen: false,
  startTour: () => set({ tourOpen: true, searchOpen: false, replacing: false, editing: false }),
  endTour: () => {
    try {
      localStorage.setItem(TOUR_KEY, "done");
    } catch {
      /* storage unavailable */
    }
    set({ tourOpen: false });
  },
  setTheme: (theme) => {
    try {
      localStorage.setItem("pp:theme", theme);
    } catch {
      /* storage unavailable */
    }
    applyTheme(theme);
    set({ theme });
  },
}));
