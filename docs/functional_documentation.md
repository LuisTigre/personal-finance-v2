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
