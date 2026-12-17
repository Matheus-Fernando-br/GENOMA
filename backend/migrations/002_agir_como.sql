-- Coordenação pode lançar a frequência "em nome" de um professor, sempre com motivo registrado.
alter table chamadas add column lancada_por uuid references usuarios (id);
alter table chamadas add column motivo_coord text;

create table chamada_logs (
  id              uuid primary key default gen_random_uuid(),
  chamada_id      uuid not null references chamadas (id),
  coordenador_id  uuid not null references usuarios (id),
  motivo          text not null,
  criado_em       timestamptz not null default now()
);
create index chamada_logs_chamada_idx on chamada_logs (chamada_id);
alter table chamada_logs enable row level security;
