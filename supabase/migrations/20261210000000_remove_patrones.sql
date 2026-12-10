-- Remove the discontinued patterns module and its Supabase resources.

begin;

select storage.delete_object(bucket_id, name)
from storage.objects
where bucket_id in ('patrones', 'patrones-imagenes');

delete from storage.buckets
where id in ('patrones', 'patrones-imagenes');

drop table if exists public.patrones cascade;

commit;