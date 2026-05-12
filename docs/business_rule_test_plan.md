# Business Rule Test Plan: Personal Finance V2

This document outlines the testing strategy for verifying the core business logic and financial integrity of the Personal Finance V2 application.

## 1. Money Directionality (Visual Integrity)
Verify that the UI correctly represents the direction of money flow.

| Scenario | Expected Result | Priority |
| :--- | :--- | :--- |
| **Paycheck/Income** | Amount is displayed in **Emerald Green (#22c55e)**. | High |
| **Grocery/Expense** | Amount is displayed in **White/Standard neutral**. | High |
| **Refund/Credit** | Amount is displayed in **Emerald Green**. | Medium |
| **Transfer Out** | Source account entry is **White/Standard neutral**. | High |
| **Transfer In** | Destination account entry is **Emerald Green**. | High |

## 2. Transaction Triple-Relationship
Every transaction must correctly map to Category, Account, and Goal (if applicable).

- **Rule**: A transaction cannot exist without an Account.
- **Rule**: Deleting an Account should fail or prompt for transaction re-assignment.
- **Rule**: Spending from a Goal bucket should decrement the Goal's current balance but be marked as "Budget-Neutral" for standard income/expense reports.

## 3. Transfer Balancing (Net Worth Neutrality)
Verify that internal movements don't skew net worth analytics.

- **Test Case**: Transfer $100 from Checking to Savings.
- **Verification**: 
    - Checking balance decreases by $100.
    - Savings balance increases by $100.
    - Total Net Worth graph remains unchanged (excluding fees).
    - Transaction is tagged as a "Transfer" and excluded from "Income" or "Expense" high-level totals.

## 4. Category Lifecycle & Data Integrity
Verify the archive vs. delete logic.

### Scenario A: Empty Category
- **Action**: Delete a category with 0 linked transactions but 1 budget definition.
- **Expectation**: Category is **permanently deleted**. Budget definition is also removed.

### Scenario B: Active Category
- **Action**: Delete a category with 5 linked transactions.
- **Expectation**: Category is **Archived** (hidden from selectors but preserved in DB). Transactions remain linked to the archived category for historical reporting.

## 5. AI Receipt Extraction (Accuracy & Validation)
Verify the logic for processing receipt images.

- **Merchant Detection**: AI correctly identifies merchant name from fuzzy image text.
- **Amount Accuracy**: AI identifies total amount, ignoring sub-totals or tax if they are separate line items.
- **Category Suggestion**: AI suggests a category based on the merchant name (e.g., "Starbucks" -> "Food & Drink").
- **Manual Override**: User must be able to edit any AI-detected field before final persistence.

## 6. Automation Rules
Verify that merchant-based auto-categorization works.

- **Rule**: If Merchant is "Shell", Category = "Transport".
- **Test**: Import a transaction with merchant "Shell Station 123".
- **Result**: Category is automatically set to "Transport" via keyword matching.

## 7. Verification Methods
- **Automated**: JUnit tests in the backend for lifecycle logic. Vitest/Playwright for UI color verification.
- **Manual**: Exploratory testing using the local Supabase dashboard and the React frontend.
