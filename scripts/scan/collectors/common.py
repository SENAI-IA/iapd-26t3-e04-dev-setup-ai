# Utilitários dos coletores: rodar comando com timeout e limpar a saída.
# Tudo aqui é somente leitura e usa apenas a biblioteca padrão.
import re
import shutil
import subprocess

COMMAND_TIMEOUT_S = 5
ANSI_PATTERN = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")


def strip_ansi(text):
    return ANSI_PATTERN.sub("", text)


def run_command(args, timeout=COMMAND_TIMEOUT_S):
    """Roda o comando (lista de argumentos, sem shell). Devolve (código, saída) ou None se não rodou."""
    if shutil.which(args[0]) is None:
        return None
    try:
        completed = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout,
            stdin=subprocess.DEVNULL,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    return completed.returncode, strip_ansi(completed.stdout + completed.stderr)


def first_match(pattern, text):
    match = re.search(pattern, text or "")
    return match.group(1) if match else None
