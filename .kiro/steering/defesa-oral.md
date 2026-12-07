---
inclusion: manual
---

# Preparação para a defesa oral

Use `#defesa-oral` no chat ao revisar ou preparar a apresentação do código.

## O que a banca provavelmente vai perguntar
1. Qual problema o app resolve e para quem?
2. Como o código está organizado e por quê? (mostrar o diagrama de `architecture.md`)
3. O que é main, preload e renderer? Por que o renderer não acessa o sistema direto?
4. Como um clique do usuário chega ao disco e volta? (seguir `project:select` ponta a ponta)
5. Como o wizard decide se o passo pode avançar?
6. Onde a IA entra e como trocar de provedor?
7. O que ficou fora do MVP e por quê?
8. Como vocês usaram IA para construir isto e o que revisaram à mão?

## Roteiro de demonstração (sugestão, 8–10 min)
1. Problema e solução (1 min).
2. Diagrama de camadas (2 min).
3. Fluxo ponta a ponta de "Selecionar projeto": componente → hook → service → preload → ipc → service (2 min).
4. Wizard: `steps.ts` + `useWizard` (2 min).
5. Decisões e limites do MVP (1 min).
6. Demo ao vivo (2 min).

## Regras para o código que será mostrado
- Cada integrante domina ao menos 1 fatia completa (ex.: seleção de projeto).
- Arquivos curtos o bastante para caber numa tela.
- Nada que ninguém saiba explicar. Se foi gerado por IA, leia, entenda e simplifique.
