---
name: Modern Logic B2B
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae7e7'
  surface-container-highest: '#e5e2e1'
  on-surface: '#1c1b1b'
  on-surface-variant: '#444748'
  inverse-surface: '#313030'
  inverse-on-surface: '#f3f0ef'
  outline: '#747878'
  outline-variant: '#c4c7c7'
  surface-tint: '#5f5e5e'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1c1b1b'
  on-primary-container: '#858383'
  inverse-primary: '#c8c6c5'
  secondary: '#ad2b00'
  on-secondary: '#ffffff'
  secondary-container: '#d93900'
  on-secondary-container: '#fffbff'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#1a1c1c'
  on-tertiary-container: '#838484'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e5e2e1'
  primary-fixed-dim: '#c8c6c5'
  on-primary-fixed: '#1c1b1b'
  on-primary-fixed-variant: '#474746'
  secondary-fixed: '#ffdbd1'
  secondary-fixed-dim: '#ffb5a1'
  on-secondary-fixed: '#3b0900'
  on-secondary-fixed-variant: '#882000'
  tertiary-fixed: '#e2e2e2'
  tertiary-fixed-dim: '#c6c6c7'
  on-tertiary-fixed: '#1a1c1c'
  on-tertiary-fixed-variant: '#454747'
  background: '#fcf9f8'
  on-background: '#1c1b1b'
  surface-variant: '#e5e2e1'
  action-orange: '#FF4400'
  deep-navy: '#1A1A1A'
  surface-gray: '#F5F5F5'
  pure-white: '#FFFFFF'
typography:
  display-lg:
    fontFamily: hankenGrotesk
    fontSize: 64px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: hankenGrotesk
    fontSize: 40px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  headline-md:
    fontFamily: hankenGrotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.3'
  headline-sm:
    fontFamily: hankenGrotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-caps:
    fontFamily: jetbrainsMono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1.0'
    letterSpacing: 0.05em
  button:
    fontFamily: inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1.0'
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  container-max: 1280px
  gutter: 24px
  margin-desktop: 64px
  margin-mobile: 20px
  unit: 8px
---

## Brand & Style

This design system is built for a high-performance B2B SaaS environment, specifically targeting the logistics and supply chain sectors. The brand personality is efficient, authoritative, and technically precise. 

The aesthetic follows a **Corporate / Modern** movement with a heavy emphasis on **Minimalism**. It utilizes expansive white space to reduce cognitive load during complex data management tasks. The interface should evoke a sense of reliability and modern infrastructure through structured grids, sharp functional details, and a high-contrast color palette that highlights critical actions and data points.

## Colors

The palette is driven by a sophisticated monochromatic base punctuated by a high-energy accent. **Deep Navy (#1A1A1A)** serves as the primary driver for text and structural elements, providing a grounded, professional foundation. 

**Action Orange (#FF4400)** is reserved strictly for primary calls-to-action, critical status indicators, and brand-defining moments. This creates a clear visual hierarchy where the user’s eye is immediately drawn to the most important task on the screen. Neutral backgrounds utilize **Surface Gray (#F5F5F5)** to define content areas without the harshness of pure black-on-white, maintaining readability during extended use.

## Typography

The typography strategy leverages **Hanken Grotesk** for headlines to provide a sharp, contemporary character that feels more distinctive than standard grotesque faces. It is paired with **Inter** for body copy to ensure maximum legibility in data-heavy tables and dashboards.

For technical details, EDI segments, or code-related data, **JetBrains Mono** is used as a labeling font to reinforce the technical "logics" nature of the product. Display styles should use tight tracking (letter-spacing) to appear more impactful, while body text maintains standard spacing for comfort.

## Layout & Spacing

This design system utilizes a **Fixed Grid** model for marketing and high-level landing pages, transitioning to a **Fluid Grid** for application dashboards. 

The rhythm is governed by an **8px linear scale**. Standard section vertical padding is set to 80px or 120px to maintain the minimalist, airy feel. Gutters are fixed at 24px to provide clear separation between cards and columns. 

**Breakpoints:**
- **Mobile:** < 768px (4 columns, 20px margins)
- **Tablet:** 768px - 1024px (8 columns, 40px margins)
- **Desktop:** > 1024px (12 columns, 64px margins or centered container)

## Elevation & Depth

Hierarchy is established primarily through **Tonal Layers** and **Low-contrast Outlines** rather than heavy shadows. 

- **Level 0 (Base):** Pure White (#FFFFFF) for the main background.
- **Level 1 (Subtle):** Surface Gray (#F5F5F5) for sidebars, headers, or section backgrounds.
- **Level 2 (Interactive):** Elements like cards use a 1px solid border (#E0E0E0) to define boundaries. 

Shadows, when used, are "Ambient Shadows"—extremely diffused (20-40px blur), very low opacity (4-8%), and neutral in tint. This keeps the interface feeling "flat" and modern while providing just enough depth to indicate interactivity.

## Shapes

The design system employs a **Soft** shape language. This creates a professional balance; it is friendlier than sharp 90-degree corners but avoids the "consumer-grade" look of highly rounded or pill-shaped elements. 

- **Small Components (Buttons, Inputs):** 4px (0.25rem) radius.
- **Medium Components (Cards, Modals):** 8px (0.5rem) radius.
- **Large Components (Sections):** 12px (0.75rem) radius.

## Components

### Buttons
Buttons are the primary drivers of the interface. 
- **Primary:** Action Orange (#FF4400) background with White text. No border.
- **Secondary:** Deep Navy (#1A1A1A) background with White text.
- **Ghost/Tertiary:** 1px border of Deep Navy with transparent background.
- **Sizing:** Large (56px height for hero), Default (44px height for UI), Small (32px for tables).

### Input Fields
Inputs use a 1px border (#E0E0E0) that shifts to Deep Navy on focus. Labels always sit above the input field in the "label-caps" typography style for a technical, organized look.

### Cards
Cards are container elements with a white background and a subtle 1px gray border. They should not have shadows by default. When a card is "hovered," it may transition to a very light ambient shadow to indicate it is clickable.

### Chips / Tags
Used for status (e.g., "Pending", "Active"). These should use a light tint of the status color (e.g., light green for active) with dark text, keeping the overall look clean and legible within data tables.

### Lists
Lists should prioritize whitespace. Every list item is separated by a 1px #F5F5F5 divider, with generous vertical padding (16px+) to ensure touch and click targets are clear.