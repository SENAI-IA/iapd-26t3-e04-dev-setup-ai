# Coletor de portas: indica se as portas usadas por MySQL, PostgreSQL e WildFly estão ocupadas.
import socket

PORTS_OF_INTEREST = (3306, 5432, 8080, 9990)
CONNECT_TIMEOUT_S = 0.3


def is_port_in_use(port, host="127.0.0.1"):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(CONNECT_TIMEOUT_S)
        return sock.connect_ex((host, port)) == 0


def collect(warn):
    return {str(port): is_port_in_use(port) for port in PORTS_OF_INTEREST}
