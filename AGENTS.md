# Bonaire OS

Bonaire OS is the Next.js and TypeScript website and internal workspace for a small event production team. Keep the public Bonaire design and the mobile-first OS. Google Drive stores files and website JSON. Google Sheets holds operational and financial data. Use the existing Google/NextAuth login and email allowlist. Keep credentials out of Git and browser responses. Do not add databases such as Supabase or Firebase, or additional paid services.

## Internal UI

Use the shared responsive shell in `components/OsNavigation.tsx` for all authenticated OS routes. Keep the Bonaire palette (warm paper, ink and yellow). Tailwind CSS and locally owned shadcn-style Radix primitives live under `components/ui`; use Lucide for icons and lazy-loaded Recharts for meaningful charts. Keep forms compact and mobile layouts accessible. Public HTML templates do not use the OS shell.

## Workflow

- Use Node.js 22 or newer and install with `npm ci`. Run `npm run dev`, `npm run build`, and `npm run typecheck`.
- Branch from `staging`, open PRs against `staging`, and verify Vercel Preview using the Sandbox. Production is `main` and requires explicit approval.
- The public landing remains in `site/landing.html`. Keep the current layout, interactions and ES/EN toggle. The brochure and existing event pages stay on their original routes.
- Website v0.3 edits the Homepage under `/os/website`. Future Website work covers Agenda, Archive, Community, Sponsors, Brochures and Media Library. Management covers Events, Beverage Intelligence, Finance and Production.
- Integrate Agenda and Archive with event folders in a later PR. Treat `event.json` as private unless the specific event is explicitly approved for publication.

## Website Sandbox configuration

Use one private Website releases folder under the Sandbox. Use separate release folders and variables per deployment tier so a Vercel Preview cannot publish to production.

| Server variable | Purpose |
| --- | --- |
| `BONAIRE_FOLDER_ID` | Sandbox root for browsing original photos. |
| `BONAIRE_CMS_PUBLIC_FOLDER_ID` | Dedicated releases folder editable by authorized team accounts. Share this folder with the service account as Viewer. Keep the folder private in Drive. |
| `BONAIRE_CMS_READER_EMAIL` | Dedicated service account with Drive API enabled in its Google Cloud project. Give it access to the releases folder only. |
| `BONAIRE_CMS_READER_PRIVATE_KEY` | Private key supplied via server environment settings. Supports PEM with literal newlines or escaped newlines. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ALLOWED_EMAILS` | Existing Google OAuth and server-side allowlist. Register the exact preview callback URL in Google Cloud. |

The editor loads the latest publication. Edits stay in the browser until the user confirms publication. The app writes with the existing signed-in user's OAuth session. The landing reads the releases folder as the service account, with a read-only token and no user session. Publishing generates any missing WebP variants first, then appends a `homepage.published.json` revision using the existing schema. The newest publication wins. Drive offers no transaction spanning independent files. A failed publish leaves the current publication in place and may leave derivatives for a retry. Older draft files are retained in Drive if they exist. The editor does not load them.

Sharp auto-orients sources and writes 1920, 1200 and 480 px WebPs without source metadata. Original files stay untouched. Media routes resolve only generated variants. The public route also requires a reference in the current published JSON. Published HTML uses the existing bundled copy before the first release or when Drive is unavailable. Publication invalidates the manifest cache. Public browser image caches expire within 60 seconds.

Before merging, sign in with a Sandbox editor, open the Website module, pick a photo from a subfolder, edit ES and EN, and confirm that the current landing stays the same until publishing. Publish and confirm both locales and the responsive variants on the preview deployment. Verify that anonymous requests cannot browse or preview originals.


## Event brochures

The current release prioritizes the individual event brochure. Creating an event creates its Drive folder. Keep automatic spreadsheet creation paused. Existing operational files remain accessible under Documentos operativos.

The editor at `/os/events/[id]/brochure` stores presentation data as versioned `brochure.evento.json` files inside the event folder. It requires NextAuth and the user's existing Drive access. The saved event brochure and standalone presentation render the same `site/landing.html` template as the home page, substituting their own event fields. They inherit the published home page content for all other fields. The editor is a form. Export prints the saved version through the browser. The general public brochure stays at `/brochure`.


Presentaciones at `/os/presentations` is a standalone workspace. It uses a dedicated `Presentaciones` folder created under the existing `BONAIRE_FOLDER_ID` when the first presentation is created. Presentation files and event spreadsheets remain independent. The event brochure route continues to open brochures saved with an event.

Standalone presentation links use the title at the site root. The API checks for title slug collisions on create and rename, including historic entries whose slug is derived from the Drive filename. Keep standalone document routes authenticated. A rename changes the friendly link. ID-based editor and document endpoints remain supported.

Catalog image uploads are optimized as WebP and stored in the private Imágenes de Sponsors y Partners folder under the Sandbox. The public presentation control explicitly publishes a snapshot at /share/[key]. It uses the existing CMS publication folder and read-only service account, with the same Preview and Production isolation. Vercel serves only image copies referenced by an active snapshot. Images may stay in the CDN for up to 30 seconds after revocation. External image URLs remain usable in private presentations and must be replaced with uploads before inclusion in public links.
