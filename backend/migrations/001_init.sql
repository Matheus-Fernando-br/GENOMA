-- Frequência escolar — Colégio Genoma Timóteo
--
-- Regras de integridade que garantem que a frequência nunca se perde:
--  * alunos NUNCA são apagados (as presenças referenciam o aluno com ON DELETE RESTRICT);
--    quem sai da lista fica ativo = false, com todo o histórico;
--  * cada chamada guarda a turma da época (turma_id), então trocar o aluno de turma
--    não altera os relatórios antigos;
--  * professores também não são apagados (as chamadas referenciam o usuário): são desativados.

create table usuarios (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('coordenacao', 'professor')),
  nome          text not null,
  -- nome de acesso normalizado: minúsculas, sem acento e sem espaços
  usuario       text not null unique,
  -- hash bcrypt. Professor: da data de nascimento (DDMMAAAA). A data em si NÃO é guardada.
  senha_hash    text not null,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  ultimo_login  timestamptz
);

create table turmas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  -- nome normalizado (sem acento, maiúsculo) para reconhecer a mesma turma entre importações
  nome_norm   text not null unique,
  ano_letivo  integer not null,
  curso       text,
  serie       text,
  turno       text,
  ativa       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create table professor_turmas (
  usuario_id  uuid not null references usuarios (id) on delete cascade,
  turma_id    uuid not null references turmas (id) on delete cascade,
  primary key (usuario_id, turma_id)
);

create table alunos (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  nome_norm      text not null,
  matricula      text,
  -- turma atual (ou a última, se o aluno saiu)
  turma_id       uuid references turmas (id),
  ativo          boolean not null default true,
  entrada_em     date not null default current_date,
  saida_em       date,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create unique index alunos_matricula_uq on alunos (matricula) where matricula is not null;
create index alunos_turma_ativos_idx on alunos (turma_id) where ativo;
create index alunos_nome_idx on alunos (nome_norm);

-- Uma chamada = a frequência lançada por um professor, para uma turma, em um dia.
create table chamadas (
  id             uuid primary key default gen_random_uuid(),
  turma_id       uuid not null references turmas (id),
  data           date not null,
  professor_id   uuid not null references usuarios (id),
  criado_em      timestamptz not null default now(),
  atualizada_em  timestamptz not null default now(),
  unique (turma_id, data, professor_id)
);
create index chamadas_data_idx on chamadas (data);

create table presencas (
  chamada_id  uuid not null references chamadas (id) on delete cascade,
  aluno_id    uuid not null references alunos (id) on delete restrict,
  -- P = presente, F = falta, J = falta justificada
  status      char(1) not null check (status in ('P', 'F', 'J')),
  observacao  text,
  primary key (chamada_id, aluno_id)
);
create index presencas_aluno_idx on presencas (aluno_id);

-- Feriados, recessos e outros dias sem aula (fins de semana já são tratados pelo sistema).
create table dias_sem_aula (
  data    date primary key,
  motivo  text not null
);

-- Histórico das listas de alunos importadas por PDF.
create table importacoes (
  id           uuid primary key default gen_random_uuid(),
  criado_em    timestamptz not null default now(),
  usuario_id   uuid references usuarios (id),
  arquivo      text not null,
  status       text not null default 'pendente' check (status in ('pendente', 'aplicada', 'cancelada')),
  dados        jsonb not null,
  resumo       jsonb,
  aplicada_em  timestamptz
);

-- Segurança: o Supabase expõe as tabelas pela API pública (PostgREST). Com RLS ligada e SEM políticas,
-- a chave pública (anon) não lê nem escreve nada. Só o backend acessa, pela conexão direta do Postgres.
alter table usuarios        enable row level security;
alter table turmas          enable row level security;
alter table professor_turmas enable row level security;
alter table alunos          enable row level security;
alter table chamadas        enable row level security;
alter table presencas       enable row level security;
alter table dias_sem_aula   enable row level security;
alter table importacoes     enable row level security;
