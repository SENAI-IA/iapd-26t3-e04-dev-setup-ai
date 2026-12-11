# Testes do coletor do IntelliJ com instalações e configs falsas (sem IDE real).
import json
import os
import tempfile
import unittest
from unittest import mock

from collectors import intellij


def make_install(base, name, version, code):
    path = os.path.join(base, ".local/share/JetBrains/Toolbox/apps", name)
    os.makedirs(os.path.join(path, "bin"))
    open(os.path.join(path, "bin/idea"), "w").close()
    with open(os.path.join(path, "product-info.json"), "w") as handle:
        json.dump({"version": version, "productCode": code, "dataDirectoryName": f"Idea{version}"}, handle)
    return path


RECENT = """<application><component name="RecentProjectsManager"><option name="additionalInfo"><map>
<entry key="$USER_HOME$/proj"><value><RecentProjectMetaInfo opened="{opened}"/></value></entry>
</map></option></component></application>"""


class IntellijTest(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.mkdtemp()
        self.root = tempfile.mkdtemp()
        patcher = mock.patch("collectors.intellij.shutil.which", return_value=None)
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_parse_version_usa_dois_primeiros_numeros(self):
        self.assertEqual(intellij.parse_version("2025.1.2"), (2025, 1))
        self.assertEqual(intellij.parse_version("2025.2"), (2025, 2))

    def test_sem_instalacao_resulta_nulo(self):
        result = intellij.check("/tmp", home=self.home, root=self.root, proc_root=self.root)
        self.assertIsNone(result["installed"])
        self.assertIsNone(result["configDir"])

    def test_versao_2025_1_nao_suporta_mcp(self):
        make_install(self.home, "intellij-idea-ultimate", "2025.1.2", "IU")
        with mock.patch.object(intellij, "find_ide_pids", return_value=[]):
            result = intellij.check("/tmp", home=self.home, root=self.root)
        self.assertFalse(result["supportsMcp"])
        self.assertEqual(result["mcp"], "unsupported-version")
        self.assertEqual(result["configDir"], os.path.join(self.home, ".config/JetBrains/Idea2025.1.2"))

    def test_ultimate_tem_prioridade_sobre_community_mais_nova(self):
        make_install(self.home, "intellij-idea-community", "2026.1", "IC")
        make_install(self.home, "intellij-idea-ultimate", "2025.2", "IU")
        installs = intellij.find_installs(self.home, self.root)
        self.assertEqual(installs[0]["edition"], "ultimate")
        self.assertEqual(installs[1]["edition"], "community")

    def test_ide_aberta_sem_mcp_resulta_inativo(self):
        make_install(self.home, "intellij-idea-ultimate", "2025.2.1", "IU")
        with mock.patch.object(intellij, "find_ide_pids", return_value=[1]), \
                mock.patch.object(intellij, "listening_ports", return_value=[63342]), \
                mock.patch.object(intellij, "probe_mcp", return_value=None):
            result = intellij.check("/tmp", home=self.home, root=self.root)
        self.assertEqual(result["mcp"], "inactive")

    def test_mcp_ativo_devolve_url(self):
        make_install(self.home, "intellij-idea-ultimate", "2025.2.1", "IU")
        with mock.patch.object(intellij, "find_ide_pids", return_value=[1]), \
                mock.patch.object(intellij, "listening_ports", return_value=[64342]), \
                mock.patch.object(intellij, "probe_mcp", return_value="http://127.0.0.1:64342/sse"):
            result = intellij.check("/tmp", home=self.home, root=self.root)
        self.assertEqual(result["mcp"], "active")
        self.assertEqual(result["mcpUrl"], "http://127.0.0.1:64342/sse")

    def test_projeto_aberto_expande_user_home(self):
        os.makedirs(os.path.join(self.home, "proj"))
        for opened, expected in (("true", True), ("false", False)):
            xml = os.path.join(self.root, f"recent-{opened}.xml")
            with open(xml, "w") as handle:
                handle.write(RECENT.format(opened=opened))
            self.assertEqual(intellij.is_project_open(xml, os.path.join(self.home, "proj"), self.home), expected)


if __name__ == "__main__":
    unittest.main()
