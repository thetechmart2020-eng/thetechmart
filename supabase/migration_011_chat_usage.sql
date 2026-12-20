-- Chat widget: what each model call cost, so a conversation can be priced from
-- real numbers instead of arithmetic. Counts only, never message text.
-- Written by the backend only (service role). Nothing is exposed to the browser.

create table if not exists chat_usage (
  id            bigserial primary key,
  session_id    text not null references chat_sessions(id) on delete cascade,
  model         text,
  prompt_tokens integer not null default 0,
  cached_tokens integer not null default 0,
  output_tokens integer not null default 0,
  total_tokens  integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists chat_usage_session_idx on chat_usage (session_id, created_at);
create index if not exists chat_usage_created_idx on chat_usage (created_at desc);

-- The backend uses the service role key, which bypasses RLS. Keep RLS on so
-- nothing with the anon key can read usage.
alter table chat_usage enable row level security;
