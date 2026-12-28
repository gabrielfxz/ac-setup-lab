# AC Setup Lab

Estúdio desktop Windows em **Tauri 2 + React + TypeScript** para criar, entender, editar e comparar setups de **Assetto Corsa** de forma visual, com foco inicial em drift.

O app lê diretamente os arquivos instalados do simulador e os setups salvos do piloto, respeitando os limites reais de cada carro (`data/setup.ini`), explicando em português o efeito de cada ajuste e comparando setups A/B com resumo determinístico por regras.

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Telas da aplicação](#telas-da-aplicação)
- [Arquitetura e decisões técnicas](#arquitetura-e-decisões-técnicas)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e execução](#instalação-e-execução)
- [Testes e build de produção](#testes-e-build-de-produção)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Garantias de segurança e integridade](#garantias-de-segurança-e-integridade)
- [Dependências oficiais](#dependências-oficiais)
- [Documentação adicional](#documentação-adicional)

---

## Funcionalidades

- **Catálogo real com busca instantânea:** lista todos os carros instalados (`content/cars/*/ui/ui_car.json`) e pistas/layouts (`content/tracks/*/ui/ui_track.json`), com parsing tolerante para JSONs malformados comuns em mods da comunidade.
- **Limites, escalas e unidades reais do carro:**
  - Lê `data/setup.ini`, `data/final.rto` e `data/tyres.ini` quando o carro possui pasta `data/` aberta.
  - Converte automaticamente `CAMBER_*` (décimos de grau -> graus com 1 casa decimal), amortecedores `SHOW_CLICKS` (cliques + valor físico em `N·s/m`), `[FINAL_GEAR_RATIO]` (`final.rto` -> relação real ex.: `3,30` -> `3,84`), `TYRES` (nome real do composto) e ARBs binárias (`Ligada`/`Desligada`).
  - Carros sem pasta `data/` aberta (somente `data.acd`) continuam funcionando normalmente com os setups salvos, marcando os limites como **não informados** (sem desempacotar `data.acd`).
- **Base de efeitos versionada (`src/data/efeitos.json`):** cada ajuste conhecido exibe o efeito curto de aumentar e diminuir em linguagem direta de pilotagem. Parâmetros desconhecidos aparecem com o nome bruto no grupo `Outros`, sem explicação inventada.
- **Comparador A/B com resumo combinado por regras:** mostra apenas o que mudou entre dois setups do mesmo carro, agrupado por sistema, colapsando pares simétricos (`LF/RF`, `LR/RR`) quando idênticos e gerando um resumo combinado determinístico.
- **Salvamento seguro com backup:** grava setups novos na pasta da pista selecionada ou em `generic`, com nome e nota `[ABOUT]` editáveis. Nunca sobrescreve um arquivo existente silenciosamente — exige confirmação explícita e guarda backup automático em `_backups/`.

---

## Telas da aplicação

A interface utiliza o sistema visual **Liquid Glass** com suporte a **Modo Claro** (`#F7FAFC`) e **Modo Escuro** (`#121212`) alternáveis pelo botão no cabeçalho (mantendo cards translúcidos, acento coral `#FF5A3C` / `#D43C20`, tipografia Inter + Spline Sans Mono e ícones SVG inline sem emojis):

1. **Setup Inicial (primeira abertura):** assistente dedicado onde o usuário escolhe em qual pasta do seu PC estão a instalação do Assetto Corsa *(obrigatória)*, os setups salvos *(obrigatória)* e a telemetria Telemetrick *(opcional)*, usando o seletor nativo de pastas do Windows, digitação manual ou o botão **Detectar neste PC** (que lê as bibliotecas do Steam via `libraryfolders.vdf` e a pasta Documentos do usuário atual, sem supor caminhos fixos).
2. **Início:** seletores pesquisáveis de carro, pista e layout; resumo do carro com curva de potência real do `ui_car.json`; contagem de setups salvos e limites encontrados; indicador visual de equilíbrio; lista de setups recentes e atalhos rápidos.
3. **Editor Visual:** diagrama top-view do carro em SVG com callouts clicáveis levando diretamente aos 9 grupos (**Pneus, Alinhamento, Suspensão, Amortecedores, Diferencial, Freios, Relação, Motor e Turbo, Outros**); slider + campo numérico presos aos limites reais do carro; toggle de espelhamento por eixo (`Esq <-> Dir`); descarte de rascunho e modal de salvamento seguro.
4. **Comparador A/B:** seletores de Setup A e Setup B do mesmo carro com botão de inversão; cards agrupados mostrando apenas as diferenças (`valor A -> valor B`, delta e explicação individual); card lateral coral com o resumo do efeito combinado gerado por regras.
5. **Configurações:** edição e validação em tempo real das pastas do jogo, setups salvos e telemetria, com seletor nativo de pastas, detecção automática no PC atual e opção de reabrir o assistente inicial.

---

## Arquitetura e decisões técnicas

- **Desktop runtime:** **Tauri 2** foi validado e escolhido sobre Electron pela leveza, baixo uso de memória ao lado do simulador e controle estrito de I/O em Rust (`spawn_blocking`). Ver [ADR 0001](docs/adr/0001-tauri-sobre-electron.md).
- **Domínio isolado:** parsers, formatação `pt-BR`, clamp de limites e comparador vivem em TypeScript puro (`src/domain/`), totalmente independentes da UI e cobertos por testes automatizados.
- Para diagramas, contratos de IPC Tauri, conversões reais do Assetto Corsa e roadmap das Fases 2–4, consulte [docs/architecture.md](docs/architecture.md).

---

## Pré-requisitos

- **Windows 10/11** (WebView2 Runtime instalado)
- **Node.js 20+** e **npm**
- **Rust toolchain** (`rustup`, `cargo`) com alvo `x86_64-pc-windows-msvc`
- **Visual Studio Build Tools** (workload C++ para Windows)

---

## Instalação e execução

```powershell
# 1. Instalar dependências do frontend
npm install

# 2. Abrir o app desktop em modo desenvolvimento (hot-reload + acesso real aos arquivos)
npm run tauri:dev
```

Caso já tenha gerado o build de produção, o executável nativo pode ser aberto diretamente:

```powershell
.\src-tauri\target\release\ac-setup-lab.exe
```

> **Nota:** abrir `npm run dev` em um navegador comum não concede acesso ao sistema de arquivos do Windows. Use sempre `npm run tauri:dev` ou o binário compilado.

---

## Testes e build de produção

```powershell
# Verificação estrita de tipos TypeScript
npm run typecheck

# Testes dos parsers, limites e comparador (Vitest com fixtures reais)
npm test

# Testes unitários do backend Rust (escrita segura, backup e path traversal)
cargo test --manifest-path src-tauri/Cargo.toml

# Build de produção do frontend (gera dist/)
npm run build

# Build de produção do executável Windows (gera src-tauri/target/release/ac-setup-lab.exe)
npx tauri build --no-bundle

# Build completo com empacotadores Windows (MSI / NSIS), quando desejado
npm run tauri:build
```

---

## Estrutura do repositório

```text
ac-setup-lab/
├── CHANGELOG.md                     # Histórico de mudanças (Keep a Changelog)
├── README.md                        # Visão geral e guia de uso
├── docs/
│   ├── architecture.md              # Arquitetura completa, contratos IPC, formatos AC e roadmap
│   └── adr/                         # Architecture Decision Records
│       ├── 0001-tauri-sobre-electron.md
│       ├── 0002-dados-reais-e-regras-deterministicas.md
│       └── 0003-design-system-liquid-glass.md
├── src/
│   ├── App.tsx                      # Orquestração de estado e navegação
│   ├── index.css                    # Estilos Liquid Glass e controles customizados
│   ├── data/
│   │   └── efeitos.json             # Base versionada de grupos, unidades e efeitos de setup
│   ├── domain/                      # Regras puras e parsers (sem React/Tauri)
│   │   ├── types.ts
│   │   ├── iniParser.ts
│   │   ├── setupSchemaParser.ts
│   │   ├── uiMetadataParser.ts
│   │   ├── effectCatalog.ts
│   │   ├── comparator.ts
│   │   └── setupBalance.ts
│   ├── services/
│   │   ├── settingsStore.ts         # Persistência dos caminhos padrão
│   │   └── storageAdapter.ts        # Cliente tipado dos comandos IPC Tauri
│   ├── components/                  # AppShell, Icons, SearchableSelect, PathConfigFields, CarDiagram, ParameterControl, SaveSetupModal
│   └── pages/                       # OnboardingPage, HomePage, EditorPage, ComparatorPage, SettingsPage
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/default.json
│   └── src/
│       ├── main.rs
│       ├── lib.rs
│       └── fs_commands.rs           # Comandos Rust assíncronos de leitura/escrita segura
└── tests/
    ├── fixtures/                    # Cópias reais isoladas (Onevia, PS13, Chevette, Meihan)
    ├── iniParser.test.ts
    ├── setupSchemaParser.test.ts
    ├── uiMetadataParser.test.ts
    └── comparator.test.ts
```

---

## Garantias de segurança e integridade

- **Somente leitura no jogo:** o app nunca modifica nenhum arquivo dentro de `content/cars/` ou `content/tracks/` e nunca desempacota `data.acd`.
- **Escrita isolada:** gravações ocorrem apenas dentro da pasta de setups configurada, com validação estrita contra path traversal e caracteres inválidos do Windows.
- **Backup automático:** sobrescritas só acontecem após confirmação explícita na interface e salvam previamente o arquivo original em `<setups>/<carro>/_backups/<pasta>/<arquivo>.<timestamp>.bak`.

---

## Dependências oficiais

Todas as dependências são obtidas exclusivamente dos registros oficiais (**npm** e **crates.io**):

- **npm (runtime):** `react`, `react-dom`, `@tauri-apps/api`, `@tauri-apps/plugin-dialog`
- **npm (desenvolvimento e build):** `@tauri-apps/cli`, `@vitejs/plugin-react`, `typescript`, `vite`, `vitest`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/react`, `@types/react-dom`, `@types/node`
- **crates.io (backend Tauri):** `tauri`, `tauri-plugin-dialog`, `tauri-build`, `serde`, `serde_json`

---

## Documentação adicional

- [Arquitetura técnica e contratos (`docs/architecture.md`)](docs/architecture.md)
- [Registro de mudanças (`CHANGELOG.md`)](CHANGELOG.md)
- [ADR 0001 — Tauri 2 sobre Electron](docs/adr/0001-tauri-sobre-electron.md)
- [ADR 0002 — Dados reais e regras determinísticas](docs/adr/0002-dados-reais-e-regras-deterministicas.md)
- [ADR 0003 — Design System Liquid Glass v2](docs/adr/0003-design-system-liquid-glass.md)
