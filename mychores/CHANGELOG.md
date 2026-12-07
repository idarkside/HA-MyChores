# Changelog

## 0.6.0

- Logging in is limited: 5 wrong passwords for a username in 15 minutes locks
  it for up to 15 minutes, and 20 from one address locks that address. The
  login page says how long to wait.
- New parent passwords need at least 8 characters (children's still need 4).
- Each child's room can name the vacuum its script uses, for homes with more
  than one. The busy check uses it instead of the one in Settings.
- Next.js 16 and React 19, on Node 26 (Alpine 3.24 base image). Fixes the
  security advisories in the older Next.js and its image and CSS packages.
- node-cron 4, web-push 4 and better-sqlite3 13. Unused UI components removed.

## 0.5.0

- Setup asks whether to switch Wi-Fi with Home Assistant or not at all, for
  households that only want to track chores. Without Wi-Fi switching, children
  don't see a Wi-Fi status and the Wi-Fi notifications aren't offered.
- Setup has a new Robot vacuum step: pick the script that cleans each child's
  room and the vacuum those scripts use, or choose no vacuum.
- A child's room is now a script or button. Vacuum entities are no longer
  offered there, since they clean the whole floor. One already chosen keeps
  working.
- Docs: how to add MyChores to the sidebar with a webpage dashboard.

## 0.4.0

- MyChores no longer needs the MariaDB add-on. Its database is now a file in
  its own add-on data, so a backup of the MyChores add-on includes everything.

## 0.3.1

- The web UI now uses port 28095 by default instead of 8095, which Music
  Assistant already uses. If you set your own port under Network, it's kept.
  Update any reverse proxy or bookmark that pointed at 8095.

## 0.3.0

- Children can unlock their Windows PC from their dashboard, under the same
  rules as Wi-Fi. MyChores types their PIN on the lock screen through a VNC
  server running as a service on the PC, with no Selenium or noVNC.
- Locks the PC again with Windows+L (or Ctrl+Alt+Del, then Lock) when their
  time is up. Parents can unlock and lock it any time.
- The PIN and VNC password are stored encrypted. A **Test** button checks the
  VNC login without typing anything.
- Optional locked sensor, such as HASS.Agent's, so the PIN is never typed into
  an unlocked PC.
- Fires `mychores_pc_unlocked` and `mychores_pc_locked` in Home Assistant.

## 0.2.0

- Children can start the robot vacuum for their room from their dashboard.
  Parents pick a script, button or vacuum per child in Family, and the
  household's vacuum in Settings so a busy vacuum isn't sent out again.
- Optional: only allow the vacuum once the chores due so far are done.
- Fires `mychores_vacuum_started` in Home Assistant.

## 0.1.0

- First release as a Home Assistant add-on.
- Wi-Fi is switched through Home Assistant entities (switch, input_boolean,
  light, fan, group and more); each child can have one or more.
- Uses the MariaDB add-on automatically; creates its database on first start.
- Secrets (sessions, Web Push keys) are generated on first start into /data.
- Timezone follows Home Assistant.
- Optional direct UniFi control kept as a secondary method.
- First-run setup: household name, first parent, children and their Wi-Fi switches.
- Publishes `sensor.mychores_<child>_progress` and
  `binary_sensor.mychores_<child>_wifi_earned`, and fires
  `mychores_chore_ticked` / `_unticked` / `_confirmed` / `_sent_back` events.
