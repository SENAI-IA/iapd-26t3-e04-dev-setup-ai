# Coletor do sistema operacional: distribuição, família, arquitetura, apt e grupo sudo.
import grp
import os
import platform
import shutil

SUDO_GROUPS = {"sudo", "admin", "wheel"}


def parse_os_release(text):
    values = {}
    for line in text.splitlines():
        if "=" in line and not line.startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"')
    return values


def _group_names():
    names = set()
    for gid in os.getgroups():
        try:
            names.add(grp.getgrgid(gid).gr_name)
        except KeyError:
            continue
    return names


def collect(warn, os_release_path="/etc/os-release"):
    try:
        with open(os_release_path, encoding="utf-8") as handle:
            values = parse_os_release(handle.read())
    except OSError:
        warn("Não foi possível ler /etc/os-release.")
        values = {}
    return {
        "distro": values.get("NAME", "desconhecida"),
        "version": values.get("VERSION_ID", ""),
        "idLike": values.get("ID_LIKE", values.get("ID", "")).split(),
        "arch": platform.machine(),
        "apt": shutil.which("apt-get") is not None,
        "sudoGroup": bool(_group_names() & SUDO_GROUPS),
    }
