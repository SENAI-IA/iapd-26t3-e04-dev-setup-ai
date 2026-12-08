# Ponto de entrada da varredura (passo 3): roda cada coletor isolado e imprime 1 JSON em stdout.
# Falha de um coletor vira item em `errors` e o campo fica com o valor padrão.
import datetime
import json
import os
import platform
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from collectors import jdks, os_info, ports, services, tools, wildfly  # noqa: E402

SCHEMA_VERSION = 1
EMPTY_TOOL = {"version": None, "path": None}


def default_result():
    return {
        "os": {"distro": "desconhecida", "version": "", "idLike": [], "arch": platform.machine(),
               "apt": False, "sudoGroup": False},
        "jdks": [],
        "tools": {key: dict(EMPTY_TOOL) for key in ("maven", "git", "docker", "dockerCompose", "psql", "sdkman")},
        "wildflys": [],
        "postgres": [],
        "docker": {"running": None, "userHasAccess": None},
        "ports": {str(port): False for port in ports.PORTS_OF_INTEREST},
    }


# (campo do resultado, função coletora)
COLLECTORS = [
    ("os", os_info.collect),
    ("jdks", jdks.collect),
    ("tools", tools.collect),
    ("wildflys", wildfly.collect),
    ("postgres", services.collect_postgres),
    ("docker", services.collect_docker),
    ("ports", ports.collect),
]


def run_collectors(collectors=COLLECTORS):
    result = default_result()
    errors = []
    for field, collect in collectors:
        def warn(message, item=field):
            errors.append({"item": item, "message": message})
        try:
            result[field] = collect(warn)
        except Exception as error:  # noqa: BLE001 - um coletor não derruba a varredura
            traceback.print_exc(file=sys.stderr)
            errors.append({"item": field, "message": f"Falha ao coletar: {error}"})
    result["schemaVersion"] = SCHEMA_VERSION
    result["collectedAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    result["errors"] = errors
    return result


if __name__ == "__main__":
    print(json.dumps(run_collectors()))
