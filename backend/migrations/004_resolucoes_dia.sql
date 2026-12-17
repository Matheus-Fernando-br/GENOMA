-- Decisão da coordenação quando professores registraram resultados diferentes para o mesmo aluno no mesmo dia.
-- Os registros dos professores nunca são alterados: esta tabela só define o status final do dia.
create table resolucoes_dia (
  aluno_id      uuid not null references alunos (id) on delete cascade,
  data          date not null,
  status        char(1) not null check (status in ('P', 'F', 'J')),
  motivo        text not null,
  resolvido_por uuid references usuarios (id),
  criado_em     timestamptz not null default now(),
  primary key (aluno_id, data)
);
create index resolucoes_dia_data_idx on resolucoes_dia (data);
alter table resolucoes_dia enable row level security;
