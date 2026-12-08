# Coletor de ferramentas de linha de comando: Maven, Git, Docker, Compose, psql e SDKMAN.
import os
import shutil

from collectors.common import first_match, run_command

# (id, binário, argumentos de versão, regex da versão)
COMMAND_TOOLS = [
    ("maven", "mvn", ["-v"], r"Apache Maven (\S+)"),
    ("git", "git", ["--version"], r"git version (\S+)"),
    ("docker", "docker", ["--version"], r"Docker version ([^,\s]+)"),
    ("psql", "psql", ["--version"], r"\(PostgreSQL\) (\S+)"),
]


def _command_tool(binary, version_args, pattern):
    path = shutil.which(binary)
    if path is None:
        return {"version": None, "path": None}
    output = run_command([binary, *version_args])
    return {"version": first_match(pattern, output[1]) if output else None, "path": path}


def _docker_compose(docker_path):
    if docker_path is None:
        return {"version": None, "path": None}
    output = run_command(["docker", "compose", "version"])
    version = first_match(r"version (v?[\d.]+)", output[1]) if output and output[0] == 0 else None
    return {"version": version, "path": docker_path if version else None}


def sdkman_info(home):
    sdkman_dir = os.environ.get("SDKMAN_DIR") or os.path.join(home, ".sdkman")
    if not os.path.exists(os.path.join(sdkman_dir, "bin/sdkman-init.sh")):
        return {"version": None, "path": None}
    try:
        with open(os.path.join(sdkman_dir, "var/version"), encoding="utf-8") as handle:
            version = handle.readline().strip() or None
    except OSError:
        version = None
    return {"version": version, "path": sdkman_dir}


def collect(warn, home=None):
    home = home or os.path.expanduser("~")
    tools = {tool_id: _command_tool(binary, args, pattern) for tool_id, binary, args, pattern in COMMAND_TOOLS}
    tools["dockerCompose"] = _docker_compose(tools["docker"]["path"])
    tools["sdkman"] = sdkman_info(home)
    return tools
