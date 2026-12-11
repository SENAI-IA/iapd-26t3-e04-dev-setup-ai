# Leitura determinística do projeto (passo 4): pom.xml, .sdkmanrc, wrapper, compose, Dockerfile, README.
# Imprime {"facts": ..., "localDefaults": ...}. `facts` vai para a IA; `localDefaults` nunca.
# Uso: python3 project_reader.py <pasta do projeto>
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ElementTree

EXCERPT_LIMIT = 4000
README_LIMIT = 6000
MAX_STANDALONE_DEPTH = 4
COMPOSE_NAMES = ("compose.yml", "compose.yaml", "docker-compose.yml", "docker-compose.yaml")
JAVA_VERSION_KEYS = ("maven.compiler.release", "maven.compiler.source", "java.version")
WILDFLY_VERSION_KEYS = ("wildfly.version", "version.wildfly", "version.server.wildfly")
DOCKERFILE_WILDFLY = re.compile(r"^FROM\s+\S*wildfly:(\d+\.\d+\.\d+\.Final)", re.MULTILINE | re.IGNORECASE)
SKIPPED_DIRS = {"target", "node_modules", ".git", ".idea"}


def _local(tag):
    return tag.split("}", 1)[-1]


def _children(element, name):
    return [child for child in element if _local(child.tag) == name]


def _child_text(element, name):
    found = _children(element, name)
    return found[0].text.strip() if found and found[0].text else None


def _path(element, *names):
    current = [element]
    for name in names:
        current = [child for node in current for child in _children(node, name)]
    return current


def resolve(value, properties, depth=5):
    if value is None:
        return None
    for _ in range(depth):
        replaced = re.sub(r"\$\{([^}]+)\}", lambda m: properties.get(m.group(1), m.group(0)), value)
        if replaced == value:
            break
        value = replaced
    return None if "${" in value else value


def _parse_pom(path):
    try:
        return ElementTree.parse(path).getroot()
    except (OSError, ElementTree.ParseError):
        return None


def _properties(root):
    props = {}
    for block in _children(root, "properties"):
        for prop in block:
            props[_local(prop.tag)] = (prop.text or "").strip()
    version = _child_text(root, "version")
    if version:
        props.setdefault("project.version", version)
    return props


def _build_plugins(root):
    return [_child_text(p, "artifactId") for p in _path(root, "build", "plugins", "plugin") if _child_text(p, "artifactId")]


def _uses_postgres(root):
    deps = _path(root, "dependencies", "dependency") + _path(root, "dependencyManagement", "dependencies", "dependency")
    return any(_child_text(d, "groupId") == "org.postgresql" or _child_text(d, "artifactId") == "postgresql" for d in deps)


def read_pom(project):
    root = _parse_pom(os.path.join(project, "pom.xml"))
    empty = {"found": False, "packaging": None, "modules": [], "javaVersion": None,
             "wildflyVersion": None, "usesPostgres": False, "plugins": []}
    if root is None:
        return empty
    props = _properties(root)
    modules = [m.text.strip() for m in _path(root, "modules", "module") if m.text]
    plugins = [{"module": None, "plugin": p} for p in _build_plugins(root)]
    uses_postgres = _uses_postgres(root)
    for module in modules:
        module_root = _parse_pom(os.path.join(project, module, "pom.xml"))
        if module_root is None:
            continue
        plugins += [{"module": module, "plugin": p} for p in _build_plugins(module_root)]
        uses_postgres = uses_postgres or _uses_postgres(module_root)
    return {
        "found": True,
        "packaging": _child_text(root, "packaging") or "jar",
        "modules": modules,
        "javaVersion": next((resolve(props[k], props) for k in JAVA_VERSION_KEYS if k in props), None),
        "wildflyVersion": next((resolve(props[k], props) for k in WILDFLY_VERSION_KEYS if k in props), None),
        "usesPostgres": uses_postgres,
        "plugins": plugins,
    }


def _read_text(path, limit=None):
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            return handle.read() if limit is None else handle.read(limit + 1)
    except OSError:
        return None


def parse_key_values(text):
    values = {}
    for line in (text or "").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def sanitize_database_url(url):
    if not url:
        return None
    url = re.sub(r"//[^/@\s]+@", "//", url)  # remove usuario:senha@
    url = re.sub(r"(?<=[?&;])(user|username|password)=[^&;]*[&;]?", "", url, flags=re.IGNORECASE)
    return url.rstrip("?&;") or None


def _maven_wrapper(project):
    props = parse_key_values(_read_text(os.path.join(project, ".mvn/wrapper/maven-wrapper.properties")))
    version = re.search(r"apache-maven-([\d.]+)-bin", props.get("distributionUrl", ""))
    return {"present": os.path.isfile(os.path.join(project, "mvnw")), "mavenVersion": version.group(1) if version else None}


def _compose_files(project):
    names = list(COMPOSE_NAMES) + [os.path.basename(p) for p in glob.glob(os.path.join(project, "docker-compose*.yml"))]
    files = []
    for name in dict.fromkeys(names):
        text = _read_text(os.path.join(project, name), EXCERPT_LIMIT)
        if text is not None:
            files.append({"name": name, "excerpt": text[:EXCERPT_LIMIT]})
    return files


def _standalone_files(project):
    found = []
    base_depth = project.rstrip(os.sep).count(os.sep)
    for current, dirs, files in os.walk(project):
        dirs[:] = [d for d in dirs if d not in SKIPPED_DIRS and not d.startswith(".")]
        if current.count(os.sep) - base_depth >= MAX_STANDALONE_DEPTH:
            dirs[:] = []
        found += [os.path.relpath(os.path.join(current, f), project) for f in files
                  if f.startswith("standalone") and f.endswith(".xml")]
    return sorted(found)


def _readme(project):
    names = sorted(n for n in os.listdir(project) if n.lower().startswith("readme"))
    if not names:
        return None
    text = _read_text(os.path.join(project, names[0]), README_LIMIT) or ""
    return {"name": names[0], "excerpt": text[:README_LIMIT], "truncated": len(text) > README_LIMIT}


def _env_example(project):
    text = _read_text(os.path.join(project, ".env.example"))
    values = parse_key_values(text)
    return list(values.keys()), sanitize_database_url(values.get("DATABASE_URL"))


# Projeto que só roda em container (ex.: FROM quay.io/wildfly/wildfly:42.0.1.Final-jdk25): a versão
# do WildFly está na imagem do Dockerfile, não no pom. Usada para baixar o mesmo WildFly localmente.
def _dockerfile_wildfly_version(project):
    match = DOCKERFILE_WILDFLY.search(_read_text(os.path.join(project, "Dockerfile")) or "")
    return match.group(1) if match else None


def read_project(project):
    env_keys, database_url = _env_example(project)
    pom = read_pom(project)
    pom["wildflyVersion"] = pom["wildflyVersion"] or _dockerfile_wildfly_version(project)
    facts = {
        "projectPath": project,
        "pom": pom,
        "sdkmanrc": parse_key_values(_read_text(os.path.join(project, ".sdkmanrc"))),
        "mavenWrapper": _maven_wrapper(project),
        "composeFiles": _compose_files(project),
        "standaloneFiles": _standalone_files(project),
        "envExampleKeys": env_keys,
        "readme": _readme(project),
    }
    checks = {"pom.xml": facts["pom"]["found"], ".sdkmanrc": bool(facts["sdkmanrc"]),
              "mvnw": facts["mavenWrapper"]["present"], ".env.example": bool(env_keys),
              "README": facts["readme"] is not None, "compose": bool(facts["composeFiles"])}
    facts["missing"] = [name for name, present in checks.items() if not present]
    return {"facts": facts, "localDefaults": {"databaseUrl": database_url}}


if __name__ == "__main__":
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        print("uso: project_reader.py <pasta do projeto>", file=sys.stderr)
        sys.exit(2)
    print(json.dumps(read_project(os.path.realpath(sys.argv[1]))))
