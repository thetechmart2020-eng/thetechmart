-- Chat widget: conversation history for the site assistant.
-- Written by the backend only (service role). Nothing is exposed to the browser.

create table if not exists chat_sessions (
  id          text primary key,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  page        text
);

create table if not exists chat_messages (
  id          bigserial primary key,
  session_id  text not null references chat_sessions(id) on delete cascade,
  role        text not null check (role in ('user', 'assistant', 'note')),
  content     text not null,
  page        text,
  handover    boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists chat_messages_session_idx on chat_messages (session_id, created_at);
create index if not exists chat_messages_created_idx on chat_messages (created_at desc);

-- The backend uses the service role key, which bypasses RLS. Keep RLS on so that
-- nothing with the anon key can read a customer's conversation.
alter table chat_sessions enable row level security;
alter table chat_messages enable row level security;
