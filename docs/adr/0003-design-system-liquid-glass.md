# ADR 0003 — Design System Liquid Glass v2 (tema claro)

- **Status:** Aceita
- **Data:** 2026-12-27

## Contexto

Ferramentas de sim-racing costumam usar interfaces escuras e densas que dificultam a leitura rápida de comparações e explicações textuais. O design oficial aprovado para o AC Setup Lab adota uma linguagem minimalista clara ("Liquid Glass v2") voltada para clareza analítica em desktop Windows (`1440px`).

## Decisão

Implementar a interface exclusivamente em modo claro com:
- Canvas branco gelo `#F7FAFC` e halos radiais sutis em azul gelo (`#BFE3F2`) e coral (`#FF5A3C`).
- Cards translúcidos (`backdrop-filter: blur(...) saturate(...)`) com bordas brancas finas, highlight especular superior e raios grandes (`20px`–`32px`).
- Acento coral (`#FF5A3C` para gráficos e destaques; `#D43C20` para botões primários com contraste acessível) e botões pill pretos (`#141414`) para ações secundárias.
- Tipografia `Inter` com `tabular-nums` e `Spline Sans Mono` para valores/deltas, usando apenas ícones SVG inline de traço fino (zero emojis e zero icon fonts).

## Consequências

- **Positivas:**
  - Alta legibilidade para tabelas de diferenças, explicações técnicas e números decimais em `pt-BR`.
  - Zero dependência de fontes de ícones externas ou bibliotecas pesadas de componentes.
- **Trade-offs:**
  - Efeitos de `backdrop-filter` requerem WebView2 moderno (Chromium/Edge, nativo no Windows 10/11).
  - Sem suporte a tema escuro nesta versão por decisão explícita de produto.
