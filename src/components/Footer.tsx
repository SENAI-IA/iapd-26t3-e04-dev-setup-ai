// Footer: versões de runtime. Renderiza só quando há versões disponíveis.
import type { RuntimeVersions } from '../../shared/types';

interface FooterProps {
  versions?: RuntimeVersions;
}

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
