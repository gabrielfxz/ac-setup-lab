# Changelog

Todas as mudanças notáveis do **AC Setup Lab** serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e o projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.1.0] - 2026-12-27

### Added
- **Aplicação desktop Windows (Tauri 2 + React + TypeScript):** execução nativa em WebView2 com interface Liquid Glass, ícones SVG inline de traço fino, formatação numérica em `pt-BR` e aproveitamento total da largura em monitores grandes.
- **Tela de Setup Inicial (Onboarding):** na primeira execução em qualquer computador (ou se alguma pasta obrigatória deixar de existir), solicita ao usuário as pastas do Assetto Corsa, setups salvos e telemetria (opcional), com seletor nativo de pastas do Windows (`@tauri-apps/plugin-dialog`), validação ao vivo e botão opcional **Detectar neste PC** (sem assumir caminhos fixos de uma máquina específica).
- **Alternância de tema Claro / Escuro (Dark Mode `#121212`):** botão **Modo escuro / Modo claro** no cabeçalho principal e na tela de Setup Inicial, com persistência local e adaptação completa de cards Liquid Glass, controles, modais e diagramas SVG.
- **Tela Início:** seletores pesquisáveis de carros e pistas/layouts instalados no Assetto Corsa (com defaults portáveis do jogo base: `abarth500` e `drift`), resumo do carro com curva de potência real lida do `ui_car.json`, indicador de equilíbrio do setup ativo, lista de setups recentes e atalhos rápidos.
- **Tela Editor Visual:** diagrama interativo do carro em SVG com callouts clicáveis levando aos 9 grupos de ajustes (*Pneus, Alinhamento, Suspensão, Amortecedores, Diferencial, Freios, Relação, Motor e Turbo e Outros*) em grid responsivo, controles combinando slider e campo numérico dentro dos limites reais do carro, opção de espelhamento por eixo (`Esq <-> Dir`) e explicações curtas de aumentar/diminuir vindas de `src/data/efeitos.json`.
- **Tela Comparador A/B:** comparação lado a lado entre dois setups do mesmo carro exibindo somente as diferenças agrupadas (`valor A -> valor B`, delta e efeito individual) e painel de efeito combinado gerado por regras determinísticas.
- **Tela Configurações:** acesso pelo ícone de engrenagem no cabeçalho para gerenciar e validar em tempo real as pastas do jogo, setups salvos e telemetria Telemetrick, com seletor nativo de pastas, detecção automática no PC atual e opção para reabrir o assistente inicial.
- **Parsers fiéis ao Assetto Corsa:** leitura e serialização de arquivos `.ini` preservando `[CAR]`, `[ABOUT]` e `[__EXT_PATCH]`; leitura de `data/setup.ini`, `data/final.rto` e `data/tyres.ini` (com suporte a décimos de grau no camber, cliques + `N·s/m` em amortecedores, relações de diferencial e nomes de compostos); suporte completo a carros somente `data.acd` com marcação explícita de limites não informados e exibição bruta de parâmetros desconhecidos sem explicações inventadas.
- **Salvamento seguro de setups:** botão **Salvar setup** com submenu oferecendo **Salvar setup atual** (com confirmação explícita e backup automático em `_backups/`) ou **Salvar como novo setup** na pasta da pista selecionada ou em `generic`, bloqueando sobrescritas silenciosas.
- **Carregamento otimizado de catálogos grandes:** leitura assíncrona em Rust (`spawn_blocking`) com parser JSON tolerante a arquivos irregulares de mods e payload enxuto na listagem de carros e pistas.
- **Documentação técnica e testes:** `docs/architecture.md`, ADRs em `docs/adr/`, suíte Vitest com fixtures reais (VDC Onevia, PS13 Meihan Spec, Chevette treino e Meihan 2020) e testes unitários Rust de escrita segura.
