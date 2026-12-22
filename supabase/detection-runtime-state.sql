-- Restart-safe Anti-nuke and Raid detection state.
-- Manual migration: review and apply only after backing up the Supabase project.
create table if not exists public.detection_runtime_state (
  guild_id text primary key,
  state jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists detection_runtime_state_expiry_idx
  on public.detection_runtime_state (expires_at);

alter table public.detection_runtime_state enable row level security;
revoke all on public.detection_runtime_state from public, anon, authenticated;
grant all on public.detection_runtime_state to service_role;
