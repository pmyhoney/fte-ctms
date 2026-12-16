-- 백업 파일(version 2) 전체 복원 — 관리자 전용
-- 고른 탭의 기록을 백업 시점 그대로 되돌린다: 백업에 있는 줄은 추가·수정하고, 백업 뒤에 생긴 줄은 지운다.
-- 함수 하나가 한 번에 처리하므로 중간에 오류가 나면 전부 취소되고 아무것도 바뀌지 않는다.
-- 변경 이력(audit_log)과 FTE·CTMS 스냅샷(app_state_versions)은 평소처럼 트리거가 남긴다 — 복원도 이력에서 확인할 수 있다.
-- 회원 계정(profiles)은 복원하지 않는다. 지워진 회원의 기록은 작성자를 비우고 되살린다.

-- 표 하나를 p_rows(select * 결과)와 똑같이 맞춘다. 바로 부를 수 없고 backup_restore만 쓴다.
create or replace function public.backup_restore_table(p_table text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare tbl regclass; cols text; sets text; rows jsonb;
begin
  if p_table not in ('wfh_days', 'weekly_reports', 'trainings', 'tx_sessions', 'kols', 'kol_categories', 'iit_projects') then
    raise exception '복원할 수 없는 표예요: %', p_table;
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception '백업 파일의 %에 문제가 있어요.', p_table;
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r ->> 'id', '') = '') then
    raise exception '백업 파일의 %에 번호(id)가 없는 기록이 있어요.', p_table;
  end if;
  tbl := format('public.%I', p_table)::regclass;

  -- 지금은 없는 회원이면 작성자를 비운다
  select coalesce(jsonb_agg(
      r || case when r ->> 'user_id' is not null and not exists (select 1 from auth.users u where u.id::text = r ->> 'user_id') then '{"user_id": null}'::jsonb else '{}'::jsonb end
        || case when r ->> 'updated_by' is not null and not exists (select 1 from auth.users u where u.id::text = r ->> 'updated_by') then '{"updated_by": null}'::jsonb else '{}'::jsonb end
    ), '[]'::jsonb) into rows from jsonb_array_elements(p_rows) r;

  execute format('delete from %s where id::text not in (select r ->> ''id'' from jsonb_array_elements($1) r)', tbl) using rows;
  if jsonb_array_length(rows) = 0 then return 0; end if;

  select string_agg(format('%I', attname), ', ' order by attnum),
         string_agg(format('%1$I = excluded.%1$I', attname), ', ' order by attnum) filter (where attname <> 'id')
    into cols, sets
    from pg_attribute
    where attrelid = tbl and attnum > 0 and not attisdropped and attname in (select jsonb_object_keys(rows -> 0));
  execute format('insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1) on conflict (id) do update set %s', tbl, cols, cols, tbl, sets) using rows;
  return jsonb_array_length(rows);
end;
$$;

-- p: { app: {...app_state 항목}, wfh_days: [...], weekly_reports: [...], ... } — 들어 있는 항목만 복원한다
create or replace function public.backup_restore(p jsonb, p_exported_at text default '') returns jsonb
language plpgsql security definer set search_path = public set statement_timeout = '60s' as $$
declare t text; app jsonb; res jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception '관리자만 백업을 복원할 수 있어요.'; end if;

  if p ? 'app' then
    select jsonb_object_agg(key, value) into app from jsonb_each(p -> 'app')
      where key in ('taskTypes', 'members', 'products', 'assignments', 'ctms', 'ctmsIssues', 'ctmsCost', 'ctmsContracts', 'ctmsExcluded', 'closedManual', 'activityLog');
    if jsonb_typeof(app -> 'assignments') is distinct from 'array' or jsonb_typeof(app -> 'members') is distinct from 'array'
       or jsonb_typeof(app -> 'taskTypes') is distinct from 'array' or jsonb_typeof(app -> 'ctms') is distinct from 'object' then
      raise exception '백업 파일의 FTE 관리·CTMS 정보에 문제가 있어요.';
    end if;
    perform set_config('app.snapshot_note', '백업 파일 복원' || coalesce(' (' || nullif(left(p_exported_at, 10), '') || ')', ''), true);
    update app_state set value = value || app || jsonb_build_object('savedAt', now()), updated_at = now() where key = 'fte-tracker-v3';
    if not found then raise exception '저장된 FTE 관리 정보를 찾을 수 없어요.'; end if;
    perform set_config('app.snapshot_note', '', true);
    res := res || '{"app": 1}'::jsonb;
  end if;

  -- 순서: 교육 → 전달교육(교육을 되살릴 때 자동으로 생긴 줄을 백업 내용으로 정리), KOL 분류 → KOL
  foreach t in array array['wfh_days', 'weekly_reports', 'trainings', 'tx_sessions', 'kol_categories', 'kols', 'iit_projects'] loop
    if p ? t then res := res || jsonb_build_object(t, public.backup_restore_table(t, p -> t)); end if;
  end loop;

  -- 새 KOL 번호가 되살린 번호와 겹치지 않게 (번호는 뒤로 가지 않는다)
  if p ? 'kols' then
    perform setval(pg_get_serial_sequence('public.kols', 'id'),
      greatest((select coalesce(max(id), 0) from kols) + 1, nextval(pg_get_serial_sequence('public.kols', 'id'))), false);
  end if;
  return res;
end;
$$;

revoke all on function public.backup_restore_table(text, jsonb) from public, anon, authenticated;
revoke all on function public.backup_restore(jsonb, text) from public, anon;
grant execute on function public.backup_restore(jsonb, text) to authenticated;
