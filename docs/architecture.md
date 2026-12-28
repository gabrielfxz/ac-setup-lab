# Arquitetura — AC Setup Lab

Este documento descreve a arquitetura técnica, os contratos internos, o modelo de domínio, as garantias de segurança e os próximos passos do **AC Setup Lab**.

## 1. Visão geral e objetivos

O **AC Setup Lab** é uma aplicação desktop Windows voltada para criar, entender, comparar e testar setups de carros no **Assetto Corsa** com foco inicial em drift. A aplicação lê diretamente os arquivos instalados do simulador e os setups do piloto para oferecer visualização clara, edição dentro dos limites reais do carro e comparação A/B com explicação determinística dos efeitos.

### Princípios arquiteturais

1. **Dados reais como fonte de verdade:** limites, passos, unidades, relações de diferencial e compostos vêm dos arquivos reais do carro (`data/setup.ini`, `data/final.rto`, `data/tyres.ini`, `ui/ui_car.json`). Quando o carro não possui pasta `data` aberta (usa apenas `data.acd`), o app continua funcional e marca os limites explicitamente como *não informados* — nunca desempacota `data.acd` e nunca inventa faixas.
2. **Nenhuma modificação na física do jogo:** toda a árvore de instalação do Assetto Corsa (`content/cars`, `content/tracks`) é acessada exclusivamente em modo leitura. Escritas ocorrem apenas na pasta de setups do usuário.
3. **Explicação determinística por regras:** cada ajuste conhecido tem explicação curta (aumentar/diminuir) versionada em `src/data/efeitos.json`, e o comparador gera o resumo combinado por regras transparentes. Parâmetros desconhecidos aparecem com o nome bruto, sem explicação inventada.
4. **Rastreabilidade ao salvar:** nunca sobrescrever um setup existente silenciosamente; qualquer sobrescrita exige confirmação explícita e cria cópia automática em `_backups/`.
5. **Camadas desacopladas e testáveis:** toda lógica de parsing, formatação, validação de limites e comparação vive em TypeScript puro (`src/domain/`) sem dependência de React ou Tauri, permitindo testes rápidos em Node via Vitest sobre fixtures reais.

---

## 2. Visão de alto nível e camadas

A aplicação segue uma arquitetura desktop híbrida em duas fronteiras:

- **Frontend (WebView2 / React + TypeScript):** apresentação Liquid Glass, navegação, estado da sessão e regras puras de domínio.
- **Backend nativo (Tauri 2 / Rust):** acesso ao sistema de arquivos Windows, validação de caminhos, sanitização de nomes, execução assíncrona em threads de I/O (`spawn_blocking`) e proteção contra sobrescrita/path traversal.

```mermaid
flowchart TD
    User["Piloto (Windows Desktop)"] --> UI["Camada de UI (React 19 + Tailwind CSS)"]
    UI --> Domain["Camada de Domínio Pura (src/domain/)"]
    Domain --> Catalog["Catálogo de Efeitos (src/data/efeitos.json)"]
    UI --> Adapter["StorageAdapter (src/services/storageAdapter.ts)"]
    Adapter -->|"IPC invoke()"| Rust["Backend Tauri 2 (src-tauri/src/fs_commands.rs)"]
    Rust -->|"Somente leitura"| GameFS["Assetto Corsa (content/cars, content/tracks)"]
    Rust -->|"Leitura e escrita segura"| SetupsFS["Pasta de Setups (setups/<carro>/<pista|generic>/*.ini)"]
    Rust -->|"Validação / Fase 2"| TelemetryFS["Telemetria Telemetrick (exported/*.csv)"]
```

### Divisão de responsabilidades por diretório

| Camada | Diretório | Responsabilidade |
| --- | --- | --- |
| Apresentação | `src/pages/`, `src/components/` | Telas (`Setup Inicial`, `Início`, `Editor`, `Comparador`, `Configurações`) e componentes visuais sem lógica de I/O. |
| Estado de aplicação | `src/App.tsx`, `src/services/settingsStore.ts` | Orquestração da seleção ativa (carro, pista, layout, setup em edição, par A/B) e persistência das pastas escolhidas pelo usuário em `localStorage` (sem caminhos fixos de máquina). |
| Ponte de infraestrutura | `src/services/storageAdapter.ts` | Interface `StorageAdapter` isolando chamadas `invoke` do Tauri e fallback explícito fora do runtime desktop. |
| Domínio puro | `src/domain/` | Parsers de `.ini`, `data/setup.ini`, `.rto`, `tyres.ini`, `ui_*.json`, formatação `pt-BR`, clamp de limites, diff A/B e regras de efeito combinado. |
| Base de conhecimento | `src/data/efeitos.json` | Definição declarativa dos 9 grupos, unidades, escalas, textos de efeito e tags de impacto. |
| Backend nativo | `src-tauri/src/` | Comandos Tauri assíncronos de I/O, parsing enxuto de metadados para listagem rápida e escrita com backup. |

---

## 3. Fluxo de dados e interação

### 3.1 Carregamento do catálogo (otimizado para centenas de mods)

Instalações reais de Assetto Corsa frequentemente ultrapassam 500 carros e 100 pistas. Para evitar transferência de dezenas de megabytes pelo IPC na abertura:

1. `list_cars` e `list_tracks` executam em `tauri::async_runtime::spawn_blocking`.
2. O Rust faz o parse tolerante de cada `ui_car.json` / `ui_track.json` e retorna **apenas os campos necessários para busca e seleção** (`id`, `name`, `brand`, `carClass`, `tags`, `specs`, `hasOpenData`, `hasDataAcd`, `year`, layouts), omitindo `description`, `powerCurve` e `torqueCurve`.
3. Somente quando um carro é selecionado, `read_car_data_files` carrega o `ui_car.json` completo (para plotar a curva de potência real) junto com `data/setup.ini`, `data/final.rto` e `data/tyres.ini`.

### 3.2 Fluxo de edição e salvamento seguro

```mermaid
sequenceDiagram
    participant U as Usuário
    participant E as EditorPage / SaveSetupModal
    participant D as iniParser + effectCatalog
    participant R as Rust save_setup_file
    participant FS as Sistema de Arquivos

    U->>E: Ajusta slider/valor (clamp em tempo real)
    E->>D: clampToLimit(valor, spec)
    U->>E: Clica em "Salvar setup"
    E->>D: serializeSetupIni(base, draft, descricao)
    E->>R: invoke("save_setup_file", overwrite=false)
    R->>FS: Verifica se setups/<carro>/<pasta>/<arquivo>.ini existe
    alt Arquivo já existe
        R-->>E: { status: "already_exists", fullPath }
        E-->>U: Exibe alerta e pede novo nome ou confirmação
        U->>E: Confirma sobrescrita
        E->>R: invoke("save_setup_file", overwrite=true)
        R->>FS: Copia original para _backups/<pasta>/<arquivo>.<ts>.bak
        R->>FS: Grava novo conteúdo .ini
        R-->>E: { status: "saved", fullPath, backupPath }
    else Arquivo novo
        R->>FS: Cria pasta destino se necessário e grava .ini
        R-->>E: { status: "saved", fullPath }
    end
    E->>R: Recarrega lista de setups do carro
```

---

## 4. Modelo de domínio e formatos reais do Assetto Corsa

### 4.1 Setups salvos (`*.ini`)

Arquivo texto em seções `[SECAO]` com pares `CHAVE=VALOR`:
- Metadados preservados na serialização: `[CAR]` (`MODEL=...`), `[ABOUT]` (`AUTHOR=...`, `DESCRIPTION=...`), `[__EXT_PATCH]` (`VERSION=...`).
- Parâmetros numéricos: `[PRESSURE_LF]` com `VALUE=28`, `[CAMBER_LF]` com `VALUE=-75`, etc.
- `serializeSetupIni` preserva a ordem das seções originais e quaisquer seções desconhecidas do arquivo base, alterando apenas os valores editados e adicionando novos parâmetros se necessário.

### 4.2 Regras de escala entre `data/setup.ini` e setup salvo

O Assetto Corsa não armazena todos os parâmetros na mesma escala entre a definição do carro (`data/setup.ini`) e o arquivo salvo (`*.ini`). O `setupSchemaParser.ts` aplica as conversões reais verificadas em arquivos do jogo:

| Tipo de parâmetro | Em `data/setup.ini` | No setup salvo (`VALUE`) | Exibição no app |
| --- | --- | --- | --- |
| `CAMBER_LF/RF/LR/RR` | `MIN`/`MAX` em graus inteiros (ex.: `-12` a `-4`), `STEP=1` | Décimos de grau (`-75` = `-7,5°`) | `raw / 10` com 1 casa decimal (`-7,5°`), range `[MIN*10, MAX*10]` |
| `DAMP_*` com `SHOW_CLICKS >= 1` | `MIN`/`MAX`/`STEP` em `N·s/m` (ex.: `600..19800`, passo `600`) | Índice em cliques (`0..(MAX-MIN)/STEP`) | `N cliques` + detalhe físico `MIN + cliques * STEP N·s/m` |
| `FINAL_GEAR_RATIO` (`RATIOS=final.rto`) | Lista externa `label\|valor` em `data/final.rto` | Seção `[FINAL_RATIO]` com índice 0-based (`12`, `23`) | Rótulo real da relação (`3,30`, `3,84`) |
| `TYRES` | Compostos `[FRONT]`, `[FRONT_1]`, ... em `data/tyres.ini` | Índice 0-based (`0`, `1`, ...) | Nome real do composto (ex.: `VDC Semi Slick 245/265`) |
| `ARB_FRONT/REAR` binária | `MIN=0`, `MAX=N`, `STEP=N` | `0` ou `N` | Switch `Desligada` / `Ligada` |
| Demais parâmetros (`PRESSURE_*`, `SPRING_RATE_*`, `DIFF_*`, `FRONT_BIAS`, `FUEL`, etc.) | `MIN`/`MAX`/`STEP` diretos | Mesmo valor numérico | Valor formatado em `pt-BR` com unidade real |

### 4.3 Parsing tolerante de `ui_car.json` e `ui_track.json`

Mods da comunidade frequentemente contêm JSON fora do padrão estrito (UTF-8 BOM, quebras de linha ou tabs literais dentro de strings `description`, vírgulas sobrando antes de `}` ou `]`). Tanto o backend Rust (`parse_lenient_json`) quanto o domínio TypeScript (`uiMetadataParser.ts`) sanitizam esses casos e aplicam fallback seguro para o nome da pasta caso um arquivo esteja ausente ou corrompido, impedindo que um mod isolado quebre a listagem inteira.

### 4.4 Base de efeitos e motor de comparação A/B

- **Catálogo (`src/data/efeitos.json`):** organiza ajustes em 9 grupos fixos (`pneus`, `alinhamento`, `suspensao`, `amortecedores`, `diferencial`, `freios`, `relacao`, `motor_turbo`, `outros`). Cada parâmetro conhecido define rótulo, grupo, unidade, `scaleMode`, texto de `increaseEffect` e `decreaseEffect`, nota de interação opcional e tags de impacto (`front_grip_up`, `front_authority_up`, `rear_loose`, `transition_faster`, `rear_stability_up`, `forward_bite_up`, `diff_progressive`, `gearing_shorter`, `lfb_control_up`, etc.).
- **Comparador (`src/domain/comparator.ts`):**
  1. Filtra exclusivamente parâmetros onde `A !== B` e contabiliza os idênticos.
  2. Colapsa pares simétricos de eixo (ex.: `PRESSURE_LR` + `PRESSURE_RR`) em uma única linha quando ambos têm exatamente o mesmo `A -> B`; mantém linhas separadas se houver assimetria entre esquerda e direita.
  3. Agrega as tags de impacto de todas as diferenças para produzir a manchete, os tópicos de efeito combinado e os 3 eixos qualitativos (`Autoridade da frente`, `Soltura e rotação traseira`, `Estabilidade e controle`).

---

## 5. Contrato de comandos IPC (Tauri / Rust)

Todos os comandos estão registrados em `src-tauri/src/lib.rs` e implementados em `src-tauri/src/fs_commands.rs` usando convenção `camelCase` na fronteira JSON.

| Comando | Parâmetros | Retorno | Observações |
| --- | --- | --- | --- |
| `validate_paths` | `gamePath`, `setupsPath`, `telemetryPath` | `PathValidation` | Checa existência das pastas raiz, `content/cars`, `content/tracks`, setups e telemetria. |
| `detect_default_paths` | *(nenhum)* | `DetectedPaths` | Procura opcionalmente bibliotecas Steam (`libraryfolders.vdf`) e pasta Documentos do usuário atual (`USERPROFILE`/`OneDrive`), retornando `null` no que não existir. |
| `list_cars` | `gamePath` | `CarSummaryPayload[]` | Assíncrono; retorna lista enxuta ordenada por nome. |
| `list_tracks` | `gamePath` | `TrackSummaryPayload[]` | Assíncrono; inclui layouts em subpastas de `ui/<layout>/ui_track.json`. |
| `read_car_data_files` | `gamePath`, `carId` | `RawCarDataFiles` | Lê `ui/ui_car.json` e, se `data/` existir, `setup.ini`, `final.rto` e `tyres.ini`. |
| `list_setups` | `setupsPath`, `carId` | `SetupFileEntry[]` | Lista todos os `.ini` em `generic` e pastas de pista; ignora `_backups`; ordena por modificação descendente. |
| `read_setup_file` | `setupsPath`, `carId`, `folder`, `fileName` | `string` | Leitura UTF-8 lossy do arquivo `.ini`. |
| `save_setup_file` | `payload: SaveSetupPayload` | `SaveSetupResponse` | Garante extensão `.ini`, bloqueia sobrescrita sem `overwrite: true` e faz backup em `_backups/` antes de sobrescrever. |

---

## 6. Segurança e integridade dos arquivos

- **Validação de segmentos (`validate_single_segment`):** `carId`, `folder`, `targetFolder` e `fileName` rejeitam segmentos vazios, `.`, `..`, separadores (`/` e `\`), caracteres proibidos no Windows (`<>:"|?*`) e caracteres de controle, impedindo path traversal.
- **Escopo estrito de escrita:** `save_setup_file` exige que `setupsPath` exista como diretório e escreve apenas em `<setupsPath>/<carId>/<targetFolder>/<fileName>`. Não existe nenhum comando de escrita apontando para `gamePath`.
- **Proteção contra perda de setup:** a sobrescrita só ocorre após confirmação explícita na UI (`overwrite: true`), precedida por cópia `<arquivo>.<unix_timestamp>.bak` em `<setupsPath>/<carId>/_backups/<targetFolder>/` (pasta ignorada pelo Assetto Corsa e pelo próprio `list_setups`).
- **Dependências auditáveis:** nenhuma biblioteca de fonte externa ou instalador de skill/plugin em runtime; apenas pacotes oficiais de `npm` e `crates.io`.

---

## 7. Sistema visual (Liquid Glass — Modo Claro e Modo Escuro)

A interface suporta **Modo Claro** (`#F7FAFC`) e **Modo Escuro** (`#121212`) com alternância imediata pelo cabeçalho (persistida em `src/services/themeStore.ts` via classe `.dark` no `<html>` e variáveis CSS RGB em `src/index.css` / `tailwind.config.ts`), sem emojis e usando ícones SVG inline:

| Token / Classe | Modo Claro | Modo Escuro | Uso |
| --- | --- | --- | --- |
| `surface` | `#F7FAFC` | `#121212` | Fundo principal da janela sob halos radiais sutis. |
| `.liquid-glass` | Gradiente branco `72% -> 56%`, `blur(22px)` | Gradiente escuro `rgba(34,35,39,0.82) -> rgba(24,25,28,0.72)`, `blur(22px)` | Cards principais (`rounded-card-lg` = `32px`). |
| `.liquid-glass-pill` | Vidro claro `blur(18px)` | Vidro escuro `rgba(36,37,42,0.85)`, `blur(18px)` | Navegação superior, seletores pesquisáveis, toggle de tema e chips. |
| `.liquid-glass-coral` | Tint coral suave (`#FFEDE9`) | Tint coral escuro (`rgba(72,31,24,0.82)`) | Card de efeito combinado no Comparador A/B. |
| `primary` / `coral` | `#D43C20` / `#FF5A3C` | `#EB4C2E` / `#FF5A3C` | Botões primários acessíveis, gráficos, sliders e destaques. |
| `ink` / `on-ink` | `#141414` / `#FFFFFF` | `#F3F5F7` / `#121212` | Botão ativo da navegação e ações secundárias pill de alto contraste. |
| Tipografia | `Inter` (`tabular-nums`) + `Spline Sans Mono` | `Inter` (`tabular-nums`) + `Spline Sans Mono` | Leituras numéricas, deltas e nomes de arquivo. |
| Ícones | SVG inline (`stroke-width` `1.5`–`1.75`) em `src/components/Icons.tsx` | Mesmo conjunto SVG inline | Zero icon fonts e zero emojis. |

---

## 8. Estratégia de testes

- **Testes de domínio (Vitest — `tests/`):**
  - Fixtures reais (cópias isoladas de `vdc6_nissan_onevia_public`, `bw_silvia_ps13_meihan_spec`, `gabina_chevette_original_treino` e `meihan_2020`) garantindo cobertura de casos reais do Assetto Corsa sem alterar arquivos do usuário.
  - Cobrem parsing/serialização `.ini`, limites e conversões de `data/setup.ini` + `final.rto` + `tyres.ini`, comportamento de carros sem pasta `data`, parâmetros desconhecidos sem texto inventado, JSON sujo de mods, diff A/B simétrico/assimétrico e motor de efeito combinado.
- **Testes de infraestrutura nativa (Cargo — `src-tauri/src/fs_commands.rs`):**
  - Cobrem escrita em diretório temporário isolado: criação de arquivo novo, recusa de sobrescrita silenciosa (`already_exists`), criação de backup em `_backups/` ao confirmar sobrescrita, rejeição de path traversal e parser JSON tolerante em Rust.

---

## 9. Roadmap das próximas fases

As próximas fases planejadas preservam a divisão de papéis entre o app (visualização, dados estruturados, edição segura) e a análise assistida (Muse ou camada opcional de IA):

- **Fase 2 — Telemetria (Telemetrick):**
  - Importação e parsing de CSVs 60 Hz em `<telemetryPath>/fx/<carro>/<pista>/*.csv`.
  - Segmentação automática de voltas via `Lap Distance` (descartando out-lap e in-lap), tempos por volta, gráficos comparativos (velocidade, RPM/boost, slip angle traseiro, pressão quente) e métricas por stint.
  - Exportação de relatório estruturado (Markdown/JSON) combinando setup, diff, telemetria e campo de feeling do piloto.
- **Fase 3 — Ponte completa de sugestões e modo teste A/B:**
  - Importação de arquivo `sugestao.json` com destaque visual no diagrama e no editor, validação rigorosa (carro confere, parâmetro existe, valor dentro do range conhecido, alerta para excesso de mudanças simultâneas) e aplicação somente mediante aprovação do piloto.
  - Histórico de testes (setup, pista, tempos, feeling e veredito) e questionário guiado por sintomas baseado em regras.
- **Fase 4 — Camada opcional de IA:**
  - Interpretação opcional via API recebendo apenas o relatório estruturado (nunca CSV bruto), exigindo saída validada no schema de sugestão abaixo e chave de API armazenada fora do repositório.

### Contrato previsto para `sugestao.json` (Fase 3)

```json
{
  "versao": 1,
  "carro": "bw_silvia_ps13_meihan_spec",
  "pista": "meihan_2020",
  "setupBase": "meihan_velocidade_medium_sem_arb_v3.ini",
  "setupNovoNome": "meihan_velocidade_v4.ini",
  "resumo": "Soltar a traseira para girar sem depender do freio de mão.",
  "mudancas": [
    {
      "parametro": "PRESSURE_LR",
      "de": 19,
      "para": 22,
      "motivo": "Giro cai depois do pouso e o boost morre; menos grip traseiro mantém a roda patinando."
    }
  ],
  "teste": "Rodar 3 voltas lançadas e comparar giro/boost logo depois da iniciação."
}
```
