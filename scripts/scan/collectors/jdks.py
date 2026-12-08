# Coletor de JDKs: lista os JDKs do sistema e do SDKMAN, sem duplicados, e marca o ativo.
# A versão vem do arquivo `release` do JDK, sem abrir nenhuma JVM.
import os
import shutil

from collectors.common import first_match


def _roots(home):
    return [
        ("system", "/usr/lib/jvm"),
        ("sdkman", os.path.join(home, ".sdkman/candidates/java")),
    ]


def read_release_version(jdk_path):
    try:
        with open(os.path.join(jdk_path, "release"), encoding="utf-8", errors="replace") as handle:
            return first_match(r'JAVA_VERSION="([^"]+)"', handle.read())
    except OSError:
        return None


def _active_jdk_path(home):
    java = shutil.which("java")
    if java is None:
        # App aberto fora do terminal: o PATH do SDKMAN não carrega; usa o "current".
        current = os.path.join(home, ".sdkman/candidates/java/current")
        return os.path.realpath(current) if os.path.exists(current) else None
    return os.path.dirname(os.path.dirname(os.path.realpath(java)))


def collect(warn, home=None, roots=None):
    home = home or os.path.expanduser("~")
    active = _active_jdk_path(home)
    jdks, seen = [], set()
    for source, root in roots or _roots(home):
        if not os.path.isdir(root):
            continue
        for name in sorted(os.listdir(root)):
            path = os.path.join(root, name)
            real = os.path.realpath(path)
            if name == "current" or real in seen or not os.path.exists(os.path.join(real, "bin/java")):
                continue
            seen.add(real)
            jdks.append({
                "version": read_release_version(real) or "desconhecida",
                "path": real,
                "source": source,
                "active": real == active,
            })
    return jdks
