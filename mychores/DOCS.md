# MyChores

Kids tick off their chores in MyChores and earn their Wi-Fi. MyChores switches
it through any Home Assistant entity that turns on and off: a switch for a
guest network, an input_boolean your automations watch, a smart plug or a group.

Parents set the chores and each child's Wi-Fi hours, and check chores from their
phone. Children see today's list on theirs. When a child has done the chores for
the current part of the day (morning, afternoon or evening) inside their allowed
hours, MyChores turns their entities on within a few seconds, and off again
otherwise.

## Installing

1. **Add this repository.** In Home Assistant go to **Settings > Add-ons > Add-on
   store**, open **⋮ > Repositories** and add
   `https://github.com/idarkside/HA-MyChores`.
2. **Install MyChores** from the list, then press **Start**. Turn on
   **Watchdog** so it's restarted if it ever stops.
3. **Open the web UI** (**Open web UI**, or `http://<home-assistant>:28095`).

If it won't start because the port is already in use, another add-on has
it. Pick another port under **Configuration > Network**, then start it again.

## First start

The first time you open MyChores it shows a short setup:

1. **Your household:** a name for your household, and your own parent account.
2. **Children:** a username and password for each child, which they use to log
   in on their own phone or tablet. Children's passwords need 4 characters;
   parents' need 8.
3. **Wi-Fi:** switch Wi-Fi with Home Assistant, or **No Wi-Fi, just track
   chores**. With Home Assistant, pick the entities that give each child Wi-Fi.
   Search by name; each entity shows whether it's on or off right now.
4. **Robot vacuum:** let children send the vacuum to their room, or **No
   vacuum**. Pick the script that cleans each child's room, and optionally the
   vacuum those scripts use (see [Vacuuming a child's room](#vacuuming-a-childs-room)).

The Wi-Fi and vacuum steps are optional: to only track chores, choose no Wi-Fi
and no vacuum. Without Wi-Fi switching, children don't see a Wi-Fi status on
their dashboard.

You can change everything later. Turn Wi-Fi switching on or off under
**Settings**. Add more parents, children, switches, room scripts and PCs under
**Family**, add chores under **Chores**, and set each child's Wi-Fi hours under
**Schedules**. New children start with hours for every day that you'll
probably want to adjust.

Setup is only offered until the first parent account exists. Do it straight
after installing, before you put MyChores on the internet.

### What to switch

Anything Home Assistant can turn on and off with a state of `on` or `off`
works: `switch`, `input_boolean`, `light`, `fan`, `group`, `automation`,
`remote`, `siren` and `humidifier`. Common setups:

- **A Wi-Fi network per child** (a UniFi, Omada, Fritz!Box or similar
  integration exposes a switch per network).
- **Blocking a device**: many router integrations have a switch per client
  that allows or blocks it. Pick every device the child uses; MyChores switches
  them together.
- **An `input_boolean`** (Settings > Devices & services > Helpers) that your own
  automation watches, if switching needs more than one step.

If a child has several entities and only some are on, MyChores treats that as
wrong and switches them all. If someone turns an entity on or off by hand,
MyChores puts it back within a minute. To give a child Wi-Fi outside the rules,
use **Extra time** or **Override** in MyChores rather than the entity.

## HTTPS (needed for phones)

MyChores is served on a plain port (28095) and doesn't use Home Assistant's
ingress. Phones need **HTTPS** to install it to the home screen and to receive
notifications. Use a reverse proxy with a certificate:

- **NGINX Proxy Manager add-on**: add a proxy host for your chosen name (for
  example `chores.example.com`) pointing at `http://<home-assistant>:28095`,
  then request a Let's Encrypt certificate on its SSL tab.
- **Cloudflared add-on** (Cloudflare Tunnel): add a public hostname that points
  to `http://homeassistant:28095`. You don't need to open any port on your
  router.
- **Caddy, Traefik or your router's proxy** work the same way.

Whichever you use:

- Set the add-on's **External URL** option to the HTTPS address, so links in
  notifications open the right place.
- The proxy must send `X-Forwarded-Proto: https`; all of the above do. MyChores
  then marks its sign-in cookie as secure.
- Don't forward port 28095 on your router. Only expose MyChores through the
  HTTPS proxy.

## Adding MyChores to the sidebar

MyChores runs on its own port rather than through Home Assistant's ingress,
so its add-on page has no **Show in sidebar** switch. To get a sidebar entry
anyway, add it as a webpage dashboard:

1. Go to **Settings > Dashboards > Add dashboard** and choose **Webpage**.
2. Enter MyChores' address and a title, then turn on **Show in sidebar**.

If you open Home Assistant over HTTPS, use MyChores' HTTPS address too, or the
browser blocks the page. Logging in inside the sidebar works when both are on
the same domain (for example `ha.example.com` and `chores.example.com`).
Otherwise open MyChores in its own browser tab instead.

## Phones and notifications

MyChores is a web app that installs to the home screen. Notifications tell
children when chores open and when their Wi-Fi comes on, and tell parents when
there's something to check or when switching keeps failing.

**iPhone and iPad** (iOS 16.4 or later):

1. Open your HTTPS address in **Safari** and log in.
2. Tap **Share**, then **Add to Home Screen**.
3. Open MyChores from the new home screen icon. Notifications only work from
   there, not from a Safari tab.
4. Tap your initial in the top right, choose **Notifications** and turn them
   on. Allow notifications when iOS asks.

**Android**: open the HTTPS address in Chrome, use **Install app** (or ⋮ >
**Add to Home screen**), then turn on notifications the same way.

Each person turns notifications on for each of their own devices.

## Vacuuming a child's room

Children can send the robot vacuum to their own room from their dashboard.

A robot vacuum on its own cleans the whole floor, so each child needs a
script that sends it to just their room. Write one per child first (an example
is below), then:

1. In **Family > Edit**, under **Vacuum their room**, pick that child's room
   `script`. A `button` works too, for vacuums whose integration has one per
   room.
2. In **Settings > Robot vacuum**, pick the `vacuum` entity the scripts use.
   MyChores never starts it directly; it only checks it first, and says the
   vacuum is busy unless it's docked, idle or paused. You can skip this, but
   then there's no busy check.
3. **More than one vacuum** (say one per floor)? Back in **Family > Edit**,
   pick the vacuum that child's script uses, under their room script. That
   room is then checked against its own vacuum instead of the one in Settings.
4. The child gets a **Vacuum my room** card with a **Start the vacuum** button
   and the vacuum's state.

Turn on **Only after chores are done** in Settings to allow it only once the
chores due so far are done, the same rule as Wi-Fi. A second tap within a
minute is ignored.

A room script for a Roborock, for example (the room number comes from the
Roborock app or integration):

```yaml
alias: Clean Sam's bedroom
sequence:
  - action: vacuum.send_command
    target:
      entity_id: vacuum.robot
    data:
      command: app_segment_clean
      params: [16]
```

Each start fires `mychores_vacuum_started` with `child`, `username`,
`user_id` and `entity_id`, and shows in the parent's recent activity.

## Unlocking a child's PC

Children can unlock their Windows PC from their dashboard when they're allowed
online: chores due so far done and inside their times, or with extra time,
the same rules as Wi-Fi. MyChores connects to a VNC server on the PC, types
their Windows PIN on the lock screen, and locks the PC again when their time
is up. Nothing new is installed on the PC apart from a VNC server, and
MyChores never needs their Microsoft account password.

### On the child's PC

1. Give their Windows account a **PIN** (**Settings > Accounts > Sign-in
   options > PIN (Windows Hello)**). A PIN only works on that PC, at its own
   keyboard, so it's safe for MyChores to keep.
2. Install a VNC server **as a Windows service**, so it can reach the lock
   screen. With [TightVNC](https://www.tightvnc.com/), tick **Register
   TightVNC Server as a system service** during setup. UltraVNC and TigerVNC
   also work when installed as a service. A VNC server that only runs after
   someone signs in can't unlock anything.
3. Set the VNC server's password. VNC only uses the first 8 characters.
4. Only let Home Assistant connect. In TightVNC, open **Access Control**, add
   your Home Assistant's IP address as **Allow** and `0.0.0.0-255.255.255.255`
   as **Deny** below it. Never forward port 5900 on your router.
5. Give the PC a fixed IP address with a DHCP reservation in your router.
6. Stop the PC sleeping, or wake it first with Wake-on-LAN: VNC can't reach a
   sleeping PC. The screen turning off is fine.

### In MyChores

1. Open **Family**, **Edit** the child, and tap **Set up** next to
   **Their PC**.
2. Enter the PC's IP address (add `:port` if it isn't 5900), the VNC password
   and their Windows PIN.
3. Tap **Test**. MyChores logs in over VNC and disconnects without typing
   anything, so it's safe to try while they're using it.
4. **Save**, then try it: lock their PC, open their dashboard with **View as**
   and tap **Unlock now**.

Other settings:

- **Press Enter after the PIN:** off by default, because a Windows Hello PIN
  made of numbers signs in as soon as it's typed. Turn it on if theirs has
  letters or doesn't sign in on its own.
- **How to lock it:** Windows+L by default. Some PCs ignore Windows+L sent
  over VNC. If **Lock now** doesn't lock theirs, choose **Ctrl+Alt+Del, then
  Lock**.
- **Lock it when their time is up:** on by default. This only applies after
  the child unlocked it from MyChores. When a parent taps **Unlock now**, the
  PC stays unlocked until a parent locks it.
- **Locked sensor (optional, recommended):** a Home Assistant entity that's
  `on` or `Locked` while the PC is locked, such as HASS.Agent's session state
  sensor. With one, MyChores won't type the PIN into a PC that's already
  unlocked, skips locking a locked one, and shows **Locked** or **Unlocked** on
  the dashboard.

### What children and parents see

- **Children** get a **My PC** card. **Unlock my PC** works when they're
  allowed; otherwise the card says why, for example "Finish the chores due so
  far first."
- **Parents** viewing a child's dashboard get **Unlock now**, which skips the
  rules, and **Lock now**.
- Each unlock and lock shows in the parents' recent activity.

### How it works

To unlock, MyChores logs in to the VNC server, presses Space to wake the
screen and lift the lock picture, waits a moment, presses Backspace a few
times to clear anything already typed, types the PIN, and disconnects. Without
a locked sensor MyChores can't see the screen: if the PC is already unlocked,
the PIN is typed into whatever is open.

When a child's time is up, the minute check locks a PC they unlocked. A lock
that fails is tried again every minute, and parents are notified after five
tries (**A PC couldn't be locked** in Notifications).

The PIN and VNC password are encrypted in the database with a key kept in the
add-on's own data, and they're never sent back to the browser. VNC itself
isn't encrypted, so the PIN crosses your home network as it would with any
VNC viewer. Keep VNC on your home network only.

Events: `mychores_pc_unlocked` with `child`, `username`, `user_id` and `by`,
and `mychores_pc_locked` with `by` or `reason`.

## In Home Assistant

For each child (named by their MyChores username, here `sam`):

| Entity | State | Attributes |
| --- | --- | --- |
| `sensor.mychores_sam_progress` | % of today's chores done | `done`, `total`, `to_check`, `remaining`, `all_done`, `date` |
| `binary_sensor.mychores_sam_wifi_earned` | `on` when Sam has earned Wi-Fi right now | `reason`, for example "Pending Chores" or "Outside Allowed Time" |

MyChores also fires these events, each carrying `child`, `username`, `chore`,
`time_of_day`, `by` (who did it), `done`, `total` and `all_done`:

- `mychores_chore_ticked`
- `mychores_chore_unticked`
- `mychores_chore_confirmed`
- `mychores_chore_sent_back`

`mychores_vacuum_started` is described under
[Vacuuming a child's room](#vacuuming-a-childs-room), and
`mychores_pc_unlocked` and `mychores_pc_locked` under
[Unlocking a child's PC](#unlocking-a-childs-pc).

For example, to announce when Sam has finished everything:

```yaml
triggers:
  - trigger: event
    event_type: mychores_chore_ticked
    event_data:
      username: sam
conditions:
  - condition: template
    value_template: "{{ trigger.event.data.all_done }}"
actions:
  - action: notify.notify
    data:
      message: "Sam has done all of today's chores"
```

These entities are kept up to date by MyChores and come back within a minute
after Home Assistant restarts. They have no unique ID, so they can't be
renamed in the UI.

## Options

| Option | What it does |
| --- | --- |
| `log_level` | How much goes into the log. `info` normally, `debug` when investigating. |
| `external_url` | The HTTPS address you use for MyChores, for links in notifications. |
| `unifi_host`, `unifi_api_key`, `unifi_site` | Optional: switch UniFi Wi-Fi networks directly instead of using Home Assistant entities. Then choose **UniFi (direct)** in MyChores' Settings. |

The timezone comes from Home Assistant (**Settings > System > General**).

## Backups

Everything MyChores keeps is in its own add-on data: the database
(`mychores.db`) and the keys for sign-in, notifications and saved PC PINs.
A Home Assistant backup that includes the MyChores add-on has all of it.

## Troubleshooting

- **A child's Wi-Fi isn't switching:** open **Wi-Fi and queue** in MyChores. It
  shows each child's entities and their live state, and any change that's
  waiting or being retried. A change that fails is retried every two minutes,
  and parents are notified after five failed tries. Check that the entity can
  be switched from Home Assistant itself, and set `log_level` to `debug` for
  more detail.
- **"is unavailable" or "not in Home Assistant":** the entity has been renamed,
  removed or its integration is offline. Pick it again under **Family > Edit**.
- **A PC won't unlock:** tap **Test** in the child's PC settings first. "Nothing
  answered" means the VNC server isn't running, the PC is asleep or off, or
  its firewall is blocking port 5900. "The VNC password was wrong" means
  what it says. If Test works but the PC stays locked, check the VNC server
  runs as a service, and try **Press Enter after the PIN**.
- **Notifications don't arrive on an iPhone:** they only work from the home
  screen icon, over HTTPS, on iOS 16.4 or later. Turn them off and on again in
  **Notifications** after reinstalling the icon.
- **Forgotten password:** another parent can set a new one under
  **Family > Edit**. Add a second parent account so there's always someone who can.
- **"Too many wrong passwords":** after 5 wrong passwords for one username in
  15 minutes, that username is locked for up to 15 minutes, and an address
  that gets 20 wrong is locked too. Other accounts aren't affected. Restarting
  the add-on clears it.

## Without Home Assistant

The same image runs in plain Docker, with the database in its `/data`
volume. Home Assistant is then reached with a URL and a long-lived access token. See
`docker-compose.example.yml` in the repository.
