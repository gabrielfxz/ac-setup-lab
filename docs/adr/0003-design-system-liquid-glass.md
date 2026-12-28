# ADR 0003 — Design System Liquid Glass (Modo Claro e Modo Escuro)

- **Status:** Aceita (atualizada em 2026-12-27 para incluir modo escuro `#121212`)
- **Data:** 2026-12-27

## Contexto

A interface do AC Setup Lab nasceu com linguagem minimalista clara ("Liquid Glass v2") voltada para leitura técnica em desktop Windows (`1440px`), mas sessões noturnas ao lado do simulador também se beneficiam de um modo escuro confortável com fundo `#121212` e alternância rápida na própria barra superior.

## Decisão

Implementar a interface com **tokens semânticos via variáveis CSS RGB** (`src/index.css` + `tailwind.config.ts` com `darkMode: 'class'`) e persistência em `src/services/themeStore.ts`:
- **Modo Claro:** canvas branco gelo `#F7FAFC`, cards translúcidos claros (`backdrop-filter: blur(22px) saturate(165%)`), acento coral (`#FF5A3C` / `#D43C20`) e pills pretos (`#141414`).
- **Modo Escuro:** canvas `#121212`, cards liquid glass escuros translúcidos com bordas sutis, acento coral (`#FF5A3C` / `#EB4C2E`) e pills de alto contraste (`#F3F5F7` com texto `#121212`).
- **Tipografia e ícones:** `Inter` (`tabular-nums`) + `Spline Sans Mono`, apenas ícones SVG inline de traço fino (zero emojis e zero icon fonts) e SVGs de diagrama/gráficos consumindo os mesmos tokens CSS.

## Consequências

- **Positivas:**
  - Troca instantânea entre claro e escuro em todas as telas, modais, dropdowns e gráficos SVG sem duplicação de estilos.
  - Conforto visual tanto em uso diurno quanto em sessões noturnas no simulador.
- **Trade-offs:**
  - Exige manter novos componentes usando tokens semânticos (`surface`, `control`, `popover`, `outline`) em vez de cores absolutas (`bg-white`, hex fixo).
