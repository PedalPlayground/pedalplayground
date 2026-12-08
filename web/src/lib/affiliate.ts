import { track } from "./analytics";
import type { Item } from "./types";

/**
 * Affiliate "Buy" links: Gear pages, the selection menus on the playground, and the Equipment List. Every store goes through Awin, so the
 * publisher ID and each store's Awin advertiser ID live here and nowhere else.
 *
 * Off unless VITE_BUY_LINKS=true, so nothing shows before a store approves the account.
 */
export const BUY_LINKS = import.meta.env.VITE_BUY_LINKS === "true";

/** Pedal Playground's Awin publisher ID. */
const AWIN_PUBLISHER_ID = "3135663";

interface Store {
  name: string;
  /** Awin advertiser ID (awinmid). */
  awinId: string;
  /** The store's own search page for a query. */
  search: (query: string) => string;
  /** Button classes in the store's own color, for the main Buy button (Gear pages). */
  button: string;
  /** Turn a store on once it has approved the account. */
  enabled: boolean;
}

const STORES: Store[] = [
  {
    name: "Reverb",
    awinId: "67144",
    search: (q) => `https://reverb.com/marketplace?query=${encodeURIComponent(q)}`,
    button: "bg-reverb text-white hover:bg-reverb-hover",
    enabled: true,
  },
  {
    // Not approved yet: fill in the Awin advertiser ID and the search URL, then enable.
    name: "Sweetwater",
    awinId: "",
    search: (q) => `https://www.sweetwater.com/store/search.php?s=${encodeURIComponent(q)}`,
    button: "bg-soft text-ink hover:bg-soft-hover",
    enabled: false,
  },
];

/** Wraps a store URL in an Awin tracking link. */
const awin = (store: Store, url: string) =>
  `https://www.awin1.com/cread.php?awinmid=${store.awinId}&awinaffid=${AWIN_PUBLISHER_ID}&ued=${encodeURIComponent(url)}`;

export interface BuyLink {
  store: string;
  href: string;
  /** Button classes in the store's color. */
  button: string;
}

/** Search links for a piece of gear at each enabled store, or none when Buy links are off. */
export function buyLinks(brand: string, name: string): BuyLink[] {
  if (!BUY_LINKS) return [];
  const query = [brand === "Custom" ? "" : brand, name].filter(Boolean).join(" ").trim();
  if (!query || query === "Untitled") return [];
  return STORES.filter((s) => s.enabled && s.awinId).map((s) => ({ store: s.name, href: awin(s, s.search(query)), button: s.button }));
}

/** The first store's link for a placed catalog item (its label is "Brand Name"), or null for custom gear. */
export const placedBuyLink = (item: Item | undefined): BuyLink | null =>
  item && !item.custom && item.image ? (buyLinks("", item.label)[0] ?? null) : null;

/**
 * Where a Buy link was clicked, for the `buy_click` event: a Gear page, one of the playground's selection menus, or
 * the Equipment List.
 */
export type BuyFrom = "gear_page" | "side_menu" | "object_menu" | "right_click" | "equipment_list";

/** Counts a Buy link click as `buy_click`, with the store, where it was and the gear's public catalog name. */
export const trackBuy = (link: BuyLink, from: BuyFrom, gearName: string) =>
  track("buy_click", { store: link.store, from, gear_name: gearName.slice(0, 100) });

/** Opens a placed item's store search in a new tab (the selection menus), so the playground stays as it is. */
export const openBuyLink = (item: Item, link: BuyLink, from: BuyFrom) => {
  trackBuy(link, from, item.label);
  window.open(link.href, "_blank", "noopener");
};

/** The label for a Buy link everywhere it shows. They open a store search, so "Find", not "Buy". */
export const buyLabel = (link: BuyLink) => `Find on ${link.store}`;

/** Shown under the list whenever Buy links are on. */
export const DISCLOSURE = "Buy links go to our retail partners. Pedal Playground may earn a commission on purchases, at no extra cost to you.";

/** Props for every outbound affiliate link. */
export const affiliateProps = { target: "_blank", rel: "sponsored noopener" } as const;
