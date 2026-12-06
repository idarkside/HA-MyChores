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

1. **Install MariaDB.** In Home Assistant go to **Settings > Add-ons > Add-on
   store**, install the official **MariaDB** add-on and start it. You don't
   need to change its options: MyChores finds its login automatically and
   creates its own `mychores` database.
2. **Add this repository.** In the add-on store open **⋮ > Repositories** and
   add `https://github.com/idarkside/HA-MyChores`.
3. **Install MyChores** from the list, then press **Start**. Turn on
   **Watchdog** so it's restarted if it ever stops.
4. **Open the web UI** (**Open web UI**, or `http://<home-assistant>:8095`).

## First start

The first time you open MyChores it shows a short setup:

1. **Your household:** a name for your household, and your own parent account.
2. **Children:** a username and password for each child, which they use to log
   in on their own phone or tablet.
3. **Wi-Fi:** for each child, the Home Assistant entities that give them Wi-Fi.
   Search by name; each entity shows whether it's on or off right now.

You can change everything later. Add more parents, children and switches under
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

MyChores is served on a plain port (8095) and doesn't use Home Assistant's
ingress. Phones need **HTTPS** to install it to the home screen and to receive
notifications. Use a reverse proxy with a certificate:

- **NGINX Proxy Manager add-on**: add a proxy host for your chosen name (for
  example `chores.example.com`) pointing at `http://<home-assistant>:8095`,
  then request a Let's Encrypt certificate on its SSL tab.
- **Cloudflared add-on** (Cloudflare Tunnel): add a public hostname that points
  to `http://homeassistant:8095`. You don't need to open any port on your
  router.
- **Caddy, Traefik or your router's proxy** work the same way.

Whichever you use:

- Set the add-on's **External URL** option to the HTTPS address, so links in
  notifications open the right place.
- The proxy must send `X-Forwarded-Proto: https`; all of the above do. MyChores
  then marks its sign-in cookie as secure.
- Don't forward port 8095 on your router. Only expose MyChores through the
  HTTPS proxy.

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

1. In **Settings > Robot vacuum**, pick your `vacuum` entity. MyChores checks
   it before starting, and says the vacuum is busy unless it's docked, idle or
   paused. You can skip this, but then there's no busy check.
2. In **Family > Edit**, under **Vacuum their room**, pick what cleans that
   child's room. This can be:
   - a `script` that sends the vacuum to the room (the usual way, since room
     cleaning is different for each vacuum brand),
   - a `button`, for vacuums that offer one per room,
   - or a `vacuum` entity, to clean everywhere.
3. The child gets a **Vacuum my room** card with a **Start the vacuum** button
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
[Vacuuming a child's room](#vacuuming-a-childs-room).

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

MyChores' sign-in and notification keys are in the add-on's own data, and
everything else is in the MariaDB add-on. Include **both add-ons** in your Home
Assistant backups. Restoring only MyChores without MariaDB loses the chores and
accounts; restoring only MariaDB signs everyone out and phones need to turn
notifications on again.

## Troubleshooting

- **"MyChores needs the MariaDB add-on"** in the log: install and start the
  MariaDB add-on, then start MyChores again.
- **A child's Wi-Fi isn't switching:** open **Wi-Fi and queue** in MyChores. It
  shows each child's entities and their live state, and any change that's
  waiting or being retried. A change that fails is retried every two minutes,
  and parents are notified after five failed tries. Check that the entity can
  be switched from Home Assistant itself, and set `log_level` to `debug` for
  more detail.
- **"is unavailable" or "not in Home Assistant":** the entity has been renamed,
  removed or its integration is offline. Pick it again under **Family > Edit**.
- **Notifications don't arrive on an iPhone:** they only work from the home
  screen icon, over HTTPS, on iOS 16.4 or later. Turn them off and on again in
  **Notifications** after reinstalling the icon.
- **Forgotten password:** another parent can set a new one under
  **Family > Edit**. Add a second parent account so there's always someone who can.

## Without Home Assistant

The same image runs in plain Docker with your own MariaDB or MySQL. Home
Assistant is then reached with a URL and a long-lived access token. See
`docker-compose.example.yml` in the repository.
