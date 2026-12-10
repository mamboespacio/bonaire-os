# Bonaire OS

Bonaire OS is the Next.js and TypeScript website and internal workspace for a small event production team. Keep the public Bonaire design and the mobile-first OS. Google Drive stores files and website JSON. Google Sheets holds operational and financial data. Use the existing Google/NextAuth login and email allowlist. Keep credentials out of Git and browser responses. Do not add databases such as Supabase or Firebase, or additional paid services.

## Workflow

- Use Node.js 22 or newer and install with `npm ci`. Run `npm run dev`, `npm run build`, and `npm run typecheck`.
- Branch from `staging`, open PRs against `staging`, and verify Vercel Preview using the Sandbox. Production is `main` and requires explicit approval.
- The public landing remains in `site/landing.html`. Keep the current layout, interactions and ES/EN toggle. The brochure and existing event pages stay on their original routes.
- Website v0.3 edits the Homepage under `/os/website`. Future Website work covers Agenda, Archive, Community, Sponsors, Brochures and Media Library. Management covers Events, Beverage Intelligence, Finance and Production.
- Integrate Agenda and Archive with event folders in a later PR. Treat `event.json` as private unless the specific event is explicitly approved for publication.

## Website Sandbox configuration

Use separate private sibling folders for drafts and releases under the Sandbox. Use separate folders and variables per deployment tier so a Vercel Preview cannot publish to production.

| Server variable | Purpose |
| --- | --- |
| `BONAIRE_FOLDER_ID` | Sandbox root for browsing original photos. |
| `BONAIRE_CMS_DRAFT_FOLDER_ID` | Dedicated folder editable by authorized team accounts. |
| `BONAIRE_CMS_PUBLIC_FOLDER_ID` | Dedicated releases folder editable by authorized team accounts. Share this folder with the service account as Viewer. Keep the folder private in Drive. |
| `BONAIRE_CMS_READER_EMAIL` | Dedicated service account with Drive API enabled in its Google Cloud project. Give it access to the releases folder only. |
| `BONAIRE_CMS_READER_PRIVATE_KEY` | Private key supplied via server environment settings. Supports PEM with literal newlines or escaped newlines. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ALLOWED_EMAILS` | Existing Google OAuth and server-side allowlist. Register the exact preview callback URL in Google Cloud. |

The app writes with the existing signed-in user's OAuth session. The landing reads the releases folder as the service account, with a read-only token and no user session. Names in Drive can repeat. The editor saves each revision as a new `homepage.draft.json` and publishes the exact saved revision as a new `homepage.published.json`. The newest publication wins. Preserve this behavior if editing storage code. Drive offers no transaction that spans independent files. Publishing copies all WebP variants before writing the release JSON. Draft and release folders retain previous revisions and any derivatives left by interrupted operations.

Sharp auto-orients sources and writes 1920, 1200 and 480 px WebPs without source metadata. Original files stay untouched. Media routes resolve only generated variants. The public route also requires a reference in the current published JSON. Published HTML uses the existing bundled copy before the first release or when Drive is unavailable. Publication invalidates the manifest cache. Public browser image caches expire within 60 seconds.

Before merging, sign in with a Sandbox editor, open the Website module, pick a photo from a subfolder, edit ES and EN, save, and open the private preview. Check that anonymous requests cannot read drafts or their WebPs. Publish and confirm that both locales and the responsive variants are visible from an anonymous session on the preview deployment.
