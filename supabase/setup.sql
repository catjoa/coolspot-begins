-- 쿨스팟 비긴즈: 이용자 제보 저장 공간
-- Supabase > SQL Editor에 통째로 붙여 넣고 Run 하면 된다. 여러 번 실행해도 괜찮다.
--
-- 가입·로그인은 Supabase Auth가 맡는다. 비밀번호는 Supabase가 암호화해서 보관하고,
-- 이 표에는 비밀번호가 들어가지 않는다.
-- 아이디는 화면에서 "아이디@coolspot.local" 꼴로 바꿔 가입시킨다(메일은 보내지 않음).

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  user_id    uuid not null unique references auth.users(id) on delete cascade,  -- unique: 계정당 제보 1건
  username   text not null check (username <> ''),
  place      text not null check (char_length(btrim(place)) between 1 and 40),
  reason     text not null check (char_length(btrim(reason)) between 5 and 300),
  tags       text[] not null default '{}'
             check (cardinality(tags) <= 5
                    and tags <@ array['혼자','칵테일','위스키','와인','심야','프라이빗','이자카야',
                                      '차분','바다','산책','야경','데이트','친구랑','비 오는 날']::text[]),
  created_at timestamptz not null default now()
);

-- 누가 썼는지는 화면이 아니라 로그인 정보로 채운다(남의 이름으로 못 쓰게).
create or replace function public.reports_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id    := auth.uid();
  new.username   := split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1);
  new.created_at := now();
  return new;
end $$;

drop trigger if exists reports_fill on public.reports;
create trigger reports_fill before insert on public.reports
  for each row execute function public.reports_fill();

-- 보안 규칙: 읽기는 누구나(바로 공개), 쓰기는 로그인한 본인 것 1건만. 고치기·지우기는 막는다.
alter table public.reports enable row level security;

drop policy if exists "누구나 제보 읽기" on public.reports;
create policy "누구나 제보 읽기" on public.reports
  for select to anon, authenticated using (true);

drop policy if exists "로그인한 본인 제보 쓰기" on public.reports;
create policy "로그인한 본인 제보 쓰기" on public.reports
  for insert to authenticated with check (user_id = auth.uid());

-- 2026-12-18 추가: 제보할 때 카카오맵 장소 검색으로 고른 주소와 동네(법정동)
alter table public.reports add column if not exists address  text check (address is null or char_length(address) <= 120);
alter table public.reports add column if not exists dong     text check (dong is null or char_length(dong) <= 30);
alter table public.reports add column if not exists kakao_id text check (kakao_id is null or kakao_id ~ '^[0-9]{1,20}$');

revoke all on public.reports from anon, authenticated;
grant select on public.reports to anon, authenticated;
grant insert (place, reason, tags, address, dong, kakao_id) on public.reports to authenticated;
