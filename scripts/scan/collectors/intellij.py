# Coletor do IntelliJ (passo 2): instalação, versão, IDE em execução, projeto aberto e MCP.
# Somente leitura: lê arquivos, /proc e faz uma conexão HTTP local para testar o MCP.
import glob
import http.client
import json
import os
import re
import shutil
import xml.etree.ElementTree as ElementTree

MIN_MCP_VERSION = (2025, 2)
MCP_PROBE_PATHS = ("/sse",)
MCP_PROBE_TIMEOUT_S = 1
MAX_PORTS_TO_PROBE = 30
LOOPBACK_HEX = {"0100007F", "00000000", "00000000000000000000000000000000",
                "00000000000000000000000001000000", "0000000000000000FFFF00000100007F"}
TCP_LISTEN = "0A"


def parse_version(version):
    numbers = [int(part) for part in re.findall(r"\d+", version or "")[:2]]
    while len(numbers) < 2:
        numbers.append(0)
    return tuple(numbers)


def _candidate_dirs(home, root):
    toolbox = os.path.join(home, ".local/share/JetBrains/Toolbox/apps")
    patterns = [
        ("toolbox", os.path.join(toolbox, "intellij-idea*")),
        ("toolbox", os.path.join(toolbox, "IDEA-*/ch-*/*")),
        ("snap", os.path.join(root, "snap/intellij-idea-community/current")),
        ("snap", os.path.join(root, "snap/intellij-idea-ultimate/current")),
        ("manual", os.path.join(root, "opt/idea*")),
        ("manual", os.path.join(home, "idea*")),
    ]
    for source, pattern in patterns:
        for path in sorted(glob.glob(pattern)):
            yield source, path
    on_path = shutil.which("idea")
    if on_path:
        install = _install_from_launcher(on_path)
        if install:
            yield "path", install


def _install_from_launcher(launcher):
    real = os.path.realpath(launcher)
    if os.path.basename(os.path.dirname(real)) == "bin":
        return os.path.dirname(os.path.dirname(real))
    # Scripts do Toolbox chamam o launcher real entre aspas.
    try:
        with open(real, encoding="utf-8", errors="replace") as handle:
            target = re.search(r'"(/[^"]+)/bin/idea(?:\.sh)?"', handle.read(4096))
    except OSError:
        return None
    return target.group(1) if target else None


def _read_install(source, path):
    try:
        with open(os.path.join(path, "product-info.json"), encoding="utf-8") as handle:
            info = json.load(handle)
    except (OSError, ValueError):
        return None
    code = info.get("productCode")
    if code not in ("IU", "IC"):
        return None
    launcher = os.path.join(path, "bin/idea")
    if not os.path.exists(launcher):
        launcher = os.path.join(path, "bin/idea.sh")
    return {
        "version": str(info.get("version", "")),
        "edition": "ultimate" if code == "IU" else "community",
        "path": os.path.realpath(path),
        "launcher": launcher,
        "source": source,
        "dataDirectoryName": info.get("dataDirectoryName"),
    }


def find_installs(home, root="/"):
    installs, seen = [], set()
    for source, path in _candidate_dirs(home, root):
        install = _read_install(source, path)
        if install and install["path"] not in seen:
            seen.add(install["path"])
            installs.append(install)
    # Ultimate primeiro, depois a versão mais recente.
    installs.sort(key=lambda i: (i["edition"] == "ultimate", parse_version(i["version"])), reverse=True)
    return installs


def find_ide_pids(install_path, proc_root="/proc"):
    pids = []
    for entry in os.listdir(proc_root):
        if not entry.isdigit():
            continue
        try:
            if os.stat(os.path.join(proc_root, entry)).st_uid != os.getuid():
                continue
            with open(os.path.join(proc_root, entry, "cmdline"), "rb") as handle:
                cmdline = handle.read().decode("utf-8", "replace")
        except OSError:
            continue
        if install_path in cmdline and ("com.intellij.idea.Main" in cmdline or "/bin/idea" in cmdline):
            pids.append(int(entry))
    return pids


def _listening_inodes(proc_root):
    inodes = {}
    for table in ("net/tcp", "net/tcp6"):
        try:
            with open(os.path.join(proc_root, table), encoding="ascii") as handle:
                next(handle)
                for line in handle:
                    fields = line.split()
                    address, port_hex = fields[1].split(":")
                    if fields[3] == TCP_LISTEN and address in LOOPBACK_HEX:
                        inodes[fields[9]] = int(port_hex, 16)
        except (OSError, StopIteration, IndexError, ValueError):
            continue
    return inodes


def listening_ports(pids, proc_root="/proc"):
    inodes = _listening_inodes(proc_root)
    ports = set()
    for pid in pids:
        fd_dir = os.path.join(proc_root, str(pid), "fd")
        try:
            links = [os.readlink(os.path.join(fd_dir, fd)) for fd in os.listdir(fd_dir)]
        except OSError:
            continue
        for link in links:
            inode = first_inode(link)
            if inode in inodes:
                ports.add(inodes[inode])
    return sorted(ports)[:MAX_PORTS_TO_PROBE]


def first_inode(link):
    match = re.match(r"socket:\[(\d+)\]", link)
    return match.group(1) if match else None


def probe_mcp(port):
    for path in MCP_PROBE_PATHS:
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=MCP_PROBE_TIMEOUT_S)
        try:
            connection.request("GET", path, headers={"Accept": "text/event-stream"})
            response = connection.getresponse()
            content_type = response.getheader("Content-Type", "")
            if response.status == 200 and "text/event-stream" in content_type:
                return f"http://127.0.0.1:{port}{path}"
        except (OSError, http.client.HTTPException):
            pass
        finally:
            connection.close()
    return None


def config_dir(install, home):
    name = install.get("dataDirectoryName")
    if not name:
        prefix = "IntelliJIdea" if install["edition"] == "ultimate" else "IdeaIC"
        name = prefix + ".".join(str(n) for n in parse_version(install["version"]))
    return os.path.join(home, ".config/JetBrains", name)


def is_project_open(recent_projects_xml, project_path, home):
    try:
        tree = ElementTree.parse(recent_projects_xml)
    except (OSError, ElementTree.ParseError):
        return False
    target = os.path.realpath(project_path)
    for entry in tree.iter("entry"):
        key = (entry.get("key") or "").replace("$USER_HOME$", home)
        meta = entry.find("./value/RecentProjectMetaInfo")
        if meta is not None and meta.get("opened") == "true" and os.path.realpath(key) == target:
            return True
    return False


def check(project_path, home=None, root="/", proc_root="/proc"):
    home = home or os.path.expanduser("~")
    installs = find_installs(home, root)
    installed = installs[0] if installs else None
    result = {
        "projectPath": project_path,
        "installed": _public(installed),
        "others": [_public(i) for i in installs[1:]],
        "supportsMcp": False,
        "running": False,
        "projectOpen": False,
        "mcp": "ide-closed",
        "mcpUrl": None,
        "configDir": None,
    }
    if installed is None:
        return result
    # Pasta de configuração da IDE (JDKs, servidores): o passo 5 confere nela os passos manuais.
    result["configDir"] = config_dir(installed, home)
    result["supportsMcp"] = parse_version(installed["version"]) >= MIN_MCP_VERSION
    pids = find_ide_pids(installed["path"], proc_root)
    result["running"] = bool(pids)
    if result["running"]:
        recent = os.path.join(result["configDir"], "options/recentProjects.xml")
        result["projectOpen"] = is_project_open(recent, project_path, home)
    if not result["supportsMcp"]:
        result["mcp"] = "unsupported-version"
    elif result["running"]:
        url = next((u for u in map(probe_mcp, listening_ports(pids, proc_root)) if u), None)
        result["mcp"] = "active" if url else "inactive"
        result["mcpUrl"] = url
    return result


def _public(install):
    if install is None:
        return None
    return {key: install[key] for key in ("version", "edition", "path", "launcher", "source")}
