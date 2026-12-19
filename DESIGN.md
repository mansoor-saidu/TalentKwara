---
name: TalentKwara
description: A calm, evidence-led career workspace for Kwara talent.
colors:
  canvas: "#f7f9f6"
  surface: "#ffffff"
  ink: "#1b3028"
  muted: "#627068"
  green: "#146747"
  green-hover: "#0c5035"
  mint: "#eaf3e9"
  mint-soft: "#f2f7ef"
  lime: "#d8ebaa"
  border: "#dfe6de"
  border-strong: "#c3d0c3"
  soft: "#f0f3ee"
  amber: "#805718"
  amber-bg: "#fcf3df"
  blue: "#3b5a81"
  blue-bg: "#edf2f9"
  danger: "#a93636"
  danger-bg: "#fdf0ed"
  peach: "#f7ede2"
  peach-ink: "#986238"
  lavender: "#eeecf6"
  lavender-ink: "#6c5b8b"
  backdrop: "#162d2555"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(32px, 2.8vw, 43px)"
    fontWeight: 550
    lineHeight: 1.18
    letterSpacing: "-.045em"
  headline:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "28px"
    fontWeight: 550
    lineHeight: 1.25
    letterSpacing: "-.035em"
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-.025em"
  body:
    fontFamily: "IBM Plex Sans, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  label:
    fontFamily: "IBM Plex Sans, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "normal"
rounded:
  tag: "5px"
  control: "8px"
  inset: "10px"
  panel: "12px"
spacing:
  tight: "8px"
  compact: "12px"
  field-gap: "20px"
  panel: "25px"
  desktop-gutter: "38px"
components:
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 17px"
  button-primary-hover:
    backgroundColor: "{colors.green-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 17px"
  button-ghost:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 17px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 17px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "11px 13px"
  nav-active:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.green}"
    rounded: "{rounded.control}"
    padding: "13px 12px"
  chip-neutral:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.muted}"
    rounded: "{rounded.tag}"
    padding: "4px 8px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "25px"
  opportunity-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    padding: "21px 19px"
---
# Design System: TalentKwara

## Overview

**Creative North Star: "The Career Desk"**

A Nigerian community noticeboard refined into a calm, structured career desk. Forest actions, bright white working surfaces, pale mint supporting regions and quiet ink typography make a practical workspace feel welcoming. The existing code-led direction supplies the language here; this documentation records implementation, not a new design approval.

The signature is a continuous profile-to-opportunity evidence trail. Opportunity identity, source status and fit sit together; readiness points toward tasks. The editorial welcome gives way to compact working lists and forms rather than decorative statistics.

**Key Characteristics:**

- Calm forest and mint palette with restrained lime selection.
- Cormorant Garamond headings, IBM Plex Sans interface text and readable evidence-first lists.
- Flat working surfaces, thin borders and selective floating depth.
- Visible sample labels, confirmation steps and useful next actions.

## Colors

The palette is a muted forest-and-paper system; frontmatter values are extracted from `src/app/globals.css` and remain normative.

### Primary

- **Forest** (`green`) marks primary actions, links, selected navigation, confirmed skill signals and progress.
- **Deep Forest** (`green-hover`) darkens primary actions on hover.
- **Pale Mint / Soft Mint** (`mint`, `mint-soft`) distinguish supportive regions, selection and quiet hover states.
- **Lime** (`lime`) appears in text selection, not as a competing action color.

### Secondary

- **Amber / Amber Paper** (`amber`, `amber-bg`) communicate warning and review status.
- **Evidence Blue / Blue Paper** (`blue`, `blue-bg`) communicate informational notices and imported leads.
- **Error Red / Error Paper** (`danger`, `danger-bg`) belong to destructive actions and error feedback; the pale token is declared but not currently assigned to a common component.
- **Peach / Peach Ink** (`peach`, `peach-ink`) and **Lavender / Lavender Ink** (`lavender`, `lavender-ink`) distinguish opportunity symbols, without implying verification.

### Neutral

- **Canvas / Surface** (`canvas`, `surface`) separate the app background from white working regions.
- **Ink / Muted Ink** (`ink`, `muted`) separate essential information from supporting text.
- **Border / Strong Border** (`border`, `border-strong`) separate panels, rows and form controls.
- **Soft** (`soft`) fills neutral tags, skeletons and low-emphasis hover states.
- **Backdrop** (`backdrop`) dims the page behind navigation and job-detail overlays.

**The Evidence Rule.** Color supports a written source or status label; it never substitutes for that label.

## Typography

**Display and Body Font:** Cormorant Garamond for headings and IBM Plex Sans for interface text, self-hosted through `next/font`. IBM Plex Mono is available for data or code. The CV document keeps its own readable print styling.

**Character:** expressive but restrained serif headings pair with a clear sans-serif interface. Dense application data stays compact and easy to scan.

### Hierarchy

- **Display:** welcome heading uses the frontmatter clamp, with responsive overrides: 48px above 1600px, 35px below 1250px, 42px below 1050px, 44px below 800px and 37px below 600px.
- **Headline:** page titles use the headline role, reducing to 25px at narrower widths. The global h1 default is 31px; job detail uses 29px, reducing to 27px on mobile.
- **Title:** global h2 uses the title role; common section titles use 18px with weight 550.
- **Body:** default body follows the body role; explanatory interface paragraphs commonly use 13–14px.
- **Label:** button labels follow the label role. Tags and compact metadata use 10–12px; do not promote these small sizes into form inputs. Mobile profile inputs remain 16px.

## Layout

The desktop shell has a fixed 238px white sidebar, 79px topbar and content capped at 1480px, with 38px horizontal content gutters. At 1250px the sidebar becomes 215px and gutters 25px. At 800px the sidebar becomes a hidden 250px overlay drawer, content loses its left offset, the topbar becomes 68px and global search is hidden. At 600px content gutters become 17px and forms stack.

The overview uses compact full-width opportunity rows beside a 285px task region. The full opportunity board instead uses a two-column card grid; its responsive rules alternate available columns as the sidebar disappears, settling at one column below 600px. Preserve these as distinct compositions. Profile and import pages pair a main working region with supporting content; CV controls precede the document preview when space narrows.

Job details use a native, scrollable right-side modal dialog up to 620px wide, with sticky header and action footer. Below 600px it becomes square-edged and fills the available width. It remains a dialog on mobile. Use the existing flex wrapping and `minmax(0, 1fr)` behavior to contain long evidence and user content.

## Elevation & Depth

Working panels and opportunity lists are flat, with thin borders and tonal layering. The single floating shadow (`0 12px 40px #142d251c`) belongs to toast feedback, job details and the mobile navigation drawer. The translucent backdrop provides modal separation.

**The Working Surface Rule.** Resting content panels use borders and surface color; reserve the floating shadow for overlays and feedback.

Motion is functional: buttons and links transition background, color, border and opacity over 140ms; enabled buttons shift down 1px when active. Busy indicators rotate over 800ms. The reduced-motion media query reduces transition and animation duration to .01ms. No decorative animation is established.

## Shapes

Panels use the panel radius; form controls and buttons use the control radius. Tags use the smaller tag radius and rounded inset feedback uses the inset radius. Avatars and task markers are circular. Opportunity symbols are 48px squares with 11px corners, reducing to 43px with 9px corners on mobile. The leaf brand mark has an asymmetric `9px 9px 9px 2px` silhouette. Wide job dialogs round only their left corners (14px); narrow dialogs are square.

## Components

### Buttons

Confident and restrained. Primary, secondary, ghost and danger variants share 14px text, weight 550, 44px minimum height and 11px by 17px padding. Primary uses Forest and white; secondary uses white, Ink and a thin border; ghost uses Muted Ink and a transparent background; danger uses Error Red and white. Primary darkens on hover; secondary adds a soft mint fill and stronger border; ghost adds a soft fill and ink text. Disabled and busy controls use .55 opacity and cannot be activated. Some dense card actions use a deliberate 36px minimum height.

All focusable controls receive a visible 3px Forest outline, normally with 3px offset; text fields use a 2px offset. Keep hover and focus behavior in any extracted example.

### Chips

Quiet written status. Neutral, green, amber and blue tags use small corners, compact padding and text labels. Skill chips add a fine border; matched skills use soft mint, Forest text and a stronger border. Tags are status text, not interactive filters; the separate segmented buttons provide filtering state.

### Cards / Containers

White panels use a 1px Border stroke, panel corners and 25px default padding, adapting to 21px on narrow screens. The mint welcome and guidance regions use tonal contrast without a shadow. Job cards use 23px padding at the default breakpoint and 21px on mobile.

### Inputs / Fields

White fields use Strong Border, Ink text, control corners, 11px by 13px padding and a 44px minimum height. Labels remain visible above controls; muted help follows below. Textareas resize vertically from a 100px minimum. Upload regions use a dashed border, soft mint fill, a green hover border and a visible focus-within outline. Existing notices and alert toasts communicate errors; there is no established separate inline invalid-border token.

### Navigation

Muted icon-and-text rows become soft mint on hover and mint with Forest text at the active location. Active rows use weight 600 and `aria-current`. The desktop sidebar has a bottom workspace identity region and settings action. Mobile uses the menu button, overlay drawer and scrim described in Layout, rather than a horizontal tab rail.

### Opportunity evidence row

A full-width button brings a category symbol, title, company, sample/import status and location together. Confirmed profiles add a compact score with a `/100 fit` label; a row opens the source and matching evidence dialog. Row separators maintain a continuous list. Keep the status label beside the company at mobile widths.

### Feedback and preview

Notices combine an icon, written message and semantic tonal surface. Toasts float over content and include an explicit dismiss button. Empty states combine an explanation and useful action; skeletons communicate loading. The CV preview is a white, bordered document region using the current interface typeface, with a separate print stylesheet that removes the application shell.

## Do's and Don'ts

### Do:

- **Do** keep source status beside each vacancy identity.
- **Do** use green actions, mint support regions and white working panels.
- **Do** preserve keyboard outlines, explicit field labels and reduced-motion behavior.
- **Do** keep profile completeness distinct from skill-fit evidence.
- **Do** check the mobile drawer and stacked forms when extending navigation or workflows.

### Don't:

- **Don't** introduce stock photography or invented success statistics.
- **Don't** use elevation on every resting panel.
- **Don't** substitute unlabelled sample vacancies for live job evidence.
- **Don't** assume a horizontal mobile navigation or an in-flow job-detail panel; neither is the current implementation.


## Shared page spacing

Public pages use a capped 1440px container with fluid desktop gutters (24–56px), 24px tablet gutters and 20px phone gutters. Page padding is 56px desktop, 40px tablet and 32px phone. Section padding is 80px, 64px and 48px respectively. Layout gaps are 48px, 32px and 24px; panel padding is 24px on desktop and tablet, 16px on phones. These values live in `src/app/_home/tokens.css`. Workspace header and content share `--workspace-gutter` (32px desktop, 24px tablet, 20px phone).


## Public service directory redesign

The public opening uses a forest green field (`#004d2c`) and an ivory service directory (`#fffefb`) with three flat rows. Cormorant Garamond headings and IBM Plex Sans controls remain the type pair. Supporting jobs use a pale green surface so source labels stay prominent. Public forms use 48px touch targets, 16px input text, compact 4px control corners and 8px working panels. Below 40rem, the header offers a native disclosure menu, the service directory stacks beneath the heading, and task pages become one column. Desktop composition uses two columns below a capped container; below 60rem those collapse.


## Jobs and shared header

`/jobs` is a public searchable directory with work arrangement filters and inline disclosure rows. Source review and sample labels remain visible before opening details; workspace matching requires sign-in. Public navigation links to all resume, skill and job routes, shows the active destination, and collapses to a native disclosure menu below 70rem. The shared header also appears on sign-in. Salary Index is linked as external salary research; no dataset has been imported or labeled as scraped.


## KWASAA-inspired public header

The shared public header takes its composition from https://kwasaa.ng/: a compact brand block at left, centered capsule navigation on desktop, and outlined posting plus solid green account actions at right. Career tools are grouped in a native disclosure panel. Below 70rem, the capsule becomes a circular menu button; phone layouts retain sign-in and place posting inside the menu. Escape and outside clicks close disclosures. TalentKwara keeps its own leaf identity and does not use KWASAA’s crest or official-agency claims.


## Clean public surfaces

Public sections now share the header’s light visual language: warm white (`#fffefb`) canvas, green (`#267b35`) actions, pale green (`#f2f7ef`) supporting surfaces and subdued dividers (`#dce5d7`). The homepage is a light two-column opening with a flat task directory rather than a solid green band. Public task panels use 16px corners, form fields 8–12px corners, and action buttons use pill shapes matching the header. Job filters sit directly on the page with no outer panel. Source logos, salary disclosure and review labels remain visible. Sign-in mode choices use two equal columns, including at 320px. The existing serif and sans-serif pairing is preserved.


## Active career journey

The workspace now groups its main navigation into My CV, Jobs, Follow-ups, and Learn skills. Progress, profile details, CV editor/exports, and job import remain within More tools. A focused CV page has local steps for experience, tailoring/download, and an application note; it does not repeat the five-flow menu. The learning intake is three progressive decisions: role, skill, practice time. Profile completeness is labelled as profile details and never used to imply job readiness. Conversation history is available in a disclosure.

The public upload and get-resume pages complete tailoring and PDF download without account navigation. A candidate-entered role/skills brief is visibly distinct from a real job and cannot become an application destination. A real document preview and evidence ordering supply the visual emphasis. Native shares open a review draft with source information, not an auto-publish action. The civic green, Cormorant Garamond, and IBM Plex Sans system remains in use across public and workspace screens.
