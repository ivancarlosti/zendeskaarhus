// Print button

import { fireEvent } from "@testing-library/dom";
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { getPrintLabel, initPrintButtons } from "./print";
import { PRINT_LABELS } from "./print-labels";

describe("getPrintLabel", () => {
  test("translates the current Help Center locale", () => {
    expect(getPrintLabel("pt-br")).toBe("Imprimir");
    expect(getPrintLabel("pt")).toBe("Imprimir");
    expect(getPrintLabel("fr-ca")).toBe("Imprimer");
    expect(getPrintLabel("de")).toBe("Drucken");
    expect(getPrintLabel("en-us")).toBe("Print");
  });

  test("falls back to the language, then to English", () => {
    expect(getPrintLabel("pt_BR")).toBe("Imprimir");
    expect(getPrintLabel("pt-pt")).toBe("Imprimir");
    expect(getPrintLabel("xx")).toBe("Print");
    expect(getPrintLabel(undefined)).toBe("Print");
  });

  test("stays in sync with every theme translation", () => {
    const directory = join(process.cwd(), "translations");
    const files = readdirSync(directory).filter((file) => file.endsWith(".json"));

    expect(files).toHaveLength(Object.keys(PRINT_LABELS).length);

    for (const file of files) {
      const locale = file.replace(/\.json$/, "");
      const translations = JSON.parse(readFileSync(join(directory, file), "utf8"));

      expect(PRINT_LABELS[locale]).toBe(translations.print_article_label);
    }
  });
});

describe("initPrintButtons", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    window.print = jest.fn();
  });

  test("labels the button and opens the print dialog", () => {
    document.body.innerHTML = `
      <article id="main-content">
        <div class="article-actions">
          <button type="button" class="button article-print" data-locale="pt-br">Print</button>
        </div>
      </article>
    `;
    initPrintButtons();

    const button = document.querySelector(".article-print");
    expect(button.textContent).toBe("Imprimir");

    fireEvent.click(button);

    expect(window.print).toHaveBeenCalledTimes(1);
  });

  test("ignores elements outside the article", () => {
    document.body.innerHTML = '<button type="button" class="button">Print</button>';
    initPrintButtons();

    fireEvent.click(document.querySelector("button"));

    expect(window.print).not.toHaveBeenCalled();
  });
});
