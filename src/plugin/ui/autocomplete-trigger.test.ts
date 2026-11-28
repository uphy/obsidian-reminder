import { ChangeSet, EditorState } from "@codemirror/state";
import type { TransactionSpec } from "@codemirror/state";
import { findTypedTriggers } from "./autocomplete-trigger";

function apply(
  initial: string,
  ...specs: TransactionSpec[]
): { positions: (trigger: string) => number[] } {
  let state = EditorState.create({ doc: initial });
  const startDoc = state.doc;
  const transactions = specs.map((spec) => {
    const tr = state.update(spec);
    state = tr.state;
    return tr;
  });
  // ViewUpdate.changes is the composition of every transaction's changes.
  const changes = transactions.reduce(
    (composed, tr) => composed.compose(tr.changes),
    ChangeSet.empty(startDoc.length),
  );
  return {
    positions: (trigger) =>
      findTypedTriggers(transactions, changes, state.doc, trigger),
  };
}

describe("findTypedTriggers", (): void => {
  const line = "- [ ] task";

  test("finds a trigger the user typed", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("finds a trigger completed by typing its last character", (): void => {
    const r = apply(line + " (", {
      changes: { from: line.length + 2, insert: "@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("finds a pasted trigger", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.paste",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("ignores the copy Obsidian makes into another editor of the same note", (): void => {
    // Obsidian mirrors each edit into the other editors showing the note
    // with the "set" user event.
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "set",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores a change with no user event", (): void => {
    const r = apply(line, { changes: { from: line.length, insert: " (@" } });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores typing that does not end with the trigger", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores a deletion, whose user event is not input", (): void => {
    const r = apply(line + " (@x", {
      changes: { from: line.length + 3, to: line.length + 4 },
      userEvent: "delete.backward",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores an input change that only deletes and leaves the trigger before the cursor", (): void => {
    const r = apply(line + " (@x", {
      changes: { from: line.length + 3, to: line.length + 4 },
      userEvent: "input",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("honors a trigger of another length", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " @@@" },
      userEvent: "input.type",
    });
    expect(r.positions("@@@")).toEqual([line.length + 4]);
    expect(r.positions("@")).toEqual([line.length + 4]);
  });

  test("an empty trigger never matches", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.type",
    });
    expect(r.positions("")).toEqual([]);
  });

  test("a trigger at the very start of the document", (): void => {
    const r = apply("", {
      changes: { from: 0, insert: "@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([]);
    expect(r.positions("@")).toEqual([1]);
  });
});
