# Gear catalog page

`/gear/` (`web/gear/index.html`, `web/src/gear/GearApp.tsx`) lists every pedal and pedalboard in the catalog. It
reads the same `catalog.json` as the playground, so it needs no database pieces of its own. "Most used" uses the
`trending_gear` RPC (adds in the last year), like the search panel.

- **Layout:** a compact hero band at the top (card shade, container corners) with the heading, count and a large,
  left-aligned search, plus cropped pedal photos off its right edge on laptops (the brand's most added on a brand page,
  otherwise one photo from each boutique brand in `FEATURED_BRANDS`, in that list's order); then, over the full list, Trending and new and Popular brands
  across the full width; then the grid with its filters. A full-width bar above the sidebar and grid holds the heading (All gear, or Results
  when any filter or search is on) with a result count, the sort and card size (and a Filters button below laptop width). The filters sit in a sticky left sidebar from laptop width and in
  a Filters sheet below it, as two flat lists with no headings: the first row of each names it. The type list is All
  Gear (pedals and pedalboards together, the default), Pedals, Pedalboards, then each pedal type, most items first (picking a type lists
  pedals); it only shows types the catalog has, counted within the chosen brand. The brand list is All Brands (no count; a search icon in the count's place opens a Find
  a brand field; Escape or the X closes and clears it), then the brands. Collapsed, the type list shows its first 6 types and the brand list its 10 biggest brands (by item
  count), each with a "Show N more" link (the full list, brands A–Z) and "Show less"; a chosen type or brand always shows. Filters in effect (Pedals or Pedalboards, a type, a brand, the search) show as removable pills in the bar, starting at the tile grid's left edge on laptops (after the heading on tablets, their own row over the grid on phones)
  , with Clear all when there's more than one.
- **Filters live in the URL** and each new brand, type, kind or sort is a history step (search text isn't), so Back
  returns to the last view. A brand page is a link: `/gear/?brand=BOSS`, `/gear/?type=Fuzz`, `/gear/?kind=pedals`, `/gear/?kind=boards`,
  `/gear/?q=big+sky`, `/gear/?sort=new` or `sort=used`. A brand typed in another case is fixed to the catalog's.
- **Pedals share one scale**, set by the card: a pedal 5.2″ tall (bigger than three in four pedals) fills the
  photo area's height (`FILL_INCHES`, sized in container units, so it follows the card size), and bigger ones are fit
  to it. Boards are fit to the card. Cards load the full photo when the 128px thumbnail would look soft.
- The grid shows 60 items and adds 60 more as you scroll.
- **Over the full list** (All Gear with no brand, type or search; any filter, Pedals or Pedalboards included, hides them), on the left: **Trending gear**, a bento of 7 photo-first tiles plus a **Suggest Gear** tile (opens the suggestion form; on phones it takes the slot the 8th tile used)
  (one big, one tall, six singles) taking turns between hot and new, each with its name and a new or hot icon before it; under
  it **Newly added** (in the brand color), one row of the next newest as square photo tiles, names on hover: 12 on laptops (three per
  bento column), 8 on tablets (two per column), three rows of four on phones. It shares the bento's gap, so tiles line
  up with the bento's columns. On the right, **Brands to know**
  (16 tiles: Trav's hand-picked boutique brands first (`FEATURED_BRANDS`: OBNE, Spaceman, Cornerstone, Chase Bliss, EAE, then high-tech Meris, GFI System and
  Eventide lead, the rest of the list follows by use), then other well-loved makers scored by the year's and month's adds
  over the square root of their item count, with mass-market brands left out (`MASS_BRANDS`). Photos skip switchers,
  tuners, buffers and placeholders (`showy`); 8 on phones: name (wrapping to two lines in the left half, never under the photo), item count, and a zoomed, cropped photo of the brand's most added item bleeding off
  the corner) stretches to the left side's height. Hot ranks this week's 100 most added by momentum (week adds squared
  over month adds, damped by size; see `fetchHot` in `lib/trending.ts`), lifts newer gear (added in the last year
  1.6x, last three years 1.3x), and sets aside the month's 30 most added real gear (everyday staples), tuners, volume
  pedals, utilities and board accessories.
- **Marks:** icon only, in the top left corner of full cards and Trending gear tiles: a brand-colored "NEW" tag icon for new (`NewTag`, Streamline Core's Tag New Square)
  (added in the last 30 days) and a tangerine trend line for hot (the 40 hottest). Hovering shows the word.
- The photo at real proportions on the canvas color, with size in inches and mm, type, power and current draw when
  the catalog has them, and the date it was added.
- **Add to My Playground** links to `/#pp-add=<kind>:<image key>` (`lib/handoff.ts`). The playground waits for the
  catalog, adds the item to the open board, records the add for trending, and shows "Added …".
- **Find on Reverb** (under Add to My Playground) uses `buyLinks()` from `lib/affiliate.ts`: a Reverb search for the
  brand and name, through our Awin affiliate link, with the disclosure line under it. On where `VITE_BUY_LINKS=true`
  (`.env.beta` and `.env.production`). Clicks send `buy_click` (store, from, gear_name).
- **Featured on**: public gallery boards whose latest version uses the item, most liked first (up to 12), from the
  `gear_featured_on` RPC (`supabase/migrations/20261107120000_gear_featured_on.sql`). Hidden until that's applied.
- **More from <brand>** (most used first, with See all) and **Similar size** (other brands within 0.2″, or 1″ for
  boards, either way round, at most two per brand).

Planned next: "used on these boards", which needs a database change; pages Google can
find.

## Types from names

Most pedals came in without a type. `web/scripts/catalog/infer-types.mjs` guesses one from words in the name
("Super Overdrive", "Space Echo", "Noise Suppressor"), first matching rule wins, and only for pedals with no type:

```bash
cd web
node scripts/catalog/infer-types.mjs <catalog.json> --sql types.sql   # prints counts and examples, writes the updates
```

The SQL only fills empty types (`type is null`), so it never overwrites an editor's choice and is safe to rerun. Run
it in the SQL Editor, then a Catalog publish with mode `manifest-only` puts the types into `catalog.json`. Names
that don't say what the pedal is (DS-1, Klon) stay empty for editors to fill in.

## More than one type

A pedal has a main `type` (the Equipment List and signal path show it) and up to four `extra_types`
(`supabase/migrations/20261107000000_catalog_extra_types.sql`). `catalog.json` lists `types` (main first) only
when there's more than one; read them with `itemTypes()` in `lib/catalog.ts`. The Gear page counts and filters by
every type, and the item page lists them all.

Editors set them in two places: **Also counts as** chips under Type in the item form, and the editor's **Types**
tab, which lists one type's pedals (or those with none) with a main-type picker and the chips on each row. Each
change there saves at once as an approved edit; **Publish** puts them live together.

`infer-types.mjs` also reports names that suggest more than one type ("Tremolo/Reverb": Reverb, plus Modulation).
