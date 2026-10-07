# TAYO Visual Direction & Design System (Master V2)

## 1. Design Philosophy: Restraint, Depth, & Authenticity
TAYO is a modern, global software product for high-stakes career and research decisions. It is not a generic AI marketing wrapper.

- **Editorial Rhythm:** Generous whitespace, disciplined alignment, high typographic contrast, and deliberate pacing.
- **De-Cluttered Architecture:** Elimination of floating decorative orbs, dashed background noodles, generic illustrations, and card-in-card containers.
- **Verisimilitude:** Every visual component represents real software mechanics, actual research datasets, and verified prerequisite logic.

---

## 2. Color Palette & Distribution (92% Neutral / 8% Accent)

| Token | Hex Value | Semantic Role |
|---|---|---|
| `--background` | `#F8F7F3` | Primary warm cream canvas |
| `--canvas-subtle` | `#FCFBF8` | Secondary clean editorial surface |
| `--surface` | `#FFFFFF` | Elevated active work surfaces & dialogs |
| `--foreground` | `#111111` | High-contrast display & body text |
| `--secondary-text` | `#666666` | Explanatory subcopy & secondary labels |
| `--muted-text` | `#6B6B67` | Monospace metadata, timestamps, & captions |
| `--border` | `#E7E4DC` | Fine structural rules & container borders |
| `--border-subtle` | `#F0EDE6` | Row dividers & inner line separations |
| `--accent-blue` | `#2563EB` | **Restrained Signal Accent** (8%): active states, waypoint nodes, focus indicators |
| `--accent-blue-hover` | `#1D4ED8` | Primary button hover & active selection |
| `--accent-blue-subtle` | `#EFF6FF` | Micro badge tint & active row backgrounds |
| `--accent-blue-border` | `#BFDBFE` | Micro badge border |

---

## 3. Typographic Tokens

| Token | Clamp / Size | Line Height | Tracking | Weight | Max Width | Usage |
|---|---|---|---|---|---|---|
| `display-xl` | 48px – 72px | `1.05` | `-0.035em` | 700 | `22ch` | Hero primary statement |
| `display-lg` | 36px – 52px | `1.08` | `-0.03em` | 700 | `26ch` | Major section milestones |
| `display-md` | 30px – 40px | `1.12` | `-0.025em` | 600 | `32ch` | Feature headings |
| `heading-xl` | 28px – 30px | `1.20` | `-0.02em` | 600 | `36ch` | Section lead statements |
| `heading-lg` | 22px – 24px | `1.25` | `-0.015em` | 600 | Auto | Component card titles |
| `heading-md` | 18px – 20px | `1.30` | `-0.01em` | 600 | Auto | Sub-item & list titles |
| `body-lg` | 18px | `1.60` | `-0.005em` | 400 | `58ch` | Hero subcopy & lead text |
| `body` | 15px – 16px | `1.60` | `0` | 400 | `64ch` | Standard narrative body |
| `body-sm` | 13px – 14px | `1.55` | `0` | 400 | Auto | Secondary descriptions |
| `meta` | 11px | `1.40` | `+0.08em` | 500 (Mono) | Auto | Technical status & categories |
| `caption` | 11px | `1.35` | `+0.02em` | 400 | Auto | Timestamps & fine print |

---

## 4. De-Cluttering & Structural Rules
1. **Never stack cards inside cards:** Replace nested cards with clean table rows, alternating background tints (`#FFFFFF` to `#FCFBF8`), and fine 1px dividers (`#E7E4DC`).
2. **No floating background blobs or dotted noodles:** Keep the canvas crisp and architectural.
3. **Restrained Pills:** Pills are reserved exclusively for active interactive toggles and verified statuses. Never plaster 15 generic pills across a screen.
4. **Constrained Widths:** All content anchors to a strict central grid of `1180px` desktop max-width.

---

## 5. Realistic Data Model in UI Components
- **Opportunity Representation:**
  - Name, lab affiliation, PI name (e.g. *Prof. Dupont, EPFL VILAB*).
  - Explicit match breakdown:
    - ✓ Research overlap (citations & codebase alignment)
    - ✓ Technical skill overlap (PyTorch, CUDA, NeRFs)
    - ✓ Academic eligibility (degree stage & available window)
    - ⚠ Missing requirement (explicit notice, e.g. "Missing 1 faculty recommendation letter")
  - Next Action: "Prepare Application & Outreach Brief" (with human confirmation trigger).
