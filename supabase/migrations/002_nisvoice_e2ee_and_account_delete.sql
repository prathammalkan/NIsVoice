-- ============================================================================
-- NisVoice Zero-Knowledge E2EE Sync + Full Account Deletion RPC
-- Additive migration on top of 001_nisvoice_sync_rls.sql
-- ============================================================================

-- 1. Hardens public.rls_auto_enable() execution grants (if present) and extends nisvoice_items
--    for synced Trip Groups & Recurring schedules alongside ledger items
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke execute on function public.rls_auto_enable() from PUBLIC, anon, authenticated';
  end if;
end $$;

alter table public.nisvoice_items
  drop constraint if exists nisvoice_items_item_type_check;

alter table public.nisvoice_items
  add constraint nisvoice_items_item_type_check
  check (
    item_type in (
      'spend',
      'iou',
      'reminder',
      'note',
      'drop',
      'trip_group',
      'recurring'
    )
  );

-- 2. In-App Account & Cloud Data Deletion RPC (Google Play & App Store Compliance)
create or replace function public.nisvoice_delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required to delete account';
  end if;

  delete from public.nisvoice_items where user_id = v_uid;
  delete from public.nisvoice_profiles where user_id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.nisvoice_delete_my_account() from PUBLIC, anon;
grant execute on function public.nisvoice_delete_my_account() to authenticated;
