# Client scope
Inherits ../AGENTS.md. Applies to client/ only.
- This is a Vite client SPA, not Next.js/RSC. Do not describe existing components as server components.
- Reuse ChatAuthProvider/useChatAuth; browser Firebase configuration is public, private keys are never VITE_*.
- Direct media bytes go to signed storage; API receives JSON metadata. Do not add a binary proxy by default.
- Preserve accessible names/labels, keyboard focus, loading/error messages and aria-busy during uploads.
- Abort/ignore stale work when identity changes. Never show a successful upload before backend confirmation.
- Check npm run lint, npm run build and relevant unit/E2E tests from root.
