<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- Wheel wedges, the separate eligible-prize list and prize descriptions live only in the config block at src/lib/wheel.ts; why: display and secure winning logic share names without deriving odds from visual wedges.
- Apps Script reserveSpin chooses the prize; spins.functions.ts signs that prize, its provider token and a matching wedge, then savePrize verifies the envelope, calls Apps Script savePrize and mirrors confirmed entries into Cloud for the existing staff dashboard; why: clients cannot forge prizes or duplicate saves, and Admin keeps working.
- Admin reads and exports use requireSupabaseAuth plus the staff role, and exports also verify ADMIN_EXPORT_PASSWORD on every page; why: route guards alone do not protect private records.

- Private spin_claims enforce unique phones and hashed browser-cookie identities before Apps Script reservation; restore and save verify cookie ownership, and a database lease serializes saves; why: refreshing, concurrent requests and another browser cannot bypass first-spin records.
