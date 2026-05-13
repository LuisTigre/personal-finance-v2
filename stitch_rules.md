# AI Agent Rules: When to Use Stitch Abilities

These rules dictate when the AI coding assistant should automatically trigger the installed Stitch capabilities during this project.

## 1. Generating New UI Screens
**Trigger Condition:** The user asks to "build a new page", "mockup a view", or "design a UI" from scratch.
**Skill to Use:** `stitch-design` or `enhance-prompt`
**Action:** Before writing raw HTML/React, use the Stitch design skills to generate high-fidelity UI screens and establish the visual tokens. 

## 2. Converting Designs to Code
**Trigger Condition:** The user asks to "make this functional", "export to React", or "turn this mockup into actual code".
**Skill to Use:** `react-components` (or `shadcn-ui`)
**Action:** Instead of manually writing component code from an image, run the component extraction skills to securely pull down the design markup and translate it into production-ready React components.

## 3. Creating Multi-Page Workflows
**Trigger Condition:** The user requests a large structural change like "build out the entire checkout flow" or "scaffold the web app".
**Skill to Use:** `stitch-loop` 
**Action:** Let the loop agent handle iterative generation of the necessary pages, passing the context back and forth automatically until the flow is complete.

## 4. Understanding & Syncing Design Aesthetics
**Trigger Condition:** The user asks to "apply my theme to this new chart" or the agent detects inconsistencies in styling.
**Skill to Use:** `design-md` and `taste-design`
**Action:** Read the generated `DESIGN.md` summary (or generate one) to understand the strict typography, exact color hexes, and padding scale rather than guessing generic Tailwind classes.

## 5. Micro-Adjustments & Precision Polishing
**Trigger Condition:** The user provides exact HTML snippets, requests a specific Tailwind class change (e.g., `text-slate-500`), or points out a minor color/hex discrepancy against a benchmark.
**Action:** Do NOT run expensive Stitch agent generations for tiny, precise, pixel-or-color-level fixes. The agent MUST use local tools like `multi_replace_file_content` or `replace_file_content` to surgically inject the correct classes or inline styles directly into the codebase. 
## 6. Stability & Commitment
**Trigger Condition:** Any logic or schema modification is performed.
**Action:** The agent MUST run the full End-to-End (E2E) API test suite. A commit should ONLY be performed after verifying that all tests pass. This is a mandatory safety guard for every modification.

## General Enforcement
Whenever a task overlaps with purely visual/frontend scaffolding, the agent MUST prefer leveraging the `google-labs-code/stitch-skills` toolchain over writing unguided, generic, boilerplate HTML/CSS. If benchmark photos are placed in `layout_benchmarks/`, the agent should use them as visual context for `stitch-design`. For pixel-perfect refinement, the agent will shift to direct DOM manipulation as outlined in Rule 5.
