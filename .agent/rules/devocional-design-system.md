---
description: Padrão visual, tipográfico e de temas do projeto devocional-biblia (React + Tailwind v4).
trigger: glob
globs:
  - "devocional-biblia/src/**"
  - "devocional-biblia/index.html"
---

# Design System — Devocional 365 (`devocional-biblia`)

## 1. Tipografia & Hierarquia de Pesos
- **Famílias:**
  - `Inter` para toda a interface (botões, menus, cards, modais e títulos de UI).
  - `Literata` reservada exclusivamente à leitura bíblica (`.font-scripture-serif` / `.font-scripture`).
- **Teto de peso na UI:**
  - Proibido usar `font-black` (`900`) e `font-extrabold` (`800`) na interface.
  - **Títulos principais, cabeçalhos de modais e badges:** usar `font-semibold` (`600`).
  - **Rótulos, subtítulos e botões secundários:** usar `font-medium` (`500`).
  - **`font-bold` (`700`):** permitido apenas em números/KPIs críticos (ex.: percentuais, contadores de dias e ano do medalhão).

## 2. Temas (Light, Dark e Sépia)
- `devocional-biblia/src/index.css` deve manter ativos os dois custom variants do Tailwind v4:
  - `@custom-variant dark (&:where(.dark, .dark *));`
  - `@custom-variant sepia (&:where(.sepia, .sepia *));`
- Todo componente novo ou refatorado que estilize fundo, borda ou texto deve contemplar os três estados (`light` padrão, `dark:` e `sepia:`).

## 3. Modais, Progresso e Feedback
- **Modais:** devem incluir `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, fechamento por tecla `Escape` e clique no backdrop.
- **Barras de progresso:** quando `completed > 0`, exibir percentual com 1 casa decimal abaixo de `1%` (nunca `0%`) e largura visual mínima de `2%`.
- **Ações & Erros:** manter CTA primário de leitura visível enquanto o ciclo estiver aberto; nunca engolir erros com `catch` vazio (tratar `AbortError` separadamente e exibir feedback visível em clipboard/compartilhamento).
