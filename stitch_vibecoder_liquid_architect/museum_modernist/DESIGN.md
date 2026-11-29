---
name: Museum Modernist
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f4'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#5c4038'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f0f1f1'
  outline: '#907066'
  outline-variant: '#e5beb3'
  surface-tint: '#af3100'
  primary: '#ab2f00'
  on-primary: '#ffffff'
  primary-container: '#d63d00'
  on-primary-container: '#fffbff'
  inverse-primary: '#ffb59f'
  secondary: '#5e5e5e'
  on-secondary: '#ffffff'
  secondary-container: '#e2e2e2'
  on-secondary-container: '#646464'
  tertiary: '#5c5c5c'
  on-tertiary: '#ffffff'
  tertiary-container: '#747474'
  on-tertiary-container: '#fefcfc'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbd1'
  primary-fixed-dim: '#ffb59f'
  on-primary-fixed: '#3a0a00'
  on-primary-fixed-variant: '#862300'
  secondary-fixed: '#e2e2e2'
  secondary-fixed-dim: '#c6c6c6'
  on-secondary-fixed: '#1b1b1b'
  on-secondary-fixed-variant: '#474747'
  tertiary-fixed: '#e3e2e2'
  tertiary-fixed-dim: '#c7c6c6'
  on-tertiary-fixed: '#1b1c1c'
  on-tertiary-fixed-variant: '#464747'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
  museum-gray: '#F5F5F5'
  liquid-chrome: '#E2E2E2'
  ambient-glow: rgba(255, 81, 18, 0.15)
typography:
  display-xl:
    fontFamily: ebGaramond
    fontSize: 80px
    fontWeight: '500'
    lineHeight: 88px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: ebGaramond
    fontSize: 48px
    fontWeight: '500'
    lineHeight: 56px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: ebGaramond
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  body-md:
    fontFamily: geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-caps:
    fontFamily: jetbrainsMono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.1em
  mono-code:
    fontFamily: jetbrainsMono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-max: 1440px
  margin-page: 5vw
  gutter-grid: 32px
  section-gap: 160px
  element-gap: 24px
---

## Brand & Style

The design system is defined by a "Museum Editorial" aesthetic—a sophisticated intersection of high-end print journalism and cutting-edge software craft. It is designed for **Vibecoder**, targeting developers and creators who value precision, calm, and artistic expression in their tooling.

The visual language rejects standard SaaS patterns in favor of an **Anti-Pattern Minimalism**. It utilizes heavy whitespace to create a sense of luxury and cognitive breathing room. Key brand signifiers include:
- **Liquid Metal Textures:** Subtle, high-fidelity chrome or mercury-like surfaces used for hero elements and primary actions.
- **Museum Layouts:** Asymmetrical compositions, oversized margins, and "artifact" framing.
- **Gooey Geometry:** While the grid is rigid, the intersections and corners use "liquid" transitions to feel organic and reactive.
- **Ambient Glow:** Controlled RGB light leaks that suggest a high-performance engine running beneath a clean, sterile surface.

## Colors

The palette is a high-contrast tricolor system designed to evoke a gallery space. 

- **Primary (#FF5112):** A high-energy "International Orange" used sparingly for critical actions, status indicators, and thin-stroke accents.
- **Secondary (#000000):** Absolute black for grounding the editorial typography and defining structural boundaries.
- **Neutral (#FFFFFF / #F5F5F5):** The "Gallery Wall." Use pure white for surfaces and the off-white neutral for background depth and grid patterns.
- **Metallic Finishes:** Use the `liquid-chrome` and silver gradients to represent the "coder" aspect—functional, hard, and polished.
- **Ambient Glow:** Instead of traditional shadows, use low-opacity primary-colored glows to suggest depth and focus.

## Typography

Typography follows an editorial hierarchy that prioritizes the "Display" serif for narrative and the "Technical" sans/mono for utility.

- **Headlines:** Use **EB Garamond**. It should be set with tight tracking and generous leading to mimic a high-end fashion or art magazine.
- **Body:** **Geist** provides a clinical, precise contrast to the serif headings. It ensures readability in complex SaaS interfaces.
- **Labels & Data:** **JetBrains Mono** is used for metadata, labels, and actual code snippets, reinforcing the developer-centric nature of the product.
- **Styling Note:** Bold weights should be used sparingly. Hierarchy is achieved through massive scale shifts rather than weight.

## Layout & Spacing

This design system employs a **Fixed-Fluid Hybrid Grid**. The content is housed within a 12-column grid but is framed by "Extreme Whitespace."

- **The 5% Margin:** All pages must have a minimum of 5vw horizontal padding, creating the "matted print" effect.
- **Section Gaps:** Vertical rhythm is intentionally slow. Use `section-gap` (160px) to separate distinct thoughts or modules.
- **Subtle Grid Lines:** Backgrounds should feature 1px light gray (#F5F5F5) grid patterns that fade out toward the edges of the viewport.
- **Responsive Strategy:** On mobile, margins shrink to 24px, and the 12-column grid collapses to 4, but the generous vertical spacing remains to maintain the "calm" brand promise.

## Elevation & Depth

Depth is conveyed through **Glassmorphism** and **Tonal Layering** rather than traditional drop shadows.

- **Surfaces:** Use backdrop-blur (12px - 20px) on semi-transparent white containers to create a frosted glass effect.
- **Borders:** Instead of shadows, use 1px "ghost borders" in `museum-gray` or semi-transparent black.
- **Metallic Depth:** Primary cards or featured modules should use a subtle linear gradient (from #FFFFFF to #E2E2E2) to simulate a physical, metallic surface.
- **Ambient Glow:** Active elements (like a selected code block) should emit a very soft, diffused `#FF5112` glow that appears to bleed from under the element onto the background grid.

## Shapes

The shape language is "Gooey Minimalist." 

- **Corner Logic:** Standard containers use a 0.5rem (Rounded) radius. However, interactive states or "active" containers should use a "gooey" transition where corners feel slightly more fluid or rounded than the base state.
- **The "Vibe" Stroke:** Buttons and inputs should feature a consistent 1px stroke.
- **Masking:** Use large-scale organic, "liquid" masks for images and background gradients to break the rigidity of the editorial grid.

## Components

### Buttons
- **Primary:** Black background, white technical mono text, 0.5rem radius. On hover, a metallic liquid-silver gradient fills the background.
- **Ghost:** 1px black border, transparent background. High-contrast interaction.

### Input Fields
- Underlined style only (Museum approach) or 1px light-gray bordered boxes with 0.5rem radius. 
- Focus state triggers the primary orange ambient glow.

### Cards & Containers
- Containers should have no visible background until they contain content, at which point they use the glassmorphic frosted effect.
- Headers within cards should use the editorial serif.

### Chips & Tags
- Pill-shaped, using `JetBrains Mono`. Backgrounds should be `museum-gray` with 0% opacity borders, appearing to float.

### Grid Patterns
- A recurring component is the "Subtle Grid Fade"—a 32px square grid of 1px lines that serves as the background for hero sections, fading into pure white using a radial mask.

### Liquid Metal Accents
- Small decorative elements (scroll indicators, radio buttons) should use a chrome-like gradient to provide a high-end, tactile finish.