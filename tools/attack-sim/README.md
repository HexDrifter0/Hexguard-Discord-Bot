# Anti-nuke Attack Simulator (Test Lab only)

This is a manual, destructive integration test for the Hexguard Anti-nuke response. It is not imported by the bot, is outside the TypeScript build, and is removed from the Render build workspace before deployment.

## Safety requirements

- The bot must be installed in **only** the Hexguard Test Lab guild (`1583030263045431399`). The script aborts unless that is its sole guild and `--guild-id` matches the hard-coded allowlist.
- Set `ATTACK_SIM_TOKEN` in the environment; never put tokens in arguments or files.
- The bot needs only Manage Channels, Manage Roles, Manage Webhooks and Ban Members for the selected scenarios; do not grant it Administrator.
- Run only against the Test Lab. The ban scenario additionally requires six distinct IDs of current members of that guild and immediately attempts to unban each one.
- Channel deletions are limited to channels created by that run. Role deletions are limited to roles whose names begin with `sim-role-`. Webhooks are named `sim-webhook-N` in `sim-hooks`.

## Local run

```sh
ATTACK_SIM_TOKEN='…' node tools/attack-sim/attack.mjs --guild-id 1583030263045431399 --scenario channel-delete
```

Scenarios: `channel-delete`, `role-create`, `role-delete`, `admin-grant`, `webhook`, `ban`, `all`. For `ban` and `all`, pass `--ids id1,id2,id3,id4,id5,id6`. The `all` scenario waits 20 seconds between scenarios.

## GitHub Actions

Use the manually dispatched **Attack simulator (Test Lab only)** workflow. Configure the repository secret `ATTACK_SIM_TOKEN`. The workflow accepts a scenario and optional comma-separated member IDs; it has no push or pull-request trigger.
