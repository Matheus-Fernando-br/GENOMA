/** Leva a tela até o campo que falta preencher, foca nele e dá um destaque curto. */
export function irParaCampo(el: HTMLElement | null | undefined) {
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => el.focus({ preventScroll: true }), 350);
  el.classList.remove("campo-destaque");
  void el.offsetWidth; // reinicia a animação
  el.classList.add("campo-destaque");
  window.setTimeout(() => el.classList.remove("campo-destaque"), 2000);
}
