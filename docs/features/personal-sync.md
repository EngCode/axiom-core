# Personal sync and mobile companion

## First version

A Personal workspace continues to open offline without an account. The owner
can explicitly connect a workspace to a private hosted workspace under one
account. The first version syncs task titles, project names, status, priority,
dates, and task descriptions. It supports mobile quick capture, a due-task
view, and status updates. A mobile capture starts in Inbox unless the owner
chooses a project.

The first mobile client is a responsive web view with local persistence and
an offline outbox. Use the existing task controls and theme tokens where they
fit the small screen. Validate offline behavior and launching from the home
screen before choosing a native companion.

## Workspace ownership and consent

Personal sync uses a private workspace type with a single owner. A device has
its own revocable session. The service checks the owner on every private
workspace request. Team membership and invitations grant no Personal access.
Team data keeps its own workspace and access rules.

The first connection previews the selected data to upload and names the
destination. Library records, media files, attachments, notes, documents,
preferences, and project background images stay on the device for this version.
The owner can pause sync or revoke a device without removing the local copy.
A device sign-out should explain what remains on that device.

## Sync contract

- Stable record IDs follow a task across devices. Each server mutation carries
  a unique operation ID and the base record revision. Replaying an operation
  returns the recorded result.
- Each push contains queued local edits. Each pull advances an opaque cursor
  through the server change log. Write the applied changes and cursor together
  in a local transaction.
- Archive or delete emits a tombstone. A stale offline edit of a deleted
  record surfaces a conflict. It can be copied into a new task by the owner.
- Concurrent edits to different fields can merge only when each field's base
  value still matches. Conflicts on the same field show both values and let
  the owner choose. Keep the local draft until it is resolved.
- Expired cursors require a fresh snapshot. Reconcile it with the pending
  outbox before replacing displayed state.

The server owns revision ordering. Clients display local changes optimistically
and show whether the workspace is synced, offline, or has a conflict.
Use HTTPS and keep device credentials in secure storage where supported.
Choose the server key management, hosting, and retention policy before a
pilot that contains private data.

## Implementation order

1. Define the private workspace and device session contract. Test access
   isolation, device revocation, cursor limits, and idempotent writes.
2. Add the desktop opt-in flow, local outbox, and conflict screen. Test
   existing Personal data, interrupted uploads, reconnect, and deletion.
3. Add the mobile capture and due-task screens. Test offline capture on
   Android and iOS browsers, then confirm desktop receives it once.
4. Run a two-device owner pilot. Cover simultaneous edits, changing status
   while offline, device revocation, backup restoration, and disconnect.

Review the first-sync data list and conflict behavior before implementing
the hosted workspace or mobile client.
