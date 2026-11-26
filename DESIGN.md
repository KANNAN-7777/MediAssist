# Medi Assist — Design System & Visual Vocabulary (DESIGN.md)

This document establishes the official design tokens, visual rules, and craftsmanship standards for **Medi Assist**. It serves as the single source of truth for all human-crafted UI engineering, adhering to the [Impeccable Design Framework](https://impeccable.style) and [Heroicons Design System](https://heroicons.com).

---

## 1. Design Philosophy: Authentic Clinical Health-Tech

Medi Assist is a mission-critical healthcare platform. The interface must communicate **clinical authority, calm reassurance, meticulous precision, and effortless efficiency**.

### The Anti-AI Tropes Rule
Generic AI-generated web interfaces suffer from recognizable clichés that undermine user trust. In this codebase:
- ❌ **NO Oversaturated Glow Blobs**: Never use circular `blur-3xl`, `opacity-10`, or floating gradient spheres behind cards.
- ❌ **NO Cookie-Cutter Center-Everything Layouts**: Avoid formulaic hero banners with centered floating badges and pinging dots.
- ❌ **NO Vague Placeholder Data**: Every metric, chip, and badge must reflect clinical reality (NABH accreditation, verified degrees like MBBS/MD, real token numbers).
- ❌ **NO Rigid CSS Box-Shadows**: Replace heavy muddy shadows with multi-layered hairline borders (`border-[#e2eaed]`) and ambient occlusion depth.
- ✅ **Tactile & Responsive Surfaces**: Use micro-interactions with spring physics (`motion`), clear active pills, and optical spacing rhythm.

---

## 2. Color Architecture (Modern Clinical Palette)

The color palette is calibrated for high legibility, accessible contrast (WCAG AAA for text), and calm clinical warmth:

| Token Name | Hex Code | Purpose & Semantic Usage |
| :--- | :--- | :--- |
| `clinical-navy-950` | `#061822` | Deepest surface, headers, high-emphasis text |
| `clinical-navy-900` | `#0a2230` | Primary brand background for dark surfaces & sidebar |
| `clinical-slate-800` | `#112e3e` | Secondary dark surface, dark card borders |
| `clinical-teal-600` | `#0d8a9d` | Primary brand accent, primary CTA buttons, active state highlights |
| `clinical-teal-700` | `#096f7e` | Hover & pressed states for primary teal buttons |
| `clinical-teal-50` | `#eefafc` | Soft teal tint for active filter chips and highlighted badges |
| `clinical-surface` | `#f8fafb` | Calm background surface (warm ivory undertone, not harsh white) |
| `clinical-card` | `#ffffff` | Pure white foreground for cards and elevated panels |
| `clinical-border` | `#e2eaed` | Crisp hairline border for tactile cards and dividers |
| `clinical-border-subtle` | `#edf3f5` | Secondary border for subtle inner chip dividers |
| `clinical-text-main` | `#082330` | High-contrast body and heading text |
| `clinical-text-muted` | `#58717d` | Secondary metadata, labels, and helper descriptions |
| `clinical-emerald` | `#0d9468` | Available status, verified badges, confirmed appointments |
| `clinical-amber` | `#d97706` | In-queue status, filling fast slots, pending actions |
| `clinical-rose` | `#e11d48` | Cancelled status, urgent alerts, error states |

---

## 3. Typography Hierarchy

- **Primary Font**: `Plus Jakarta Sans`, sans-serif (Clean geometric sans with medical-grade clarity).
- **Secondary / Display**: `Outfit`, sans-serif (Warm, modern headings).
- **Tabular Figures**: Numeric data (token numbers, clock times, consult fees) uses `font-variant-numeric: tabular-nums` to eliminate jitter in real-time counters.

| Scale | Tailwind Utility | Size / Line Height | Usage |
| :--- | :--- | :--- | :--- |
| `Display` | `text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight` | 44px - 60px / 1.1 | Hero section headlines |
| `Title 1` | `text-2xl sm:text-3xl font-bold tracking-tight` | 24px - 30px / 1.25 | Page titles & primary modal headers |
| `Title 2` | `text-xl sm:text-2xl font-semibold` | 20px - 24px / 1.3 | Doctor names, section headers |
| `Subheading` | `text-base sm:text-lg font-medium` | 16px - 18px / 1.4 | Doctor specialty, card headers |
| `Body` | `text-sm sm:text-base leading-relaxed` | 14px - 16px / 1.6 | Patient notes, bios, directions |
| `Caption / Label` | `text-xs sm:text-sm font-medium` | 12px - 14px / 1.4 | Filter tags, slot chips, status pills |
| `Micro / Badge` | `text-[11px] font-semibold tracking-wider uppercase` | 11px / 1.2 | NABH badges, token indicators |

---

## 4. Iconography Standards ([Heroicons](https://heroicons.com))

We use the official Tailwind `@heroicons/react` icon package exclusively:
- **24/outline (`@heroicons/react/24/outline`)**: Main navigation icons, feature headers, section icons, and action buttons (`strokeWidth={1.8}`).
- **20/solid (`@heroicons/react/20/solid`)**: Compact metadata chips, verified checkmarks, status pills, and dropdown chevrons.
- **Micro-sizing**: Always maintain consistent icon-to-text sizing (e.g. `w-4 h-4` for `text-xs`, `w-5 h-5` for `text-sm` buttons, `w-6 h-6` for headers).

---

## 5. Tactile Surfaces & Micro-Interactions ([Motion](https://motion.dev))

- **Hairline Border Layering**:
  `border border-[#e2eaed] shadow-[0_2px_8px_rgba(8,35,48,0.04)] hover:shadow-[0_8px_24px_rgba(8,35,48,0.08)]`
- **Tactile Button Press**:
  `transition-all duration-200 active:scale-[0.98]`
- **Spring Animations**:
  Use `motion` with spring configurations: `transition={{ type: "spring", stiffness: 400, damping: 28 }}` for snappy, natural, non-robotic micro-interactions.
- **Glassmorphism**: When used for sticky headers or modals, use high opacity with crisp border:
  `bg-white/90 backdrop-blur-md border-b border-[#e2eaed]/80`.
