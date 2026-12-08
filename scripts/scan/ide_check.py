# Ponto de entrada do passo 2: verifica o IntelliJ para a pasta do projeto e imprime 1 JSON.
# Uso: python3 ide_check.py <pasta do projeto>
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from collectors import intellij  # noqa: E402


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        print("uso: ide_check.py <pasta do projeto>", file=sys.stderr)
        return 2
    print(json.dumps(intellij.check(sys.argv[1])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
