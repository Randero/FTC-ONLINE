-- The old system stamped created_at / updated_at in application code. Here a row saved without them got an empty
-- time (shown as 1 Jan 1970). Give every such column a default of "now" so a new row is always stamped.
-- Existing values are left alone; only columns that have no default yet are changed.
do $$
declare
  col record;
begin
  for col in
    select c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public'
      and c.column_name in ('created_at', 'updated_at')
      and c.data_type like 'timestamp%'
      and c.column_default is null
  loop
    execute format('alter table public.%I alter column %I set default now()', col.table_name, col.column_name);
  end loop;
end
$$;
