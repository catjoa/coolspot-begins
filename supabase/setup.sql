-- 쿨스팟 비긴즈: 이용자 제보 저장 공간
-- Supabase > SQL Editor에 통째로 붙여 넣고 Run 하면 된다. 여러 번 실행해도 괜찮다.
--
-- 가입·로그인은 Supabase Auth가 맡는다. 비밀번호는 Supabase가 암호화해서 보관하고,
-- 이 표에는 비밀번호가 들어가지 않는다. 관리자도 비밀번호를 볼 수 없다.
-- 아이디는 화면에서 "아이디@coolspot.local" 꼴로 바꿔 가입시킨다(메일은 보내지 않음).

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  user_id    uuid not null unique references auth.users(id) on delete cascade,  -- unique: 계정당 제보 1건
  username   text not null check (username <> ''),
  place      text not null check (char_length(btrim(place)) between 1 and 40),
  reason     text not null check (char_length(btrim(reason)) between 5 and 300),
  tags       text[] not null default '{}' check (cardinality(tags) <= 5),   -- 태그 규칙은 아래 tags_ok
  created_at timestamptz not null default now()
);

-- 2026-12-18 추가: 제보할 때 카카오맵 장소 검색으로 고른 주소와 동네(법정동)
alter table public.reports add column if not exists address  text check (address is null or char_length(address) <= 120);
alter table public.reports add column if not exists dong     text check (dong is null or char_length(dong) <= 30);
alter table public.reports add column if not exists kakao_id text check (kakao_id is null or kakao_id ~ '^[0-9]{1,20}$');

-- 2026-12-21 추가: 관리자가 숨긴 제보. 지우지 않고 숨겨서 언제든 되살릴 수 있다.
alter table public.reports add column if not exists hidden        boolean not null default false;
alter table public.reports add column if not exists hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 100);
alter table public.reports add column if not exists edited_at     timestamptz;

-- 2026-12-22 바꿈: 분위기 태그를 보기에서만 고르던 것 → '#노을'처럼 직접 단 태그도 받는다.
-- 직접 단 태그는 한글·영어·숫자·_ 로 1~12자(띄어쓰기 없음). 원래 보기 14개는 그대로 쓸 수 있다('비 오는 날'처럼 띄어쓰기 있는 것 포함).
-- 이상한 태그가 달린 제보는 admin.html에서 숨기면 보기에서도 사라진다.
create or replace function public.tags_ok(t text[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(t) <= 5 and coalesce(bool_and(
           x = any (array['혼자','칵테일','위스키','와인','심야','프라이빗','이자카야',
                          '차분','바다','산책','야경','데이트','친구랑','비 오는 날']::text[])
           or x ~ '^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_]{1,12}$'), true)
  from unnest(t) as x
$$;
alter table public.reports drop constraint if exists reports_tags_check;
alter table public.reports add constraint reports_tags_check check (public.tags_ok(tags));

-- 누가 썼는지는 화면이 아니라 로그인 정보로 채운다(남의 이름으로 못 쓰게).
create or replace function public.reports_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id       := auth.uid();
  new.username      := split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1);
  new.created_at    := now();
  new.hidden        := false;
  new.hidden_reason := null;
  new.edited_at     := null;
  return new;
end $$;

drop trigger if exists reports_fill on public.reports;
create trigger reports_fill before insert on public.reports
  for each row execute function public.reports_fill();

-- 관리자가 고친 시각은 서버가 적는다.
create or replace function public.reports_edited() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.edited_at := now();
  return new;
end $$;

drop trigger if exists reports_edited on public.reports;
create trigger reports_edited before update on public.reports
  for each row execute function public.reports_edited();

-- 관리자 명단. 사이트에서는 아무도 이 표를 읽거나 쓸 수 없다.
-- 관리자 지정은 SQL Editor에서만 한다. 공개 저장소라서 누가 관리자인지는 이 파일에 적지 않는다:
--   insert into public.admins (user_id) select id from auth.users where email = '아이디@coolspot.local' on conflict do nothing;
create table if not exists public.admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 지금 로그인한 사람이 관리자인지. 관리자 명단은 이 함수를 통해서만 확인된다.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 보안 규칙
--   읽기: 누구나 숨기지 않은 제보를 읽는다. 내 제보와 관리자는 숨긴 것도 읽는다.
--   쓰기: 로그인한 본인 것 1건만.
--   고치기: 관리자만(숨기기·되살리기, 장소 이름·주소·동네). 지우기는 아무도 못 한다.
alter table public.reports enable row level security;

drop policy if exists "누구나 제보 읽기" on public.reports;
create policy "누구나 제보 읽기" on public.reports
  for select to anon, authenticated
  using (not hidden or user_id = auth.uid() or public.is_admin());

drop policy if exists "로그인한 본인 제보 쓰기" on public.reports;
create policy "로그인한 본인 제보 쓰기" on public.reports
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "관리자 제보 고치기" on public.reports;
create policy "관리자 제보 고치기" on public.reports
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.reports from anon, authenticated;
grant select on public.reports to anon, authenticated;
grant insert (place, reason, tags, address, dong, kakao_id) on public.reports to authenticated;
grant update (place, address, dong, kakao_id, hidden, hidden_reason) on public.reports to authenticated;
