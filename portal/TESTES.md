# Plano de testes do portal UNES (site publicado na Vercel + Supabase)

Executado em 04/12/2026 contra https://faculdadeunes-six.vercel.app (commit de19764).

| # | Teste | Esperado | Resultado |
|---|-------|----------|-----------|
| 1 | GET /api/status | 200, banco ok | Passou |
| 2 | GET /api/cursos | 200, 3 cursos do Supabase | Passou |
| 3 | Página inicial mostra os cursos vindos do banco | 3 cartões | Passou |
| 4 | Abas das plantas (térreo, 1º, 2º, 3º) | troca imagem e legenda | Passou |
| 5 | Imagens, CSS, JS e fonte | 200, nenhuma imagem quebrada | Passou |
| 6 | Página inexistente | 404 com a página 404 da UNES | Passou |
| 7 | Rota de API inexistente (1 e 3 níveis) | 404 JSON | Passou |
| 8 | /api/aluno/painel, /matriculas/3 e /senha sem token | 401 | Passou (após correção) |
| 9 | Token falso ou lixo | 401 | Passou |
| 10 | Login com campos vazios | 400 | Passou |
| 11 | Login com JSON quebrado | 400 | Passou (após correção; antes dava 503) |
| 12 | Login com usuário inexistente | 401 genérico | Passou |
| 13 | GET em /api/login | 404 | Passou |
| 14 | Respostas da API com Cache-Control: no-store | presente | Passou |
| 15 | aluno.html sem sessão | redireciona para login.html | Passou |
| 16 | Celular (375 px): sem rolagem horizontal, menu abre | ok | Passou |
| 17 | Login com aluno de teste, painel, notas, frequência, alerta de frequência, detalhe de matrícula | dados corretos | Testado só localmente (PostgreSQL local, mesmo código) |
| 18 | Aluno A não vê matrícula do aluno B (RN07) | 404 | Testado só localmente |
| 19 | Bloqueio após 5 tentativas (429) | bloqueia | Testado só localmente |
| 20 | Troca de senha | nova senha entra, antiga não | Testado só localmente |

Defeitos encontrados e corrigidos neste ciclo: (a) rotas `/api/aluno/*` davam 404 na Vercel; (b) JSON quebrado
no login respondia 503 em vez de 400.
