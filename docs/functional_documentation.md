# 📘 FUNCTIONAL DOCUMENTATION – PERSONAL FINANCE APP (FINAL VERSION)

---

# 🎯 1. OVERVIEW

A personal finance application inspired by Copilot Money, focused on:

* Extreme simplicity
* Passive automation
* Behavior-driven intelligence
* Low friction usage
* Financial control without effort

---

## 🧠 Value Proposition

> **“A financial system that runs itself, but gives you control when it matters.”**

---

## 🧠 Strategy

* Self-use first
* Initial market: Poland
* Future scalability

---

# 🧾 2. TRANSACTIONS

---

## 2.1 Unified Model

```text
Transaction = Income (+) or Expense (-)
```

---

## 2.2 Input Types

### 🔹 Automatic

Integration with Nordigen via GoCardless

* Continuous import
* Background synchronization

---

### 🔹 Manual

* Date
* Amount
* Category
* Tags
* Description

---

## 2.3 AI Enrichment

Engine: Google Gemini

---

### Output:

* Normalized merchant
* Category
* Group (internal, not user-facing)
* Type (Income / Expense)
* Confidence score

---

## 2.4 Transaction Splitting (PHASE 2)

* OCR processing
* Product extraction
* Multi-category distribution

---

## 2.5 Passive Automation (CORE)

### Pipeline

```text
User Rules → AI → Pending → User Confirmation
```

---

### Components

#### ✔️ Silent Sync

* No user interaction required

---

#### ✔️ User Rules

* Keyword match
* Amount match
* Merchant match

---

#### ✔️ One-Tap Confirmation

* Only for exceptions

---

## 2.6 Progressive Onboarding

---

### Flow

1. Login (Google / Apple / Email)
2. Create environment
3. Select categories
4. Connect bank (optional)

---

## 2.7 Keyword-Based Automation

Categories act as:

> **intelligent classification rules**

---

# 🏷 3. CATEGORIES

---

## 📌 Definition

Primary unit of financial classification.

---

## Types

* Income
* Expense

---

## Attributes

* Name
* Type
* Icon
* Color
* Budget
* Keywords

---

## ❗ Important Rule

* No subcategories
* Group is internal (analytics only)
* Deletion lifecycle:
	* If a category has transaction history, it is archived (not hard-deleted).
	* If a category has only budget links and no transaction history, it is permanently deleted and linked budget definitions are removed.

---

# 🔁 4. RECURRING TRANSACTIONS

---

## Supported

* Income
* Expense

---

## Execution

* Manual (via notification)

---

# 🎯 5. GOALS

---

## Concept

> Financial accumulation funds for specific objectives

---

## Features

* Creation
* Manual funding
* Account-based funding
* Ready-to-spend state
* Transaction linking

---

# 🏷 6. TAGS

---

* Flexible labeling system
* Multiple tags per transaction
* Advanced filtering

---

# 📊 7. BUDGET + SET TO SPEND

---

```text
SetToSpend = Income - Fixed Expenses - Recurring Expenses
```

---

## Features

* Category-based budgets
* Optional rollover
* Visual indicators

---

# 🏦 8. ACCOUNTS & ENVIRONMENTS

---

## 8.1 Structure

```text
Environment → Accounts → Transactions
```

---

## 8.2 Environment Types

* Personal
* Professional
* Shared

---

## 8.3 Sharing Models

### 🔐 Isolated

* Full separation

---

### 🔓 Full Access

* Complete visibility and editing

---

### 🎯 Granular

* Restricted by category/budget

---

## 8.4 Permissions (RBAC)

* Read
* Write
* Admin

---

## 8.5 Environment Dashboard

* Context selector
* Cards per environment
* Color identification

---

# 📊 9. DASHBOARD & CASH FLOW

---

## Dual View

* Income
* Expense

---

## Visualizations

* Monthly bar charts
* Category distribution

---

## Annual Filter

* Seasonality analysis

---

# 🔔 10. NOTIFICATIONS

---

## Triggers

* High-value transactions
* Low AI confidence
* Budget thresholds
* Debt events

---

## Philosophy

> Notify only when necessary

---

# 💸 11. DEBT MANAGEMENT

---

* Tracking
* Progress monitoring
* Simulation

---

## ❗ Important

* No automatic payments

---

# 📈 12. DEBT FORECASTING

---

* Payoff estimation

---

# 🧪 13. PLAYGROUND

---

* Financial simulations

---

# 🔎 14. FILTERS

---

* Category
* Tag
* Date
* Account
* Environment

---

# 📥 15. EXPORT

---

* CSV
* Reports

---

# 🔌 16. OPEN BANKING

---

## Provider

Nordigen (GoCardless)

---

## Model

* AISP
* Read-only
* PSD2 compliant

---

---

# 🧠 17. AI LAYER

---

## Engine

Google Gemini

---

## Capabilities

* Classification
* Normalization
* Suggestions
* Continuous learning

---

## Context-aware

* Per environment

---

# 🔐 18. SECURITY

---

## Encryption

Google Tink

---

## Rules

* No hardcoded secrets
* Environment variables only
* Sensitive data encrypted

---

# 🧱 19. TECH STACK

---

* Java 17+
* PostgreSQL
* Railway / Render

---

# ⚠️ 20. REQUIREMENTS

---

* UTF-8 (Polish characters support)
* Multi-currency (PLN / EUR)
* PSD2 compliance

---

# 🧠 21. DIFFERENTIATORS

---

## 🔥 Core Strengths

* Passive automation
* AI + user rules hybrid system
* Multi-environment architecture
* Full cash flow visibility

---

# 🚀 22. ROADMAP

---

## 🟢 MVP

* Nordigen integration
* Transactions
* AI classification
* Environments
* Dashboard

---

## 🟡 PHASE 2

* Transaction splitting
* Advanced insights
* Improved AI

---

## 🔴 PHASE 3

* Scaling
* Advanced multi-user features

---

# 🧭 FINAL CONCLUSION

> **An intelligent, automated, and adaptive financial platform built around user behavior and real data.**

---

## 🔥 Final Insight

You are not building:

* a simple expense tracker
* or just a budgeting app

👉 You are building:

### **a self-organizing financial system powered by AI, behavior, and context**

---

# 🎨 UI/UX DESIGN RULES & PREFERENCES

## 23. TABLES
- **Clarity First:** Tables must prioritize readability and clear separation of columns/rows.
- **Minimal Borders:** Use subtle or no borders; rely on spacing and background contrast.
- **Consistent Alignment:** Numeric values right-aligned, text left-aligned.
- **Hover Highlight:** Row hover states use a soft background highlight, not a border.
- **Dense, Not Crowded:** Use compact row height but avoid visual crowding.
- **Sticky Headers:** Table headers remain visible on scroll for long tables.
- **No Horizontal Scroll:** Tables must fit mobile screens; use responsive stacking or truncation.

## 24. MODALS & DIALOGS
- **Centered, Not Fullscreen:** Modals are centered with rounded corners and soft drop shadows.
- **Dismissal:** Always dismissible by clicking outside or via a clear close button.
- **No Nested Modals:** Never open a modal from within another modal.
- **Focus Trap:** Keyboard focus is trapped within the modal while open.
- **Mobile:** On mobile, modals slide up from the bottom and use the full width, but not full height unless necessary.

## 25. MOBILE PANEL & DOCK RULES
- **Bottom Sheet Pattern:** Transaction detail and note editing use a bottom sheet that slides up over content.
- **Dock Toggle:** When the panel auto-collapses, a pill-shaped toggle appears at the bottom center. Tapping it reopens the panel.
- **Strict Visibility:** Only one major panel (details, note edit, etc.) is visible at a time. Editing a note hides all but the header and docked note area.
- **Back Button:** Always visible on the right in mobile detail views for easy reach.
- **Tap-to-Close:** Tapping the area above the bottom sheet (the dark overlay) closes the dock/toggle panel.
- **Note Editing:**
  - Tapping the note preview opens a docked edit mode at the bottom.
  - Only the header and note edit area are visible in this mode.
  - Save/Cancel buttons are always visible and docked below the textarea.
  - Save persists to backend and closes the edit mode.
  - Cancel restores the previous note and closes the edit mode.

- **Separation of Concerns:** Management screens must separate distinct entities (e.g., rules vs. history) into clear sections.
- **No Mixed Controls:** Automation/receipt review/history are separate from rule controls.
- **Consistent Theming:** Use radial/dark backgrounds, soft gradients, and subtle shadows for depth.
- **Micro-Interactions:** Use smooth transitions for panel open/close, hover, and button states.
- **Touch Targets:** All interactive elements are at least 44x44px on mobile.
- **Accessibility:** All controls are keyboard accessible and have visible focus states.



## 27. TRANSACTIONS PAGE UI/UX RULES

### Typography & Font Sizes
- Use `Public Sans` for all headings, body, and labels.
- Font scale:
  - Base: 16px (1rem)
  - Table headers: 11px, bold, uppercase, tracking-widest
  - Table body: 14px–16px, bold for key values (merchant, amount)
  - Category/Status tags: 10px, bold, all-caps
- All font sizes use rem units for scalability.

### Responsive Breakpoints
- Mobile: 0–639px (single column, bottom nav, touch targets)
- Tablet: 640–1023px (side nav hidden, filters stack)
- Desktop: 1024–1439px (side nav visible, two-column grid)
- Large Desktop: 1440px+ (max content width 1280px)
- Use media queries or utility classes to adapt layout and font at each breakpoint.

### Click/Tap Options: Mobile vs Desktop
- All interactive elements (buttons, rows, icons) are at least 44x44px on mobile.
- On mobile:
  - Use bottom navigation bar for main actions.
  - Tap feedback: background highlight, no hover-only states.
  - Table rows and quick actions are fully tappable.
- On desktop:
  - Hover states: soft background highlight on row/button hover.
  - Tooltips and right-click menus allowed for advanced actions.
  - Keyboard navigation and focus states required for all controls.
- All click/tap targets must be accessible and provide visible feedback.

### Visual & Layout Details
- Table uses glassmorphism card: white/dark background, rounded-xl, subtle shadow.
- Category/status tags use colored backgrounds and bold text for clarity.
- Filters and quick actions are grouped and always visible at top.
- Pagination and stats are sticky at the bottom of the table card.
- Top categories and insights are shown in a right column (desktop) or below (mobile).

### Accessibility
- All controls are keyboard accessible and have visible focus states.
- Sufficient color contrast for text and icons.
- Semantic HTML for tables, buttons, and navigation.

---
