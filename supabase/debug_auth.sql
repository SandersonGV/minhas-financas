-- Roda no SQL Editor
-- Função pra testar se o JWT está chegando
create or replace function public.debug_auth()
returns jsonb
language plpgsql
security definer
as $$
declare
  uid uuid;
  role text;
begin
  uid := auth.uid();
  role := auth.role();
  return jsonb_build_object('uid', uid, 'role', role, 'has_jwt', uid is not null);
end;
$$;
