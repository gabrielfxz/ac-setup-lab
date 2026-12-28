# ADR 0001 — Adoção de Tauri 2 para o runtime desktop Windows

- **Status:** Aceita
- **Data:** 2026-12-27

## Contexto

O AC Setup Lab precisa ler centenas de diretórios locais da instalação do Assetto Corsa (`content/cars`, `content/tracks`), ler arquivos `.ini` de setups do usuário e gravar novos setups no disco com garantias rígidas de segurança, mantendo baixo consumo de memória para poder ficar aberto ao lado do simulador no Windows.

As alternativas consideradas foram **Tauri 2** (WebView2 nativo + backend Rust) e **Electron** (Chromium embarcado + Node.js).

## Decisão

Adotar **Tauri 2** com frontend em React + TypeScript e comandos de sistema de arquivos implementados em Rust (`src-tauri/src/fs_commands.rs`) executados de forma assíncrona via `tauri::async_runtime::spawn_blocking`.

## Consequências

- **Positivas:**
  - Binário Windows enxuto e baixo consumo de RAM em paralelo com o Assetto Corsa.
  - Leitura rápida de instalações grandes (600+ carros e 140+ pistas) sem travar a interface.
  - Controle explícito de superfície de ataque: apenas os 7 comandos registrados existem no IPC, com escrita restrita à pasta de setups.
- **Trade-offs:**
  - Requer toolchain Rust (`x86_64-pc-windows-msvc`), Visual Studio Build Tools e WebView2 no ambiente de build (todos validados neste ambiente).
  - Em navegador comum fora do runtime Tauri, o acesso a arquivos locais não está disponível (tratado com fallback explicativo em `storageAdapter.ts`).
