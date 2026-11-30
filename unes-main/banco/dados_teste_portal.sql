-- =====================================================================
-- UNES - Dados de teste para o Portal do Aluno (site + app)
-- Rode DEPOIS do script de criação do banco (DataBaseMySQL.txt).
-- Pode rodar em um banco que já tem dados: usa códigos próprios e
-- INSERT IGNORE, então não duplica se rodar duas vezes.
--
-- Logins criados (perfil ALUNO), senha de todos: unes2026
--   2026001 -> Ana Beatriz Rocha
--   2026002 -> Bruno Lima Carvalho
-- =====================================================================
USE unes;
SET NAMES utf8mb4;

-- ---------------------------------------------------------------- cursos
INSERT IGNORE INTO cursos (codigo, nome, carga_horaria, modalidade, quantidade_semestres) VALUES
 ('ADS', 'Análise e Desenvolvimento de Sistemas', 2400, 'PRESENCIAL', 5),
 ('RED', 'Redes de Computadores', 2000, 'HIBRIDO', 4),
 ('GTI', 'Gestão da Tecnologia da Informação', 2000, 'EAD', 4);

SET @ads := (SELECT id FROM cursos WHERE codigo = 'ADS');

-- ----------------------------------------------------------- disciplinas
INSERT IGNORE INTO disciplinas (codigo, nome, carga_horaria, semestre_sugerido, curso_id) VALUES
 ('ALG101', 'Algoritmos e Lógica de Programação', 80, 1, @ads),
 ('ENG101', 'Engenharia de Software', 60, 1, @ads),
 ('POO201', 'Programação Orientada a Objetos', 80, 2, @ads),
 ('BD201',  'Banco de Dados', 80, 2, @ads),
 ('WEB201', 'Desenvolvimento Web', 80, 2, @ads);

INSERT IGNORE INTO disciplinas_prerequisitos (disciplina_id, prerequisito_id)
SELECT d.id, p.id FROM disciplinas d JOIN disciplinas p ON p.codigo = 'ALG101' WHERE d.codigo = 'POO201';

-- ----------------------------------------------------------- professores
INSERT IGNORE INTO professores (nome, genero, data_nascimento, cpf, titulacao, email, telefone) VALUES
 ('Marina Prado Antunes', 'FEMININO', '1985-03-14', '90000000001', 'MESTRE', 'marina.antunes@unes.edu.br', '31990000001'),
 ('Carlos Eduardo Nunes', 'MASCULINO', '1979-11-02', '90000000002', 'DOUTOR', 'carlos.nunes@unes.edu.br', '31990000002');

SET @marina := (SELECT id FROM professores WHERE cpf = '90000000001');
SET @carlos := (SELECT id FROM professores WHERE cpf = '90000000002');

-- ---------------------------------------------------------------- alunos
INSERT IGNORE INTO alunos (ra, nome, genero, data_nascimento, cpf, email, telefone, cep, logradouro, numero,
                           bairro, cidade, uf, curso_id, turno, data_ingresso) VALUES
 ('2026001', 'Ana Beatriz Rocha', 'FEMININO', '2005-06-21', '80000000001', 'ana.rocha@aluno.unes.edu.br',
  '31980000001', '32600000', 'Rua das Acácias', '120', 'Centro', 'Betim', 'MG', @ads, 'NOTURNO', '2026-02-02'),
 ('2026002', 'Bruno Lima Carvalho', 'MASCULINO', '2004-09-10', '80000000002', 'bruno.carvalho@aluno.unes.edu.br',
  '31980000002', '32600000', 'Av. Governador Valadares', '45', 'Centro', 'Betim', 'MG', @ads, 'NOTURNO', '2026-02-02');

SET @ana   := (SELECT id FROM alunos WHERE ra = '2026001');
SET @bruno := (SELECT id FROM alunos WHERE ra = '2026002');

-- ---------------------------------------- usuários do portal (senha: unes2026)
-- Hash PBKDF2 gerado pelo próprio SenhaUtil.gerarHash("unes2026") do projeto.
INSERT IGNORE INTO usuarios (login, senha_hash, perfil, aluno_id) VALUES
 ('2026001', '120000:nXIq0PRezAREBndMR2//iQ==:aWGCyA8p52Qv4jcGu5FfEdCYHzXobZTPv6BKAZo65O0=', 'ALUNO', @ana),
 ('2026002', '120000:nXIq0PRezAREBndMR2//iQ==:aWGCyA8p52Qv4jcGu5FfEdCYHzXobZTPv6BKAZo65O0=', 'ALUNO', @bruno);

-- ---------------------------------------------------------------- turmas
INSERT IGNORE INTO turmas (codigo, disciplina_id, professor_id, periodo_letivo, data_inicio, data_fim, turno, sala, vagas, status)
SELECT x.codigo, d.id, x.prof, x.periodo, x.ini, x.fim, 'NOTURNO', x.sala, 40, x.status
  FROM (SELECT 'ALG-2026.1-N' AS codigo, 'ALG101' AS disc, @marina AS prof, '2026.1' AS periodo,
               DATE '2026-02-09' AS ini, DATE '2026-06-30' AS fim, 'Lab 1' AS sala, 'ENCERRADA' AS status
        UNION ALL SELECT 'ENG-2026.1-N', 'ENG101', @carlos, '2026.1', DATE '2026-02-09', DATE '2026-06-30', 'Sala 201', 'ENCERRADA'
        UNION ALL SELECT 'POO-2026.2-N', 'POO201', @marina, '2026.2', DATE '2026-08-03', DATE '2026-12-12', 'Lab 2', 'EM_ANDAMENTO'
        UNION ALL SELECT 'BD-2026.2-N',  'BD201',  @carlos, '2026.2', DATE '2026-08-03', DATE '2026-12-12', 'Lab 3', 'EM_ANDAMENTO'
        UNION ALL SELECT 'WEB-2026.2-N', 'WEB201', @marina, '2026.2', DATE '2026-08-03', DATE '2026-12-12', 'Lab 4', 'EM_ANDAMENTO') x
  JOIN disciplinas d ON d.codigo = x.disc;

SET @t_alg := (SELECT id FROM turmas WHERE codigo = 'ALG-2026.1-N');
SET @t_eng := (SELECT id FROM turmas WHERE codigo = 'ENG-2026.1-N');
SET @t_poo := (SELECT id FROM turmas WHERE codigo = 'POO-2026.2-N');
SET @t_bd  := (SELECT id FROM turmas WHERE codigo = 'BD-2026.2-N');
SET @t_web := (SELECT id FROM turmas WHERE codigo = 'WEB-2026.2-N');

-- ------------------------------------------------------------ matrículas
INSERT IGNORE INTO matriculas (aluno_id, turma_id, data_matricula, situacao, media_final, frequencia_percentual) VALUES
 (@ana,   @t_alg, '2026-02-02', 'APROVADO', 8.50, 92.50),
 (@ana,   @t_eng, '2026-02-02', 'APROVADO', 7.20, 85.00),
 (@ana,   @t_poo, '2026-07-20', 'ATIVA', NULL, NULL),
 (@ana,   @t_bd,  '2026-07-20', 'ATIVA', NULL, NULL),
 (@ana,   @t_web, '2026-07-20', 'ATIVA', NULL, NULL),
 (@bruno, @t_poo, '2026-07-20', 'ATIVA', NULL, NULL);

SET @m_poo   := (SELECT id FROM matriculas WHERE aluno_id = @ana AND turma_id = @t_poo);
SET @m_bd    := (SELECT id FROM matriculas WHERE aluno_id = @ana AND turma_id = @t_bd);
SET @m_web   := (SELECT id FROM matriculas WHERE aluno_id = @ana AND turma_id = @t_web);
SET @m_bruno := (SELECT id FROM matriculas WHERE aluno_id = @bruno AND turma_id = @t_poo);

-- ------------------------------------------------------------ avaliações
-- Os valores máximos de cada turma somam 10 (a média é a soma das notas).
INSERT IGNORE INTO avaliacoes (turma_id, descricao, tipo, valor_maximo, data_avaliacao, ordem) VALUES
 (@t_poo, 'AV1 - Prova',             'PROVA',    4.00, '2026-09-22', 1),
 (@t_poo, 'Trabalho - Sistema Swing','TRABALHO', 3.00, '2026-10-27', 2),
 (@t_poo, 'AV2 - Prova',             'PROVA',    3.00, '2026-12-08', 3),
 (@t_bd,  'AV1 - Modelagem',         'PROVA',    5.00, '2026-09-24', 1),
 (@t_bd,  'AV2 - SQL',               'PROVA',    5.00, '2026-12-10', 2),
 (@t_web, 'Projeto - Site pessoal',  'TRABALHO', 4.00, '2026-10-15', 1),
 (@t_web, 'Prova final',             'PROVA',    6.00, '2026-12-03', 2);

-- ----------------------------------------------------------------- notas
INSERT IGNORE INTO notas (matricula_id, avaliacao_id, valor, data_lancamento)
SELECT x.mat, a.id, x.valor, x.quando
  FROM (SELECT @m_poo AS mat, @t_poo AS turma, 'AV1 - Prova' AS descr, 3.50 AS valor, TIMESTAMP '2026-09-29 19:10:00' AS quando
        UNION ALL SELECT @m_poo, @t_poo, 'Trabalho - Sistema Swing', 2.80, TIMESTAMP '2026-11-03 20:05:00'
        UNION ALL SELECT @m_bd,  @t_bd,  'AV1 - Modelagem', 4.00, TIMESTAMP '2026-10-01 21:00:00'
        UNION ALL SELECT @m_web, @t_web, 'Projeto - Site pessoal', 3.60, TIMESTAMP '2026-10-22 19:30:00'
        UNION ALL SELECT @m_bruno, @t_poo, 'AV1 - Prova', 2.00, TIMESTAMP '2026-09-29 19:10:00') x
  JOIN avaliacoes a ON a.turma_id = x.turma AND a.descricao = x.descr;

-- ------------------------------------------------------------ frequência
-- POO: 10 aulas, 1 falta (90%) | BD: 10 aulas, 4 faltas (60% -> alerta) | WEB: 8 aulas, 0 faltas
INSERT IGNORE INTO frequencias (matricula_id, data_aula, presente) VALUES
 (@m_poo,'2026-08-04',1),(@m_poo,'2026-08-11',1),(@m_poo,'2026-08-18',1),(@m_poo,'2026-08-25',0),(@m_poo,'2026-09-01',1),
 (@m_poo,'2026-09-08',1),(@m_poo,'2026-09-15',1),(@m_poo,'2026-09-22',1),(@m_poo,'2026-09-29',1),(@m_poo,'2026-10-06',1),
 (@m_bd,'2026-08-06',1),(@m_bd,'2026-08-13',0),(@m_bd,'2026-08-20',1),(@m_bd,'2026-08-27',0),(@m_bd,'2026-09-03',1),
 (@m_bd,'2026-09-10',0),(@m_bd,'2026-09-17',1),(@m_bd,'2026-09-24',1),(@m_bd,'2026-10-01',0),(@m_bd,'2026-10-08',1),
 (@m_web,'2026-08-05',1),(@m_web,'2026-08-12',1),(@m_web,'2026-08-19',1),(@m_web,'2026-08-26',1),
 (@m_web,'2026-09-02',1),(@m_web,'2026-09-09',1),(@m_web,'2026-09-16',1),(@m_web,'2026-09-23',1),
 (@m_bruno,'2026-08-04',1),(@m_bruno,'2026-08-11',0);
