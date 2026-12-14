-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- Um perfil por e-mail. Colapsa as duplicatas mais antigas e depois impõe a regra.

delete from emergency_activations
where user_id in (
  select user_id from (
    select user_id,
           row_number() over (
             partition by lower(email)
             order by linked desc, last_access desc, member_since asc
           ) as rn
    from profiles
  ) ranked
  where rn > 1
);

delete from profiles
where user_id in (
  select user_id from (
    select user_id,
           row_number() over (
             partition by lower(email)
             order by linked desc, last_access desc, member_since asc
           ) as rn
    from profiles
  ) ranked
  where rn > 1
);

create unique index if not exists profiles_email_lower_idx on profiles (lower(email));
