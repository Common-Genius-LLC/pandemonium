# CLAUDE.md

Project context for **Pandemonium**, a Common Genius software project.
Put this file at the repo root. Read it fully before working.

Note: an earlier version of this file framed the repo as a film brief. That was
wrong. Pandemonium is the software. A film script is only the content we test it
with.

---

## What Pandemonium is

Pandemonium is a web app for film pre-production built around the Fountain
screenplay format. It renders and edits Fountain, and it ties three things that
normally live in three separate tools into one surface:

- the script (Fountain, rendered and editable)
- the storyboard (script sections linked to images)
- the references (script sections linked to URLs, documents, and notes)

One line: write the script, board it, and back every claim with a source, in one
place, with a timeline that shows how done you actually are.

---

## Core concepts and data model

From the product spec. Confirm against the code before relying on it.

- **Script**: a document in one of three formats, chosen per draft (plain text,
  Markdown or Fountain; a new draft is plain text, see `src/data/formats.js`).
  Multiple scripts are allowed per project, but only one is the **final draft**. Storyboards and comments attach to the final
  draft only; a reference link may be made in any draft (see hard rule 4).
- **Storyboard link**: a script section connected to a **storyboard**. A
  storyboard is one record with two image frames, a final one (`img`) and a
  reference one (`refImg`), either of which may be empty, plus its own `note`
  (a comment on the storyboard, separate from script comments). Making one from
  either side always makes the other side, empty, so the Final and Reference
  views list the same beats and the slideshow shows the same script in both;
  only the image differs. Viewable as a board, or as a slideshow with the image
  on top and the linked script portion in the bottom fifth of the frame.
  Several storyboards may attach to one section; their order within that
  section is the storyboard's `seq` field, since they all resolve to the same
  script position and nothing else would order them. A storyboard may also be
  **blank** (no image in either frame), created from a section before any
  frame exists. A storyboard with no FINAL image (blank, or holding only a
  reference frame) is a real link but is **not** counted as boarded by the
  timeline (see hard rule 3): the section is claimed, not drawn. A reference
  frame is inspiration and never counts toward boarded coverage.
- **Reference link**: a script section connected to a URL, a reference document, or
  a note. A highlighted span inside a reference doc links to a specific script
  span. Clicking either end reveals the link between the two.
- **Global timeline**: shows, at a glance, how much of the script is
  storyboarded (each beat in its own frame's key colour), how much is backed by
  references, how much has sound on it, and the estimated video length.
- **Sound**: audio files laid out on as many tracks as the writer wants, cut
  into clips, each clip anchored to a storyboard rather than to an absolute
  time, so the sound follows the beat it was cut against (see
  `src/data/audio-model.js` and item 32). The preview plays it.
- **Global search**: across scripts, storyboards, references, and notes.
- **Panel layout**: a Blender-style binary split tree of panes, each showing any
  panel type (script, storyboards, references, sound, timeline). It is **per project**,
  not per user: a layout is part of how a given project is being worked on, so
  it lives in the persisted project and syncs with it. Theme is the opposite
  case and stays per user in localStorage.
- **Persistence**: file save and read, plus PDF export.

---

## Design language

Flat. A limited, muted color palette. No borders on shapes, solid fills only.
Screens are designed in the Figma file "Pandemonium":
figma.com/design/S7i6Jcdhx0gViHlxU7RrCz

Derive any remaining screens from that same design language. When a screen is not
yet in Figma, match the existing tokens rather than inventing new ones.

There are two themes. The light one is the Figma file. The dark one is a
midnight-working palette declared under `:root[data-theme="dark"]` in
`src/styles/tokens.css`, built for a dark room rather than derived by inverting
the light values. Because tokens are inherited CSS custom properties, both
themes reach every shadow root without a component change, so **never hardcode a
color in a component**: a literal is a hole in the dark theme. Two deliberate
exceptions are documented in place, the slideshow (always a lights-down surface)
and the print block in `global.css` (always paper).

---

## Stack and build

Not Next.js. The repo started as a single static HTML file (`pandemonium_1.html`,
kept at the root as a reference until the migration is fully verified against it)
and is being migrated to Lit web components on Vite. Confirmed against the repo
as of the migration:

- Package manager: Bun (the lockfile is `bun.lock`; use `bun install`, not npm).
  Framework: [Lit 3](https://lit.dev), plain modern JavaScript (ES modules). The
  frontend uses no TypeScript and no decorators (the author does not know
  TypeScript; components use `static properties = {...}` and
  `customElements.define(...)`, not `@customElement`/`@property`). This is a
  frontend rule only: the backend under `server/` is TypeScript (see below), run
  directly by Bun with no build step.
- Build tool: Vite, run through Bun. `bun run dev` (dev server), `bun run build`
  (production build to `dist/`), `bun run preview`, `bun run test` / `bun run
  test:watch` (Vitest, not yet populated). Use `bun run test`, not `bun test`:
  the latter invokes Bun's own native test runner and bypasses the Vitest
  script. `bun run lint` (ESLint, config not yet added).
- Styling: plain CSS custom properties as design tokens (`src/styles/tokens.css`,
  inherited through shadow DOM automatically) plus Lit `css` tagged templates
  per component. Shared form/panel/chip fragments live in `src/styles/shared.js`
  since shadow DOM does not inherit ordinary CSS rules, only custom properties.
- State management: a single framework-agnostic `PandemoniumStore`
  (`src/state/store.js`, extends `EventTarget`) holding a `project` branch
  (persisted, and now including the panel `layout`) and a `ui` branch
  (transient), delivered through the component
  tree via Lit Context (`src/state/context.js`) and a `StoreController`
  reactive controller (`src/state/store-controller.js`) that components attach
  in their constructor. Mutations go through pure reducers in
  `src/data/project-model.js`. See the note in `store-controller.js` about why
  `pandemonium-app` itself (the Context provider) reads the store directly
  rather than via `StoreController`.
- Fountain parser: hand-rolled, not a third-party library. Pure, DOM-free
  functions in `src/fountain/` (`parse.js`, `blocks.js`, `resolve.js`,
  `cache.js`), lifted from the original single file. `resolve.js` documents the
  anchor-resolution scheme (quote-search, not fixed offsets) that lets edits
  elsewhere in the document not sever existing board/reference links.
- Storage backend: an account is required (item 29), and projects live in it. A
  project is also a `.pandemonium.json` file the user can explicitly save
  (download) and open (file picker); images and other
  embedded files are data URLs inside that JSON. All of this goes through
  `src/data/db.js`, a deliberately thin seam so an alternate backend is a second
  adapter module dropped in behind the same functions, without UI code changing.
  An initial remote backend exists under `server/` (Bun + Hono, TypeScript, with
  SQLite in dev and PostgreSQL in prod behind one query layer) implementing Phase
  A document sync, and the client seam is wired to it: `src/data/session.js` holds the account session, `src/data/remote-api-adapter.js`
  is the third adapter, and `db.js` dispatches autosave/load by mode (the backend
  when signed in; the local IndexedDB adapter is now only the path an old
  browser-local project is read from once, to be added to an account). The app is
  gated on sign-in: a landing page and a sign-in page for anyone without an
  account (`src/app-root/gate.js`). The full architecture, schema, and deployment plan
  (Cloudflare Pages plus Oracle Cloud) live in `docs/BACKEND_ARCHITECTURE.md`.
- PDF export: browser print (`window.print()`) against a dedicated light-DOM
  `#printRoot` element (see `src/components/print/print.js` and the comment
  in `src/styles/global.css` on why it must live outside every component's
  shadow root), not a PDF library.
- Test runner: Vitest, with tests alongside the modules they cover
  (`src/**/*.test.js`, e.g. `data/merge.test.js`, `data/layout-tree.test.js`,
  `state/selectors.test.js`). `src/fountain/parse.js` against every construct
  hard rule 2 lists is still the biggest open gap.

Migration is being done in phases (scaffold, feature-parity port, Figma
re-skin, unified CodeMirror-based editor, new capabilities). Check
conversation/commit history for which phase is current before assuming the
whole app matches the Figma file yet.

---

## Hard rules

1. **No em-dashes in any written material.** UI copy, docs, comments, commit
   messages. Use periods, colons, commas, parentheses, or a line break.
2. **Fountain fidelity is sacred.** The editor must round-trip Fountain without
   corrupting it: forced scene headings (leading period), centered text
   (`> text <`), notes (`[[ ]]`), boneyard (`/* */`), sections (`#`), and title
   page keys. If a parser drops or mangles any of these, that is a bug, not an
   edge case.
3. **The timeline math must be honest.** Percent storyboarded, percent
   researched, and estimated length are the product's whole promise. If a number
   cannot be computed reliably, show it as unknown. Never fake it.
4. **The final draft owns the storyboards, the comments and the timeline.**
   Storyboard links and comments attach to the final draft only, and the
   timeline's numbers are computed from the final draft alone. A **reference**
   link may be made in any draft (changed from "final draft only" at the
   author's request), but never silently: it records the draft it was made in
   (`link.scriptId`), stays with that draft, is shown as belonging to it
   wherever it is listed, is deleted with it, and is never counted in the
   timeline's sourced percentage (rule 3). A link made in the final draft is
   left unmarked and follows the final draft if another is promoted.

---

## Sample content

`the-shape-of-memories.fountain` is named here as the canonical test fixture,
but it does not currently exist anywhere in this repo. It is a real
screenplay with a title page, forced headings, on-screen supers, centered end
cards, notes, a boneyard reading-note, and a `[[Rn]]` reference system with a
REFERENCES block at the foot of the file.

Use it to exercise:
- the parser (it uses every Fountain construct listed in Hard Rule 2)
- research linking (its `[[Rn]]` markers map cleanly onto reference links, and are
  the natural first integration test)
- the timeline (it declares an estimated runtime)

Its creative direction lives in its own file header and is not this repo's
concern. Do not edit the fixture to make a feature pass. Fix the feature.

---

## Known open work

- `the-shape-of-memories.fountain` needs to actually be added to the repo;
  nothing here should invent screenplay content standing in for it.
- Stack confirmed and documented above; keep this section current as the
  migration phases land instead of letting it drift back out of date.
- Derive the remaining screens from the Pandemonium Figma.
- Wire the `[[Rn]]` reference convention in the fixture to the research-link model.

The current feature queue, its architecture, and the reasoning behind each
decision live in `docs/FEATURE_ARCHITECTURE.md`. Build order and status:

1. Dark mode. **Done.**
2. Blank boards excluded from coverage, then the timesheet to timeline refactor
   (timeline is now an ordinary panel at the foot of the layout). **Done.**
3. Per-project layout persistence, then Blender corner-drag split and merge.
   **Done.**
4. Editor: Shift+Tab reverts an element transform (casing and markup both), and
   manual bold/italic restricted to elements whose parse cannot be broken by it.
   **Done.**
5. Storyboards: several boards per section with explicit ordering, blank boards
   created from a section, and image drop onto a slide during playback.
   **Done.**
6. Cloud: workspace and last-synced in the project list, the three-way merge
   replacing the last-write-wins conflict path, and script sharing
   (collaborator grants by email with viewer/editor roles, plus a revocable
   read-only link that opens the final draft and boards via `?share=TOKEN`).
   **Done.** The merge engine is `src/data/merge.js` (pure, tested in
   `merge.test.js`); a 409 from the server now opens a merge instead of
   retrying over the other writer, and `ui.merge` is transient by design so a
   half-merged project can never autosave.
7. Global context menu (replaces both the absent native-menu handling and the
   floating BETA badge, see `docs/FEATURE_ARCHITECTURE.md` section 1.4), and
   the corner-drag gesture generalized to reach any ancestor boundary a drag
   actually crosses rather than only the immediate sibling (section 1.1).
   **Done.**
8. Storyboards: final and reference now share frame count and division per
   passage (`boardSlots`/`slotBoard` in `src/state/selectors.js` pair a final
   and a reference board at the same anchor and `seq` into one slot; a slot
   only one mode has filled renders a placeholder in the other), so the
   slideshow and boards panel show the same beats switching between them
   instead of two independently-sized lists. Fixed alongside: an editor image
   drop no longer silently lands in a mode the boards panel isn't showing (it
   was reading `dropToReference` while the panel filtered on its own
   `_mode`); the new board is scrolled to and flashed pink for 2 seconds.
   `coverage()` now excludes reference boards from the boarded percentage,
   matching `addBoard`'s documented intent (hard rule 3) rather than the
   comment it had drifted from. Show Script in the boards panel now defaults
   off. **Done.** Superseded by item 13: `boardSlots` and `slotBoard` are gone,
   because one storyboard record now holds both frames.
9. Home screen: the start screen gained a recent-projects row below
   Create/Open, using a new `compact closed` variant of `pd-project-card`
   (the clapper held flat, no swing, just the art and a name). Cloud accounts
   only for now, reusing the same `listProjectsRemote()` list the account
   dialog's picker already had; local projects are a single browser-resident
   slot with no history to list yet, so the row is absent rather than empty
   when signed out. **Done.** Superseded by item 29: an account is required, so
   the row is always there, and the tile is the whole clapperboard.
10. New-project default layout changed to storyboards top-left, script editor
    top-right, timeline as a minimum-height strip across the foot
    (`defaultLayout()` in `src/data/layout-tree.js`); research is no longer
    shown by default. A brand-new project now seeds two drafts, "First Draft"
    and "Final Draft" (`store.loadProject`), with anything added after that
    landing between them in the tab bar (`insertDraft` in
    `src/data/project-model.js`) and numbered "Draft 2".."Draft N" (max(1,
    existing) + 1, since "First Draft" occupies slot 1). Draft tabs are
    freely drag-reorderable (`reorderScript`, wired in `draft-chip.js`); the
    final draft's tab never moves. A blank script's placeholder now reads
    "Start with a summary of the script" and is styled exactly like a
    Fountain synopsis line (`.cm-placeholder` in `cm-theme.js`), matching
    what the first keystroke actually becomes (`cm-summary-default.js`). The
    per-line hover rail (`cm-sections.js`) now shows on every draft, not only
    the final one; only its link and comment pills stay final-only, so any
    draft can still change a line's screenplay element from the hover pill.
    The slideshow no longer segments boardless stretches of script into one
    slide per scene: consecutive scenes with no board fold into a single
    continuous slide (`#buildSlides` in `slideshow.js`), and the top-left
    scene label that segmentation drove is removed (a board's own caption,
    if it has one, still shows there). **Done.**
11. Bug fixes from a review pass: pasting an image now always creates a
    reference board (`ref: true`, both the editor's own paste handler and
    `pandemonium-app`'s document-level fallback), matching the intent that a
    paste is inspiration for a beat, not a deliberate final frame; moving a
    board between Final and Reference already had no code-level restriction
    on link state, the real bug was that the boards panel filters by mode, so
    a moved board just vanished from the tab you were on, fixed by having the
    move set `highlightBoard` so the panel follows it the same way a new
    board does. The board card's Final/Reference marker pill now matches
    Edit's resting style (plain pill) and only turns pink with white text on
    hover, instead of staying permanently pink whenever the board is a
    reference. The timeline's reference hatch (`timeline.js`) was made
    seamless across adjacent bars (painted once on the row instead of per
    element); item 12 later replaced the hatch with a solid yellow fill.
    Unlink moved out to the board card's outer hover menu next to
    Edit (it is the frequent action); Delete moved into the Edit overlay for
    a linked board, but stays outside for an already-unlinked one, which has
    no link to unlink. Each linked board now has a "Preview from here" pill
    that opens the slideshow at that board's slide (`slideshow.js`'s `open()`
    takes an optional `boardId`). "Start Show" is relabeled "Preview"
    throughout. Anchors (`src/fountain/resolve.js`) now snap to whole-word
    boundaries on capture and on every edit-triggered re-derive, so a link
    reads as word-to-word and keeps that shape as the words around it change,
    layered onto the existing quote-search-plus-remap scheme rather than
    replacing it. **Done.**

12. Feature batch. **Guardrails**: `describeSlideshowGap` in
    `src/state/selectors.js` names what is missing (no script, no frames, or
    frames not linked) before Preview and Record Pacing open a show, and
    Script PDF export refuses an empty draft. **Focused writing**: a Focus
    button on the script panel sets the transient `ui.focusedLeaf`, and
    `panel-layout.js` renders just that leaf without touching the saved split
    tree. **Minimap** (`cm-minimap.js`, `@replit/codemirror-minimap`) on the
    script editor, with a 4px gutter bar beside every line a storyboard link
    lands on. **Storyboard link colors**: green for a final board, yellow for
    a reference board, in the editor highlight (`hb` / `hbr` in `cm-theme.js`),
    the timeline bars (the reference hatch is gone, replaced by solid
    `--act`), the minimap gutter (a canvas, so token values are read off the
    DOM and passed in), and a bar beside linked lines in the boards panel's
    script view (`boardLinkKinds` and `gutterRecord` in `selectors.js`,
    tested). **Timeline drop**: dropping a file on a bar of the Storyboarded
    row links a new board to that element, with the target outlined and named
    while dragging (the browser gives no image bytes until the drop, so there
    is no live thumbnail). **Popover**: the linked-text board card shows
    Unlink instead of Boards (the image itself opens the boards panel).
    **Pacing**: bars with a measured duration carry a tick, the tooltip says
    measured vs estimated, and a board's Edit overlay can clear its pacing.
    **Slideshow editing**: script lines are editable in place (Enter commits,
    Escape reverts, `#commitLineEdit` splices the line back into the
    document and re-derives that board's own anchor). Lessons kept in the
    code: a document-level keydown handler must not eat keys while a line is
    focused (`composedPath`, not `target`, since the line is in a shadow
    root), and a `contenteditable` inside a Lit template must be remounted
    (`keyed`) after an edit because the browser can disturb Lit's marker
    nodes. **Element colors**: transition and lyric read a step muted, like
    paren, in the editor, the boards script view and the slideshow.
    **Visual pass**: panels and the split guide use the 20px pill radius,
    `pd-button` is pill-rounded everywhere (with a new `icon` variant),
    storyboard frames use 20 / 1.618 = 12.36px, the script editor is a
    centered page on a grey desk with a shadow (its hover band and rail are
    anchored to the page, not the scroller), the boards panel toolbar is
    icon buttons plus Preview at the top right with the Final/Reference
    switch floating at the bottom center, and the drop-target setting moved
    to File > Storyboard settings. The clapperboard now follows the dark
    theme: its literals became tokens (the stripe colors already matched
    `--danger`, `--link`, `--act-hi`, `--ok`). **Not done**: a new design
    language, and usernames with add-by-username in the clapperboard (needs a
    `users.username` column, a lookup endpoint, and a decision on merging the
    free-text Contributors list with account-backed shares). **Done** for
    everything else.

13. Storyboard data model. Final and reference frames used to be two separate
    boards matched only by sharing an anchor and a `seq`, which let the two
    modes drift apart: a board made in one mode had no counterpart in the other,
    and the slideshow fell back to a whole-scene excerpt for the missing side
    (so Reference showed "all the rest of the script till the next section").
    A board in `project.boards` is now a storyboard: `{anchor, seq, img,
    refImg, caption, note, dur}`, with no `ref` flag. `img` is the final frame
    and `refImg` the reference frame (helpers `FRAME_KEY`, `frameImg`,
    `otherMode` in `project-model.js`). Both modes list every storyboard
    (`linkedBoards` in `selectors.js`), an empty frame is a click-or-drop card,
    and `#buildSlides` in `slideshow.js` builds one slide per storyboard from
    its own linked lines, so both modes show identical script. New reducers:
    `placeFrame` (fills the empty frame of a storyboard already on the passage
    instead of starting a second one), `swapBoardFrames` (the card's marker:
    Move to, Bring from, or Swap with the other frame), `setBoardNote`, and
    `replaceBoardImage` now takes a mode. **Blank storyboard** is offered in the
    "link to" menu (both the row rail and the selection toolbar) and as an icon
    in the boards panel toolbar; a blank frame shows the note as the shot
    description, and the slideshow does too. **Migration**: `migrateBoards`
    folds every legacy final/reference pair into one storyboard, keeps a lone
    reference board as a storyboard with an empty final frame, never pairs
    unlinked boards, loses no image, and is idempotent (returns the same object
    when already migrated). It runs in `store.loadProject` and on all three
    sides of `beginMerge`, so old files and an out-of-date device both still
    work. Sync: `refImg` travels as `refImgAssetId` beside `imgAssetId`
    (`remote-api-adapter.js`). The server's read-only share projection still
    reads `img` (the final frame), so a shared link shows final frames only.
    Coverage: a storyboard is boarded only when its final frame has an image.
    **Done.**

14. Typing bug fixed: a paragraph starting "She ", "The ", "A ", "He " (or with a
    digit) lost its first letter and was rewritten as a scene heading or a
    transition (`> HE FLOORBOARDS...`). Enter on an empty line, the ordinary
    paragraph break in Fountain, opens the element menu, and the next keystroke
    was read as a menu shortcut whenever it matched a row's letter,
    case-insensitively. Only a plain lowercase letter is a shortcut now
    (`shortcutForKey` in `element-menu.js`, tested); capitals and digits dismiss
    the menu and type. The rows stay reachable by arrows, Enter, click, or
    lowercase. **Done.**

15. Research panel, first pass. **One record, not three kinds.** A note and a
    link were never two things: the stored record has always been
    `{title, url, body, attachment}`, and the `+ Note` / `+ Link` buttons opened
    the same dialog with a different preset, after which a "note" could hold a
    URL and a "link" could hold a body with only the card's background colour
    noticing. `kind` is now derived from what a source holds
    (`researchKind` in `src/data/research-doc.js`, re-derived by
    `updateResearch` on every edit) instead of being asked for, the Kind select
    is gone from the dialog, and the URL is a field on every source in the
    reader. Old files need no migration: the stored `kind` is never read back,
    only recomputed. **Media works.** A dropped file made a record whose card
    was blank and whose reader said "Nothing here yet", and `files.js` pointed
    at a `research/attachment-viewer.js` that did not exist; it exists now and
    renders image, video, audio and PDF inline (blob URL, since Chrome will not
    navigate to or frame a `data:` PDF) with Open and Download for anything
    else. Upload is a toolbar button, not just an unadvertised drop target. A
    text-shaped file (`isTextShaped`, previously dead code) is read into the
    notes instead, so its passages are linkable. **Colour.** Six muted fills
    (`--note-*` in `tokens.css`, both themes), set from the card's overflow menu
    or the reader's, using a new `accent` swatch on `pd-menu` items. **Finding
    things.** Search across title, notes, URL and file name, plus an "unlinked
    only" filter, both pure in `filterResearch` and tested. **The other end of
    the link is visible.** The reader lists the script passages a source backs,
    each row jumping to the passage, unlinking, or reattaching a lost one; the
    card's link count is a button that jumps rather than a statistic.
    **Bug: the research link path was unreachable on the default layout.**
    `link to > Research` armed `ui.linking` without revealing a research pane
    (the storyboard path has always called `revealContent`), so on the default
    layout it put up a bar telling the user to click a card that was not on
    screen; `openPair` had the same hole. Both reveal now. **Bug: nothing could
    be created mid-link.** Anything created while the script waits for a source
    (note, file, link, dialog) now answers that wait and links itself. Also:
    URL and image drops and pastes onto the panel, `addResearch` storing an
    empty title rather than the literal word "Untitled", and the empty pane
    carrying its own invitation. **Not done**: Read and Write are still two
    modes (only Read can resolve a selection to an anchor; Phase 3's CodeMirror
    surface unifies them, as it did for the script), Write does not show the
    media beside the notes, and a link is stored as typed with no title or
    favicon fetched. Superseded in part by item 16, which removes the mode.

16. Research panel, second pass: nothing to be told before using it.
    **The edit mode is gone.** Read / Write meant the same surface did
    different things depending on a toggle: in one you could link a passage but
    not fix a typo, in the other the reverse. Notes are edited where they are
    read, a paragraph at a time, reusing the slideshow's in-place line editing
    (`keyed()` to remount a contenteditable, `composedPath` for document-level
    keys). Enter splits at the caret, Backspace at the start merges upward,
    Escape reverts through `execCommand`, clicking under the notes puts the
    caret at their end. The splicing is pure and tested (`parasToBody`,
    `setPara`, `splitPara`, `mergePara`); anchors need no re-derivation because
    a research anchor is a quoted string searched across paragraphs. A commit
    carries the edit generation it was rendered in, so a blur fired by a
    browser that removed the element it just split cannot write the pre-split
    text back over the first half. `ui.readerEdit` is retired for
    `ui.openDocFocus` ("start with the caret here"). A link highlight stays an
    object: the cursor turns from caret to pointer over it, and mousedown is
    suppressed so clicking opens the pair rather than placing a caret.
    **One way to create.** The `+ New source` tile heads the grid, card-shaped
    because it makes a card, naming the two faster routes (drop a file, paste a
    link) where they are used. The creation modal is deleted: the script's
    `link to > Research` no longer branches on whether any source exists, it
    reveals the panel and arms the pick, and anything created while armed links
    itself (`#consumePendingLink`). **Open like a card.** A source opens as the
    card it came from, same rounding and same colour, holding its material,
    then its labels, then its notes, then the passages it backs; closing is a
    `×` at the far right (and Escape), not a back.
    **Link previews** (`src/data/link-preview.js`, tested): YouTube, Vimeo,
    direct image/video/audio/PDF and ordinary pages, recognised from the URL
    alone. Nothing is fetched and no unfurl service is asked, because handing a
    third party the reading list for an unreleased screenplay is not worth a
    thumbnail; previews come from the link's own origin. A video loads its
    player only on click, through `youtube-nocookie.com`. The cost is no
    fetched titles, which would need a server-side unfurl in `server/` with its
    own SSRF guards. **Labels** group sources into topics: free text, deduped
    case-insensitively, the whole list derived from what is in use
    (`allLabels`), so there is no label manager and no orphans. Chips on the
    card and in the reader, a topic row above the grid that filters (several
    topics widen, the search box narrows). Labels stay neutral on purpose: a
    source already has a colour, and two colour systems would be one more thing
    to keep straight. **Also:** newest first (insertion order buried every new
    source below the fold), right-click a card for its menu with the global
    items, the unlinked filter says "Unlinked" rather than wearing a
    broken-chain glyph, `revealContent('script')` on the research-to-script
    direction (the mirror of item 15's fix), the empty "backs" block teaches
    linking from both ends, and hidden hover controls get `pointer-events:none`
    so they stop eating clicks. **Not done**: no drag to reorder the grid, no
    fetched link titles, and a source's notes still commit on blur rather than
    continuously.

17. Research panel, third pass, plus settings.
    **Bug: the link field and the label field could not be used at all.** The
    click handler that puts the caret at the end of the notes lived on the
    whole scroller and held off with a list of selectors to ignore. Clicking
    "+ Label" or "Edit link" was caught there and turned into "focus the
    notes", so neither could be reached. The handlers belong to a `.notes`
    container now and to nothing else, which fixes it by construction and
    leaves no blacklist to keep in step as sections are added.
    **The notes are a sticky note.** 17px text, no field, no border, no focus
    outline, a tall clickable surface: what it looks like is what tells you it
    is yours to write on.
    **Colour is a swatch row.** `pd-menu` takes `{swatches: [...]}` and renders
    one row of round buttons at the top of the menu instead of six labelled
    rows, because colour is the one choice where the word is worth less than
    the thing. Each colour is now two tokens, the muted card fill (`--note-*`)
    and a saturated, slightly darker dot (`--note-*-dot`), since one value
    cannot serve both a large quiet surface and an 18px circle. "Open" left the
    card's menu: clicking the card is what opens it.
    **Settings.** File > Settings, one window (`pd-settings`), no Save because
    every control acts as it is touched (`doneOnly` on `pd-dialog`: a single Done, no Cancel promising a revert). It holds
    the theme, which gains "Match system" (the title-bar toggle could only flip
    light and dark, so the preference that follows the desktop had no way
    back), and the storyboard drop target, moved out of its File submenu. The
    title-bar theme glyph and `pd-theme-toggle` are deleted, and "Toggle theme"
    is gone from the right-click menu, which is about what was clicked again;
    `withGlobalItems` no longer emits a trailing divider when nothing follows
    it. **Script panel** is one white surface, chrome strip and desk alike,
    matching every other panel (the desk was grey and the strip a second,
    slightly different grey). The page takes `--field` rather than `--bg`, or
    on the dark theme it would be the same colour as the desk it lies on and
    stop reading as a page; inactive tabs keep `--chrome-panel` so the cut-out
    still works.

18. Rich links for every site, and Clarity.
    **Backend** `GET /v1/link-preview?url=` (`server/src/link-preview/`,
    `server/src/routes/link-preview.ts`). Public by decision (signed-out users
    are most users) and fenced accordingly: an SSRF guard on EVERY redirect hop
    (`ssrf.ts`: http(s) only, no credentials, web ports only, and every address
    a name resolves to must be public, including v4 hidden in
    `::ffff:`/NAT64/6to4 forms, because Oracle Cloud's metadata service sits at
    169.254.169.254), manual redirects capped at 5, an 8 s budget, a 1 MB read
    cap, a global cap of 8 upstream fetches with a bounded queue, a per-IP
    fixed-window limit (60/min, `rate-limit.ts`), an in-memory LRU cache (24 h,
    failures 10 min) with in-flight de-duplication, and a response that is only
    ever a metadata summary. Parsing is Bun's native HTMLRewriter plus the
    `entities` package, because HTMLRewriter hands back `&amp;` undecoded.
    Encoding is sniffed WHATWG-style (BOM, header, `<meta>` prescan). The
    fallback per field is fixed and reported in `sources`: title og > twitter >
    `<title>` > URL; description og > twitter > meta > first non-empty `<p>`;
    image og > twitter > `link[rel=image_src]`, never an arbitrary `<img>`.
    `domain` is the REQUESTED URL's host, not the post-redirect one, so a
    shortener cannot dress one site up as another. **Two user agents**: a
    desktop Chrome first, as specified, then `PandemoniumBot/1.0` only when
    the first answer is thin. The live check showed why: Spotify gives Chrome
    a metadata-free JavaScript shell and Amazon gives it a 202 challenge, and
    both give a self-identified bot the full card. The bot is our own name,
    not Facebook's or Slack's, and must not start with "Mozilla/5.0": Amazon
    challenges anything that looks like a browser. Only 200/203 count as a
    page. **Tests**: 70 offline cases in `server/test/link-preview.test.ts`
    (every fallback tier, entities, encodings, the SSRF table, redirects,
    blocks, timeouts, caps, caching, the two-agent strategy, the route), and
    `bun run validate:link-preview [--api <base>]` for the seven live sites
    (ogp.me, example.com, YouTube, Spotify, Amazon, http GitHub, ja.wikipedia),
    all passing at the time of writing. Deploy needs `TRUST_PROXY=true` behind
    nginx or every user shares one rate bucket; `docs/DEPLOYMENT.md` B8 has the
    network-level backstop for DNS rebinding, which code cannot close.
    **Frontend** `pd-link-preview` (`src/components/ui/link-preview.js`):
    skeleton, then a social card laid out by container query (image on top at
    1.91:1 when narrow, beside when wide), `object-fit:cover`, one-line
    domain and title, two-line description, `referrerpolicy="no-referrer"`,
    video still plays in place on click; any failure or empty answer degrades
    to a plain link. A research source keeps `storablePreview` of it (no
    timestamps, so two devices never conflict), which names untitled links,
    fills the grid card and is searchable, and is dropped when the URL changes.
    **Clarity** (`src/utils/clarity.js`, id in `.env.production` only). Masks
    by `data-clarity-mask` on every surface holding the writer's words. Checked
    against the live recorder (0.8.70): a node inherits its parent's privacy
    and a shadow root's parent is its host, so a container mask covers its
    whole shadow tree; dashboard selector masks cannot reach into shadow roots,
    so the attributes in code are the only targeted control. Set Strict in the
    dashboard as the backstop. **Not done**: a privacy notice and consent
    banner (GA4 already needed the notice; Clarity's terms require one, and
    `Clarity.consentV2` exists for EEA/UK/CH consent).

19. Link previews on the edge, and richer. **Where**: production previews are
    a Cloudflare Pages Function, `functions/api/link-preview.ts`, at
    `/api/link-preview` on the app's own origin (`VITE_LINK_PREVIEW_URL` in
    `.env.production`), deployed by every push to main like the rest of the
    frontend. The API server was never deployed with item 18's route and
    cannot be deployed from here (no SSH key on this machine), and a preview
    needs no database, so it moved to where a push ships it. The Bun route
    stays for local dev. One pipeline behind both: the core was split so it
    loads in either runtime (`ip.ts` pure address rules, `dns.ts` the only
    Node import, `lookup: null` meaning "the platform refuses private
    destinations", which a Worker does). Checked before shipping: an esbuild
    bundle for a neutral platform with zero `node:` references, and parse CPU
    at about 1 ms for a 1 MB page against the free plan's 10 ms. YouTube's
    metadata sits about 700 KB into the page, which is why the 1 MB read cap
    must not be trimmed. **What it reads now**, all additive beside the
    unchanged fallbacks: `og:type`/`og:url`, image size and alt, `og:video*`
    (plus the `duration` itemprop), `og:audio`, `music:*` (artist names from
    `music:musician_description`, since `music:musician` is a URL), `article:*`
    and JSON-LD article schemas (`@graph` included, broken blocks skipped),
    oEmbed (fetched through the SSRF check, `html` deliberately dropped), the
    favicon and `twitter:card`. **A third agent**: `facebookexternalhit`, last
    and only when Chrome and our honest bot both came back empty, because the
    New York Times serves its card to a short allowlist of social unfurlers and
    refuses everyone else (tested: Discord and Iframely are refused too).
    `LINK_PREVIEW_SOCIAL_UA=off` removes it. **Card**: large or small chosen as
    Twitter/Slack do (`cardLayout`: a square or small image stays a thumbnail
    so a logo is not cut in half), site icon, one-line summary (`previewMeta`:
    "Song, The Killers, 3:42"; a byline and date), images resized on
    Unsplash/imgix/Contentful (`optimizeImage`), YouTube, Vimeo and Spotify
    playable in place on click. **Research**: links written in a note unfurl
    under their paragraph (`urlsIn`, once per link, never repeating the
    source's own); an untitled source takes the page title into its title
    field (`previewPatch`, never over a title the writer gave); sources carry
    no note or link icon any more (a file with no still keeps a picture of the
    file). **Validation**: `bun run validate:link-preview [--api <base>]` covers
    ogp.me, example.com, YouTube, Spotify, the NYT homepage plus an article it
    finds there at run time, Amazon, http GitHub, ja.wikipedia and Unsplash,
    and loads every image the way the card will (no Referer).


20. Pages, minimap, motion, tabs. **A4/Letter pages**: the script editor lays
    the script out on real sheets at the standard 12pt Courier grid
    (`fountain/paginate.js`, pure and tested: 57x58 on A4, 60x54 on Letter,
    standard indents, keep-with-next for scene headings and cues, title page
    and `===` breaks, printed page numbers). `cm-pages.js` turns breaks into
    block widgets (a StateField, as CodeMirror requires) and draws sheets in a
    background layer. Settings > Script: paper and text size (per user,
    `state/script-prefs.js`); size scales the page, never the grid, and the
    page shrinks to fit a narrow pane. Checked in a real browser: no line
    falls outside its sheet. **Minimap**: `cm-script-minimap.js` replaces
    `@replit/codemirror-minimap` (removed, with `gutterRecord`): the same
    pages drawn small, real wrapping, linked text painted across its words
    from the editor's own decorations, click and drag to scroll.
    **Motion**: tokens `--dur-1/2/3`, `--ease-*` (zeroed under reduced
    motion), `utils/motion.js` (fade, crossfade, FLIP, a sampled spring);
    sources grow from their card and shrink back, `pd-segmented` slides for
    Final/Reference and Settings, panels fade on type change, frames and
    slides crossfade, menus/dialogs/toasts/popovers enter. **Tabs**: pills in
    a pill track with a sliding thumb; the + sits outside the track. Timeline
    tracks rounded 7.64px (the golden-ratio radius step). **Spacing**: 12pt on the standard 6 lines per inch is single spacing and read tight, so `LPI` in `paginate.js` is 4.8 (1.25 spacing; A4 holds 46 rows, Letter 43), the page gap is 12px and the top margin 12px. **Icon buttons** are 28px with an 18px glyph, and every button border is 45% of `--btn-line` (filled variants .1 black). **Text size bug, fixed**: the page took the smaller of the chosen size
    and the pane fit, so in a normal pane every size was capped and the
    setting did nothing; size now scales the fitted page (verified in a
    browser: 10, 12, 16pt give 10.1, 12.1, 16.1px), and a page wider than the
    pane scrolls sideways. **Not done**: print still uses its own Letter CSS
    rather than the paper setting; a single line longer than a page runs over.


21. **Research is now called References** in everything the writer sees: the
    panel (and its label in the pane picker and right-click menu), the link
    menu ("Reference"), the search group, prompts, toasts and this file's
    concepts. Deliberately NOT renamed, because renaming them breaks saved
    files, synced projects and saved layouts: the persisted keys
    (`project.research`, the `'research'` panel type in `project.layout`,
    `link.researchId`), the module and component names (`research-*.js`,
    `pandemonium-research-*`), and the analytics event and page names
    (`research_link_add`, `/project/research/...`), which would split GA
    history. Earlier log entries above keep the name they were written under.
    A full identifier rename would need a schema migration in `loadProject`
    and on the server.


22. **Responsive script page.** The text size no longer shrinks with the pane:
    it stays at the chosen size and the PAGE gives way (`pageFit` in
    `fountain/paginate.js`, tested): the page narrows first with its margins
    intact, then once the text column would fall under 80% of the paper's the
    margins shrink (down to 0.5in left, 0.4in right), then the column itself
    narrows (floor 24 columns). Dialogue, cue and parenthetical indents and
    widths scale with the column (`elementBox(type, cols, refCols)`) so they
    stay inside a narrow page; the sizes reach the theme as `--pg-i-*` and
    `--pg-w-*`. Trade-off, stated in Settings: in a wide pane page breaks match
    a printed page, in a narrow one lines wrap sooner so pages fill sooner.
    **Bug found and fixed while verifying it**: sheets were drawn from an ideal
    grid, but CodeMirror only estimates the height of lines it has not
    rendered (ignoring word wrap and narrow dialogue columns), so in a pane
    that does not scroll internally (narrow widths, where the page scrolls)
    text drifted a few rows off its sheet by page 6. Each sheet now anchors to
    `view.lineBlockAt` of its page's first line, from the same height map as the
    text. Verified in a real browser at 2200, 1500, 1000 and 700px: font stays
    16px, no line outside its sheet.


23. **References in any draft, and folders.** **Rule change**: hard rule 4 said
    reference links attach to the final draft only; it now says storyboards,
    comments and the timeline are the final draft's, and a reference link can be
    made in any draft (see the rule for what keeps that honest). Model: an
    optional `link.scriptId`, set only for a non-final draft
    (`store.addLink`), so every existing file is unchanged. `store.getFinalState`
    resolves the final draft's links only (highlights and timeline coverage);
    `store.getDraftState(id)` resolves another draft's own links against its own
    text (memoized, and a link-in-progress belongs to the draft it was started
    in); `store.researchLinks(id)` lists a reference's links across all drafts
    for the reader, each with its draft. The selection toolbar and rail offer
    "Reference" in any draft (plus "Make final for storyboards"), anchors follow
    edits in whichever draft owns them (`#remapAnchors`), Reattach switches to
    the owning draft, and deleting a draft deletes its links. Tested through the
    real store (`draft-links.test.js`) and in a browser. **Folders**:
    `project.folders` (`{id, name, parentId, labels}`, nested freely) and
    `research[].folderId`, both optional so old files load unchanged (merge.js,
    the schema and the server's branch defaults know the new collection). Pure
    helpers and reducers (`browse`, `folderPath`, `canMoveFolder`,
    `moveTargets`, `addFolder`, `moveFolder`, `moveResearch`, `deleteFolder`;
    tested in `folders.test.js`). A folder shows one level at a time with a
    breadcrumb; while searching or filtering (a topic, "Unlinked") it shows
    every match across all folders at once, because a search that only looked in
    the folder you stand in would wrongly find nothing. Folders carry labels
    exactly like references (inline in the folder header, or Add a label on its
    card) and appear in the topic row. Organising: drag a reference or folder
    onto a folder card or a breadcrumb, or use "Move to folder..." on a card,
    a folder, or in the reader; a folder can never go inside itself; deleting a
    folder moves its contents up a level and deletes nothing else; a reference
    or folder whose parent is gone reads as top level. New things are filed in
    the folder you are looking at, and closing a source shows its folder.
    **This draft's references**: a References button in the script panel (with
    a count) reveals the References panel limited to the references the draft
    has links to, and the panel has a matching "This draft" filter
    (`ui.refDraft`, transient, `researchIdsInDraft`, tested); the limit follows
    the writer when they switch drafts, shows across every folder like any other
    filter, and excludes "Unlinked", which would contradict it.
    **Not done**: manual ordering inside a folder (folders sort by name,
    references newest first), and a folder-level colour.


24. **Links mark instead of paint; one popover for everything on an element.**
    Linked words are PLAIN at rest and take their colour on hover (storyboard
    green, reference pink, comment yellow; two or three bands where one element
    carries several, `cm-theme.js`); a link being made (`.hp`) stays lit. What
    shows at rest is a small marker per kind in the page margin on each linked
    line (`cmf-lk-*` line classes from `linkKindClasses`, always in the same
    columns: storyboard, reference, comment). The minimap follows: it no longer
    paints words, it draws a bar per kind in a gutter left of each page, same
    columns and colours, read from the same decorations (`kindsOfDecoration`).
    Clicking linked words opens `pandemonium-link-popover`
    (`link-popover.js`, replacing `highlight-popover.js`), which shows
    EVERYTHING on that script element (`attachedTo` in `selectors.js`,
    gathered by element, so the comment shows even when the clicked words are
    only the storyboard's): the storyboard as the real
    `pandemonium-board-card` (same look and every control: Final/Reference
    marker, Preview from here, Edit, Unlink), then the reference (Open,
    Unlink) and the comment (Edit, Delete). A lone reference still opens
    straight away and a lone comment straight into its editor. Verified in a
    browser with all three on one element. **Also**: the References button I
    had added to the script panel is removed (the References panel keeps its
    "This draft" filter); the rail pills, selection-toolbar pills and account
    control carry the same 1px lift as File; the signed-in account is a round
    badge of the person's initials (`utils/initials.js`, tested) instead of a
    button with their name; the title bar is a step darker in the light theme
    and a step lighter in the dark one (`--chrome-a/b`); a gap keeps the + draft
    button from touching Focus when the script pane narrows; and the
    References path bar moved to the bottom of the pane.


25. **The link popover shows real cards; softer pink; orange reference frames.**
    The popover has no labels over its items. Each is its own card: the
    storyboard is `pandemonium-board-card`, the reference is
    `pandemonium-research-card` in a new `wide` layout (thumbnail beside the
    text; Unlink appears on hover like the storyboard card's controls), and the
    comment is the yellow-framed sticky note from `comment-popover.js`, edited in
    place by clicking into it (live-saved; Delete and a round Done button, which
    only blurs). A reference highlight is a soft wash (`color-mix` of `--res` at
    24%) in the editor and in the reference reader, not solid magenta with white
    text. A storyboard whose only image is the reference frame is now ORANGE
    (`--board-ref`, both themes), not yellow, because the yellow read exactly
    like a comment: the editor hover, its margin marker, the minimap gutter, the
    timeline bar and the Storyboards script-view bar all use it. Earlier log
    entries that say "yellow" for reference frames describe the colour it had
    then.


26. **Linked words are coloured directly (supersedes the margin markers in
    item 24).** Per-line margin markers were ambiguous: when two portions of
    one sentence link to different things, a marker on the line cannot say
    which is which. So the margin dots and the minimap gutter bars are gone and
    the WORDS carry the colour: at rest the text takes its kind's colour
    (storyboard green, reference-only storyboard orange, reference pink,
    comment amber, each mixed toward the ink so it stays legible in both
    themes); words carrying two or three kinds take a smooth left-to-right
    gradient of them (gradient text via `background-clip: text`, not bands);
    on hover a soft tint of the same colour or gradient appears behind them.
    All the rules are generated from one table (`linkRules` in `cm-theme.js`),
    and `disjointBoardClass` guarantees a word never carries both board classes
    so the combinations are exhaustive. The minimap tints the same words in the
    same colours, a gradient where kinds overlap. The click popover of items 24
    and 25 is unchanged. Note the gradient interpolates in sRGB, so green to
    pink passes through a muddy middle on a short word; `in oklab` would fix
    that but an unsupported gradient with transparent text would make the words
    invisible, so it is not used.


27. **One tint on hover; add a comment from the storyboard card.** On hover,
    linked words show ONE tint in the colour of the highest-priority kind they
    carry: comment, then reference, then storyboard (`HOVER_PRIORITY` in
    `cm-theme.js`), even where they carry several. The text colour at rest is
    unchanged (a gradient where several kinds overlap, item 26), so the text
    says what is attached, the hover says which one you are on, and a click
    (the link popover) shows everything. In the popover, a storyboard's card
    has a yellow Comment pill (top centre, on hover, only while the element has
    no comment yet) that adds a comment on the same words as the storyboard and
    puts the cursor in it. Storyboards and comments are both final-draft-only,
    so it appears only there. Verified in a browser.


28. **The row rail clears a transition.** The rail (element pill, link to,
    Comment) is pinned to the page's right edge, which is where a right-aligned
    transition's text is, so the rail covered it and the text could not be
    clicked. For a transition row `cm-sections.js` now places the rail just left
    of the text (14px clear), falling back to centred on the page when there is
    no room to its left (a narrow page or a long transition). Every other row is
    unchanged. Verified in a browser at 1500, 1000 and 700px.


29. **Accounts are required; landing and sign-in pages; the clapper flips; the
    preview plays the gaps.**
    **Login is mandatory.** `screenFor` in `src/app-root/gate.js` (pure, tested
    in `gate.test.js`) picks the screen: `boot` until the session is restored (so
    a signed-in person never sees the landing page flash), `app` for an open
    project, `start` signed in with none, and otherwise `landing` or `login`
    (address `/login`; `public/_redirects` already falls back to `index.html`).
    The shell (`pandemonium-app.js`) owns the address bar
    (`pandemonium-navigate`, `popstate`), so Back means what it should on the way
    in. `#boot` no longer loads the browser-local project: without a session
    nothing is opened. A project in memory is never shown to someone who is not
    signed in, with one exception: a `?share=TOKEN` read-only view stays public
    (`_sharedView`), and `#flushAutosave` now refuses to save it, or it would land
    in the local slot and be offered back later. Sign-out (`pandemonium-sign-out`,
    `#signOut`) saves the open project to the account, ends the session, then
    closes the project, in that order so there is no flash of the home screen.
    **Nothing local is lost.** A person who used the app signed out has a project
    in this browser's slot. `clearAutosavedProject` used to clear it as a side
    effect of going Home; in remote mode it now only forgets the open cloud
    project. The start screen offers a project holding real work (`hasWork`) once,
    "Add to my account" (`adoptLocalProject` in `db.js`: clears the remembered
    cloud project first so it can only create, uploads, and only then empties the
    slot, so a failed upload leaves it where it was) or "Not now".
    **Landing page** (`components/landing/landing.js`), ordered by importance: the
    four things the product is (script, storyboards, references, timeline) each
    get a section with the detail and a drawing made of the app's own tokens and
    carrying no figures; a band on linking (green, pink, amber); then a grid of
    the smaller features. Every "Get Started" goes to the sign-in page. It says
    nothing the app does not do, and its drawings show no numbers, so nothing on
    it can misstate what the timeline computes (hard rule 3). **Sign-in page**
    (`components/auth/login.js`): the screen split 50/50, the form on the left
    (Sign in and Create account are one form with a switch), and the right half
    reserved for a picture: put an image at `src/assets/login-image.(jpg, jpeg,
    png, webp or avif)` and it fills that half (a build-time glob, no code
    change); until then it is a plain surface. The form is masked for Clarity.
    `pd-button` gained `size="lg"` and `block`.
    **Home screen.** "Open from cloud" and "Sign in" are gone. The account is the
    initials badge at the top right (`avatarStyles` in `styles/shared.js`, shared
    with the title bar), which opens the account dialog (projects, delete, sign
    out). Recent projects are the whole clapperboard (`compact` mode of
    `pd-project-card`), blank but for the project name (large, centred) and its
    workspace (smaller, centred), sized to read at thumbnail scale, with no flip.
    **The clapper flips.** `pd-project-card` has a flip button on its right (the
    Material "rotate" glyph) that turns the board over in 3D about its vertical
    axis. The back is the board seen from behind: the art is mirrored (`.mirror`)
    so the hinge, the clapper's origin, is on the right, while the slate stays
    the right way round. It holds a description (`project.description`, in
    `emptyProject`, the store defaults, `updateProjectMeta`, and the merge's
    `META_FIELDS`), edited when creating a project and in project settings; more
    details belong as further rows on the back face. No server change was needed:
    the project is stored whole, so the field travels with it.
    **Preview.** Script that sits BETWEEN two linked passages now plays, as an
    "Unlinked" frame (its own dark fill and label, not the blank-storyboard drop
    hint) with the text along the bottom. `slidePlan` in `selectors.js` (pure,
    tested in `slide-plan.test.js`) merges every linked span, cuts the script
    between consecutive spans at the words (unlinked words inside one paragraph
    count), skips fragments with no letter or digit, and deals a long stretch
    across slides of about 600 characters at block boundaries, dropping nothing.
    Script before the first link and after the last is still whole scenes folded
    into one digest slide each, as before. The picture is fitted, not filled
    (`object-fit: contain` in a box that is the stage, so it scales with it), and
    a divider between picture and script (`split.js`, tested) is dragged, moved
    with the arrow keys, reset by double-click or Home, and remembered
    (`localStorage` `pnd_show_split`); the script type scales with the strip by the
    square root of its size (text needs room in proportion to the square of its
    size). Verified in a browser: deck order, image fit while resizing, clamping,
    keyboard, persistence.
    **Not done**: the picture for the sign-in page itself; a password reset (the
    backend has none); anything for a session that expires mid-work (a 401 that
    cannot refresh still leaves the person in the app, as before); and signing in
    from a shared read-only view still copies that view into the account
    (`#pushToCloud`, unchanged).


30. **Deleting a project asks in place, not in a system window.** The account
    dialog's Delete used the browser's `confirm()`, which cannot be styled or
    anchored and blocks the page. It now opens `pd-confirm-bubble`
    (`components/ui/confirm-bubble.js`, Figma "Delete Dialogue box" 144-423): a
    black bubble whose pointer touches the row's own Delete button, "Delete
    Project?" with Cancel and Delete. The Figma vector is a mask (the way
    `panel-layout.js` draws the corner handles) so the fill is a token:
    `--confirm` (black in the light theme, the ordinary overlay in the dark one)
    and `--confirm-danger`. Placement is pure (`confirm-place.js`, tested):
    pointer tip under the button's middle, held inside the viewport, flipped
    above when there is no room below. The armed row keeps its hover look, Cancel
    takes focus so Enter never deletes, Escape puts the question away before it
    closes the dialog, a press elsewhere only dismisses the question, and a
    scroll or resize dismisses it (the bubble is fixed to the viewport). The copy
    is the design's, which drops the old "This cannot be undone." line. **Not
    done**: the other `confirm()` calls (drafts, folders, references, link
    removal, share link revoke) still use the native dialog; the bubble takes a
    `question` and `confirm-label` so they can move over one at a time.


31. **The script page: why the text came out of it, and four colours.**
    **The sheets were hung off the wrong block.** `cm-pages.js` anchors every
    sheet to where CodeMirror itself puts that page's first line, and read that
    position from `lineBlockAt`, which hands back a COMPOSITE whose `type` is
    the array of blocks making up the line. It took the last entry. On the last
    page that is the end-of-document page filler, not the text, so the sheet was
    drawn as far below its own text as the page had rows left: the writing sat
    above its sheet and a page of empty desk opened under it. `textBlockAt`
    picks the `BlockType.Text` entry now, and is the one place any of this is
    read from.
    **The layout counted characters the editor never draws.** The syntax that
    marks an element is concealed on every line the caret is not on, so
    `.FORCED HEADING` is drawn as "FORCED HEADING" and `**bold**` as "bold",
    but pagination wrapped the RAW line. `displayLines` in `fountain/paginate.js`
    (pure, tested) derives what each line is drawn as the same way the plugin
    conceals it, and `paginate` takes it as `display`; the minimap draws from
    the same array, so the three cannot disagree.
    **The boneyard moved the whole file.** `parseFountain` cut `/* ... */` out
    of the source before splitting it into lines, so every block after a
    multi-line boneyard reported a line number that many lines too low: the
    editor formatted the wrong lines, the page layout counted the wrong rows,
    and every link anchor below it resolved to the wrong characters. It is
    blanked IN PLACE now (`maskBoneyard`: every character a space, every newline
    kept), so nothing moves, and it is shown a step back in the editor
    (`.cmf-boneyard`, from `boneyardRanges`) rather than silently dropped.
    Hard rule 2.
    **Forcing marks beat guesses.** `!` and `~` were tested after the INT./EXT.
    and "... TO:" rules, so `!CUT TO:` parsed as a transition and `!INT. HOUSE`
    as a scene heading. Since `!` is exactly what the element picker writes to
    say "this is action", the picker could not turn a heading or a transition
    back into action at all. Both are tested first now. Related:
    `applyElement('...', 'scene')` used to add one dot per press (`....`,
    `.....`) and never become a heading, because a `.` followed by a `.` is not
    a forced heading; it writes `. ...` instead.
    **The hover rail showed on the first line only.** `sectionAt` tested the
    pointer against `coordsAtPos(line.from)`, which is one character's rectangle,
    so on any paragraph that wraps the "bottom" was the bottom of its FIRST row.
    It uses the whole line block now (`sectionSpan`). The rail also comes back
    by itself after an edit instead of waiting for the mouse to be moved
    (`rehoverSoon`), unless the pointer is on the passage being typed into.
    **Undo put the words back and the links somewhere else.** Board, reference
    and comment anchors live in the store, and every edit re-derives them from
    the text; re-deriving forward through an undo is not the inverse of
    re-deriving forward through the edit. The history now carries the anchors as
    they were before each edit (`invertedEffects` -> `restoreAnchors`), and an
    undo or redo puts exactly those back, merged by id so a board added or
    deleted elsewhere in the meantime is not resurrected or lost. A draft switch
    starts a fresh `EditorState` (`#applyDocFromStore(text, true)`), because
    sharing one history let Cmd+Z paste the draft you came from into the one you
    are looking at; any other reconcile stays out of the history.
    **The caret and the clicks.** `drawSelection()` is in (it was themed for but
    never added, so `.cm-selectionBackground` was dead CSS): the caret is
    CodeMirror's own and always exactly one line tall, instead of the native one
    taking its height from the uneditable page-gap block beside it. The page gap
    no longer swallows presses (`ignoreEvent` returns false), so clicking a page
    margin, including the whole unused bottom of the last page, puts the caret
    on the nearest line; pressing the desk around the page does too.
    **Four colours** (tokens.css `--pg-*`): the sheet `#B7DFBB`, the script
    `#03049E`, words linked to a storyboard `#EF4024`, words linked to a
    reference `#09A74B`, plus three derived values for the steps back (a
    parenthetical, a summary) and one for a comment, which the author did not
    specify and which the bare `--act` yellow cannot hold on this paper. Scoped
    to the writing surface and its minimap ON PURPOSE: `--board` and `--res`
    still mean storyboard and reference in the timeline, the cards and the link
    pills, so the page did not repaint half the app. Declared once and not
    re-declared for the dark theme, so the same page shows after dark.
    **Stress test**: `src/fountain/stress.test.js` drives parse, displayLines,
    lineTypes and paginate over a construct torture file and 400 generated
    documents, asserting that the boneyard never moves a column, that every
    block sits on its real line, that `plainToRaw` maps to the real character,
    that no page holds more rows than a page has, and that `rowsOf` and
    `wrapSegments` always agree (the minimap and the sheets are drawn from
    those two).
    **Not done**: the minimap paints a link's tint at raw columns rather than
    drawn ones, so on a line with concealed markup it can sit a character or two
    off at minimap scale; `buildDecorations` still rebuilds the whole document's
    decorations on every keystroke rather than the viewport's; and the page
    palette has no dark-theme reading of its own.

32. **White paper, folders with a colour and a note, one question in place of
    every native confirm, Add page, and sound.**
    **The page.** The sheet is white (`--pg-paper`) and the script is black
    (`--pg-ink`), with the steps back (`--pg-ui`, `--pg-mut`) read down from the
    ink as greys; the green sheet and blue ink of item 31 are gone at the
    author's direction, and the four link colours on the page are unchanged. Its
    corners are rounded 4.72px (the golden step below the timeline's 7.64px
    tracks) and it lies on the desk under Material's resting-card shadow, a new
    `--elev-2` beside the existing `--elev-8`: with a white page on a white desk,
    the shadow and the corners are what tell the two apart, which is also how a
    page looks on a desk.
    **Add page** (`cm-add-page.js`): one control on the desk under the LAST
    sheet, right-aligned with it, which IS the page it makes. At rest a small
    white pill wearing the page's own shadow; on hover the label fades and the
    box grows to the real paper's proportions at the pill's width (`--mini-h`,
    from `geom.pageH / geom.pageW`, so it is A4 or Letter shaped); on the press
    that small page grows into the place the next sheet will occupy and the real
    sheet takes over, with the caret on its first line. Its top sits at the desk
    gap, which is exactly where the next sheet's top edge lands, so the two
    share a corner and nothing jumps. What it writes is a Fountain `===`, so the
    break lives in the document and travels into a file, a PDF and anyone else's
    copy. The sheet arithmetic moved into `sheetRects()` in `cm-pages.js`, so the
    sheets layer and this control hang off one measurement.
    **One question, not the browser's.** Every `confirm()` is now the design's
    own bubble (item 30's `pd-confirm-bubble`), asked through `askConfirm()`
    (`components/ui/confirm.js`) and answered by one host at app-root
    (`confirm-host.js`, which owns Escape, a press elsewhere and a scroll
    meaning "never mind", and sits above every surface that can ask). It points
    at the control that asked, or, where that was a menu row that has since
    closed, at the middle of the card it is about (`centerOf` in
    `confirm-place.js`, which also lets `anchor` be a rect). Moved over:
    deleting a draft, a reference, a folder (from the card and from the folder
    header), a file, removing a link (the linkbar and the reader's rows), and
    revoking a share link. The bubble holds one line, so the consequence (a
    folder's contents move up a level, a reference takes its links) is said in
    the toast afterwards rather than in the question.
    **Folders** carry a colour and a note, the same six fills and the same kind
    of note a reference has: the swatch row in the folder menu, the note on the
    card and written in place in the folder's own header, which takes the
    folder's colour the way an opened reference does. The glyph is Material's
    FILLED folder, and a coloured folder's glyph is the deep reading of its own
    colour (the `--note-*-dot` swatch value, defined for both themes); an
    uncoloured one keeps the plain ink, since the plain swatch grey would read as
    a disabled folder. `addFolder` defaults both, so old files load unchanged.
    **References, two fixes.** A reference the writer asked for and put nothing
    in is deleted when it is closed, with a toast saying so (`isEmptyResearch`,
    decided from what is ON SCREEN rather than what has committed, because the
    title commits as it is typed but the notes commit a frame after they lose
    focus: deciding from the store alone would throw away the sentence just
    typed). It is never deleted while anything links to it. And dragging a
    reference into a folder no longer turns the whole panel pink: a card whose
    thumbnail is an image hands the browser that image's URL, and the panel took
    an internal move for something to make a source of (`isRefDrag` now answers
    `#dragHasContent` first). The **Unlinked** filter is gone from the toolbar.
    **Sound.** The fourth thing the app ties together, and item 11's "coming
    soon" is now real. `project.sounds` (the files), `project.tracks` (the lanes)
    and `project.clips` (what is heard) are three flat id-keyed collections, so
    the three-way merge handles them as sets and a cut shares one file between
    both halves. A clip is stored as "this far into THAT storyboard"
    (`boardId` + `offset`), not as an absolute time: `boardSpans` in
    `selectors.js` is the ruler, so recording a show's pacing or reordering a
    beat moves the sound with the beat it was cut against. A board's width is
    its measured `dur` where the show has been played at the intended pace and
    the words it is linked to otherwise, and the panel says which (hard rule 3;
    `elementSeconds` moved into `selectors.js` so the timeline's bars and this
    ruler cannot drift). The panel
    (`components/sound/sound-panel.js`, a new `sound` panel type) brings sound in
    by picker or by dropping files on a track, drags clips along and between
    tracks, trims either edge, cuts at the playhead (S) or where the pointer is,
    stacks as many mutable tracks as wanted, and plays from the playhead
    (space); a drag is a preview until the pointer is released, because a
    four-second drag would otherwise be forty project updates. Playback is Web
    Audio (`audio-engine.js`): `start(when, offset, duration)` against the audio
    clock is the only call that can line two tracks up. A sound travels as a data
    URL and is lifted into the asset store exactly like a storyboard frame, and
    deleting the last clip cut from a sound deletes the sound, since audio is the
    biggest thing a project carries. In the show, arriving at a beat plays the
    arrangement from that beat, script between two boards does not seek, and
    sound is off while pacing is recorded. Architecture and the list of what is
    deliberately left out (no waveform, no fades, no solo, not in the share
    projection): `docs/FEATURE_ARCHITECTURE.md` section 6.
    **Not done**: the sound panel has no waveform and no fades; print still uses
    its own Letter CSS rather than the paper setting; and the page palette still
    has no dark-theme reading of its own, which matters less now that the paper
    is white and the ink black.

33. **Sound in the timeline, solo and colour tags, per-panel undo, a format per
    draft, and the Add page page.**
    **Sound.** Tracks gained **solo** (S beside M, and in the track menu):
    `audibleTracks` in `audio-model.js` is the conventional rule, only the
    soloed tracks heard as soon as anything is soloed, with mute still winning
    on the same track. **Colour tags**: a track carries one of the six project
    colours (`NOTE_COLORS`) and its clips take it unless a clip sets its own
    (`clipColor`, the one definition of it), set from a swatch row at the top of
    either menu; the no-colour swatch is drawn in the plain sound orange because
    that is what it renders as. **Zoom** all goes through one path that holds the
    time under a fixed point: the pointer for a trackpad pinch or Ctrl-wheel, the
    midpoint for a two-finger pinch, the middle of the pane for the buttons. The
    floor is 0.25 px/s (two hours in 1800px), since the point of zooming out is
    to see the whole thing, and a **Fit** button goes straight there. The
    **playhead scrubs**: press the ruler, empty track, or its own handle and
    drag, with playback paused for the drag and resumed from where it was let
    go. Track names have a 196px column, two words wide.
    **The timeline has a third row, Sound**, and the rows are now Storyboard,
    Reference and Sound. The Sound row is the mixdown of every track
    (`soundOnBoards`), drawn per script element through the storyboard that
    element is boarded as, in the colour of whichever clip covers most of that
    beat. It counts muted and un-soloed tracks, because it reports what has been
    MADE, not what is being monitored. The **Storyboard row draws each boarded
    beat in its own frame's key colour** (`utils/key-color.js`), so the row reads
    as the film's palette down its length; a thumbnail at two pixels wide would
    be a smear, and hovering a bar shows the frame itself, floating free. The key
    colour is an average of real pixels taken twice, the second pass over only
    the pixels whose chroma beats the first pass's mean, which pulls it towards
    the colour the frame is about instead of the mud a flat average gives; read
    asynchronously, cached by image, never stored (it is derived and can be
    derived again). A video keeps the storyboard green, having no still to read.
    (The two passes and their threshold are superseded by item 35.)
    **Undo and redo are per panel** (`state/history.js`). One stack for the app
    would mean Cmd+Z in the sound panel undoing the sentence typed two minutes
    ago in the script, so each panel steps through its own work: storyboards (and
    the timeline, which edits them), references (with folders and links), and
    sound. A change goes on the thread of the DATA it touched, not of the panel
    it was made from, since most of these actions are reachable from three
    places. An entry is the branch references as they stood, which is free
    because every reducer in `data/` is pure; the module says so and says what
    would break it. Threads clear on a project load and on a merge (an entry from
    before a merge would put this device's collections back over the other
    writer's work). The keystroke goes to the pane last pressed in
    (`state/active-panel.js`, kept out of the store so a click does not
    re-render every panel), never to a text field or contenteditable, and never
    to an event CodeMirror already answered. The script keeps its own per-draft
    history. Each pane's right-click menu offers Undo and Redo by name.
    **A format per draft** (`data/formats.js`): plain text, Markdown or
    Fountain, chosen from a dropdown left of Focus. **A new draft is plain
    text.** A first draft is usually prose, an outline or a list of beats, and
    read as Fountain that prose is rewritten in front of the writer (a line in
    capitals becomes a character cue, `CUT TO:` a transition, a leading dot a
    forced heading, `/* */` a boneyard); hard rule 2 is about never corrupting a
    Fountain document, and a plain-text document has the same claim on being
    left alone. `fountain/plain.js` is the other parser: one block per non-blank
    line, every one a paragraph, nothing read in. Everything downstream works on
    `parsed.blocks`, so the pages, minimap, word count, links and timeline work
    unchanged. The editor holds its format in a facet (`cm-format.js`) because
    the three extensions that parse the document themselves must parse it the
    same way. Fountain alone gets the element flow and the rail's element pill;
    Markdown gets `cm-markdown.js` and keeps emphasis; plain text gets neither.
    Markdown is coloured by WEIGHT AND COLOUR ONLY with its markers left in
    place, because the page is a character grid and a resized heading would walk
    off its sheet. Switching never touches the text, so it is reversible and
    every anchor survives it; a draft from an older file reads as Fountain,
    which is what it is.
    **Add page** is at the page's left edge with black text, so its top left
    corner is the next sheet's top left corner and the growth runs down and to
    the right out of a corner the two share. It works in every format: a page
    break is the one thing `plain.js` reads in a plain-text or Markdown draft
    (`===` on its own line with a blank line before it, which is both what Add
    page writes and what keeps it clear of Markdown's setext heading), since it
    is the document's own structure rather than a reading of the prose. Before
    that it wrote a line of equals signs into prose that nothing read: junk in
    the document and no page break.
    **Not done**: no waveform, fades or clip gain in the sound panel; comments
    have no undo thread (they would have to share the script's, whose Cmd+Z
    belongs to the caret); sound takes no part in the share projection; and a
    Markdown draft's headings are coloured rather than re-typeset.

34. **The selection, the dark page, and what can be selected.** Full reasoning
    in `docs/FEATURE_ARCHITECTURE.md` section 9.
    **The selection is drawn row by row** (`cm-selection.js`). CodeMirror's own
    selection rectangles are a code editor's: full-width bands measured from the
    content box, with the FIRST line's padding standing in for every line's. On a
    page (margins as the content box's padding, a different indent for every
    element) the band began wherever the first rendered line's indent put it, cut
    through the first letters of an action line and ran into the right margin.
    The new layer takes each selected line's text rects from a DOM range, folds
    them into one rect per visual row (`foldRows`, pure and tested), snaps rows to
    the line pitch so they tile, and adds a character's width where a line break
    is selected, so a blank line inside a selection shows. `drawSelection()` stays
    for the caret and for hiding the browser's own selection (its internal facet
    cannot be reproduced from outside); only its rectangles are hidden by CSS. The
    layer is registered before the page sheets, because layers stack in
    registration order and a selection under an opaque sheet does not show. The
    selection dims when the editor loses focus.
    **Root cause of "selected words go dark" in the dark theme**: `global.css` had
    `::selection{background:var(--act);color:var(--act-ink)}`. Highlight
    pseudo-elements inherit down the flat tree, so after the move to shadow DOM its
    `color` reached every shadow root while its `background` (not inherited)
    reached none: every selection in the app had near-black text. The rule is
    deleted; the page draws its own selection and a field keeps the platform's.
    **The page has a dark reading** (`--pg-*` re-declared under
    `:root[data-theme="dark"]`, superseding item 31's "the same page shows after
    dark" and item 32's "no dark-theme reading of its own"): paper `#26282d`, a
    step lighter than the desk; ink `#e8e6e3`; the two steps back and the four
    link colours lifted until each holds at 4.5:1 or better on the sheet, hues
    unchanged. Everything that draws the page reads the tokens. The minimap paints
    into a canvas from the computed style, so it now redraws on a theme change.
    **What can be selected.** The interface is not text you can select:
    `user-select: none` (with the `-webkit-` prefix) on `<pandemonium-app>` in
    `global.css`, which reaches every shadow root because user-select resolves down
    the flat tree, and is on the app element rather than `html` so nothing the page
    does not own loses its text. Switched back on for the writing: `.cm-content`,
    every `input`, `textarea` and `contenteditable` (`selectableStyles` in
    `styles/shared.js`, included by `formStyles` and `panelStyles` and spread
    directly by the seven components that style their own fields), and the landing
    and sign-in pages, which are documents. Editable elements say "text"
    explicitly rather than relying on the engine to exempt them, since Safari and
    Firefox are not as forgiving as Chromium. `styles/selection-policy.test.js`
    reads the component sources and fails, naming the file, if one renders an
    editable element without carrying the rule: **a new component with a field
    must spread `selectableStyles`**. Checked in a browser (Chromium): across the
    default layout, a five-panel layout, the File menu and Settings no interface
    text was selectable and every field and note was.
    **Not done**: only Chromium was run, so Safari and Firefox behaviour of the
    selection layer and of the policy is reasoned, not observed.

35. **The key colour of a frame** (`utils/key-color.js`, supersedes the two
    passes described in item 33). A storyboard of hands lit in a dark room drew
    its timeline bar the storyboard green, or the faint cool cast of the room,
    rather than the dark beige the frame plainly is.
    **The threshold was the bug.** The old reading averaged the frame twice, the
    second time over only the pixels whose RGB chroma (max minus min) beat the
    first pass's mean, and only if that mean cleared 6 out of 255. RGB chroma
    does not mean the same thing at every lightness: an unlit room at
    `rgb(4,12,14)` and a lit hand at `rgb(155,101,50)` measure 10 and 105, so a
    frame that is mostly dark never cleared the gate and fell back to a flat
    average, which for a mostly black frame is mud: black with a 4% beige
    subject came out `#080604`. A frame a shade either side of the gate came out
    unalike, which is what made the row look arbitrary.
    **One weighted average now**, over every pixel, no threshold and nothing
    discarded: `BASE + chroma * visible(lightness) * agrees(hue)`. Chroma is
    Oklab's. `visible()` is Oklab L cubed, which undoes the cube root in L and
    gives back the light the pixel actually puts out, so 85% of unlit room
    cannot outvote the 15% that is lit. `agrees()` damps the hue opposite the
    dominant one (a smoothed 24-bucket histogram), so a red subject on a cyan
    wall cannot average into grey. BASE is every pixel's unconditional vote in
    the frame's level, which is what makes a frame with no colour in it come out
    as its own plain average: black is `#000000`, a grey is that grey, and one
    speck of red in the dark keeps the frame dark. The average is taken in Oklab
    and converted back, so the answer is still a real mixture of the frame's own
    colours. The screenshot frame now reads `#4b311c`.
    **The read is more careful too**, since a frame it cannot read shows the
    plain green and says nothing: 32x32 rather than 16x16, downscaled by halves
    (one 125:1 draw may sample, and a lit face a few pixels wide can fall
    between the samples), at most four frames decoding at once (a project is
    dozens of photographs, and a browser out of room starts refusing), a second
    way in through `createImageBitmap` when a draw produces nothing, and one
    more chance for a frame that failed instead of writing it off for the
    session. `keyColorFromPixels` is pure and tested (`key-color.test.js`, 17
    cases). Verified in a browser: the row reads as the frames.
    **Not done**: the fallback is still the storyboard green, so a frame that
    genuinely cannot be read is indistinguishable from one still being read; and
    a video still has no still to read.

36. **Both timeline rows say what is actually on the beat.**
    **Storyboard row, three states.** A beat drawn with a FINAL frame is solid
    in that frame's key colour. A beat whose storyboard holds only a REFERENCE
    frame is that frame's own key colour HATCHED (45 degree stripes over a 24%
    wash of the same colour), which brings back the hatch item 12 replaced with
    a flat fill: now that both bars are painted from their own frame, the hatch
    is what carries final against reference, since two frames of the same shot
    would otherwise be told apart by nothing. Where a storyboard has both
    frames the final one wins, in colour and in solidity. A BLANK storyboard
    (no image in either frame) is a flat `--note-plain-dot` grey instead of
    reading as unlinked: it is a claim on the passage, and it is still not
    boarded (hard rule 3). The hatch is drawn per bar rather than once across
    the row, because each bar now carries its own colour.
    **A pale frame comes down to grey** (`readableKeyColor` in
    `utils/key-color.js`, tested). A storyboard drawn in pencil on white paper
    has a near-white key colour, which is true of the frame and useless on a
    pale track: the bar would say nothing is there. A colour on its way to a
    bar is held at or below Oklab L .68, hue and relative chroma kept, which
    turns the sketch into a plain grey and leaves everything darker untouched.
    It does NOT change solid to hatched: solid still means a final frame, so a
    pencilled final board reads as boarded. L .68 is a step darker than
    `--note-plain-dot` on purpose, so a beat someone has drawn still reads
    darker than a beat someone has only claimed.
    **Reference row takes the sources' own colours.** It was one flat pink for
    everything. A bar now divides equally into one band per source backing that
    beat, each in that source's colour, so a beat resting on three sources
    shows all three rather than hiding two behind one; a source with no colour
    of its own (or one deleted out from under its link) is the plain grey.
    `#elements` gathers the bands per element, deduplicated by source, in link
    order. The click-to-jump flash hides the bands for its moment rather than
    being painted over by them.
    Tooltips say which of the states a bar is in, and the hover peek now shows
    a reference-only board's frame too (it had nothing to show before, since
    the row only ever carried final frames). Verified in a browser in both
    themes against all ten storyboard states and four reference states.
    **Not done**: the hatch has no phase relationship between adjacent bars, so
    two neighbouring reference beats do not read as one run; and sound still
    has its own single colour per bar rather than bands.


35. **The landing page is the Figma poster.** `components/landing/landing.js`
    is rebuilt from the Figma file "Pandemonium Landing Page", section "Final
    Landing Page V2" (node 68:3, the corrected version of 62:299), replacing
    item 29's feature-list page: a
    black header with the headline, the painting (Kandinsky, Composition VII,
    public domain), and the PANDEMONIUM wordmark in a black footer. The design
    draws three frames, Mobile 462, Tablets 712 and Desktop 1512, all 993 tall.
    The headline and wordmark are the design's own vector art
    (`src/assets/landing/*.svg`), not typeset text; the small frames set the
    headline in Knockout, which the app does not carry, so those are Figma's
    SVG exports of the two text blocks, stripped to the letterforms. The small
    frames break the wordmark over two lines by setting it twice, offset, and
    letting the frame edge crop it: PANDE / MONIUM on tablets, PANDEM / ONIUM on
    mobile (the first version of the file read PANDEM / EMONIUM). Every measurement is the
    Figma value times `--u` (one design pixel at the current width, `100cqw /
    frame width`), so at a design width the page is the frame pixel for pixel
    and between widths it scales as a poster; the painting takes whatever
    height the two bands leave. Frame choice: under 600 is mobile, under 1100
    AND portrait is tablet, everything else desktop (a landscape tablet scaled
    the portrait frame's wordmark off the bottom). The painting is resized from
    the 4096px original to 2560/1280 WebP; the mobile frame's crop (1175.6 x
    781.2 at -234, 180) was measured against Figma's render, because the code
    export only said "bottom". Colours are `--landing-bg/-ink/-pink` in
    `tokens.css`, declared once and not re-declared for dark: a poster, like the
    slideshow. **Departures from the file, on purpose**: the Tablets frame has
    no buttons, so it borrows the mobile pair, top right of the header. Sign Up
    opens the sign-in page on "Create account": `pandemonium-navigate` takes a
    `state` that `#navigate` pushes into history, and `pandemonium-login` reads
    `history.state.mode`. Verified against Figma's own exports of all three
    frames in headless Chrome (desktop mean difference 8 of 255, all in the
    painting's resampling and text anti-aliasing).
---

## Working context

Design in Figma. Tasks in Linear. Knowledge base in Notion. Solo founder led.
