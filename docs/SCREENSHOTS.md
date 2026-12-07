# Screenshots

Taken on a phone-sized screen (390 x 844) with a demo family: a parent, Jamie,
and two children, Sam and Alex. Home Assistant was the development mock with
a few made-up switches.

## First-run setup

| Your household | Children | Wi-Fi | Robot vacuum |
| --- | --- | --- | --- |
| <img src="screenshots/setup-1-household.png" width="180" alt="Setup step 1: household name and first parent"> | <img src="screenshots/setup-2-children.png" width="180" alt="Setup step 2: adding children"> | <img src="screenshots/setup-3-wifi.png" width="180" alt="Setup step 3: Wi-Fi with Home Assistant or no Wi-Fi, and each child's entities"> | <img src="screenshots/setup-4-vacuum.png" width="180" alt="Setup step 4: each child's room script and the vacuum they use, or no vacuum"> |

## Children

| Log in | Today's chores | Whole day | Account menu |
| --- | --- | --- | --- |
| <img src="screenshots/login.png" width="180" alt="Login page"> | <img src="screenshots/child-dashboard.png" width="180" alt="A child's dashboard"> | <img src="screenshots/child-dashboard-full.png" width="180" alt="A child's full list of chores"> | <img src="screenshots/child-menu.png" width="180" alt="Account menu"> |

| Appearance | Notifications |
| --- | --- |
| <img src="screenshots/child-appearance.png" width="180" alt="Theme and colour choices"> | <img src="screenshots/child-notifications.png" width="180" alt="Turning on notifications"> |

## Vacuuming a room

| Child's vacuum card | After starting it | Picking the room | Household vacuum |
| --- | --- | --- | --- |
| <img src="screenshots/child-vacuum.png" width="180" alt="Vacuum my room card with the vacuum docked"> | <img src="screenshots/child-vacuum-started.png" width="180" alt="The vacuum on its way, now cleaning"> | <img src="screenshots/admin-family-edit-vacuum.png" width="180" alt="Picking the script that cleans a child's room and the vacuum it uses"> | <img src="screenshots/admin-settings-vacuum.png" width="180" alt="Choosing the household's robot vacuum"> |

## Unlocking a PC

| Child's PC card | After unlocking | Setting up the PC | A parent's view |
| --- | --- | --- | --- |
| <img src="screenshots/child-pc.png" width="180" alt="My PC card with the Unlock my PC button"> | <img src="screenshots/child-pc-unlocked.png" width="180" alt="The PC unlocking, with Lock it now"> | <img src="screenshots/admin-family-edit-pc.png" width="180" alt="Entering the PC's address, VNC password and Windows PIN"> | <img src="screenshots/admin-child-pc.png" width="180" alt="A parent's Unlock now and Lock now on a child's dashboard"> |

## Parents

### Overview

| Overview | Whole page | Today's chores |
| --- | --- | --- |
| <img src="screenshots/admin-overview.png" width="180" alt="Parent overview"> | <img src="screenshots/admin-overview-full.png" width="180" alt="Parent overview with each child's card"> | <img src="screenshots/admin-overview-today.png" width="180" alt="Every child's chores today"> |

### Chores and schedules

| Chores | Schedules | Editing a time |
| --- | --- | --- |
| <img src="screenshots/admin-chores.png" width="180" alt="Adding and listing a child's chores"> | <img src="screenshots/admin-schedules.png" width="180" alt="A child's week of Wi-Fi times"> | <img src="screenshots/admin-schedule-edit.png" width="180" alt="Editing one part of the day"> |

### Family and Home Assistant entities

| Family | Add a child | Choosing entities |
| --- | --- | --- |
| <img src="screenshots/admin-family.png" width="180" alt="Family accounts with their Wi-Fi entities"> | <img src="screenshots/admin-family-add-child.png" width="180" alt="Adding a child"> | <img src="screenshots/admin-family-edit-child.png" width="180" alt="Picking a child's Home Assistant entities, with live state"> |

### Wi-Fi and settings

| More menu | Wi-Fi and queue | Settings |
| --- | --- | --- |
| <img src="screenshots/admin-more-menu.png" width="180" alt="More menu"> | <img src="screenshots/admin-wifi-and-queue.png" width="180" alt="Each child's switches and their live state, plus the change queue"> | <img src="screenshots/admin-settings.png" width="180" alt="Household name, how Wi-Fi is switched, sign-ups and parents"> |

## Larger screens

<img src="screenshots/desktop-admin-overview.png" width="720" alt="Parent overview on a desktop">

<img src="screenshots/desktop-admin-wifi-and-queue.png" width="720" alt="Wi-Fi and queue on a desktop">

<img src="screenshots/desktop-child-dashboard.png" width="720" alt="A child's dashboard on a desktop">

## What shows up in Home Assistant

For each child MyChores adds two entities. These are from the same demo:

| Entity | State | Attributes |
| --- | --- | --- |
| `sensor.mychores_sam_progress` | `71` (%) | `done: 5`, `total: 7`, `to_check: 0`, `remaining: 2` |
| `binary_sensor.mychores_sam_wifi_earned` | `on` | `reason: Internet Enabled` |
| `sensor.mychores_alex_progress` | `40` (%) | `done: 2`, `total: 5`, `to_check: 2`, `remaining: 3` |
| `binary_sensor.mychores_alex_wifi_earned` | `off` | `reason: Pending Chores` |

It also fires `mychores_chore_ticked`, `mychores_chore_unticked`,
`mychores_chore_confirmed`, `mychores_chore_sent_back`,
`mychores_vacuum_started`, `mychores_pc_unlocked` and `mychores_pc_locked`
events. See [DOCS.md](../mychores/DOCS.md) for automation examples.
