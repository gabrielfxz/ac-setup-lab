# ADR 0002 — Dados reais do carro e motor determinístico de regras

- **Status:** Aceita
- **Data:** 2026-12-27

## Contexto

Muitos mods do Assetto Corsa distribuem a física empacotada em `data.acd`, enquanto outros mantêm a pasta `data/` aberta com `setup.ini`, `final.rto` e `tyres.ini`. Além disso, o objetivo central do app é ajudar o piloto a entender com clareza o efeito mecânico real de cada mudança de setup, sem sugestões genéricas ou faixas inventadas.

## Decisão

1. **Nunca desempacotar `data.acd` nem alterar arquivos de física do carro.** Quando `data/setup.ini` existir, o app extrai os limites, passos e escalas reais (incluindo décimos de grau no camber, cliques de amortecedor, relações em `final.rto` e compostos em `tyres.ini`). Quando não existir, o app permite editar o setup salvo marcando limites como *não informados*.
2. **Base de efeitos versionada e determinística (`src/data/efeitos.json`).** Explicações de aumentar/diminuir e o resumo combinado do Comparador A/B são gerados por regras determinísticas. Parâmetros fora do catálogo são exibidos com seu nome bruto, sem explicação inventada.

## Consequências

- **Positivas:**
  - Respeita integridade e direitos de mods empacotados em `data.acd`.
  - Comportamento 100% previsível, offline, auditável e coberto por testes unitários com fixtures reais.
  - Evita alucinações sobre parâmetros específicos de mods desconhecidos.
- **Trade-offs:**
  - Carros somente com `data.acd` não possuem slider com min/max automático (usam edição numérica livre com aviso explícito).
  - Parâmetros incomuns de mods exigem adição manual ao `src/data/efeitos.json` para ganhar explicação em linguagem natural.
