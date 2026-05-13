---
trigger: "always_on"
glob: "**/*.{java,ts,tsx,js,jsx,sql,properties,yml,yaml}"
description: "Strict enforcement of testing protocols for AI modifications to ensure zero regressions."
---

# 🛡️ AI STABILITY & REGRESSION CONTROL

Every modification performed by an AI agent MUST adhere to these strict constraints to ensure the "Personal Finance Pro" application remains stable and functional.

## 1. MANDATORY TEST PROTOCOLS
- **Comprehensive Verification:** After ANY modification (logic, schema, or configuration), the agent MUST run the full test suite for the relevant component:
    - **Backend:** `mvn test` (must pass all unit, integration, and security tests).
    - **Frontend:** `npm test` (if available) or manual verification of the build stability.
    - **Cross-Component:** If a change impacts both frontend and backend, both suites must be verified.

## 2. THE "TEST-PASS-COMMIT" LOOP
- **No Failing Commits:** Under no circumstances shall an agent commit code that does not pass the full local test suite.
- **Clean State Verification:** Tests must be run in an environment that mimics production as closely as possible (using the `test` profile).
- **Conflict Resolution:** If a test fails after a modification, the agent MUST prioritize fixing the test or reverting the change over adding new features.

## 3. AUDIT & TRACEABILITY CONSTRAINTS
- **Ownership Verification:** When modifying `Account`, `Transaction`, or `Category` logic, the agent MUST verify that `createdBy` and `updatedBy` fields are still being correctly populated.
- **Metadata Integrity:** Ensure API responses still include `authorName` and `updatedByName` as defined in the `Workspace Management System` documentation.

## 4. MULTI-TENANT ISOLATION SAFETY
- **Data Leakage Check:** Any change to repository queries (`@Query` or method names) must be verified to ensure they still include `environment_id` or proper workspace scoping.
- **Card Uniqueness:** Any change to the account creation flow must be tested specifically for the "card collision" 409 Conflict case.

## 5. PERFORMANCE & LOG MONITORING
- **No Silent Errors:** After running tests, the agent MUST check the terminal output for "ERROR" or "WARN" logs that might indicate underlying issues (e.g., N+1 queries, connection leaks).
- **Latency Guard:** If a modification involves complex joins or new database constraints, the agent should perform a quick manual latency check or run Gatling if configured.

## 6. ROLLBACK POLICY
- If a modification breaks the E2E suite and a fix isn't achieved within **two attempts**, the agent MUST revert to the last stable state and re-analyze the implementation plan.

---
> [!IMPORTANT]
> Failure to follow these constraints is considered a violation of the workspace's business rules. Stability is preferred over speed.
