import { readFileSync } from "fs";

/**
 * jest has no transform for `.svelte`, so the component can't be mounted here.
 * Its stylesheet can still be applied to a stand-in element, though.
 */
function pillStyle(): CSSStyleDeclaration {
  const source = readFileSync(
    "src/plugin/ui/editor-reminder-display/ReminderPill.svelte",
    "utf8",
  );
  const css = /<style>([\s\S]*)<\/style>/.exec(source)![1]!;
  const doc = new DOMParser().parseFromString(
    `<style>${css}</style><span class="reminder-pill"></span>`,
    "text/html",
  );
  document.head.replaceChildren(...Array.from(doc.head.children));
  document.body.replaceChildren(...Array.from(doc.body.children));
  return window.getComputedStyle(document.querySelector(".reminder-pill")!);
}

describe("ReminderPill style", (): void => {
  // jsdom doesn't paint, so this checks the precondition instead: CSS carries
  // the strikethrough of a finished task's line into plain, in-flow inline
  // boxes only — not into inline-flex, inline-block, floats and the like.
  test("lets the strikethrough of a finished task reach the date", (): void => {
    const style = pillStyle();

    // Proves the stylesheet was applied at all: "inline" is also the default.
    expect(style.cursor).toBe("pointer");
    expect(style.display).toBe("inline");
    expect(["", "none"]).toContain(style.float);
    expect(["", "static"]).toContain(style.position);
  });
});
