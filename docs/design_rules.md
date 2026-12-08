# Vixuz Design Rules — Migration Reference
> **Status:** Canonical  
> **Purpose:** Strict visual and interaction rules derived from the Vixuz mockup (`ca61d51e-ccfc-44ec-81ef-36d3a83d9d31`). Every new component must comply with these rules. Breaking them without written justification is not allowed.

---

## 0. Golden Rule

> The design is dark-first, dense, and information-rich. It is not a typical "card UI". Do not add white space, rounded cards, or borders unless they are explicitly defined here.

---

## 1. Color Tokens

### Background Scale (dark mode — primary)
| Token | Value | Usage |
|---|---|---|
| `bg-deepest` | `#010810` | App root, header, stickies |
| `bg-surface` | `#020914` | Detail panel, sheet base |
| `bg-elevated` | `#091427` | Identity cards, modal content |
| `bg-row-hover` | `rgba(255,255,255,0.02)` | Hovered row |
| `bg-row-active` | `rgba(91,150,241,0.10)` | Selected/active row |

### Brand Blue
| Token | Value | Usage |
|---|---|---|
| `accent` | `#5b96f1` | Active states, links, unread dot border glow |
| `accent-muted` | `rgba(91,150,241,0.30)` | Subtle accents, focus rings |
| `accent-bg` | `rgba(91,150,241,0.10)` | Active row background |

### Text Scale
| Token | Value | Usage |
|---|---|---|
| `text-primary` | `rgba(255,255,255,1.0)` | Merchant name, amounts, headings |
| `text-secondary` | `rgba(255,255,255,0.70)` | Account label, sub-labels |
| `text-muted` | `rgba(255,255,255,0.40)` | Placeholder, disabled |
| `text-label` | `#486e9e` | Inactive icons, empty states |

### Semantic Colors
| Token | Value | Usage |
|---|---|---|
| `income-green` | `#22c55e` | Income amounts only |
| `unreviewed-blue` | `#007aff` | Unreviewed dot, pulse shadow |

### Light Mode Overrides (`:root.light`)
All backgrounds flip to near-white (`#f0f4fa`, `#ffffff`). Accent and semantic colors remain the same. Text flips to dark (`#0f1d2e`, `#4b6480`).

---

## 2. Typography

| Use | Font | Weight | Size (desktop) | Tracking |
|---|---|---|---|---|
| App body | Manrope | 800 (extrabold) | 11px (`0.6875em`) | — |
| Amount | Manrope | 700 | 14px | tabular-nums |
| Currency symbol | Manrope | 800 | 0.7em of amount | 60% opacity |
| Sub-label / account | Manrope | 700 | 8px (`0.5em`) | `tracking-wide` |
| Section header | Manrope | 800 | 9px | `uppercase tracking-[2px]` |
| Sheet label | Manrope | 700 | 12px | — |

**Rules:**
- Font is **always** Manrope. Never system-ui, Inter, or any other font.
- Income amounts get `!text-[#22c55e]`.
- Currency symbols are smaller (70% of amount size) and at 60% opacity.
- Amounts use `tabular-nums` on all elements.

---

## 3. Layout — Transaction List

### Row anatomy (left → right)
```
[checkbox 12px] [merchant + account col] [tag pill] [category chip] [amount + dot]
```

### Column widths (desktop table grid)
Defined by `TransactionRowLayout`. Do not change column proportions without updating the shared layout component.

### Date headers
- Background: `bg-[#010810]/90 backdrop-blur-md`
- Position: `sticky top-0`
- Text: uppercase, 9px, `tracking-[2px]`, `text-white/40`
- No border, no box shadow

### Row states
| State | Style |
|---|---|
| Default | Transparent background |
| Hover (desktop) | `bg-white/[0.02]` |
| Selected | `bg-[#5b96f1]/10` + `is-selected` class |
| Active (open detail) | `bg-[#5b96f1]/10` |

### Unreviewed indicator
- `w-1.5 h-1.5 rounded-full bg-[#007aff]`
- `shadow-[0_0_8px_rgba(0,122,255,0.6)]`
- `animate-pulse`
- Placed inline after amount, never overlapping text

---

## 4. Category Chips

### Filled chip (assigned category)
```
px-3 h-5 rounded-full  
border (category color at ~15% opacity)  
bg (category color at ~15% opacity)  
text (category color at 100% opacity)  
text-[0.5625em] font-extrabold uppercase
```

### Empty chip (no category)
```
px-3 h-5 rounded-full border-dashed border-white/10  
text-[0.5625em] font-extrabold text-[#486e9e]  
hover → border-[#5b96f1] text-[#5b96f1]
```

### Saving state
- Chip shows `opacity-60` while saving

**Rule:** Category chips are **pointer-events-none on mobile** (`max-md:pointer-events-none`). The detail sheet handles mobile category changes.

---

## 5. Tag Pills

### Has tags
```
px-2 h-5 rounded-full  
bg-white/[0.05] border border-white/[0.08]  
color dot (tag hex or dotColor class)  
count in text-[#486e9e] text-[0.5625em] font-extrabold
```

### No tags
```
w-5 h-5 rounded-full  
bg-white/[0.03] border border-white/[0.06]  
icon: material-symbols "sell" at 10px  
color: text-[#486e9e]/50
```

---

## 6. Bottom Sheets

### Backdrop
```css
.sheet-backdrop {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  backdrop-filter: blur(4px);
  z-index: 150;
  opacity: 0; pointer-events: none;
  transition: opacity 0.3s ease;
}
.sheet-backdrop.open { opacity: 1; pointer-events: auto; }
```

### Sheet container
```css
.sheet {
  position: fixed; bottom: 0; left: 0; right: 0;
  border-radius: 20px 20px 0 0;
  background: #0d1f38;
  transform: translateY(100%);
  transition: transform 0.35s cubic-bezier(0.32,0.72,0,1);
  max-height: 92vh;
  overflow-y: auto;
  padding-bottom: env(safe-area-inset-bottom, 20px);
}
.sheet.open { transform: translateY(0); }
```

### Z-index hierarchy
| Layer | Z-index |
|---|---|
| Sticky date headers | 10 |
| Filter bar | 20 |
| Detail panel (desktop) | — (flow) |
| Sheet backdrop | 150 |
| Transaction detail sheet (mobile) | 150 |
| Merchant editor sheet | **300** |

**Rule:** Every new sheet must respect this z-index hierarchy. Merchant editor is always above detail.

### Sheet handle bar
```
w-10 h-1 rounded-full bg-white/20 mx-auto mt-3 mb-5
```

### Section separator inside sheet
```
border-t border-white/5 my-3
```

---

## 7. Transaction Detail Panel

### Structure (top → bottom)
1. **Identity section** — sticky top, `bg-[#091427]` card, border `border-white/[0.06]`
   - Close button (mobile only), date label, merchant name (editable inline), amount
   - Account chip: animated gradient border using institution brand color
2. **Category row** — pill with emoji + label, tap to change
3. **Tags row** — tag pills + add button
4. **Goals row** — goal chip or empty add button
5. **Note row** — editable text area
6. **Recurring rules** — info chip if rule exists
7. **Similar transactions history** — grouped by month, expandable

### Account chip
```
border animated via institution brandRgb  
background: linear-gradient(135deg, rgba(brand,0.26) 0%, rgba(10,20,36,0.9) 100%)  
box-shadow: 0 8px 22px rgba(brand, 0.22)
```
Accent color transitions with `cubic-bezier` over 280ms (never instant).

### Scroll indicator
Thin 4px pill, `bg-[#334155]`, appears only during scroll (`opacity-70`), fades out 1s after last scroll event.

---

## 8. Merchant Editor Sheet

### Preview area
```
background: linear-gradient(135deg, #0a1a2e, #0d2040)
border-bottom: 1px solid rgba(255,255,255,0.08)
padding: 24px 20px 20px
```

Preview icon: 48px circle, `border-radius: 50%`, gradient background derived from chosen colors. Falls back to initial letter if no display name.

### Field order
1. Name (required, label: "NAME")
2. Display (optional, label: "DISPLAY NAME (OPTIONAL)")
3. Colors
4. Logo

**Rule:** Name always first. Display is explicitly labelled optional. The live preview updates on every keystroke.

### Save button
```
width: 100%; padding: 14px;
background: rgba(91,150,241,0.15);
border: 1px solid rgba(91,150,241,0.3);
border-radius: 12px;
color: #5b96f1; font-weight: 800; letter-spacing: 1px;
```

---

## 9. Itemized Transactions

### Expand trigger (mobile)
- Basket icon SVG (20×20 viewBox) with item count badge at `-top-1 -right-1`
- Badge: `h-3.5 min-w-3.5 rounded-full bg-white/20 text-[8px] font-bold`

### Sub-row indent
- Tree connector: `w-px bg-white/[0.07]`, horizontal arm: `w-2.5 h-px`
- Sub-row gets `!py-[6px]` (tighter than main rows)
- Active sub-row: `bg-[#5b96f1]/10 !border-l-[#5b96f1]` left border 4px

---

## 10. Interaction Patterns

### Touch gesture system (TransactionRow)
| Gesture | Action |
|---|---|
| Short tap (unselected) | No action |
| Short tap (selected) | Deselect (close menu) |
| 75ms hold | Enter select mode (checkboxes appear) |
| 1000ms hold | Open detail sheet |
| Scroll during hold | Cancel press, do not open |

**Rule:** Moving finger >10px cancels the hold timer. Never open on accidental scroll.

### Desktop click
- Single click on row → open detail + select
- Click on category chip → open inline category picker
- Click on tag pill → open inline tag picker

### Category picker (desktop popover)
- Opens anchored to chip position (`getBoundingClientRect`)
- Disabled on mobile (`window.innerWidth < 768`) — mobile uses detail sheet instead

---

## 11. Animation Standards

| Event | Duration | Easing |
|---|---|---|
| Sheet open/close | 350ms | `cubic-bezier(0.32,0.72,0,1)` |
| Backdrop fade | 300ms | ease |
| Accent color transition | 280ms | `cubic-bezier(0,0,0.2,1)` (ease-out cubic) |
| Row hover | 150ms | — (Tailwind default) |
| Unreviewed dot | `animate-pulse` (Tailwind) | — |
| Expand arrow rotate | 200ms | — (Tailwind default) |

**Rule:** No instant color/opacity changes on interactive elements. Always transition.

---

## 12. Responsiveness Rules

| Breakpoint | Key change |
|---|---|
| `< 768px` (mobile) | Category/tag pickers disabled in row; bottom sheet opens for detail; date in sheet header |
| `≥ 768px` (desktop) | Side panel for detail; inline pickers; account label shows full text |

**Rules:**
- Mobile: ALL transaction editing happens inside the bottom sheet.
- Desktop: Pickers are popovers anchored to their trigger element.
- Never show desktop pickers on mobile. Never show mobile sheets on desktop.
- Amount font scales: mobile `!text-[0.75rem]`, desktop inherits from grid.

---

## 13. Scrollbar

Hidden on all scrollable containers:
```css
.no-scrollbar { scrollbar-width: none; }
.no-scrollbar::-webkit-scrollbar { display: none; }
```

---

## 14. What is NEVER Allowed

- White or light backgrounds unless in light mode
- Rounded "card" borders on the transaction list rows
- Shadows on row items (only on sheets and chips)
- System font (must be Manrope)
- Instant color transitions on interactive elements
- Category/tag pickers opening on mobile row clicks
- Z-index values between 150 and 300 for new overlays (use < 150 or ≥ 300)
- Bullet-point list layouts inside the detail sheet (use row/pill pattern)
- Any Tailwind class not grounded in the token table above without approval
