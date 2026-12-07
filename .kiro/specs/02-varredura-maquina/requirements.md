# Requisitos — Varredura da máquina (coletores Python)

> **Estado:** ⬜ nada implementado. Existe apenas o step placeholder `varredura` em
> `src/steps.ts`. Não há script Python, IPC de varredura nem tela de resultado.
> Dependência: o ambiente precisa ter `python3` (ver requisito 4.4 abaixo).

## Introdução

Scripts Python determinísticos, sem IA, que coletam fatos sobre a máquina e os
devolvem como JSON estruturado. É a entrada factual do planejamento.

## Requisitos

### Requisito 1 — Coleta de ferramentas instaladas

**História:** Como dev, quero que o app descubra o que já tenho instalado, para não reinstalar nem conflitar versões.

1. WHEN a varredura for iniciada, THE coletor SHALL detectar presença e versão de: Java (JDK), Maven, Docker, PostgreSQL, WildFly, IntelliJ IDEA, Git e SDKMAN.
2. IF uma ferramenta não for encontrada, THEN THE coletor SHALL registrá-la com valor `null`, sem falhar a varredura.
3. THE coletor SHALL informar, quando possível, o caminho de instalação de cada ferramenta.
4. WHERE houver mais de um JDK instalado, THE coletor SHALL listar todos e indicar o ativo.

### Requisito 2 — Coleta do ambiente

1. THE coletor SHALL informar distribuição e versão do Linux, arquitetura, e se `apt` e `sudo` estão disponíveis.
2. THE coletor SHALL informar se portas de interesse (5432, 8080, 9990) estão em uso.
3. THE coletor SHALL informar se o serviço Docker e o PostgreSQL estão em execução.

### Requisito 3 — Contrato de saída

1. THE coletor SHALL emitir um único JSON em stdout, com `schemaVersion`, `collectedAt` e os fatos.
2. THE coletor SHALL emitir erros e diagnósticos apenas em stderr.
3. IF um coletor individual falhar, THEN THE app SHALL registrar o erro daquele item e seguir com os demais.
4. THE JSON SHALL ser validado contra um schema antes de ser entregue à IA.

### Requisito 4 — Segurança e testabilidade

1. THE coletor SHALL ser somente leitura: não instala, não altera arquivos e não exige `sudo`.
2. THE coletor SHALL poder ser executado e testado isoladamente, sem IA e sem Electron.
3. THE app SHALL exibir no log da tela o resumo da varredura (ferramenta, versão, status).
4. IF `python3` não estiver disponível, THEN THE app SHALL avisar o dev e indicar como instalá-lo, em vez de falhar sem explicação.

## Exemplo de saída

```json
{
  "schemaVersion": 1,
  "collectedAt": "2026-11-26T20:00:00Z",
  "os": { "distro": "Ubuntu", "version": "22.04", "arch": "x86_64", "apt": true, "sudo": true },
  "tools": { "java": "17", "maven": null, "docker": "24", "postgres": "14", "wildfly": null, "intellij": "2024.1" },
  "ports": { "5432": true, "8080": false, "9990": false }
}
```
