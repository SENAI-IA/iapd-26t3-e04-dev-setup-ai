// Header: marca (logo + título + subtítulo). Apresentação pura.
function Header() {
  return (
    <header className="app__header">
      <div className="app__brand">
        <span className="app__logo" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Vapor subindo da xícara (referência ao café do Java) */}
            <path
              d="M20 7c-2 2.2-2 4.3 0 6.5M26 5c-2 2.6-2 5 0 7.6"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.85"
            />
            {/* Corpo da xícara */}
            <path d="M11 19h22v9a10 10 0 0 1-10 10h-2a10 10 0 0 1-10-10v-9Z" fill="#fff" />
            {/* Alça */}
            <path
              d="M33 21h3a5 5 0 0 1 0 10h-3"
              stroke="#fff"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
            {/* Pires */}
            <rect x="9" y="41" width="26" height="2.6" rx="1.3" fill="#fff" />
          </svg>
        </span>
        <div>
          <h1 className="app__title">DevSetup AI</h1>
          <p className="app__subtitle">
            Prepara o ambiente de desenvolvimento de projetos Java automaticamente.
          </p>
        </div>
      </div>
    </header>
  );
}

export default Header;
