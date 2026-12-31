# Diagrama de classes (modelagem inicial)

Modelo de 15/09/2026, feito antes do código. A implementação final mudou em alguns pontos: o desktop usa MySQL, não Supabase, e a média é a soma das notas, não uma média ponderada.

## Modelo de domínio

```mermaid
classDiagram
direction TB

class Usuario {
  -Long id
  -String nome
  -String login
  -String senhaHash
  -Perfil perfil
  -boolean ativo
  -LocalDateTime ultimoAcesso
  +boolean verificarSenha(String senha)
  +boolean podeGerenciarCadastros()
}
class Perfil {
  <<enumeration>>
  SECRETARIA
  PEDAGOGIA
  PROFESSOR
}

class Pessoa {
  <<abstract>>
  -Long id
  -String nome
  -Sexo sexo
  -LocalDate dataNascimento
  -String cpf
  -String tituloEleitor
  -boolean possuiProblemaSaude
  -String descricaoProblemaSaude
  -boolean possuiDeficiencia
  -String descricaoDeficiencia
  -Endereco endereco
  -Contato contato
  -List~Documento~ documentos
  +int getIdade()
  +boolean cpfValido()
}
class Endereco {
  -String cep
  -String rua
  -String numero
  -String bairro
  -String complemento
  -String cidade
  -String estado
}
class Contato {
  -String telefone
  -String telefoneEmergencia
  -String email
}
class Documento {
  -Long id
  -TipoDocumento tipo
  -String caminhoArquivo
  -LocalDateTime dataEnvio
}
class TipoDocumento {
  <<enumeration>>
  FOTO_3X4
  COMPROVANTE_RESIDENCIA
  COMPROVANTE_RENDA
  CDI
  ANTECEDENTES_CRIMINAIS
  HISTORICO_ESCOLAR
  DIPLOMA_GRADUACAO
  HISTORICO_ACADEMICO
}

class Aluno {
  -String ra
  -String nomeResponsavel
  -Double notaEnem
  -Curso curso
  -Turno turno
  -LocalDate dataIngresso
  -StatusAluno status
  -List~MatriculaDisciplina~ historico
  +boolean foiAprovadoEm(Disciplina d)
}
class Professor {
  -String curriculoLattes
  -Usuario usuario
  -List~Turma~ turmas
}

class Curso {
  -Long id
  -String codigo
  -String nome
  -int quantidadeSemestres
  -List~Disciplina~ gradeCurricular
  +List~Disciplina~ disciplinasDoSemestre(int semestre)
}
class Disciplina {
  -Long id
  -String codigo
  -String nome
  -int cargaHoraria
  -int semestreNaGrade
  -Curso curso
  -List~Disciplina~ preRequisitos
  +boolean exigePreRequisito()
}
class Turma {
  -Long id
  -String codigo
  -Disciplina disciplina
  -Professor professor
  -int ano
  -int semestre
  -Turno turno
  -int vagas
  -double mediaAprovacao
  -List~Avaliacao~ avaliacoes
  -List~MatriculaDisciplina~ matriculas
  +boolean temVaga()
  +String getPeriodoLetivo()
}
class Avaliacao {
  -Long id
  -String nome
  -double peso
  -int ordem
}
class MatriculaDisciplina {
  -Long id
  -Aluno aluno
  -Turma turma
  -LocalDate dataMatricula
  -SituacaoDisciplina situacao
  -List~Nota~ notas
  +Double calcularMedia()
  +void atualizarSituacao()
}
class Nota {
  -Long id
  -Avaliacao avaliacao
  -double valor
  -LocalDateTime dataLancamento
  -Usuario lancadaPor
}

class Sexo {
  <<enumeration>>
  MASCULINO
  FEMININO
  NAO_INFORMADO
}
class Turno {
  <<enumeration>>
  MATUTINO
  VESPERTINO
  NOTURNO
}
class StatusAluno {
  <<enumeration>>
  ATIVO
  TRANCADO
  CANCELADO
  FORMADO
}
class SituacaoDisciplina {
  <<enumeration>>
  CURSANDO
  APROVADO
  REPROVADO
  TRANCADA
}

Pessoa <|-- Aluno
Pessoa <|-- Professor
Pessoa "1" *-- "1" Endereco
Pessoa "1" *-- "1" Contato
Pessoa "1" *-- "0..*" Documento
Documento ..> TipoDocumento
Usuario ..> Perfil
Professor "0..1" --> "1" Usuario : acessa com
Aluno "0..*" --> "1" Curso : cursa
Curso "1" *-- "1..*" Disciplina : grade
Disciplina "0..*" --> "0..*" Disciplina : pré-requisito
Turma "0..*" --> "1" Disciplina : oferta
Turma "0..*" --> "1" Professor : leciona
Turma "1" *-- "1..*" Avaliacao
MatriculaDisciplina "0..*" --> "1" Aluno
Turma "1" o-- "0..*" MatriculaDisciplina
MatriculaDisciplina "1" *-- "0..*" Nota
Nota "0..*" --> "1" Avaliacao
Nota "0..*" --> "1" Usuario : lançada por

note for Aluno "Sem login nesta UC.<br>Portal do aluno = próxima UC<br>(Aluno → Usuario + Perfil.ALUNO)"
```

## Camadas: DAO, serviços e sessão

As telas Swing chamam os serviços, e os serviços chamam os DAOs. Nenhuma tela executa SQL.

```mermaid
classDiagram
direction LR

class ConnectionFactory {
  <<utility>>
  +Connection getConnection()$
}
class GenericDAO~T~ {
  <<interface>>
  +void salvar(T obj)
  +void atualizar(T obj)
  +void excluir(Long id)
  +T buscarPorId(Long id)
  +List~T~ listarTodos()
}
class UsuarioDAO {
  <<interface>>
  +Usuario buscarPorLogin(String login)
}
class AlunoDAO {
  <<interface>>
  +Aluno buscarPorCpf(String cpf)
  +Aluno buscarPorRa(String ra)
  +List~Aluno~ buscarPorNome(String nome)
}
class ProfessorDAO {
  <<interface>>
  +Professor buscarPorCpf(String cpf)
  +Professor buscarPorUsuario(Long usuarioId)
}
class CursoDAO {
  <<interface>>
}
class DisciplinaDAO {
  <<interface>>
  +List~Disciplina~ listarPorCurso(Long cursoId)
  +List~Disciplina~ listarPreRequisitos(Long disciplinaId)
}
class TurmaDAO {
  <<interface>>
  +List~Turma~ listarPorProfessor(Long professorId)
  +List~Turma~ listarPorPeriodo(int ano, int semestre)
}
class MatriculaDisciplinaDAO {
  <<interface>>
  +List~MatriculaDisciplina~ listarPorTurma(Long turmaId)
  +List~MatriculaDisciplina~ listarHistorico(Long alunoId)
}
class NotaDAO {
  <<interface>>
  +void salvarOuAtualizar(Nota nota)
}
class AlunoDAOJdbc {
  -Connection conexao
}

class Sessao {
  -Usuario usuarioLogado$
  +Usuario getUsuario()$
  +void encerrar()$
}
class SenhaUtil {
  <<utility>>
  +String gerarHash(String senha)$
  +boolean conferir(String senha, String hash)$
}
class AutenticacaoService {
  -UsuarioDAO usuarioDAO
  +Usuario entrar(String login, String senha)
  +void sair()
}
class MatriculaService {
  -MatriculaDisciplinaDAO matriculaDAO
  -DisciplinaDAO disciplinaDAO
  +MatriculaDisciplina matricular(Aluno aluno, Turma turma)
  -void verificarPreRequisitos(Aluno aluno, Disciplina d)
}
class NotaService {
  -NotaDAO notaDAO
  +void lancarNota(MatriculaDisciplina m, Avaliacao av, double valor)
  +void fecharTurma(Turma turma)
  -void verificarProfessorDaTurma(Turma turma)
}
class PreRequisitoPendenteException
class AcessoNegadoException

GenericDAO <|-- UsuarioDAO
GenericDAO <|-- AlunoDAO
GenericDAO <|-- ProfessorDAO
GenericDAO <|-- CursoDAO
GenericDAO <|-- DisciplinaDAO
GenericDAO <|-- TurmaDAO
GenericDAO <|-- MatriculaDisciplinaDAO
GenericDAO <|-- NotaDAO
AlunoDAO <|.. AlunoDAOJdbc
AlunoDAOJdbc ..> ConnectionFactory
AutenticacaoService --> UsuarioDAO
AutenticacaoService ..> SenhaUtil
AutenticacaoService ..> Sessao
MatriculaService --> MatriculaDisciplinaDAO
MatriculaService --> DisciplinaDAO
MatriculaService ..> PreRequisitoPendenteException
NotaService --> NotaDAO
NotaService ..> Sessao
NotaService ..> AcessoNegadoException

note for AlunoDAOJdbc "Cada interface DAO tem sua<br>implementação *DAOJdbc (JDBC + PostgreSQL/Supabase)"
```
