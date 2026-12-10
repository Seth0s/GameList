# 🎮 GameList

Um diário desktop rápido e local para registrar os jogos que você zerou. A interface é React + Vite e o shell nativo é Tauri 2, com persistência SQLite e busca Steam executadas no backend Rust.

## O que já existe

- **Biblioteca pessoal** com cards de capa, banner, gênero, nota e data
- **Busca, filtro e ordenação** por nome, gênero, data ou avaliação
- **Importação pela Steam** com imagens e informações básicas
- **Modo manual** para jogos fora da Steam
- **SQLite local** com WAL, normalização de dados e edição de registros
- **Migração automática** do banco legado do Electron nos diretórios padrão por sistema
- **Insights** com gráficos de histórico, gêneros e distribuição de notas
- **Tema adaptativo** baseado na arte do jogo
- **Janela frameless** com controles nativos Tauri
- **Binário nativo de baixo consumo** graças ao Tauri + WebView do sistema

## Stack

| Camada | Tecnologia |
|---|---|
| Shell desktop | Tauri 2 + Rust |
| Frontend | React 18 + TypeScript |
| Bundler | Vite 7 |
| Estilos | Tailwind CSS 4 + CSS customizado |
| Banco | SQLite via `rusqlite` |
| HTTP | `reqwest` no backend Rust |
| Gráficos | Recharts |
| Build | Tauri CLI |

## Estrutura

```text
src/
├── components/        # Biblioteca, cards, modal, estatísticas
├── hooks/             # Estado da biblioteca, busca Steam e temas
├── services/         # Serviços de domínio e bridge Tauri
├── types/            # Contratos de jogos e Steam
├── App.tsx           # Experiência principal
└── index.css         # Design system e layout

src-tauri/
├── src/lib.rs        # Comandos Rust, SQLite, Steam e janela
├── src/main.rs       # Entry point nativo
├── capabilities/     # Permissões mínimas da janela
├── icons/            # Ícones do aplicativo
├── Cargo.toml        # Dependências Rust
└── tauri.conf.json   # Configuração de dev e distribuição
```

## Desenvolvimento

Pré-requisitos:

- Node.js 22+
- Rust stable via `rustup`
- Dependências de desenvolvimento do Tauri para o sistema operacional

```bash
npm install
npm run tauri:dev
```

Para gerar o frontend sem abrir o shell nativo:

```bash
npm run build:web
```

Para gerar os instaladores:

```bash
npm run tauri:build
```

O comando `npm run build` também gera os instaladores Tauri. Para compilar somente a interface, use `npm run build:web`.

Os artefatos ficam em `src-tauri/target/release/bundle/`.

## Dados

O banco é criado no diretório de dados da aplicação Tauri. Na primeira inicialização, o backend procura e importa os registros dos diretórios `game-tracker` usados pela versão Electron no Windows, macOS e Linux. A importação preserva os dados antigos e também aceita bancos sem a coluna de gênero.

As requisições Steam e a validação das imagens passam pelo Rust. A interface não recebe permissões de filesystem, shell ou HTTP genéricas; ela só pode chamar os comandos registrados no backend.

As releases são distribuídas pelos instaladores Tauri anexados ao GitHub Releases.
