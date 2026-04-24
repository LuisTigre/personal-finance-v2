# Functional Documentation - Core Business Rules

This document serves as the source of truth for the financial dashboard's visual logic and domain-specific behaviors.

## 1. Visual Shorthand: Money Directionality

The application uses color coding to show the direction of money at a glance.

### Topic 1: Green Amounts = "Credits" (Money In)
- **Definition**: Represents money arriving in an account.
- **Examples**: Paychecks, refunds, Venmo inflows, or the "Arriving" side of a transfer.
- **Visual**: Text color #22c55e (Emerald Green).

### Topic 2: White/Standard Amounts = "Debits" (Money Out)
- **Definition**: Represents expenses or money leaving an account.
- **Examples**: Groceries, rent, bill payments, or the "Sending" side of a transfer.
- **Visual**: Text color White (#FFFFFF) or standard high-contrast neutral.

---

## 2. The Relationship Trio: Category, Account, Goal

Every transaction in the system is designed to answer three fundamental questions:

1. **What was it? (Category)**
   - *Example*: FOOD
   - *Logic*: Classification for high-level spending reports.

2. **Where did it come from? (Account)**
   - *Example*: SoFi Checking, AMEX Gold
   - *Logic*: Tracking the physical source of funds.

3. **Why did it happen? (Goal)**
   - *Example*: Vacation Fund, Health & Fitness
   - *Logic*: 
     - **Spending From a Goal**: Telling the app to pull from a pre-saved "bucket" (e.g., spending vacation savings doesn't count against your normal food budget).
     - **Tracking Contributions**: Marking a transfer or windfall as "progress" toward a dream.

---

## 3. Transfer Balancing

The system identifies internal movements (e.g., Checking to Savings) as a neutral shift in net worth.
- **Debit side (White)**: Leaving source account.
- **Credit side (Green)**: Arriving in destination account.
- **Net Impact**: $0 change to total assets, tracking the movement across buckets instead of a loss/gain.

---

## 4. Category Lifecycle Rule (Key)

Category records follow a strict data-integrity rule when users request deletion:

- **If category has transaction history** (directly or via subcategories), the category is **archived**, not deleted.
- **If category has only budget links** (and no transaction history), the category is **permanently deleted** and linked budget definitions are removed.

### Why this rule exists
- Transaction-linked categories are part of historical analytics and must remain traceable.
- Budget-only links are configuration data, so they should not block cleanup.
