# Modelo entidade-relacionamento

As 13 tabelas do banco `unes`, a partir de [`unes-main/banco/schema.sql`](../../unes-main/banco/schema.sql). Traço duplo é obrigatório, círculo é opcional.

```mermaid
erDiagram
    CURSOS ||--o{ DISCIPLINAS : possui
    CURSOS ||--o{ ALUNOS : matricula
    DISCIPLINAS ||--o{ DISCIPLINAS_PREREQUISITOS : "tem pre-requisito"
    DISCIPLINAS ||--o{ DISCIPLINAS_PREREQUISITOS : "e exigida por"
    DISCIPLINAS ||--o{ TURMAS : "e ofertada em"
    PROFESSORES ||--o{ TURMAS : ministra
    ALUNOS ||--o{ MATRICULAS : "matricula-se em"
    TURMAS ||--o{ MATRICULAS : recebe
    TURMAS ||--o{ AVALIACOES : aplica
    MATRICULAS ||--o{ NOTAS : recebe
    AVALIACOES ||--o{ NOTAS : gera
    MATRICULAS ||--o{ FREQUENCIAS : registra
    ALUNOS |o--o| USUARIOS : "possui login"
    PROFESSORES |o--o| USUARIOS : "possui login"
    USUARIOS |o--o{ NOTAS : lanca
    USUARIOS |o--o{ FREQUENCIAS : registra
    USUARIOS |o--o{ AUDITORIA : gera
    ALUNOS |o--o{ DOCUMENTOS : envia
    PROFESSORES |o--o{ DOCUMENTOS : envia

    CURSOS {
        int id PK
        varchar codigo UK
        varchar nome
        int carga_horaria "maior que 0"
        varchar modalidade "PRESENCIAL, EAD ou HIBRIDO"
        int quantidade_semestres "de 1 a 20"
        varchar status_curso "ATIVO ou INATIVO"
        timestamp criado_em
        timestamp atualizado_em "nao atualiza sozinho"
    }
    DISCIPLINAS {
        int id PK
        varchar codigo UK
        varchar nome
        int carga_horaria "maior que 0"
        int semestre_sugerido "de 1 a 20"
        int curso_id FK
        varchar status_disciplina "ATIVO ou INATIVO"
        timestamp criado_em
        timestamp atualizado_em
    }
    DISCIPLINAS_PREREQUISITOS {
        int disciplina_id PK "nao pode ser o proprio prerequisito"
        int prerequisito_id PK
    }
    PROFESSORES {
        int id PK
        varchar nome
        varchar nome_social "opcional"
        varchar genero "MASCULINO, FEMININO ou OUTRO"
        date data_nascimento
        varchar cpf UK "11 digitos"
        varchar titulo_eleitor "opcional"
        varchar titulacao "GRADUADO, ESPECIALISTA, MESTRE ou DOUTOR"
        varchar curriculo_lattes "opcional"
        boolean problema_saude
        varchar descricao_problema_saude "opcional"
        boolean deficiencia
        varchar descricao_deficiencia "opcional"
        varchar email
        varchar telefone
        varchar telefone_emergencia "opcional"
        varchar cep "opcional, 8 digitos"
        varchar logradouro "opcional"
        varchar numero "opcional"
        varchar complemento "opcional"
        varchar bairro "opcional"
        varchar cidade "opcional"
        varchar uf "opcional, 2 letras maiusculas"
        varchar status_professor "ATIVO ou INATIVO"
        timestamp criado_em
        timestamp atualizado_em "nao atualiza sozinho"
    }
    ALUNOS {
        int id PK
        varchar ra UK
        varchar nome
        varchar nome_social "opcional"
        varchar genero "MASCULINO, FEMININO ou OUTRO"
        date data_nascimento "anterior ao ingresso"
        varchar cpf UK "11 digitos"
        varchar rg "opcional"
        varchar titulo_eleitor "opcional"
        varchar nome_responsavel "opcional"
        decimal nota_enem "opcional, de 0 a 1000"
        boolean possui_problema_saude
        varchar descricao_problema_saude "opcional"
        boolean possui_deficiencia
        varchar descricao_deficiencia "opcional"
        varchar email
        varchar telefone
        varchar telefone_emergencia "opcional"
        varchar cep "8 digitos"
        varchar logradouro
        varchar numero
        varchar complemento "opcional"
        varchar bairro
        varchar cidade
        char uf "2 letras maiusculas"
        int curso_id FK
        varchar turno "MATUTINO, VESPERTINO ou NOTURNO"
        date data_ingresso
        varchar status "ATIVO, TRANCADO, CANCELADO ou FORMADO"
        timestamp criado_em
        timestamp atualizado_em
    }
    USUARIOS {
        int id PK
        varchar login UK
        varchar senha_hash
        varchar perfil "SECRETARIA, PEDAGOGIA, PROFESSOR ou ALUNO"
        boolean ativo
        int aluno_id FK "unico, so p/ perfil ALUNO"
        int professor_id FK "unico, so p/ perfil PROFESSOR"
        timestamp ultimo_acesso "opcional"
        timestamp criado_em
        timestamp atualizado_em
    }
    TURMAS {
        int id PK
        varchar codigo UK
        int disciplina_id FK
        int professor_id FK
        varchar periodo_letivo "formato AAAA.1 ou AAAA.2"
        date data_inicio
        date data_fim "posterior ao inicio"
        varchar turno "MATUTINO, VESPERTINO ou NOTURNO"
        varchar sala "opcional"
        int vagas "maior que 0"
        decimal media_aprovacao "padrao 6.00, de 0 a 10"
        decimal frequencia_minima "padrao 75.00, de 0 a 100"
        varchar status "ABERTA, EM_ANDAMENTO ou ENCERRADA"
        timestamp criado_em
        timestamp atualizado_em
    }
    MATRICULAS {
        int id PK
        int aluno_id FK
        int turma_id FK
        date data_matricula "padrao hoje"
        varchar situacao "ATIVA, TRANCADA, CANCELADA, APROVADO ou REPROVADO"
        decimal media_final "opcional, de 0 a 10"
        decimal frequencia_percentual "opcional, de 0 a 100"
        timestamp criado_em
        timestamp atualizado_em
    }
    AVALIACOES {
        int id PK
        int turma_id FK
        varchar descricao "unico por turma"
        varchar tipo "PROVA, TRABALHO, SEMINARIO ou OUTRO"
        decimal valor_maximo "maior que 0"
        date data_avaliacao
        int ordem "padrao 1, maior que 0"
        timestamp criado_em
    }
    NOTAS {
        int id PK
        int matricula_id FK
        int avaliacao_id FK
        decimal valor "maior ou igual a 0"
        timestamp data_lancamento
        int lancada_por_usuario_id FK "opcional"
    }
    FREQUENCIAS {
        int id PK
        int matricula_id FK
        date data_aula
        boolean presente
        int registrado_por_usuario_id FK "opcional"
        timestamp criado_em
    }
    DOCUMENTOS {
        int id PK
        varchar tipo "residencia, renda, CDI, antecedentes, hist. escolar, diploma ou hist. academico"
        text caminho_arquivo
        timestamp data_envio
        int aluno_id FK "opcional, so um dono"
        int professor_id FK "opcional, so um dono"
    }
    AUDITORIA {
        bigint id PK
        int usuario_id FK "opcional"
        varchar acao
        varchar entidade
        bigint registro_id "opcional"
        timestamp data_hora
        text detalhes "opcional"
    }
```

## Regras que o diagrama não mostra

- **Cursos** nunca são apagados, só inativados (RN09). Por isso as chaves para `cursos` usam `RESTRICT`.
- **Pré-requisitos:** `disciplinas_prerequisitos` liga `disciplinas` a ela mesma (N:N).
- **Usuários:** o perfil `ALUNO` exige `aluno_id` e o perfil `PROFESSOR` exige `professor_id`, nunca os dois.
- **Documentos** têm um único dono: aluno ou professor.
- **Não se repetem:** aluno na mesma turma, avaliação com a mesma descrição na turma, nota da mesma avaliação na matrícula e frequência da matrícula no mesmo dia.
- **Dados sensíveis (LGPD, art. 5º, II):** saúde e deficiência, em `alunos` e `professores`.
