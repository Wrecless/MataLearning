# Mr. Mata Learning Hub — visual system

## Direction and scope

Preserve the existing dark, Matrix-inspired classroom terminal identity. This is a framework and routing migration, not a redesign. The audience is secondary computer science students; fast task discovery, readable instructions, keyboard controls and clear feedback take priority over decoration.

## Palette

- Canvas: `#020806` — deep green-black.
- Panel: `#05100c` — game and navigation surfaces.
- Foreground: `#f1fff6` — primary copy.
- Muted: `#a6c6b3` — supporting copy.
- Accent: `#32f584` — focus, selection and success.
- Warning: `#f5c15b` — comparisons and teaching hints.

Expose these as Tailwind theme tokens. Keep incumbent game-specific teaching colors and illustrations intact.

## Typography

Use Space Grotesk for display, loaded through `next/font`; JetBrains Mono for code and numeric data. Use the readable platform sans stack for body copy. Body text is 16px with relaxed instruction leading; display sizes follow 30/36/48/72/96px responsive steps. Do not substitute a new typographic identity during migration.

## Layout and rhythm

Preserve the left-aligned layout: a 292px topic sidebar next to the game on desktop, and a collapsed menu above content on mobile. Main gap is 20px; outer padding is 14px on mobile and 20px on desktop. Panels use 10px radius; buttons and controls use 8px. Controls have visible keyboard focus and at least 44px touch targets where the game layout allows.

## Motion and state

Keep short, action-led comparison/swap and feedback transitions. Respect reduced motion. Show an accessible loading state while each game bundle loads; provide recovery links for errors and missing routes. Never server-render random game setup and then hydrate a different random state.

## V0.13 teaching surfaces

- Mode: Operate. Keep the terminal palette and typography; spend visual emphasis on the active circuit and the student’s answer, not extra decoration.
- Add a searchable, topic-filtered game library as a flat linked list below the homepage introduction. Show all playable games, clear empty-state recovery, and browser-saved completion. Avoid a grid of identical feature cards.
- Logic Gates uses a circuit-first teaching layout: inputs, named gate/circuit and output prediction, followed by a reference truth table, explanation and glossary. Choices and next/reset controls remain keyboard accessible; progress advances explicitly after a correct answer.
- Preserve readable 320px layouts: headings wrap inside the available column and launch controls fit within the panel. No horizontal clipping as a substitute for responsiveness.
- Keep the topic sidebar visible while desktop users scroll the game library. Bound it to the viewport with its own overflow for expanded categories; preserve the collapsible top menu on mobile.

## V0.14 gate imagery and follow-on lesson

- Use traditional distinctive-shape circuit symbols, not generic labelled rectangles: D-shaped AND, curved OR, triangular NOT, inversion bubbles for NOT/NAND/NOR/XNOR, and the separate input curve on XOR/XNOR. Draw original scalable SVGs and keep the output wire clear of the inversion circle.
- Preserve the original Logic Gates lesson and completion ID. Logic Gates II is a separate intermediate lesson with its own URL and completion ID: recognise all seven symbols, then trace mixed-gate circuits.
- Recognition questions omit the printed gate name and use geometric accessible descriptions; the optional symbol guide names every gate and explains its rule. Keep diagrams readable at 320px with text equivalents and explicit next/check controls.

## Binary Builder reference treatment (V0.16)

The owner requested a Cisco Binary Game-inspired appearance for Binary Builder only. Keep the hub navigation and all other games unchanged. Inside the binary playfield, use these named Tailwind theme tokens:

- `binary-board`: `#005073` — blue playfield and score rail.
- `binary-guide`: `#00bceb` — cyan top/bottom place-value headers.
- `binary-switch`: `#fbab18` — orange switches and actions.
- `binary-score`: `#6ebe4a` — green score strips.
- `binary-ink`: `#06354a` — readable dark text on bright controls.
- `binary-paper`: `#ffffff` — decimal target and primary board text.

Use a lined eight-column field, compact horizontal bit rows, a white decimal target at the right, and a narrow score/action rail. Retain only real recently cleared conversions, not invented pending problems. On narrow screens, wrap the eight controls into two clearly labelled rows of four and place the rail beneath the board; do not require device rotation or shrink touch targets below 44px. Keep the existing untimed learning rules, eight-line levels, hints, original URL and saved completion ID. This is an original implementation informed by the supplied visual reference; ship no Cisco branding, assets or source.

## Classroom update (V0.17)

- Keep one active task in view. Hex uses a conversion or swatch pair; Network uses ports and addressing; Circuit uses gates, sources and a truth table; Subnet uses one address and prefix; CPU uses the current instruction phase and live registers. Use the established dark palette, not a separate visual identity per topic. Binary Arcade inherits the existing Binary Builder palette.
- Use native controls and meaningful feedback; do not rely on colour alone. Practice modes are untimed. Arcade is explicitly started by the player and can be paused.
- Place the teacher link builder and skill review below the game library, and provide a clear way out of Classroom display mode. The display mode should improve readability without changing teaching logic or shared URLs.

## Routing

Use real Next.js links, active-page semantics and shareable `/games/<slug>` routes. Keep the sidebar mounted between games. Existing `mata-hub:completed-games` localStorage IDs remain unchanged; SSR renders a stable empty progress snapshot and hydrates saved browser progress afterward.
