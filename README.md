# UNES: portal, Área do Aluno e app Android

Extensão do sistema acadêmico da UNES (faculdade fictícia): site institucional, Área do Aluno na web, app Android e o sistema desktop da secretaria. Trabalho acadêmico.

## O que há no repositório

| Pasta | Conteúdo |
|---|---|
| `unes-main/` | Desktop Swing, API do portal em Java puro (`api/`), site (`web/`) e SQL do MySQL (`banco/`) |
| `unes-app/` | App Android do aluno |
| `portal/` | Versão online do site e da API: Node.js, PostgreSQL (Supabase), Vercel |

```
Desktop Swing ──JDBC──────────────┐
Site e app ──HTTP──> ServidorApi ─┴─> MySQL (local)
portal/ (Vercel) ───────────────────> PostgreSQL (Supabase)
```

A versão online usa um banco separado: o que é lançado no desktop não aparece nela.

## Área do Aluno

Disciplinas em curso, notas, frequência (com alerta abaixo do mínimo), histórico e troca de senha.

## Rodar

**Site e API em Java:** execute `unes-main/banco/schema.sql` no MySQL (e `dados_teste_portal.sql`, se quiser dados de exemplo), rode `br.com.unes.api.ServidorApi` a partir da pasta `unes-main` e abra `http://localhost:8080`. Logins de exemplo: `2026001` e `2026002`, senha `unes2026`.

**App Android:** abra `unes-app/` no Android Studio. No emulador ele usa `http://10.0.2.2:8080`; no celular, informe o IP do computador em *Configurar servidor*. Requer Android 8.0 ou mais novo.

**Portal em Node (22.x):**

```bash
cd portal && npm install
DATABASE_URL="postgresql://..." npm run db:init
DATABASE_URL="postgresql://..." UNES_TOKEN_SEGREDO="32-caracteres-ou-mais" npm run dev
```

Com PostgreSQL local, adicione `PGSSL=disable`. O plano de testes está em [`portal/TESTES.md`](portal/TESTES.md).

## Rotas da API

| Método | Rota | Função |
|---|---|---|
| GET | `/api/status` | Testa API e banco |
| GET | `/api/cursos` | Cursos ativos |
| POST | `/api/login` | Login do aluno |
| GET | `/api/aluno/painel` | Disciplinas, notas e histórico |
| GET | `/api/aluno/matriculas/{id}` | Detalhe da matrícula |
| POST | `/api/aluno/senha` | Troca de senha |

## Segurança

- O id do aluno vem do token assinado, nunca da URL.
- Senhas com PBKDF2 e bloqueio após 5 tentativas.
- Login e troca de senha vão para a auditoria.
- O portal não devolve CPF, RG nem dados de saúde.

## Regras de cálculo

- Média parcial: soma das notas lançadas, limitada a 10. Os valores máximos das avaliações de cada turma precisam somar 10.
- Frequência: presenças ÷ aulas registradas.
