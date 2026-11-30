create database unes;

 use unes;

create table cursos(
	id int auto_increment primary key,
	codigo varchar(20) not null unique,
	nome varchar(120) NOT NULL,
	carga_horaria int not null check (carga_horaria > 0),
	modalidade varchar(20) not null default 'PRESENCIAL' check (modalidade IN ('PRESENCIAL', 'EAD', 'HIBRIDO')),
	quantidade_semestres int not null check (quantidade_semestres between 1 and 20),
	status_curso varchar(10) not null default 'ATIVO' check (status_curso in ('ATIVO', 'INATIVO')),
	criado_em timestamp not null default now(),
	atualizado_em timestamp not null default now()
) COMMENT = 'Cursos ofertados pela UNES. Nunca apagar: inativar (RN09).';

CREATE TABLE disciplinas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nome VARCHAR(120) NOT NULL,
    carga_horaria INT NOT NULL
        CHECK (carga_horaria > 0),
    semestre_sugerido INT NOT NULL
        CHECK (semestre_sugerido BETWEEN 1 AND 20),
    curso_id INT NOT NULL,
    status_disciplina VARCHAR(10) NOT NULL DEFAULT 'ATIVO'
        CHECK (status_disciplina IN ('ATIVO', 'INATIVO')),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_disciplina_curso
        FOREIGN KEY (curso_id)
        REFERENCES cursos(id)
        ON DELETE RESTRICT
);


CREATE TABLE disciplinas_prerequisitos (
    disciplina_id INT NOT NULL,
    prerequisito_id INT NOT NULL,
    PRIMARY KEY (disciplina_id, prerequisito_id),
    CONSTRAINT fk_disciplina_prerequisito
        FOREIGN KEY (disciplina_id)
        REFERENCES disciplinas(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_prerequisito_disciplina
        FOREIGN KEY (prerequisito_id)
        REFERENCES disciplinas(id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_disciplina_nao_e_proprio_prerequisito
        CHECK (disciplina_id <> prerequisito_id)
) COMMENT = 'Regra da UNES: reprovado numa disciplina, não cursa outra que depende dela';

CREATE TABLE professores (
	id INT auto_increment primary KEY,
    nome 			varchar(120) not null,
    nome_social		Varchar(120),
	genero			varchar(15) not null
		check (genero IN ('MASCULINO', 'FEMININO', 'OUTRO')),
	data_nascimento	date not null,
	cpf				varchar(11) not null
		unique CHECK (cpf REGEXP '^[0-9]{11}$'),
	titulo_eleitor	varchar(20),
    titulacao		varchar(20) not null default 'GRADUADO'
		check (titulacao in ('GRADUADO', 'ESPECIALISTA', 'MESTRE', 'DOUTOR')),
	curriculo_lattes	varchar(255),
	problema_saude	boolean not null default false,
    descricao_problema_saude	varchar(255),
    deficiencia		boolean NOT NULL default FALSE,
    descricao_deficiencia	varchar(255),
    email			varchar(120) not null check (email REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
    telefone		varchar(20) not null,
    telefone_emergencia	varchar(20),
    cep				varchar(8) check (cep REGEXP '^[0-9]{8}$'),
    logradouro 		varchar(150),
    numero			varchar(10),
    complemento		varchar(60),
    bairro			varchar(80),
    cidade			varchar(80),
    uf				varchar(2)	check(uf regexp '^[A-Z]{2}$'),
    status_professor	varchar(10)	not null default 'ATIVO' 
		CHECK (status_professor in ('ATIVO', 'INATIVO')),
    criado_em		timestamp not null default now(),
    atualizado_em	timestamp not null default now()
) comment = 'Dado pessoal sensível (LGPD art. 5º, II). Só perfis administrativos podem ler.';


CREATE TABLE alunos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ra VARCHAR(20) NOT NULL UNIQUE,
    nome VARCHAR(120) NOT NULL,
    nome_social VARCHAR(120),
    genero VARCHAR(15) NOT NULL
        CHECK (genero IN ('MASCULINO', 'FEMININO', 'OUTRO')),
    data_nascimento DATE NOT NULL,
    cpf VARCHAR(11) NOT NULL UNIQUE
        CHECK (cpf REGEXP '^[0-9]{11}$'),
    rg VARCHAR(20),
    titulo_eleitor VARCHAR(20),
    nome_responsavel VARCHAR(120),
    nota_enem DECIMAL(6,2)
        CHECK (nota_enem BETWEEN 0 AND 1000),
    possui_problema_saude BOOLEAN NOT NULL DEFAULT FALSE,
    descricao_problema_saude VARCHAR(255),
    possui_deficiencia BOOLEAN NOT NULL DEFAULT FALSE,
    descricao_deficiencia VARCHAR(255),
    email VARCHAR(120) NOT NULL
        CHECK (email REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
    telefone VARCHAR(20) NOT NULL,
    telefone_emergencia VARCHAR(20),
    cep VARCHAR(8) NOT NULL
        CHECK (cep REGEXP '^[0-9]{8}$'),
    logradouro VARCHAR(150) NOT NULL,
    numero VARCHAR(10) NOT NULL,
    complemento VARCHAR(60),
    bairro VARCHAR(80) NOT NULL,
    cidade VARCHAR(80) NOT NULL,
    uf CHAR(2) NOT NULL
        CHECK (uf REGEXP '^[A-Z]{2}$'),
    curso_id INT NOT NULL,
    turno VARCHAR(12) NOT NULL
        CHECK (turno IN ('MATUTINO', 'VESPERTINO', 'NOTURNO')),
    data_ingresso DATE NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'ATIVO'
        CHECK (status IN ('ATIVO', 'TRANCADO', 'CANCELADO', 'FORMADO')),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_aluno_curso
        FOREIGN KEY (curso_id)
        REFERENCES cursos(id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_aluno_nascimento_antes_ingresso
        CHECK (data_nascimento < data_ingresso)
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    login VARCHAR(60) NOT NULL UNIQUE,
    senha_hash VARCHAR(100) NOT NULL,
    perfil VARCHAR(12) NOT NULL
        CHECK (perfil IN ('SECRETARIA', 'PEDAGOGIA', 'PROFESSOR', 'ALUNO')),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    aluno_id INT UNIQUE,
    professor_id INT UNIQUE,
    ultimo_acesso TIMESTAMP NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuario_aluno
        FOREIGN KEY (aluno_id)
        REFERENCES alunos(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_usuario_professor
        FOREIGN KEY (professor_id)
        REFERENCES professores(id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_usuario_vinculo_do_perfil CHECK (
        (perfil = 'ALUNO'
            AND aluno_id IS NOT NULL
            AND professor_id IS NULL)
        OR
        (perfil = 'PROFESSOR'
            AND professor_id IS NOT NULL
            AND aluno_id IS NULL)
        OR
        (perfil IN ('SECRETARIA', 'PEDAGOGIA')
            AND aluno_id IS NULL
            AND professor_id IS NULL)
    )
);

CREATE TABLE turmas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(30) NOT NULL UNIQUE,
    disciplina_id INT NOT NULL,
    professor_id INT NOT NULL,
    periodo_letivo VARCHAR(6) NOT NULL
        CHECK (periodo_letivo REGEXP '^[0-9]{4}\\.[12]$'),
    data_inicio DATE NOT NULL,
    data_fim DATE NOT NULL,
    turno VARCHAR(12) NOT NULL
        CHECK (turno IN ('MATUTINO', 'VESPERTINO', 'NOTURNO')),
    sala VARCHAR(20),
    vagas INT NOT NULL
        CHECK (vagas > 0),
    media_aprovacao DECIMAL(4,2) NOT NULL DEFAULT 6.00
        CHECK (media_aprovacao BETWEEN 0 AND 10),
    frequencia_minima DECIMAL(5,2) NOT NULL DEFAULT 75.00
        CHECK (frequencia_minima BETWEEN 0 AND 100),
    status VARCHAR(15) NOT NULL DEFAULT 'ABERTA'
        CHECK (status IN ('ABERTA', 'EM_ANDAMENTO', 'ENCERRADA')),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_turma_disciplina
        FOREIGN KEY (disciplina_id)
        REFERENCES disciplinas(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_turma_professor
        FOREIGN KEY (professor_id)
        REFERENCES professores(id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_turma_periodo
        CHECK (data_fim > data_inicio)
);

CREATE TABLE matriculas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    aluno_id INT NOT NULL,
    turma_id INT NOT NULL,
    data_matricula DATE NOT NULL DEFAULT (CURRENT_DATE),
    situacao VARCHAR(12) NOT NULL DEFAULT 'ATIVA'
        CHECK (
            situacao IN (
                'ATIVA',
                'TRANCADA',
                'CANCELADA',
                'APROVADO',
                'REPROVADO'
            )
        ),

    media_final DECIMAL(4,2)
        CHECK (media_final BETWEEN 0 AND 10),
    frequencia_percentual DECIMAL(5,2)
        CHECK (frequencia_percentual BETWEEN 0 AND 100),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_matricula_aluno
        FOREIGN KEY (aluno_id)
        REFERENCES alunos(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_matricula_turma
        FOREIGN KEY (turma_id)
        REFERENCES turmas(id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_matricula_aluno_turma
        UNIQUE (aluno_id, turma_id)
);

CREATE TABLE avaliacoes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    turma_id INT NOT NULL,
    descricao VARCHAR(80) NOT NULL,
    tipo VARCHAR(15) NOT NULL DEFAULT 'PROVA'
        CHECK (
            tipo IN (
                'PROVA',
                'TRABALHO',
                'SEMINARIO',
                'OUTRO'
            )
        ),
    valor_maximo DECIMAL(5,2) NOT NULL
        CHECK (valor_maximo > 0),
    data_avaliacao DATE NOT NULL,
    ordem INT NOT NULL DEFAULT 1
        CHECK (ordem > 0),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_avaliacao_turma
        FOREIGN KEY (turma_id)
        REFERENCES turmas(id)
        ON DELETE CASCADE,
    CONSTRAINT uq_avaliacao_turma_descricao
        UNIQUE (turma_id, descricao)
);

CREATE TABLE notas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    matricula_id INT NOT NULL,
    avaliacao_id INT NOT NULL,
    valor DECIMAL(5,2) NOT NULL
        CHECK (valor >= 0),
    data_lancamento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lancada_por_usuario_id INT,
    CONSTRAINT fk_nota_matricula
        FOREIGN KEY (matricula_id)
        REFERENCES matriculas(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_nota_avaliacao
        FOREIGN KEY (avaliacao_id)
        REFERENCES avaliacoes(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_nota_usuario
        FOREIGN KEY (lancada_por_usuario_id)
        REFERENCES usuarios(id)
        ON DELETE SET NULL,
    CONSTRAINT uq_nota_matricula_avaliacao
        UNIQUE (matricula_id, avaliacao_id)
);

CREATE TABLE frequencias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    matricula_id INT NOT NULL,
    data_aula DATE NOT NULL,
    presente BOOLEAN NOT NULL,
    registrado_por_usuario_id INT,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_frequencia_matricula
        FOREIGN KEY (matricula_id)
        REFERENCES matriculas(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_frequencia_usuario
        FOREIGN KEY (registrado_por_usuario_id)
        REFERENCES usuarios(id)
        ON DELETE SET NULL,
    CONSTRAINT uq_frequencia_matricula_data
        UNIQUE (matricula_id, data_aula)
);

CREATE TABLE documentos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tipo VARCHAR(30) NOT NULL
        CHECK (
            tipo IN (
                'COMPROVANTE_RESIDENCIA',
                'COMPROVANTE_RENDA',
                'CDI',
                'ANTECEDENTES_CRIMINAIS',
                'HISTORICO_ESCOLAR',
                'DIPLOMA_GRADUACAO',
                'HISTORICO_ACADEMICO'
            )
        ),
    caminho_arquivo TEXT NOT NULL,
    data_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    aluno_id INT,
    professor_id INT,
    CONSTRAINT fk_documento_aluno
        FOREIGN KEY (aluno_id)
        REFERENCES alunos(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_documento_professor
        FOREIGN KEY (professor_id)
        REFERENCES professores(id)
        ON DELETE CASCADE,
    CONSTRAINT ck_documento_um_dono CHECK (
        (aluno_id IS NOT NULL AND professor_id IS NULL)
        OR
        (aluno_id IS NULL AND professor_id IS NOT NULL)
    )
);

CREATE TABLE auditoria (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT,
    acao VARCHAR(30) NOT NULL,
    entidade VARCHAR(40) NOT NULL,
    registro_id BIGINT,
    data_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    detalhes TEXT,
    CONSTRAINT fk_auditoria_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE SET NULL
);

CREATE INDEX idx_disciplinas_curso
    ON disciplinas (curso_id);

CREATE INDEX idx_alunos_curso
    ON alunos (curso_id);

CREATE INDEX idx_alunos_nome
    ON alunos (nome);

CREATE INDEX idx_alunos_status
    ON alunos (status);

CREATE INDEX idx_professores_nome
    ON professores (nome);

CREATE INDEX idx_turmas_disciplina
    ON turmas (disciplina_id);

CREATE INDEX idx_turmas_professor
    ON turmas (professor_id);

CREATE INDEX idx_turmas_periodo
    ON turmas (periodo_letivo);

CREATE INDEX idx_matriculas_aluno
    ON matriculas (aluno_id);

CREATE INDEX idx_matriculas_turma
    ON matriculas (turma_id);

CREATE INDEX idx_avaliacoes_turma
    ON avaliacoes (turma_id);

CREATE INDEX idx_notas_matricula
    ON notas (matricula_id);

CREATE INDEX idx_notas_avaliacao
    ON notas (avaliacao_id);

CREATE INDEX idx_frequencias_matricula
    ON frequencias (matricula_id);

CREATE INDEX idx_frequencias_data
    ON frequencias (data_aula);

CREATE INDEX idx_documentos_aluno
    ON documentos (aluno_id);

CREATE INDEX idx_documentos_professor
    ON documentos (professor_id);

CREATE INDEX idx_auditoria_entidade
    ON auditoria (entidade, registro_id);

CREATE INDEX idx_auditoria_data
    ON auditoria (data_hora);