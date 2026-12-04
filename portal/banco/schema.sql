-- UNES - esquema PostgreSQL (Supabase). Convertido do MySQL do app desktop.
-- Idempotente: pode rodar mais de uma vez.

CREATE TABLE IF NOT EXISTS cursos (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(20) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  carga_horaria INT NOT NULL CHECK (carga_horaria > 0),
  modalidade VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL' CHECK (modalidade IN ('PRESENCIAL','EAD','HIBRIDO')),
  quantidade_semestres INT NOT NULL CHECK (quantidade_semestres BETWEEN 1 AND 20),
  status_curso VARCHAR(10) NOT NULL DEFAULT 'ATIVO' CHECK (status_curso IN ('ATIVO','INATIVO')),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disciplinas (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(20) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  carga_horaria INT NOT NULL CHECK (carga_horaria > 0),
  semestre_sugerido INT NOT NULL CHECK (semestre_sugerido BETWEEN 1 AND 20),
  curso_id INT NOT NULL REFERENCES cursos(id) ON DELETE RESTRICT,
  status_disciplina VARCHAR(10) NOT NULL DEFAULT 'ATIVO' CHECK (status_disciplina IN ('ATIVO','INATIVO')),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disciplinas_prerequisitos (
  disciplina_id INT NOT NULL REFERENCES disciplinas(id) ON DELETE CASCADE,
  prerequisito_id INT NOT NULL REFERENCES disciplinas(id) ON DELETE RESTRICT,
  PRIMARY KEY (disciplina_id, prerequisito_id),
  CHECK (disciplina_id <> prerequisito_id)
);

CREATE TABLE IF NOT EXISTS professores (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  nome_social VARCHAR(120),
  genero VARCHAR(15) NOT NULL CHECK (genero IN ('MASCULINO','FEMININO','OUTRO')),
  data_nascimento DATE NOT NULL,
  cpf VARCHAR(11) NOT NULL UNIQUE CHECK (cpf ~ '^[0-9]{11}$'),
  titulo_eleitor VARCHAR(20),
  titulacao VARCHAR(20) NOT NULL DEFAULT 'GRADUADO' CHECK (titulacao IN ('GRADUADO','ESPECIALISTA','MESTRE','DOUTOR')),
  curriculo_lattes VARCHAR(255),
  problema_saude BOOLEAN NOT NULL DEFAULT FALSE,
  descricao_problema_saude VARCHAR(255),
  deficiencia BOOLEAN NOT NULL DEFAULT FALSE,
  descricao_deficiencia VARCHAR(255),
  email VARCHAR(120) NOT NULL CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  telefone VARCHAR(20) NOT NULL,
  telefone_emergencia VARCHAR(20),
  cep VARCHAR(8) CHECK (cep ~ '^[0-9]{8}$'),
  logradouro VARCHAR(150), numero VARCHAR(10), complemento VARCHAR(60), bairro VARCHAR(80), cidade VARCHAR(80),
  uf VARCHAR(2) CHECK (uf ~ '^[A-Z]{2}$'),
  status_professor VARCHAR(10) NOT NULL DEFAULT 'ATIVO' CHECK (status_professor IN ('ATIVO','INATIVO')),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alunos (
  id SERIAL PRIMARY KEY,
  ra VARCHAR(20) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  nome_social VARCHAR(120),
  genero VARCHAR(15) NOT NULL CHECK (genero IN ('MASCULINO','FEMININO','OUTRO')),
  data_nascimento DATE NOT NULL,
  cpf VARCHAR(11) NOT NULL UNIQUE CHECK (cpf ~ '^[0-9]{11}$'),
  rg VARCHAR(20),
  titulo_eleitor VARCHAR(20),
  nome_responsavel VARCHAR(120),
  nota_enem DECIMAL(6,2) CHECK (nota_enem BETWEEN 0 AND 1000),
  possui_problema_saude BOOLEAN NOT NULL DEFAULT FALSE,
  descricao_problema_saude VARCHAR(255),
  possui_deficiencia BOOLEAN NOT NULL DEFAULT FALSE,
  descricao_deficiencia VARCHAR(255),
  email VARCHAR(120) NOT NULL CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  telefone VARCHAR(20) NOT NULL,
  telefone_emergencia VARCHAR(20),
  cep VARCHAR(8) NOT NULL CHECK (cep ~ '^[0-9]{8}$'),
  logradouro VARCHAR(150) NOT NULL,
  numero VARCHAR(10) NOT NULL,
  complemento VARCHAR(60),
  bairro VARCHAR(80) NOT NULL,
  cidade VARCHAR(80) NOT NULL,
  uf CHAR(2) NOT NULL CHECK (uf ~ '^[A-Z]{2}$'),
  curso_id INT NOT NULL REFERENCES cursos(id) ON DELETE RESTRICT,
  turno VARCHAR(12) NOT NULL CHECK (turno IN ('MATUTINO','VESPERTINO','NOTURNO')),
  data_ingresso DATE NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','TRANCADO','CANCELADO','FORMADO')),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT ck_aluno_nascimento_antes_ingresso CHECK (data_nascimento < data_ingresso)
);

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  login VARCHAR(60) NOT NULL UNIQUE,
  senha_hash VARCHAR(100) NOT NULL,
  perfil VARCHAR(12) NOT NULL CHECK (perfil IN ('SECRETARIA','PEDAGOGIA','PROFESSOR','ALUNO')),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  aluno_id INT UNIQUE REFERENCES alunos(id) ON DELETE RESTRICT,
  professor_id INT UNIQUE REFERENCES professores(id) ON DELETE RESTRICT,
  ultimo_acesso TIMESTAMP NULL,
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT ck_usuario_vinculo_do_perfil CHECK (
    (perfil = 'ALUNO' AND aluno_id IS NOT NULL AND professor_id IS NULL) OR
    (perfil = 'PROFESSOR' AND professor_id IS NOT NULL AND aluno_id IS NULL) OR
    (perfil IN ('SECRETARIA','PEDAGOGIA') AND aluno_id IS NULL AND professor_id IS NULL))
);

CREATE TABLE IF NOT EXISTS turmas (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(30) NOT NULL UNIQUE,
  disciplina_id INT NOT NULL REFERENCES disciplinas(id) ON DELETE RESTRICT,
  professor_id INT NOT NULL REFERENCES professores(id) ON DELETE RESTRICT,
  periodo_letivo VARCHAR(6) NOT NULL CHECK (periodo_letivo ~ '^[0-9]{4}\.[12]$'),
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  turno VARCHAR(12) NOT NULL CHECK (turno IN ('MATUTINO','VESPERTINO','NOTURNO')),
  sala VARCHAR(20),
  vagas INT NOT NULL CHECK (vagas > 0),
  media_aprovacao DECIMAL(4,2) NOT NULL DEFAULT 6.00 CHECK (media_aprovacao BETWEEN 0 AND 10),
  frequencia_minima DECIMAL(5,2) NOT NULL DEFAULT 75.00 CHECK (frequencia_minima BETWEEN 0 AND 100),
  status VARCHAR(15) NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA','EM_ANDAMENTO','ENCERRADA')),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT ck_turma_periodo CHECK (data_fim > data_inicio)
);

CREATE TABLE IF NOT EXISTS matriculas (
  id SERIAL PRIMARY KEY,
  aluno_id INT NOT NULL REFERENCES alunos(id) ON DELETE RESTRICT,
  turma_id INT NOT NULL REFERENCES turmas(id) ON DELETE RESTRICT,
  data_matricula DATE NOT NULL DEFAULT CURRENT_DATE,
  situacao VARCHAR(12) NOT NULL DEFAULT 'ATIVA' CHECK (situacao IN ('ATIVA','TRANCADA','CANCELADA','APROVADO','REPROVADO')),
  media_final DECIMAL(4,2) CHECK (media_final BETWEEN 0 AND 10),
  frequencia_percentual DECIMAL(5,2) CHECK (frequencia_percentual BETWEEN 0 AND 100),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_matricula_aluno_turma UNIQUE (aluno_id, turma_id)
);

CREATE TABLE IF NOT EXISTS avaliacoes (
  id SERIAL PRIMARY KEY,
  turma_id INT NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
  descricao VARCHAR(80) NOT NULL,
  tipo VARCHAR(15) NOT NULL DEFAULT 'PROVA' CHECK (tipo IN ('PROVA','TRABALHO','SEMINARIO','OUTRO')),
  valor_maximo DECIMAL(5,2) NOT NULL CHECK (valor_maximo > 0),
  data_avaliacao DATE NOT NULL,
  ordem INT NOT NULL DEFAULT 1 CHECK (ordem > 0),
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_avaliacao_turma_descricao UNIQUE (turma_id, descricao)
);

CREATE TABLE IF NOT EXISTS notas (
  id SERIAL PRIMARY KEY,
  matricula_id INT NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE,
  avaliacao_id INT NOT NULL REFERENCES avaliacoes(id) ON DELETE CASCADE,
  valor DECIMAL(5,2) NOT NULL CHECK (valor >= 0),
  data_lancamento TIMESTAMP NOT NULL DEFAULT now(),
  lancada_por_usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  CONSTRAINT uq_nota_matricula_avaliacao UNIQUE (matricula_id, avaliacao_id)
);

CREATE TABLE IF NOT EXISTS frequencias (
  id SERIAL PRIMARY KEY,
  matricula_id INT NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE,
  data_aula DATE NOT NULL,
  presente BOOLEAN NOT NULL,
  registrado_por_usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_frequencia_matricula_data UNIQUE (matricula_id, data_aula)
);

CREATE TABLE IF NOT EXISTS documentos (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('COMPROVANTE_RESIDENCIA','COMPROVANTE_RENDA','CDI','ANTECEDENTES_CRIMINAIS','HISTORICO_ESCOLAR','DIPLOMA_GRADUACAO','HISTORICO_ACADEMICO')),
  caminho_arquivo TEXT NOT NULL,
  data_envio TIMESTAMP NOT NULL DEFAULT now(),
  aluno_id INT REFERENCES alunos(id) ON DELETE CASCADE,
  professor_id INT REFERENCES professores(id) ON DELETE CASCADE,
  CONSTRAINT ck_documento_um_dono CHECK ((aluno_id IS NOT NULL AND professor_id IS NULL) OR (aluno_id IS NULL AND professor_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS auditoria (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  acao VARCHAR(30) NOT NULL,
  entidade VARCHAR(40) NOT NULL,
  registro_id BIGINT,
  data_hora TIMESTAMP NOT NULL DEFAULT now(),
  detalhes TEXT
);

CREATE INDEX IF NOT EXISTS idx_disciplinas_curso ON disciplinas (curso_id);
CREATE INDEX IF NOT EXISTS idx_alunos_curso ON alunos (curso_id);
CREATE INDEX IF NOT EXISTS idx_alunos_nome ON alunos (nome);
CREATE INDEX IF NOT EXISTS idx_matriculas_aluno ON matriculas (aluno_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_turma ON matriculas (turma_id);
CREATE INDEX IF NOT EXISTS idx_avaliacoes_turma ON avaliacoes (turma_id);
CREATE INDEX IF NOT EXISTS idx_notas_matricula ON notas (matricula_id);
CREATE INDEX IF NOT EXISTS idx_frequencias_matricula ON frequencias (matricula_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_entidade ON auditoria (entidade, registro_id);

-- Supabase expõe as tabelas pela API REST pública. Este portal só usa conexão direta com o banco,
-- então ligamos o RLS (sem políticas) para a API REST do Supabase não devolver nada a ninguém.
ALTER TABLE cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinas_prerequisitos ENABLE ROW LEVEL SECURITY;
ALTER TABLE professores ENABLE ROW LEVEL SECURITY;
ALTER TABLE alunos ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE turmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE matriculas ENABLE ROW LEVEL SECURITY;
ALTER TABLE avaliacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas ENABLE ROW LEVEL SECURITY;
ALTER TABLE frequencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria ENABLE ROW LEVEL SECURITY;
