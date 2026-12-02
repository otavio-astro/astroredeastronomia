<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Community reads require authenticated server functions; public route components fetch only after sign-in, never through public loaders, to avoid exposing member data during SSR.
- Media is fetched with bearer authorization into revocable browser object URLs; never expose storage signed URLs or use shared caches for member images.
- Profile reads use explicit community columns; private location is returned only by the owner-scoped get_own_profile RPC.
- Editable column grants and media ownership triggers protect direct database writes, not only application forms.
- The vertical media feed reuses authenticated feed and interaction functions; only visible media plays to avoid simultaneous video playback.
- Video duration validation lives in a client-safe shared helper so upload limits have focused boundary tests.
