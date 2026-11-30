interface Versions {
  node: string;
  chrome: string;
  electron: string;
}

interface FooterProps {
  versions?: Versions;
}

// Footer: versões de runtime. Render condicional (só com versões disponíveis).
function Footer({ versions }: FooterProps) {
  if (!versions) {
    return null;
  }
  return (
    <footer className="app__footer">
      <ul className="app__versions">
        <li>Electron {versions.electron}</li>
        <li>Chromium {versions.chrome}</li>
        <li>Node {versions.node}</li>
      </ul>
    </footer>
  );
}

export default Footer;
