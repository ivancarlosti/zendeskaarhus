// Print the article without the page furniture around it.

export function initPrintButtons() {
  document.querySelectorAll(".article-print").forEach((button) => {
    button.addEventListener("click", () => {
      window.print();
    });
  });
}

window.addEventListener("DOMContentLoaded", initPrintButtons);
