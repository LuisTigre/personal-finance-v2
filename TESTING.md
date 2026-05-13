# Quality Assurance Strategy: Personal Finance Pro

### 1. Test Pyramid Overview

We will follow a structured approach to ensure the application is robust, scalable, and "anti-hallucination" proof when using AI agents.

| Test Level | Tooling | Focus Area |
| --- | --- | --- |
| **Unit Testing** | **JUnit 5 / Mockito** | Logic-heavy functions (Currency converters, Interest calculations, Workspace validation). |
| **E2E API Testing** | **Rest Assured** | Business flows (Auth, Workspace switching, Transaction CRUD, Dashboard aggregation). |
| **Performance/Load** | **Gatling (Scala)** | High-density data scenarios (3+ years of transactions), Dashboard rendering under pressure. |

---

### 2. Testing Domains

#### A. Unit Tests (The "Bricks")

* **Goal:** Validate isolated logic without starting the full Spring context.
* **Key Scenarios:**
* **Currency Conversion:** Ensuring $100.00$ converts correctly to other currencies based on provided rates.
* **Workspace Constraints:** Verifying that the system blocks the creation of the $11^{th}$ workspace.
* **Date Math:** Ensuring "Current Period vs. 3 Years Ago" calculates the correct date ranges.

#### B. End-to-End API Tests (The "Flow")

* **Goal:** Simulate real user behavior across multiple endpoints using **Rest Assured**.
* **Key Scenarios:**
* **Auth Hook:** Automated login to handle JWT tokens without manual intervention.
* **Workspace Isolation:** 
    * User A creates a transaction in "Workspace 1".
    * Verify User B (not invited) cannot see it.
    * Invite User B and verify they now have access.
* **Dashboard Integrity:** Posting multiple transactions and verifying the `/dashboard/summary` endpoint returns the correct mathematical sum.

#### C. Load & Data Exhaustion Tests (The "Stress")

* **Goal:** Use **Gatling** to simulate a "heavy user" profile with realistic data.
* **Key Scenarios:**
* **Data Injection:** Batch insert $1,000+$ transactions across multiple categories (Food, Transport, Rent) using CSV/Synthetic data.
* **Historical Comparison:** Triggering the "3-year comparison" report and measuring response time (Latency should stay below **200ms**).
* **Concurrent Access:** Simulating 50 users accessing the same shared workspace simultaneously.

---

### 3. Implementation Workflow for AI Agents

To ensure the AI doesn't "break things" during refactoring, the workflow for any new feature is:

1. **Contract First:** Define the **Rest Assured** test for the expected API response.
2. **Logic Guard:** Write **JUnit** tests for the specific service methods.
3. **Agent Execution:** Let the AI agent write/refactor the code.
4. **Verification:** Run the test suite. If the tests pass, the code is "safe."
5. **Mandatory Commitment:** Every modification MUST be committed ONLY after passing all End-to-End (E2E) API tests. This ensures the codebase remains stable and functional at all times.

---

### 4. Future Considerations (Phase 2)

* **Security Testing:** Automated scanning for SQL injection and JWT bypass.
* **Usability Testing:** Frontend component testing (Angular/React).
* **Compatibility:** Cross-browser validation for the Dashboard charts.
