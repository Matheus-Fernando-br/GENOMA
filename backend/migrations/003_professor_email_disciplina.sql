-- E-mail (visível só para a coordenação) e matéria/disciplina do professor.
alter table usuarios add column if not exists email text;
alter table usuarios add column if not exists disciplina text;
