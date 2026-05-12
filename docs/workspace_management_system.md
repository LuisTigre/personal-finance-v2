# Technical Documentation: Workspace Management System (v3 - Consolidated)

## 1. User Onboarding & Base Infrastructure

This ensures every user starts with a functional environment and a clear visual identity.

* **Automatic Workspace Creation:** Upon successful user registration (`POST /register`), the system must automatically generate a `Personal Workspace`.
* **Visual Identity (Color Assignment):** The system must assign one of **10 pre-defined colors** to every new workspace created. This color must be persisted in the database.
* **Personal Workspace Constraints:**
    * **Name Immutability:** The name "Personal Workspace" cannot be changed.
    * **Deletion Protection:** The `DELETE` endpoint must return an error (e.g., `403 Forbidden`) if the target is the Personal Workspace. It can only be removed if the user's account is deleted.

## 2. Workspace Status & Auditability (Traceability)

Even if a workspace starts as private, it must be ready for collaboration through a "Shared" status.

* **Mandatory Ownership Tracking:** Every entity created (Transactions, Cards, Accounts) must include `created_by` and `updated_by` fields linked to the User ID.
* **API Transparency:** When fetching data (e.g., `GET /transactions`), the response must include metadata about who created the record (e.g., `author_name: "Luís"`).
* **Update History:** If "User B" edits a transaction originally created by "User A" in a shared workspace, the `updated_by` field must be updated to "User B" to maintain a clear audit trail.

## 3. Access Control (RBAC)

When a workspace has a "Shared" status, the system must enforce Role-Based Access Control:

* **Reader Role:** Restricted to viewing data only. Any attempt to `POST`, `PUT`, `PATCH`, or `DELETE` must return `403 Forbidden`.
* **Writer Role:** Permitted to add and edit transactions or cards.
* **Data Isolation:** Ensure that identical category names (e.g., "Food") can exist in different workspaces without conflict, but data from "Workspace A" must never be visible in "Workspace B."

## 4. Business Rules: Cards & "Source of Truth"

To prevent data fragmentation and synchronization errors, card ownership is strictly validated.

* **Identification:** Entering the **last 4 digits** of the card is a **mandatory** field.
* **Uniqueness Constraint:** The system must prevent the same card (identified by those 4 digits) from being registered in two different workspaces at the same time.
* **Conflict Scenario:** If a user tries to add a card to a "Shared Workspace" that is already registered in their "Personal Workspace," the API must return an error: *"Unfortunately, this card is already in use in another workspace."*

## 5. Data Cleanup (Cascading Deletions)

* **Shared Workspace Deletion:** When a shared workspace is deleted, the system must perform a "hard delete" on all associated transactions and accounts.
* **User Preservation:** Guest user objects must **not** be deleted from the system; only their link/membership to that specific workspace is removed.

---

### Integration Test Checklist:

1. **Onboarding Trigger:** Create a user and verify if the `Personal Workspace` was created in the DB.
2. **Permission Lockdown:** Attempt to post a transaction using a "Reader" token and verify the `403` error.
3. **Audit Trail:** Create a record with User A, edit it with User B, and verify both IDs/names in the API response.
4. **Card Collision:** Attempt to add the same 4-digit card ID to two different workspaces and verify the validation error.
