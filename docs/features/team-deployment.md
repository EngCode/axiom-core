# Self-hosted Team deployment

The company deployment serves Team from one HTTPS address. The browser uses
that address directly. Desktop users select Team and enter the same server URL.
Personal retains its local workspace and offline operation.

## Install and invite users

1. Build the pinned checkout with Node 24, then run `pnpm install --frozen-lockfile` and `pnpm build`.
2. Set AXIOM_TEAM_PUBLIC_ORIGIN to the exact public HTTPS origin. Set
   AXIOM_TEAM_DATA_DIR to a dedicated directory owned by the service account.
   AXIOM_TEAM_PORT defaults to 47616. Example configuration and a Linux
   service template are in [team/deploy](../../team/deploy/).
3. Start team/server.mjs with that environment. It listens on 127.0.0.1. Run an
   HTTPS reverse proxy on the same host that preserves Host and sets
   X-Forwarded-Proto to https. The sample Caddyfile assumes DNS and a certificate
   trusted by clients. [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
4. In a terminal with the same environment and data directory, run
   node team/admin.mjs bootstrap "Workspace name" admin@example.com.
   Open the generated invitation on the HTTPS address to set the first admin
   password. Share invitation links privately. They are single-use and expire
   after seven days.
5. The admin can invite members and viewers, revoke pending invitations, change
   member roles, and remove access from **Members**. A removed member's existing
   sessions lose access to that workspace.

The localhost pilot uses its separate default directory and generated test
accounts. A company deployment starts with a new data directory and uses the
invitation flow. For a LAN-only hostname, deploy a certificate trusted by
every browser and desktop client.

## Access and company sign-in

Members can read all projects in their workspace. Members and admins can edit,
while viewers read. Use separate workspaces for groups that need different
visibility. Company sign-in can be introduced after validating the company
identity provider, group-to-role mapping, and access revocation flow.
The initial rollout uses invitations and local Team accounts.

## Backup, recovery, and upgrades

Run node team/admin.mjs backup /path/to/backup.db with the service
environment. The snapshot includes projects, accounts, writing, and shared
attachments. Store it in company-controlled backup storage with restricted access.

Restore with node team/admin.mjs restore /path/to/backup.db /path/to/new-data-dir.
The destination must have no Team database. The restore preserves workspace data
and memberships and clears sessions and outstanding invites. Start an isolated
service on the restored directory and verify sign-in, a project, and a shared
file before switching the production data directory.

Take a backup before upgrades. Deploy the built frontend and Team server from
the same revision. If rollback requires an older schema, restore the matching
pre-upgrade snapshot into a fresh directory.
