# SRI — Sistema de Recrutamento Integrado

Aplicação web full-stack para gerir **vagas e candidaturas** num processo de recrutamento na Administração Pública. Tem um painel para o candidato e um painel administrativo, uma API REST e autenticação por token. Foi construída **só com Node.js puro** (módulo `http` nativo), sem Express nem dependências externas.

> Projecto académico desenvolvido por **Benjamim Mateus Agostinho** — Licenciatura em Ciências da Computação, Universidade Agostinho Neto (UAN).

## Capturas de ecrã

| Login e registo | Vagas (candidato) |
|---|---|
| ![Login](docs/01-login.png) | ![Vagas do candidato](docs/02-candidato-vagas.png) |

| Gestão de vagas (admin) | Candidaturas (admin) |
|---|---|
| ![Vagas admin](docs/03-admin-vagas.png) | ![Candidaturas admin](docs/04-admin-candidaturas.png) |

## Funcionalidades

**Candidato**
- Criar conta e iniciar sessão
- Consultar as vagas abertas e candidatar-se
- Acompanhar o estado de cada candidatura (Em análise / Aprovado / Rejeitado)

**Administrador**
- Criar, editar e eliminar vagas
- Ver todas as candidaturas, com filtro por vaga
- Alterar o estado de cada candidatura

## Tecnologias e decisões

| Camada | Escolha | Porquê |
|---|---|---|
| Servidor / API | Node.js, módulo `http` nativo | Mostrar como funciona o HTTP por baixo: rotas, parsing do corpo, cabeçalhos, códigos de estado |
| Dados | Ficheiros JSON em `data/` | Zero instalação; fácil de inspeccionar |
| Autenticação | Tokens `Bearer` + hash de senhas com **scrypt + salt** | Senhas nunca guardadas em texto simples |
| Controlo de acesso | Verificação de perfil (candidato / admin) em cada rota | Um candidato não acede às rotas de administrador |
| Frontend | HTML, CSS e JavaScript puros | Sem framework nem passo de build |

## Como correr (passo a passo)

**1. Instalar o Node.js** (versão 16 ou superior), a partir de [nodejs.org](https://nodejs.org). Confirma no terminal:

```bash
node -v
```

**2. Obter o projecto**, de uma destas duas formas:

- Com Git:
  ```bash
  git clone https://github.com/BenjamimMateusAgostinho/sri-recrutamento-integrado.git
  cd sri-recrutamento-integrado
  ```
- Sem Git: neste repositório, clica em **Code → Download ZIP**, extrai a pasta e abre um terminal dentro dela (no Windows: clica com o botão direito na pasta → *Abrir no Terminal*).

**3. Iniciar o servidor** (não é preciso `npm install`, pois o projecto não tem dependências):

```bash
npm start
```

Também funciona com `node server.js`. Deves ver a mensagem `SRI a correr em http://localhost:3000`.

**4. Abrir no browser:** <http://localhost:3000>

**5. Entrar** com uma das contas de teste abaixo (ou criar uma conta de candidato em "Criar conta").

**6. Parar o servidor:** no terminal, carrega em `Ctrl + C`.

**Problemas comuns**

| Problema | Solução |
|---|---|
| `node` não é reconhecido | Instala o Node.js e reabre o terminal |
| Porta 3000 ocupada (`EADDRINUSE`) | Fecha o programa que a usa, ou usa outra porta: `PORT=3001 npm start` (Linux/macOS) ou `$env:PORT=3001; npm start` (PowerShell) |
| Página não abre | Confirma que o terminal mostra a mensagem de servidor a correr e que usas `http://` (não `https://`) |

### Contas de teste (dados fictícios, só para execução local)

| Perfil | Email | Senha |
|---|---|---|
| Administrador | `admin@sri.ao` | `admin123` |
| Candidato | `candidato@exemplo.ao` | `candidato123` |

Também podes criar uma conta de candidato em "Criar conta".

## Estrutura

```
├── server.js        # servidor HTTP e rotas da API
├── db.js            # camada de dados (lê/escreve os JSON)
├── auth.js          # hashing de senhas e sessões por token
├── data/            # "base de dados" em ficheiros JSON
├── docs/            # capturas de ecrã
└── public/          # frontend (index, candidato, admin, css, js)
```

## API

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| POST | `/api/registo` | público | Criar conta de candidato |
| POST | `/api/login` | público | Autenticar e devolver token |
| POST | `/api/logout` | autenticado | Terminar a sessão |
| GET | `/api/eu` | autenticado | Dados da sessão actual |
| GET | `/api/vagas` | candidato / admin | Listar vagas |
| POST | `/api/vagas` | admin | Criar vaga |
| PUT | `/api/vagas/:id` | admin | Editar vaga |
| DELETE | `/api/vagas/:id` | admin | Eliminar vaga |
| POST | `/api/candidaturas` | candidato | Candidatar-se a uma vaga |
| GET | `/api/candidaturas/minhas` | candidato | As minhas candidaturas |
| GET | `/api/candidaturas` | admin | Todas as candidaturas (`?vagaId=`) |
| PUT | `/api/candidaturas/:id/estado` | admin | Mudar o estado |

A autenticação usa o cabeçalho `Authorization: Bearer <token>`.

## Limitações conhecidas e próximos passos

É um protótipo, e por isso:
- Os dados ficam em ficheiros JSON → migrar para SQLite ou PostgreSQL
- Sem HTTPS, *rate limiting* nem protecção CSRF → obrigatórios em produção
- Não há upload de documentos (BI, certificados), notificações por email, nem testes automatizados (a explorar com `node:test`)

## Autor

**Benjamim Mateus Agostinho** — Ciências da Computação (UAN), Luanda, Angola.
