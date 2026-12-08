# Coletor de serviços: servidores PostgreSQL locais e estado do Docker.
# `None` significa "não deu para saber", diferente de `False`.
import shutil

from collectors.common import run_command


def parse_pg_lsclusters(output):
    clusters = []
    for line in output.splitlines():
        fields = line.split()
        if len(fields) >= 4 and fields[2].isdigit():
            clusters.append({
                "version": fields[0],
                "port": int(fields[2]),
                "online": fields[3].startswith("online"),
            })
    return clusters


def collect_postgres(warn):
    if shutil.which("pg_lsclusters") is None:
        warn("pg_lsclusters não disponível: servidores PostgreSQL locais não listados.")
        return []
    output = run_command(["pg_lsclusters", "-h"])
    if output is None or output[0] != 0:
        warn("pg_lsclusters falhou.")
        return []
    return parse_pg_lsclusters(output[1])


def _docker_running():
    output = run_command(["systemctl", "is-active", "docker"])
    if output is None:
        return None
    state = output[1].strip()
    if state == "active":
        return True
    return False if state in ("inactive", "failed") else None


def _docker_access():
    output = run_command(["docker", "info"])
    if output is None:
        return None
    if output[0] == 0:
        return True
    return False if "permission denied" in output[1].lower() else None


def collect_docker(warn):
    if shutil.which("docker") is None:
        return {"running": None, "userHasAccess": None}
    return {"running": _docker_running(), "userHasAccess": _docker_access()}
