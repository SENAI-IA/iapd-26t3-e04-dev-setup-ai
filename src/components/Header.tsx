// Header: marca (logo + título + subtítulo). Apresentação pura.
import logo from '../assets/sdlogo.png';

function Header() {
  return (
    <header className="flex items-center gap-4">
      <img src={logo} alt="" className="size-10 shrink-0 object-contain" />
      <div>
        <h1 className="text-lg font-semibold tracking-tight">DevSetup AI</h1>
        <p className="text-sm text-muted-foreground">
          Prepara o ambiente de desenvolvimento de projetos Java automaticamente.
        </p>
      </div>
    </header>
  );
}

export default Header;
