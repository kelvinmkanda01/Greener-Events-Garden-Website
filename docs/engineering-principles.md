# Engineering principles

These rules apply to backend and frontend changes.

1. **Keep the main path easy to follow.** A reader should be able to trace a request from route to validation, business operation and response without jumping through unrelated layers.
2. **Wrap things by meaning.** Keep database access, authentication/session handling and media storage behind small modules with clear responsibilities.
3. **Keep external systems behind a boundary.** PostgreSQL and Cloudflare R2 should be accessed through their own modules; do not spread provider-specific calls through route handlers.
4. **Make invalid states harder to represent.** Validate environment variables and request bodies at the boundary, use explicit types, and enforce durable constraints in PostgreSQL.
5. **Separate decisions from actions.** Validate and authorise first; perform database writes, session changes or uploads only after those checks pass.
6. **Make errors useful.** Return actionable messages for expected failures, log diagnostic details privately, and never expose credentials, hashes or internal exception details to visitors.
7. **Keep changes focused.** Avoid unrelated refactors and new dependencies when a small, clear change solves the problem.
8. **Make the next change easier.** Use meaningful names, ordered migrations, documented API contracts and tests for important behaviour.

## Review checklist

- Can another developer follow the normal request path quickly?
- Are external-service calls confined to their integration module?
- Are user-controlled inputs validated before use?
- Are authentication and authorisation checks applied before protected actions?
- Are errors safe for visitors but useful in server logs?
- Does the change preserve existing behaviour outside its intended scope?
- Can the change be tested without purchasing or provisioning production services?
