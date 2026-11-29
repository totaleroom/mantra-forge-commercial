---
type: DESIGN_SYSTEM
project: MindGraph
applies_to: [frontend, tokens, motion]
---

# MindGraph — Design Tokens

> ADHD-friendly design system. Calm, low-noise, single-accent. Framer Motion spring transitions only. Inspired by Apple keynote product pages — cinematic, premium, restrained.

## 1. Visual Style

- **Direction:** Cinematic storytelling meets calm productivity. Big whitespace, editorial rhythm, minimal visual noise.
- **Mood:** Soft, elegant, premium. The user is over-stimulated by their own thoughts; the app should feel like a quiet library, not a dashboard.
- **Glass:** Restrained liquid glass — soft blur (8–12px), controlled opacity (0.6–0.8), fine rim-light (1px inner border at 8% white). No exaggerated glow, no huge gradients.
- **Imagery:** Optional landscape photo as emotional anchor on the empty state and onboarding hero. WebP, `fetchPriority="high"`, `srcset` for responsive sizes.

## 2. Color Tokens (Light Mode — default)

```css
:root {
  /* Surfaces */
  --bg:               #FAF8F5;   /* warm paper */
  --surface:          #FFFFFF;
  --surface-low:      #F4F1ED;
  --surface-high:     #ECE7E1;
  --surface-glass:    rgba(255, 255, 255, 0.72);

  /* Text */
  --on-bg:            #1A1A1A;
  --on-surf:          #2C2A28;
  --on-surf-variant:  #5C5651;
  --outline:          #B8B0A6;
  --outline-variant:  #D9D3CA;

  /* Primary accent — single calm accent */
  --primary:          #6B5BFF;        /* soft indigo */
  --primary-container:#E8E5FF;
  --on-primary:       #FFFFFF;
  --on-primary-container: #1E1640;

  /* Semantic */
  --success:          #4A8A6A;
  --success-container:#E0F0E6;
  --warning:          #C2882C;
  --warning-container:#FBEFD6;
  --error:            #B44545;
  --error-container:  #F5DEDE;

  /* Graph viz palette — calm desaturated */
  --graph-1:          #6B5BFF;
  --graph-2:          #82A6C2;
  --graph-3:          #B59F80;
  --graph-4:          #A07BA0;
  --graph-5:          #6FA68A;
  --graph-6:          #C29A9A;
}
```

## 3. Color Tokens (Dark / Theater Mode — for evening recall sessions)

```css
@media (prefers-color-scheme: dark) {
  :root {
    --bg:               #161513;
    --surface:          #1E1C19;
    --surface-low:      #23211E;
    --surface-high:     #2A2825;
    --surface-glass:    rgba(30, 28, 25, 0.72);

    --on-bg:            #F0EBE3;
    --on-surf:          #E5DFD6;
    --on-surf-variant:  #A8A097;
    --outline:          #4A453E;
    --outline-variant:  #36322D;

    --primary:          #A399FF;
    --primary-container:#2A2348;
    --on-primary:       #1A1530;
    --on-primary-container: #E8E5FF;
  }
}
```

## 4. Typography

- **Display** (keynote headlines, hero): `Outfit`, weights 600/700, sizes 36–72px, letter-spacing `-0.02em`, line-height 1.1
- **Body** (default): `Inter`, weights 400/500, sizes 13–16px, letter-spacing 0, line-height 1.5
- **Mono** (timestamps, IDs, code): `JetBrains Mono`, weight 400, sizes 11–13px, letter-spacing 0

```css
:root {
  --font-display: 'Outfit', system-ui, sans-serif;
  --font-body:    'Inter', system-ui, sans-serif;
  --font-mono:    'JetBrains Mono', ui-monospace, monospace;

  --text-xs:   11px;
  --text-sm:   13px;
  --text-base: 15px;
  --text-lg:   18px;
  --text-xl:   24px;
  --text-2xl:  32px;
  --text-3xl:  44px;
  --text-4xl:  60px;
}
```

## 5. Spacing & Layout

8px base grid. MindGraph uses generous whitespace to keep the surface calm.

```css
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;
  --space-9: 96px;   /* hero top padding */

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 18px;
  --radius-xl: 28px; /* premium rounded corners */

  --max-w-page: 720px;   /* reading width — narrower than typical for calm */
  --max-w-app:   1080px;
}
```

## 6. Layout Rhythm (cinematic)

1. **Cinematic hero** — full-bleed landscape image at low opacity, 60vh, one headline, one CTA. Used on landing + empty state.
2. **Overview section** — 3-column key features, large display type, lots of whitespace.
3. **Statement section** — single sentence, large display, centered, max-width 600px.
4. **Sticky storytelling** — scroll-linked Framer Motion `useScroll`; sections pin for 80vh while content fades.
5. **Dark theater section** — dark mode block for contrast; used for the daily recall prompt screen.
6. **Material/system section** — design tokens exposed as a visual reference.
7. **Motion section** — subtle spring demos.

## 7. Motion Guidelines (Framer Motion)

ADHD rule: motion is gentle, inevitable, never flashy.

```ts
export const motionVariants = {
  // Subtle fade-up — default for cards, list items
  fadeUp: {
    hidden:  { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 120, damping: 20 } },
  },
  // Gentle floating — for graph nodes
  float: {
    animate: { y: [0, -3, 0], transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' } },
  },
  // Sticky storytelling transition
  scrollReveal: {
    hidden:  { opacity: 0, scale: 0.98 },
    visible: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 90, damping: 18 } },
  },
} as const;
```

- **Spring physics:** stiffness 90–140, damping 18–24. Never linear, never `steps()`.
- **Duration:** spring-based, no fixed durations except `float` (4s ease-in-out).
- **No flashing.** Opacity changes are continuous, never stepped.
- **Reduced motion:** wrap all motion in `useReducedMotion()`; fall back to instant transitions.

## 8. Navigation

- **Floating top bar** — sticky, glass background (`backdrop-filter: blur(12px)`), 56px tall, contains logo + Cmd+K recall trigger + user menu.
- **Mobile dock** — bottom 64px dock with 3 icons (Capture, Recall, Graph). Thumb-friendly.
- **Active section state** — current section highlighted with `--primary` 2px bottom border; scroll progress indicator on the right edge (1px wide, `--primary` fill).
- **No hamburger menu** — app is too simple to hide nav.

## 9. Components (Shadcn/UI + custom)

| Component | Style notes |
|-----------|-------------|
| `Button` | primary = `--primary` fill; secondary = `--surface` with `--outline` border; radius `--radius-md`; height 36px (default), 44px (mobile) |
| `Card` (note) | `--surface` fill, `--radius-lg`, 1px `--outline-variant` border, padding `--space-5`, hover lifts `2px` with `--space-2` shadow |
| `Dialog` | glass overlay; `--radius-xl`; spring fade-scale |
| `Input` | 1px `--outline` border; focus = `--primary` 2px ring at 20% opacity; height 40px |
| `Toast` | bottom-right; gentle spring slide-in; auto-dismiss 4s; no flashing |
| `Tooltip` | `--surface` fill, `--on-surf` text, `--radius-sm`, 200ms spring fade |
| `GraphView` | custom — d3-force layout, nodes use `--graph-1` through `--graph-6` |

## 10. Performance & Boilerplate

- **Code splitting:** React.lazy for `GraphView` and `Settings` (heavy deps: d3-force, form).
- **Images:** WebP, `srcset` with 480/960/1920 widths, `fetchPriority="high"` on hero, `loading="lazy"` elsewhere.
- **`content-visibility: auto`** on long note lists.
- **No heavy libs:** no Lottie (use Framer Motion), no chart libs (graph is custom d3-force).
- **Bundle budget:** 200KB gzipped initial JS. CI fails if exceeded.

## 11. Folder Structure for Design System

```
src/
├── components/ui/         # Shadcn/UI primitives (Button, Dialog, Input, …)
├── content/copy.ts        # All user-facing strings
├── styles/
│   ├── globals.css        # Tailwind directives + design tokens
│   └── motion.ts          # Framer Motion variants
└── lib/
    └── cn.ts              # clsx + tailwind-merge helper
```

---
*Locked by Mantra Forge. Tailwind config at `tailwind.config.js` consumes these tokens. Run `npm run storybook` (post-MVP) for visual regression.*
