// Preparação dos testes: o jsdom não implementa scrollIntoView, usado pelo LogPanel.
if (typeof window !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}
