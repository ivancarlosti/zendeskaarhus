// Print button

import { fireEvent } from "@testing-library/dom";
import { beforeEach, describe, expect, jest, test } from "@jest/globals";

import { initPrintButtons } from "./print";

describe("initPrintButtons", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    window.print = jest.fn();
  });

  test("opens the print dialog from the article Print button", () => {
    document.body.innerHTML = `
      <article id="main-content">
        <div class="article-actions">
          <button type="button" class="button article-print">Print</button>
        </div>
      </article>
    `;
    initPrintButtons();

    fireEvent.click(document.querySelector(".article-print"));

    expect(window.print).toHaveBeenCalledTimes(1);
  });

  test("ignores elements outside the article", () => {
    document.body.innerHTML = '<button type="button" class="button">Print</button>';
    initPrintButtons();

    fireEvent.click(document.querySelector("button"));

    expect(window.print).not.toHaveBeenCalled();
  });
});
