-- Restrict rate-limit consumption to trusted server / Edge Function service_role callers.

revoke all on function public.consume_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer) to service_role;

create or replace function public.consume_rate_limit(caller_id uuid, bucket text, max_per_minute integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_hits integer;
begin
  if caller_id is null then
    return false;
  end if;
  if char_length(bucket) > 40 or max_per_minute < 1 or max_per_minute > 120 then
    raise exception 'Invalid rate limit request.' using errcode = '22023';
  end if;
  insert into private.rate_limits as r (user_id, bucket, hits, window_start)
  values (caller_id, bucket, 1, now())
  on conflict (user_id, bucket) do update set
    hits = case when r.window_start < now() - interval '1 minute' then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - interval '1 minute' then now() else r.window_start end
  returning hits into current_hits;
  return current_hits <= max_per_minute;
end;
$$;

revoke all on function public.consume_rate_limit(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(uuid, text, integer) to service_role;
