# Testes do leitor de projeto com um pom no formato do sgn3 (pom raiz com módulos).
import os
import tempfile
import unittest

import project_reader

ROOT_POM = """<project xmlns="http://maven.apache.org/POM/4.0.0">
  <packaging>pom</packaging>
  <modules><module>app-web</module></modules>
  <properties>
    <java.version>21</java.version>
    <maven.compiler.release>${java.version}</maven.compiler.release>
    <wildfly.version>39.0.1.Final</wildfly.version>
  </properties>
  <build><pluginManagement><plugins><plugin><artifactId>wildfly-maven-plugin</artifactId></plugin></plugins></pluginManagement></build>
</project>"""

WEB_POM = """<project xmlns="http://maven.apache.org/POM/4.0.0">
  <dependencies><dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId></dependency></dependencies>
  <build><plugins><plugin><artifactId>wildfly-maven-plugin</artifactId></plugin></plugins></build>
</project>"""


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as handle:
        handle.write(text)


class ProjectReaderTest(unittest.TestCase):
    def setUp(self):
        self.project = tempfile.mkdtemp()
        write(os.path.join(self.project, "pom.xml"), ROOT_POM)
        write(os.path.join(self.project, "app-web/pom.xml"), WEB_POM)
        write(os.path.join(self.project, ".env.example"),
              "DATABASE_URL=jdbc:postgresql://admin:segredo@db.local:5432/app\nDATABASE_PASSWORD=senha123\n")

    def test_resolve_propriedade_e_plugin_do_modulo(self):
        pom = project_reader.read_project(self.project)["facts"]["pom"]
        self.assertEqual(pom["javaVersion"], "21")
        self.assertEqual(pom["wildflyVersion"], "39.0.1.Final")
        self.assertTrue(pom["usesPostgres"])
        # pluginManagement do pom raiz não ativa o plugin; só o do módulo conta.
        self.assertEqual(pom["plugins"], [{"module": "app-web", "plugin": "wildfly-maven-plugin"}])

    def test_env_example_so_nomes_para_a_ia(self):
        result = project_reader.read_project(self.project)
        self.assertEqual(result["facts"]["envExampleKeys"], ["DATABASE_URL", "DATABASE_PASSWORD"])
        self.assertNotIn("senha123", str(result["facts"]))
        self.assertNotIn("segredo", str(result["facts"]))

    def test_database_url_sem_credenciais(self):
        url = project_reader.read_project(self.project)["localDefaults"]["databaseUrl"]
        self.assertEqual(url, "jdbc:postgresql://db.local:5432/app")
        self.assertEqual(project_reader.sanitize_database_url("jdbc:x://h/db?user=a&password=b"), "jdbc:x://h/db")

    def test_arquivos_ausentes_sao_listados(self):
        facts = project_reader.read_project(self.project)["facts"]
        self.assertIn(".sdkmanrc", facts["missing"])
        self.assertIn("mvnw", facts["missing"])
        self.assertIsNone(facts["readme"])

    def test_versao_do_wildfly_vem_do_dockerfile_quando_o_pom_nao_tem(self):
        write(os.path.join(self.project, "pom.xml"), "<project><packaging>war</packaging></project>")
        write(os.path.join(self.project, "Dockerfile"),
              "FROM maven:3.9 AS build\nFROM quay.io/wildfly/wildfly:42.0.1.Final-jdk25\n")
        self.assertEqual(project_reader.read_project(self.project)["facts"]["pom"]["wildflyVersion"], "42.0.1.Final")
        # A versão do pom tem prioridade sobre a imagem.
        write(os.path.join(self.project, "pom.xml"), ROOT_POM)
        self.assertEqual(project_reader.read_project(self.project)["facts"]["pom"]["wildflyVersion"], "39.0.1.Final")


if __name__ == "__main__":
    unittest.main()
