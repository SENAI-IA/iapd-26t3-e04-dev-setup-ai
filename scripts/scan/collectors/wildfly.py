# Coletor de WildFly: procura instalações sem iniciar o servidor e lê a versão do manifesto.
import glob
import os
import zipfile

from collectors.common import first_match

MAX_HOME_DEPTH = 3
SKIPPED_DIRS = {"node_modules", "target", "snap"}
PRODUCT_DIR = "modules/system/layers/base/org/jboss/as/product/main"
VERSION_PATTERN = r"JBoss-Product-Release-Version:\s*(\S+)"


def is_wildfly(path):
    return os.path.isfile(os.path.join(path, "jboss-modules.jar")) and \
        os.path.isfile(os.path.join(path, "bin/standalone.sh"))


def read_version(path):
    product = os.path.join(path, PRODUCT_DIR)
    manifest = os.path.join(product, "dir/META-INF/MANIFEST.MF")  # WildFly 26
    try:
        if os.path.isfile(manifest):
            with open(manifest, encoding="utf-8", errors="replace") as handle:
                return first_match(VERSION_PATTERN, handle.read())
        for jar in sorted(glob.glob(os.path.join(product, "*.jar"))):  # WildFly 39
            with zipfile.ZipFile(jar) as archive:
                text = archive.read("META-INF/MANIFEST.MF").decode("utf-8", "replace")
                version = first_match(VERSION_PATTERN, text)
                if version:
                    return version
    except (OSError, KeyError, zipfile.BadZipFile):
        return None
    return None


def _walk(root, depth, found):
    if is_wildfly(root):
        found.add(os.path.realpath(root))
        return
    if depth == 0:
        return
    try:
        entries = list(os.scandir(root))
    except OSError:
        return
    for entry in entries:
        if entry.name.startswith(".") or entry.name in SKIPPED_DIRS:
            continue
        if entry.is_dir(follow_symlinks=False):
            _walk(entry.path, depth - 1, found)


def collect(warn, home=None, opt_root="/opt"):
    home = home or os.path.expanduser("~")
    found = set()
    for env_name in ("JBOSS_HOME", "WILDFLY_HOME"):
        value = os.environ.get(env_name)
        if value and is_wildfly(value):
            found.add(os.path.realpath(value))
    _walk(opt_root, 1, found)
    _walk(home, MAX_HOME_DEPTH, found)
    wildflys = []
    for path in sorted(found):
        version = read_version(path)
        if version is None:
            warn(f"Versão do WildFly em {path} não pôde ser lida.")
        wildflys.append({"version": version, "name": os.path.basename(path), "path": path})
    return wildflys
