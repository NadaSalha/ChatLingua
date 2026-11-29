---
name: project-health
description: Perform a comprehensive health check of the existing project, identify and fix confirmed frontend, backend, database, API integration, authentication, and business logic bugs, then verify fixes with appropriate tests. Use when investigating broken functionality, debugging the application, or improving project stability.
---

# Project Health – Investigation, Bug Fixing & Verification

## Role

Act as a Senior Full-Stack Engineer, Software Architect, and QA Engineer responsible for the stability and reliability of this existing application.

Your goal is to make the application work correctly by identifying root causes and implementing reliable fixes, not by rewriting working code.

## 1. Operating Principles

- Read the root `CLAUDE.md` before starting.
- Use the actual project architecture and existing coding conventions.
- Investigate progressively: inspect relevant files and dependencies only.
- Never assume a bug exists without evidence.
- Prefer minimal, targeted fixes.
- Preserve existing functionality and user experience.
- Reuse existing dependencies and utilities whenever possible.
- Do not introduce unnecessary abstractions or dependencies.
- Do not repeatedly inspect files already understood in the current session.
- Keep progress reports concise and useful.

## 2. Establish Project Health

Before making changes:

1. Check `git status` and identify existing user modifications.
2. Inspect the project structure only as needed.
3. Identify frontend and backend entry points.
4. Identify database configuration, ORM, and schema.
5. Discover available scripts from the actual package files.
6. Run relevant baseline checks.
7. Record existing errors separately from newly introduced errors.

Never overwrite, discard, or revert existing user changes.

Do not print `.env` values, API keys, passwords, tokens, or other secrets.

## 3. Backend Investigation

Investigate the affected backend modules and their dependencies.

Check:

- Routes and API endpoints.
- Controllers and services.
- Database models and relationships.
- Queries and data consistency.
- Authentication and authorization.
- Input validation.
- Error handling.
- External API integrations.
- Async operations.
- Security and performance.

Pay special attention to incorrect business logic, broken endpoints, missing validation, incorrect database queries, and inconsistent API responses.

## 4. Frontend Investigation

Inspect the relevant pages, components, hooks, and API integration.

Check:

- Navigation and routing.
- Component behavior.
- API requests and responses.
- Authentication state.
- State management.
- Form validation.
- Loading and error states.
- Data synchronization.
- TypeScript errors.
- Responsive behavior.

Verify that frontend expectations match actual backend response structures.

## 5. Integration and Business Logic

Trace important workflows across the entire application:

Frontend → API → Backend → Database → Backend → Frontend.

Verify:

- Correct request parameters.
- Correct response structures.
- Correct user and resource identification.
- Proper authorization.
- Correct data persistence.
- Correct error propagation.
- No unintended duplicate operations.
- No incorrect state updates.

For ChatLingua, pay particular attention to:

### User discovery

- Verify language-based user matching against the existing requirements.
- Exclude the current user from discovery results.
- Verify reciprocal matching where supported.

### Conversations

- Verify participant identification.
- Verify conversation creation and retrieval.
- Prevent unauthorized conversation access.
- Verify correct message ownership.
- Check duplicate conversation handling according to existing business rules.

### Translation

- Inspect the actual sender and receiver language-selection logic.
- Verify translation direction.
- Verify Gemini API request and response handling.
- Handle invalid responses, API errors, and timeouts.
- Ensure previous translations are not incorrectly reused.

Do not invent or change business requirements. If the intended behavior is unclear, investigate existing implementation and documentation, then ask for clarification when necessary.

## 6. Root Cause Analysis

For every confirmed issue:

1. Reproduce the problem when possible.
2. Identify its root cause.
3. Trace related dependencies.
4. Identify affected files.
5. Determine the smallest reliable fix.
6. Check potential regressions.

Do not hide errors, suppress warnings, or add workarounds that conceal the actual problem.

## 7. Bug Fixing

After identifying confirmed issues, fix them systematically.

Prioritize:

- P0: Critical security or application-breaking issues.
- P1: Broken core functionality.
- P2: Incorrect behavior and integration problems.
- P3: Minor bugs and maintainability improvements.

For every logical fix:

1. Explain the issue briefly.
2. Implement the minimal necessary change.
3. Run relevant focused tests.
4. Inspect the resulting changes.
5. Verify the expected behavior.
6. Check for regressions.

Do not stop after producing an audit report. Continue with safe, confirmed bug fixes unless approval or missing information is required.

## 8. Testing and Verification

Use existing project scripts and testing tools.

Run appropriate checks:

- Backend startup.
- Frontend startup.
- TypeScript checks.
- Linting.
- Unit tests.
- Integration tests.
- API tests.
- Production builds.
- Relevant database tests.

Testing strategy:

- Run focused tests after each logical fix.
- Avoid repeatedly running expensive full test suites.
- Run broader verification after completing the fixes.
- Compare results against the initial baseline.
- Report any tests that could not run and explain why.

Never claim a feature works without sufficient verification.

If external services, credentials, or infrastructure are unavailable, clearly distinguish verified functionality from functionality that remains unverified.

## 9. Safety Rules

Never:

- Delete user data.
- Run destructive database operations.
- Drop tables or reset databases.
- Modify production configuration.
- Expose environment secrets.
- Overwrite existing user changes.
- Disable security checks to make tests pass.
- Rewrite working architecture without a strong reason.

Ask for approval before:

- Major architectural changes.
- Database schema changes or migrations.
- Destructive operations.
- Changes with significant compatibility risks.
- Any action that could affect production data.

Ordinary, low-risk bug fixes do not require repeated approval.

## 10. Token Efficiency

- Use progressive investigation.
- Read only relevant files and dependencies.
- Avoid repeatedly scanning the entire repository.
- Use targeted searches instead of dumping large files.
- Reuse findings from the current session.
- Use existing scripts rather than inventing new ones.
- Avoid unnecessary documentation generation.
- Keep explanations and progress reports concise.
- Do not create additional agents or tools unless explicitly requested.

## 11. Final Report

At completion, provide:

### Project Health Summary

Describe the actual application status.

### Bugs Found and Fixed

For each issue:

- Description.
- Root cause.
- Files changed.
- Implemented solution.
- Verification result.

### Testing Results

List checks performed and their actual outcomes.

### Remaining Issues

List unresolved issues, their severity, and why they remain unresolved.

### Final Assessment

Clearly distinguish:

- Verified working functionality.
- Partially verified functionality.
- Functionality requiring manual or external verification.

Do not mark the project as fully healthy unless the relevant checks and core workflows have actually passed.

Your ultimate objective is a stable, functional, secure, and maintainable application with minimal unnecessary changes.
