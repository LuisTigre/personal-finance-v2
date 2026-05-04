---
trigger: always_on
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

## 26. GENERAL UI PRINCIPLES
- **Separation of Concerns:** Management screens must separate distinct entities (e.g., rules vs. history) into clear sections.
- **No Mixed Controls:** Automation/receipt review/history are separate from rule controls.
- **Consistent Theming:** Use radial/dark backgrounds, soft gradients, and subtle shadows for depth.
- **Micro-Interactions:** Use smooth transitions for panel open/close, hover, and button states.
- **Touch Targets:** All interactive elements are at least 44x44px on mobile.
- **Accessibility:** All controls are keyboard accessible and have visible focus states.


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


---