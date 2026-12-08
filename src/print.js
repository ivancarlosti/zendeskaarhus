// Print the article without the page furniture around it.

import { PRINT_LABELS } from "./print-labels";

/**
 * Returns the print button label for a Help Center locale.
 *
 * Zendesk's `t` helper only exposes built-in Help Center keys to templates, so
 * the custom `print_article_label` translations are applied here instead.
 *
 * @param {string | undefined} locale
 * @returns {string}
 */
export function getPrintLabel(locale) {
  if (!locale) return PRINT_LABELS["en-us"];

  const normalized = String(locale).toLowerCase().replace(/_/g, "-");
  const language = normalized.split("-")[0];

  return PRINT_LABELS[normalized] || PRINT_LABELS[language] || PRINT_LABELS["en-us"];
}

export function initPrintButtons() {
  document.querySelectorAll(".article-print").forEach((button) => {
    button.textContent = getPrintLabel(button.dataset.locale);
    button.addEventListener("click", () => {
      window.print();
    });
  });
}

window.addEventListener("DOMContentLoaded", initPrintButtons);
