# CP68 listening gateway candidate (adds the side-theatre question; CP67 notes below still apply)

CP67 sends `listen: "v2"` by default. Cached clients that omit the field and CP67 clients that select `"old"` use the existing 128-question planner. Both contracts use the gateway’s existing provider, origin checks, budgets, timeout and error handling.

Run `npm run sync:sheet` with the bundled Node 24 first on PATH. In the full checkout this copies CP67’s sheet compiler, dependencies and normalized catalogue. In a standalone build the prebuild hook verifies the bundled file hashes. Run `npm test` from the full checkout with the K3b recordings available. The parity tests extend those pre-sea fixtures in memory with zero probability for the newly available sea show.

The production build requires the lockfile dependencies. The existing public Sites project is identified by `.openai/hosting.json`. Its save-version interface requires the full SHA of the matching source at the project’s remote branch head. The gateway should be deployed and verified before switching the public page to CP67. Rollback v25 supports the old page. Publication status and exact rollback identifiers are recorded in the gateway release report.
