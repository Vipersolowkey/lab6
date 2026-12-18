# Custom MCP scope
Inherits ../AGENTS.md. Applies to mcp/ only.
- Keep TypeScript strict and official SDK APIs; pin verified SDK packages in the lockfile.
- stdout is JSON-RPC only for stdio; diagnostics go to stderr. Host launches node directly, not npm banners.
- Validate relative paths/realpath, links, size, UTF-8 and known secret paths; do not add shell/eval tools.
- Approvals stay outside workspace. No MCP approval tool, approved=true bypass, or exposed approval capability.
- Apply exact reviewed proposal once; expiry, digest, source conflict and path checks must remain enforced.
- 2026 HTTP is per-request; do not invent protocol sessions. Keep loopback Host/Origin/token validation.
- Run npm run typecheck, npm run lint and npm run mcp:test from root.
