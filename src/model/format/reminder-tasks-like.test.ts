import { removeGlobalFilter, removeTags } from "./reminder-tasks-like";

describe("removeGlobalFilter()", (): void => {
  test("removes a non-tag filter standing as a word (#305)", (): void => {
    expect(removeGlobalFilter("TODO Buy milk", "TODO")).toBe("Buy milk");
    expect(removeGlobalFilter("Buy milk TODO", "TODO")).toBe("Buy milk");
    expect(removeGlobalFilter("Buy TODO milk", "TODO")).toBe("Buy milk");
  });

  test("removes every occurrence, including back to back", (): void => {
    expect(removeGlobalFilter("TODO TODO Buy milk TODO", "TODO")).toBe(
      "Buy milk",
    );
  });

  test("leaves the filter alone inside a longer word", (): void => {
    expect(removeGlobalFilter("TODOs and XTODO", "TODO")).toBe(
      "TODOs and XTODO",
    );
    expect(removeGlobalFilter("Task #task/sub", "#task")).toBe(
      "Task #task/sub",
    );
  });

  test("matches case-sensitively, as the Tasks plugin does", (): void => {
    expect(removeGlobalFilter("todo Buy milk", "TODO")).toBe("todo Buy milk");
  });

  test("treats regex characters in the filter literally", (): void => {
    expect(removeGlobalFilter("[t] Buy milk", "[t]")).toBe("Buy milk");
    expect(removeGlobalFilter("t Buy milk", "[t]")).toBe("t Buy milk");
    expect(removeGlobalFilter("Buy milk a.b", "a.b")).toBe("Buy milk");
    expect(removeGlobalFilter("Buy milk axb", "a.b")).toBe("Buy milk axb");
  });

  test("an empty filter removes nothing and keeps the spacing", (): void => {
    expect(removeGlobalFilter("Buy  milk", "")).toBe("Buy  milk");
    expect(removeGlobalFilter("Buy  milk", "  ")).toBe("Buy  milk");
  });

  test("a tag-shaped filter is removed like a tag", (): void => {
    expect(removeTags(removeGlobalFilter("#task Buy milk", "#task"))).toBe(
      "Buy milk",
    );
  });
});
