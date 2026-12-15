-- Additive migration: persistent single-use Telegram login tokens
-- Safe to run multiple times; does not modify or drop existing user data.

create table if not exists public.telegram_login_tokens (
    token text primary key,
    created_at double precision not null,
    telegram_id bigint,
    display_name text,
    telegram_username text,
    verified boolean not null default false,
    verify_chat_id bigint,
    verify_message_id bigint
);

create index if not exists idx_telegram_login_tokens_created_at
    on public.telegram_login_tokens (created_at);

-- Restrict direct public access; only the backend service role manages these tokens.
alter table public.telegram_login_tokens enable row level security;
