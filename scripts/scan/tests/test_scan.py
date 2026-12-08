# Testes dos coletores da varredura com arquivos e saídas falsas.
import os
import tempfile
import unittest
import zipfile
from unittest import mock

import scan
from collectors import common, jdks, os_info, services, tools, wildfly


def write(path, text=""):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as handle:
        handle.write(text)


class CommonTest(unittest.TestCase):
    def test_remove_cores_ansi(self):
        self.assertEqual(common.strip_ansi("\x1b[1mApache Maven 3.8.7\x1b[m"), "Apache Maven 3.8.7")

    def test_versao_do_maven_com_ansi(self):
        output = (0, common.strip_ansi("\x1b[1mApache Maven 3.8.7\x1b[m\nMaven home: /usr"))
        with mock.patch("collectors.tools.shutil.which", return_value="/usr/bin/mvn"), \
                mock.patch("collectors.tools.run_command", return_value=output):
            self.assertEqual(tools._command_tool("mvn", ["-v"], r"Apache Maven (\S+)")["version"], "3.8.7")


class OsInfoTest(unittest.TestCase):
    def test_linux_mint_tem_familia_ubuntu(self):
        path = os.path.join(tempfile.mkdtemp(), "os-release")
        write(path, 'NAME="Linux Mint"\nVERSION_ID="22.1"\nID=linuxmint\nID_LIKE="ubuntu debian"\n')
        result = os_info.collect(lambda m: None, os_release_path=path)
        self.assertEqual(result["idLike"], ["ubuntu", "debian"])
        self.assertEqual(result["distro"], "Linux Mint")


class JdksTest(unittest.TestCase):
    def test_deduplica_symlink_e_le_release(self):
        root = tempfile.mkdtemp()
        real = os.path.join(root, "java-21-openjdk")
        write(os.path.join(real, "bin/java"))
        write(os.path.join(real, "release"), 'JAVA_VERSION="21.0.11"\n')
        os.symlink(real, os.path.join(root, "default-java"))
        with mock.patch("collectors.jdks.shutil.which", return_value=os.path.join(real, "bin/java")):
            result = jdks.collect(lambda m: None, home=root, roots=[("system", root)])
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["version"], "21.0.11")
        self.assertTrue(result[0]["active"])


class WildflyTest(unittest.TestCase):
    def make_wildfly(self, home, name):
        path = os.path.join(home, "dev/server", name)
        write(os.path.join(path, "jboss-modules.jar"))
        write(os.path.join(path, "bin/standalone.sh"))
        return path

    def test_versao_pelo_manifesto_solto_wildfly26(self):
        home = tempfile.mkdtemp()
        path = self.make_wildfly(home, "wildfly-26.1.3.Final")
        write(os.path.join(path, wildfly.PRODUCT_DIR, "dir/META-INF/MANIFEST.MF"),
              "JBoss-Product-Release-Version: 26.1.3.Final\n")
        found = wildfly.collect(lambda m: None, home=home, opt_root=home + "/nada")
        self.assertEqual(found[0]["version"], "26.1.3.Final")

    def test_versao_pelo_jar_wildfly39_e_nome_com_sufixo(self):
        home = tempfile.mkdtemp()
        path = self.make_wildfly(home, "wildfly-39.0.1.Final-services")
        jar = os.path.join(path, wildfly.PRODUCT_DIR, "wildfly-feature-pack-product-conf-39.0.1.Final.jar")
        os.makedirs(os.path.dirname(jar))
        with zipfile.ZipFile(jar, "w") as archive:
            archive.writestr("META-INF/MANIFEST.MF", "JBoss-Product-Release-Version: 39.0.1.Final\n")
        found = wildfly.collect(lambda m: None, home=home, opt_root=home + "/nada")
        self.assertEqual(found[0]["version"], "39.0.1.Final")
        self.assertEqual(found[0]["name"], "wildfly-39.0.1.Final-services")

    def test_sem_manifesto_gera_aviso(self):
        home = tempfile.mkdtemp()
        self.make_wildfly(home, "wildfly-x")
        warnings = []
        found = wildfly.collect(warnings.append, home=home, opt_root=home + "/nada")
        self.assertIsNone(found[0]["version"])
        self.assertEqual(len(warnings), 1)


class ServicesTest(unittest.TestCase):
    def test_pg_lsclusters_porta_5433(self):
        output = "16  main    5433 online postgres /var/lib/postgresql/16/main /var/log/x.log\n"
        self.assertEqual(services.parse_pg_lsclusters(output), [{"version": "16", "port": 5433, "online": True}])


class ScanTest(unittest.TestCase):
    def test_coletor_com_excecao_nao_derruba_varredura(self):
        def broken(warn):
            raise RuntimeError("quebrou")
        result = scan.run_collectors([("jdks", broken), ("ports", lambda warn: {"5432": True})])
        self.assertEqual(result["jdks"], [])
        self.assertTrue(result["ports"]["5432"])
        self.assertEqual(result["errors"][0]["item"], "jdks")
        self.assertEqual(result["schemaVersion"], 1)


if __name__ == "__main__":
    unittest.main()
