# Functional UI Documentation – Personal Finance App

This document captures all design preferences and UI conventions for tables, modals, and related components as discussed and implemented so far. It is a living reference for consistent, user-centered UI/UX decisions.

---

## Table Design Preferences

### 1. Visual Hierarchy & Readability
- **Row separation:** Use subtle dividers or background shading to distinguish rows.
- **Column alignment:** Amounts and numeric values right-aligned; text left-aligned.
- **Header style:** Sticky headers on scroll for long tables; bold, slightly larger font.
- **Hover/active state:** Row highlights on hover for desktop; tap feedback for mobile.
- **Empty state:** Show a friendly message or illustration when no data is present.

### 2. Color & Status
- **Income/credit:** Green text for positive amounts (e.g., #22c55e).
- **Expense/debit:** White or neutral text for negative amounts.
- **Row selection:** Use a soft highlight, not a harsh border.

### 3. Responsiveness
- **Mobile:** Collapse less important columns, prioritize amount, merchant, and date.
- **Desktop:** Show all columns, allow sorting by any column.

### 4. Actions
- **Inline actions:** Edit, delete, or view details via icon buttons at row end.
- **Bulk actions:** Checkbox selection for multi-row operations (desktop only).

---

## Modal Design Preferences

### 1. Presentation & Behavior
- **Centering:** Modals are always centered on screen, with a darkened backdrop.
- **Dismissal:** Can be closed by clicking outside, pressing Escape, or using a close button.
- **Animation:** Fade/scale in and out for smoothness.
- **Size:** Responsive; max width on desktop, full width on mobile.

### 2. Content & Controls
- **Header:** Clear title, optional subtitle.
- **Body:** Padded, scrollable if content overflows.
- **Footer:** Primary action (e.g., Save) right-aligned, secondary (e.g., Cancel) left or as a ghost button.
- **Error state:** Inline error messages, never as popups.

---

## Mobile-Specific Patterns

- **Bottom sheets:** For quick actions or editing, slide up from bottom, dismissible by swipe or tap outside.
- **Sticky headers:** Always visible transaction/category info at top when scrolling.
- **Back button:** Always reachable, right-aligned for thumb access.
- **Edit mode:** When editing (e.g., notes), only header and docked editor are visible; rest of UI is hidden.
- **Toggle pill:** Dock toggle appears after auto-collapse, closes when tapping outside the pill area.

---

## General Principles

- **Separation of concerns:** Management screens separate distinct entities (e.g., rules vs. history).
- **Strict visibility:** Only relevant controls are visible in each mode.
- **Feedback:** All actions provide immediate visual feedback (loading, success, error).
- **Accessibility:** Sufficient contrast, keyboard navigation, ARIA labels for all controls.

---

_Last updated: May 3, 2026_