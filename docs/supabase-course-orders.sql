-- ============================================================
--  Zamówienia kursu (produkt cyfrowy) + atrybucja źródła
--  Wklej CAŁOŚĆ w: Supabase → SQL Editor → New query → Run
--  Skrypt jest idempotentny (można uruchamiać wielokrotnie).
-- ============================================================

create table if not exists public.course_orders (
  id                      uuid primary key,             -- generowane w aplikacji (client_reference_id)
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  email                   text not null,
  user_id                 bigint references public.users(id) on delete set null,
  status                  text not null default 'pending'
                            check (status in ('pending', 'paid', 'failed', 'expired', 'cancelled')),

  stripe_session_id       text unique,
  stripe_payment_intent   text,
  stripe_customer_id      text,
  currency                text not null default 'pln',
  amount_total            integer,                      -- faktycznie zapłacone (grosze)
  amount_subtotal         integer,                      -- grosze
  price_original          integer,                      -- cena katalogowa w chwili zakupu (grosze)
  price_before_coupon     integer,                      -- cena po promocji, przed kuponem (grosze)
  coupon_code             text,
  coupon_discount         integer,
  paid_at                 timestamptz,

  -- First touch (pierwsze rozpoznane źródło; 30 dni)
  first_utm_source        text,
  first_utm_medium        text,
  first_utm_campaign      text,
  first_utm_content       text,
  first_utm_term          text,
  first_gclid             text,
  first_gbraid            text,
  first_wbraid            text,
  first_fbclid            text,
  first_touch_at          timestamptz,
  first_landing_path      text,
  first_referrer          text,

  -- Last touch (ostatnie rozpoznane źródło przed zakupem; 30 dni)
  last_utm_source         text,
  last_utm_medium         text,
  last_utm_campaign       text,
  last_utm_content        text,
  last_utm_term           text,
  last_gclid              text,
  last_gbraid             text,
  last_wbraid             text,
  last_fbclid             text,
  last_touch_at           timestamptz,
  last_landing_path       text,
  last_referrer           text,

  source_class            text not null default 'unknown'
                            check (source_class in
                              ('facebook_paid', 'google_paid', 'organic', 'other', 'direct', 'unknown')),
  marketing_consent       boolean not null default false
);

create index if not exists course_orders_email_idx    on public.course_orders (email);
create index if not exists course_orders_status_idx   on public.course_orders (status, created_at desc);
create index if not exists course_orders_pi_idx       on public.course_orders (stripe_payment_intent);
create index if not exists course_orders_created_idx  on public.course_orders (created_at desc);

-- Dostęp wyłącznie przez service role (strona serwerowa / panel admina).
alter table public.course_orders enable row level security;
grant select, insert, update on public.course_orders to service_role;
