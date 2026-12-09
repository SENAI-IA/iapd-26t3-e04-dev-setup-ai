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
    <footer className="border-t pt-4">
      <ul className="m-0 flex list-none justify-center gap-6 p-0 font-mono text-xs text-muted-foreground">
        <li>Electron {versions.electron}</li>
        <li>Chromium {versions.chrome}</li>
        <li>Node {versions.node}</li>
      </ul>
    </footer>
  );
}

export default Footer;
