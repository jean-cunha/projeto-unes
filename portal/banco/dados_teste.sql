-- UNES - dados de teste do portal (PostgreSQL). Logins 2026001 e 2026002, senha: unes2026
-- Idempotente: usa ids fixos + ON CONFLICT DO NOTHING.

INSERT INTO cursos (id, codigo, nome, carga_horaria, modalidade, quantidade_semestres) VALUES
 (1,'ADS','Análise e Desenvolvimento de Sistemas',2400,'PRESENCIAL',5),
 (2,'RED','Redes de Computadores',2000,'HIBRIDO',4),
 (3,'GTI','Gestão da Tecnologia da Informação',2000,'EAD',4)
ON CONFLICT DO NOTHING;

INSERT INTO disciplinas (id, codigo, nome, carga_horaria, semestre_sugerido, curso_id) VALUES
 (1,'ALG101','Algoritmos e Lógica de Programação',80,1,1),
 (2,'ENG101','Engenharia de Software',60,1,1),
 (3,'POO201','Programação Orientada a Objetos',80,2,1),
 (4,'BD201','Banco de Dados',80,2,1),
 (5,'WEB201','Desenvolvimento Web',80,2,1)
ON CONFLICT DO NOTHING;

INSERT INTO disciplinas_prerequisitos (disciplina_id, prerequisito_id) VALUES (3,1) ON CONFLICT DO NOTHING;

INSERT INTO professores (id, nome, genero, data_nascimento, cpf, titulacao, email, telefone) VALUES
 (1,'Marina Prado Antunes','FEMININO','1985-03-14','90000000001','MESTRE','marina.antunes@unes.edu.br','31990000001'),
 (2,'Carlos Eduardo Nunes','MASCULINO','1979-11-02','90000000002','DOUTOR','carlos.nunes@unes.edu.br','31990000002')
ON CONFLICT DO NOTHING;

INSERT INTO alunos (id, ra, nome, genero, data_nascimento, cpf, email, telefone, cep, logradouro, numero, bairro, cidade, uf, curso_id, turno, data_ingresso) VALUES
 (1,'2026001','Ana Beatriz Rocha','FEMININO','2005-06-21','80000000001','ana.rocha@aluno.unes.edu.br','31980000001','32600000','Rua das Acácias','120','Centro','Betim','MG',1,'NOTURNO','2026-02-02'),
 (2,'2026002','Bruno Lima Carvalho','MASCULINO','2004-09-10','80000000002','bruno.carvalho@aluno.unes.edu.br','31980000002','32600000','Av. Governador Valadares','45','Centro','Betim','MG',1,'NOTURNO','2026-02-02')
ON CONFLICT DO NOTHING;

-- hash PBKDF2 (formato iteracoes:salt:hash em Base64) da senha "unes2026"
INSERT INTO usuarios (id, login, senha_hash, perfil, aluno_id) VALUES
 (1,'2026001','120000:nXIq0PRezAREBndMR2//iQ==:aWGCyA8p52Qv4jcGu5FfEdCYHzXobZTPv6BKAZo65O0=','ALUNO',1),
 (2,'2026002','120000:nXIq0PRezAREBndMR2//iQ==:aWGCyA8p52Qv4jcGu5FfEdCYHzXobZTPv6BKAZo65O0=','ALUNO',2)
ON CONFLICT DO NOTHING;

INSERT INTO turmas (id, codigo, disciplina_id, professor_id, periodo_letivo, data_inicio, data_fim, turno, sala, vagas, status) VALUES
 (1,'ALG-2026.1-N',1,1,'2026.1','2026-02-09','2026-06-30','NOTURNO','Lab 1',40,'ENCERRADA'),
 (2,'ENG-2026.1-N',2,2,'2026.1','2026-02-09','2026-06-30','NOTURNO','Sala 201',40,'ENCERRADA'),
 (3,'POO-2026.2-N',3,1,'2026.2','2026-08-03','2026-12-12','NOTURNO','Lab 2',40,'EM_ANDAMENTO'),
 (4,'BD-2026.2-N',4,2,'2026.2','2026-08-03','2026-12-12','NOTURNO','Lab 3',40,'EM_ANDAMENTO'),
 (5,'WEB-2026.2-N',5,1,'2026.2','2026-08-03','2026-12-12','NOTURNO','Lab 4',40,'EM_ANDAMENTO')
ON CONFLICT DO NOTHING;

INSERT INTO matriculas (id, aluno_id, turma_id, data_matricula, situacao, media_final, frequencia_percentual) VALUES
 (1,1,1,'2026-02-02','APROVADO',8.50,92.50),
 (2,1,2,'2026-02-02','APROVADO',7.20,85.00),
 (3,1,3,'2026-07-20','ATIVA',NULL,NULL),
 (4,1,4,'2026-07-20','ATIVA',NULL,NULL),
 (5,1,5,'2026-07-20','ATIVA',NULL,NULL),
 (6,2,3,'2026-07-20','ATIVA',NULL,NULL)
ON CONFLICT DO NOTHING;

-- Os valores máximos de cada turma somam 10 (a média é a soma das notas).
INSERT INTO avaliacoes (id, turma_id, descricao, tipo, valor_maximo, data_avaliacao, ordem) VALUES
 (1,3,'AV1 - Prova','PROVA',4.00,'2026-09-22',1),
 (2,3,'Trabalho - Sistema Swing','TRABALHO',3.00,'2026-10-27',2),
 (3,3,'AV2 - Prova','PROVA',3.00,'2026-12-08',3),
 (4,4,'AV1 - Modelagem','PROVA',5.00,'2026-09-24',1),
 (5,4,'AV2 - SQL','PROVA',5.00,'2026-12-10',2),
 (6,5,'Projeto - Site pessoal','TRABALHO',4.00,'2026-10-15',1),
 (7,5,'Prova final','PROVA',6.00,'2026-12-03',2)
ON CONFLICT DO NOTHING;

INSERT INTO notas (matricula_id, avaliacao_id, valor, data_lancamento) VALUES
 (3,1,3.50,'2026-09-29 19:10:00'),
 (3,2,2.80,'2026-11-03 20:05:00'),
 (4,4,4.00,'2026-10-01 21:00:00'),
 (5,6,3.60,'2026-10-22 19:30:00'),
 (6,1,2.00,'2026-09-29 19:10:00')
ON CONFLICT DO NOTHING;

-- POO: 10 aulas, 1 falta (90%) | BD: 10 aulas, 4 faltas (60% -> alerta) | WEB: 8 aulas, 0 faltas
INSERT INTO frequencias (matricula_id, data_aula, presente) VALUES
 (3,'2026-08-04',true),(3,'2026-08-11',true),(3,'2026-08-18',true),(3,'2026-08-25',false),(3,'2026-09-01',true),
 (3,'2026-09-08',true),(3,'2026-09-15',true),(3,'2026-09-22',true),(3,'2026-09-29',true),(3,'2026-10-06',true),
 (4,'2026-08-06',true),(4,'2026-08-13',false),(4,'2026-08-20',true),(4,'2026-08-27',false),(4,'2026-09-03',true),
 (4,'2026-09-10',false),(4,'2026-09-17',true),(4,'2026-09-24',true),(4,'2026-10-01',false),(4,'2026-10-08',true),
 (5,'2026-08-05',true),(5,'2026-08-12',true),(5,'2026-08-19',true),(5,'2026-08-26',true),
 (5,'2026-09-02',true),(5,'2026-09-09',true),(5,'2026-09-16',true),(5,'2026-09-23',true),
 (6,'2026-08-04',true),(6,'2026-08-11',false)
ON CONFLICT DO NOTHING;

-- ids fixos acima: realinha as sequências para novos inserts não colidirem
SELECT setval(pg_get_serial_sequence('cursos','id'), (SELECT MAX(id) FROM cursos));
SELECT setval(pg_get_serial_sequence('disciplinas','id'), (SELECT MAX(id) FROM disciplinas));
SELECT setval(pg_get_serial_sequence('professores','id'), (SELECT MAX(id) FROM professores));
SELECT setval(pg_get_serial_sequence('alunos','id'), (SELECT MAX(id) FROM alunos));
SELECT setval(pg_get_serial_sequence('usuarios','id'), (SELECT MAX(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('turmas','id'), (SELECT MAX(id) FROM turmas));
SELECT setval(pg_get_serial_sequence('matriculas','id'), (SELECT MAX(id) FROM matriculas));
SELECT setval(pg_get_serial_sequence('avaliacoes','id'), (SELECT MAX(id) FROM avaliacoes));
