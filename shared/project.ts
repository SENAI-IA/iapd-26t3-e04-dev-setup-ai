// Fatos do projeto lidos sem IA por scripts/scan/project_reader.py (passo 4).

export interface PomPlugin { module: string | null; plugin: string }

export interface ProjectFacts {
  projectPath: string;
  pom: {
    found: boolean;
    packaging: string | null;
    modules: string[];
    javaVersion: string | null;
    wildflyVersion: string | null;
    usesPostgres: boolean;
    plugins: PomPlugin[];            // module null = pom raiz
  };
  sdkmanrc: Record<string, string>;
  mavenWrapper: { present: boolean; mavenVersion: string | null };
  composeFiles: { name: string; excerpt: string }[];
  standaloneFiles: string[];
  envExampleKeys: string[];          // só os nomes
  readme: { name: string; excerpt: string; truncated: boolean } | null;
  missing: string[];
}

// Fica no main e NUNCA vai para a IA.
export interface ProjectLocalDefaults {
  databaseUrl: string | null;        // DATABASE_URL do .env.example, sem usuário/senha
}
