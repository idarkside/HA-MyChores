# Later: features removed in Phase 1

These features were taken out when MyChores moved to Home Assistant because
they relied on Selenium, VNC, a websocket server or one family's setup. Most of
them can come back through Home Assistant entities, scripts and history.
The original code is in MyChoresV2 for reference.

Each entry says what the feature did before, and how it could work with Home
Assistant.

## 1. PC unlock
Back in 0.3.0: MyChores types the child's Windows PIN over VNC itself, with no
Selenium or noVNC, and locks the PC again when their time is up. See
"Unlocking a child's PC" in [mychores/DOCS.md](mychores/DOCS.md).
Still to come: a warning a few minutes before the PC locks.

## 2. Vacuum a room
Back in 0.2.0: a room script, button or vacuum per child, with a busy check on
the household's vacuum. See "Vacuuming a child's room" in
[mychores/DOCS.md](mychores/DOCS.md).

## 3. Router automation (Selenium)
Not coming back. Selenium drove the old Synology router's web page, from
before the move to UniFi. The UniFi and Home Assistant Wi-Fi methods replace
it. A **"Test this child's Wi-Fi"** button in admin (switch off and on now,
show the result) would still be useful on its own.

## 4. Live automation log
- **Before:** Admin and the child's dashboard showed messages streamed from the websocket server as automations ran, with filters (errors, success, general, connection).
- **With HA:** Stream queue progress (queued, switching, verified, failed) to the browser. That could use polling or server-sent events, so no separate websocket server is needed.

## 5. Child's history
- **Before:** The child's dashboard had a "History and logs" section listing internet changes and PC unlocks, with a log viewer dialog showing each step.
- **With HA:** Add a "My Wi-Fi today" list from `internet_automation_logs` (already written by the queue), and optionally HA's history for the child's entities. A per-job detail view would replace the old Selenium step log.

## 6. Child's own queue
- **Before:** The child's dashboard listed their waiting and running jobs (Change Wi-Fi, Unlock PC).
- **With HA:** It comes back naturally if PC unlock and vacuum return as queue jobs. For now the "Changing…" label covers Wi-Fi.

## 7. Admin "To do" tab (old notes)
- Edit a chore. Today a chore can only be deleted and added again.
- A setting to make morning chores need a parent's check too. Today, morning chores only need ticking.
- Websocket double messages after reconnecting. This no longer applies, since the websocket server is gone.

## 8. Per-child colour palette
- **Before:** `Users.ui_color_palette`, and the `UserPreferences` colour fields (`/api/user/getcolour`, `setcolour`).
- **With HA:** Mostly covered by the theme and accent colour each person chooses in Appearance. It could return as a colour per child shown on admin avatars.
