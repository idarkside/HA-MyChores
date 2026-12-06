# Later: features removed in Phase 1

These features were taken out when MyChores moved to Home Assistant because
they relied on Selenium, VNC, a websocket server or one family's setup. Most of
them can come back through Home Assistant entities, scripts and history.
The original code is in MyChoresV2 for reference.

Each entry says what the feature did before, and how it could work with Home
Assistant.

## 1. PC unlock
- **Before:** Children had an "Unlock PC" button, which appeared when their chores were done and they were inside their schedule (or had extra time). Parents had "Unlock PC now" on each child's card. Each request became a `pc_unlock` queue job that drove VNC through Selenium, and it was logged in `vnc_automation_logs`. Each child had their own VNC URL and passwords, encrypted with `CRYPTO_KEY`.
- **With HA:** Pick a `script`, `button` or `switch` entity per child (for example Wake-on-LAN, or a HASS.Agent unlock/lock command), and call it through the same queue as Wi-Fi changes. The eligibility rule can be reused from `evaluateInternetStatus`. The PC can then be locked again when access ends. No passwords would be stored in MyChores.

## 2. Vacuum a room
- **Before:** A "Start vacuum" button on the child's dashboard ran that child's room script. It replied "busy" when the vacuum wasn't docked (`/api/vacuum/vacuum`). The room names were hard-coded for one family.
- **With HA:** Parents pick a `script` (or a `vacuum` entity plus room) for each child from a searchable entity list, the same picker as Wi-Fi. The vacuum entity's state shows whether it's busy. Possibly allowed only once chores are done.

## 3. Router automation (Selenium)
- **Before:** Selenium drove the router's web page to switch internet access. The Automation tools tab had the Selenium Grid host, a command list and an "Execute command" tester.
- **With HA:** The Home Assistant Wi-Fi method in Phase 2 replaces this for any router HA supports. What could still return is a **"Test this child's Wi-Fi"** tool in admin: switch off and on now, and show the result.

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
