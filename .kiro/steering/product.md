# Produto — DevSetup AI

App desktop que lê um projeto Java/Maven e prepara o ambiente de desenvolvimento
(JDK, Maven, WildFly, PostgreSQL, Docker, IntelliJ) até a aplicação subir.
Projeto do curso **IA para Devs — SENAI** (turma `26t1-e04`).

## Fluxo (wizard de 7 passos)
projeto → ide → varredura → plano (IA) → instalação → execução → validação.
A fonte única dos passos é `src/steps.ts`.

## Escopo do MVP
Java/Maven no Linux, IntelliJ IDEA, 1 tentativa de correção automática.
Fora do MVP: outras stacks, outras IDEs, Windows/macOS, loop multi-tentativa.

## Contexto de entrega: defesa oral
O código será **apresentado e explicado oralmente** pelos integrantes. Por isso:
- Clareza vence esperteza. Qualquer integrante deve conseguir explicar qualquer arquivo em 1 minuto.
- Não entra código que o time não saiba justificar ("por que está aqui?").
- Mantenha o escopo do MVP. Não antecipar features de passos futuros.

Documentos de referência: `docs/contexto.md`, `.kiro/specs/*`.
