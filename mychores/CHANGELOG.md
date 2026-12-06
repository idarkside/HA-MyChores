# Changelog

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
