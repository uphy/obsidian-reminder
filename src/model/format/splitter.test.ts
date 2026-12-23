import { Symbol, Tokens, splitBySymbol } from "./splitter";

describe("Symbol", (): void => {
  test("ofChar()", (): void => {
    const s = Symbol.ofChar("🔁");
    expect(s.isSymbol("🔁")).toBe(true);
    expect(s.isSymbol("a")).toBe(false);
  });
  test("ofChars()", (): void => {
    const s = Symbol.ofChars([..."📅📆🗓"]);
    expect(s.isSymbol("📅")).toBe(true);
    expect(s.isSymbol("📆")).toBe(true);
    expect(s.isSymbol("🗓")).toBe(true);
    expect(s.isSymbol("a")).toBe(false);
  });
});

const symbolOf = (symbols: string) => {
  return [Symbol.ofChars([...symbols])];
};

describe("splitBySymbol()", (): void => {
  test("basic", (): void => {
    expect(
      splitBySymbol(
        "this is a title #tag1 #tag2 🔁every hour📅2021-09-08 ✅2021-08-31",
        symbolOf("#📅📆🗓✅🔁"),
      ),
    ).toStrictEqual([
      { symbol: "", text: "this is a title " },
      { symbol: "#", text: "tag1 " },
      { symbol: "#", text: "tag2 " },
      { symbol: "🔁", text: "every hour" },
      { symbol: "📅", text: "2021-09-08 " },
      { symbol: "✅", text: "2021-08-31" },
    ]);
  });
  test("no symbols", (): void => {
    expect(
      splitBySymbol("this is a title", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([{ symbol: "", text: "this is a title" }]);
  });

  test("tag after a symbol token becomes its own token (#141)", (): void => {
    expect(
      splitBySymbol("Task 📅 2021-09-08 #mytag", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task " },
      { symbol: "📅", text: " 2021-09-08 " },
      { symbol: "", text: "#mytag" },
    ]);
  });

  test("tag between two symbol tokens becomes its own token", (): void => {
    expect(
      splitBySymbol(
        "Task 📅 2021-09-08 #mytag ✅ 2021-08-31",
        symbolOf("📅📆🗓✅🔁"),
      ),
    ).toStrictEqual([
      { symbol: "", text: "Task " },
      { symbol: "📅", text: " 2021-09-08 " },
      { symbol: "", text: "#mytag " },
      { symbol: "✅", text: " 2021-08-31" },
    ]);
  });

  test("# inside a word does not split", (): void => {
    expect(
      splitBySymbol("Task 📅 2021-09-08 a#b", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task " },
      { symbol: "📅", text: " 2021-09-08 a#b" },
    ]);
  });

  test("tag in the title (before any symbol) is unaffected", (): void => {
    expect(
      splitBySymbol("Task #mytag 📅 2021-09-08", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task #mytag " },
      { symbol: "📅", text: " 2021-09-08" },
    ]);
  });

  test("a symbol inside an inline code span is text, not a symbol", (): void => {
    expect(
      splitBySymbol(
        "Task `📅 2021-09-08` prose ✅ 2021-08-31",
        symbolOf("📅📆🗓✅🔁"),
      ),
    ).toStrictEqual([
      { symbol: "", text: "Task `📅 2021-09-08` prose " },
      { symbol: "✅", text: " 2021-08-31" },
    ]);
  });

  test("a tag inside an inline code span is text, not a tag", (): void => {
    expect(
      splitBySymbol("Task 📅 2021-09-08 `#mytag` done", symbolOf("#📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task " },
      { symbol: "📅", text: " 2021-09-08 `#mytag` done" },
    ]);
  });

  test("a tag inside a code span still closes the symbol token (the mask does not reach the tag branch)", (): void => {
    // The tag split exists to keep the tag out of the symbol token so a date
    // edit cannot delete it; that protection must hold whether or not the tag
    // sits inside a code span, because the edit rewrites the whole token text.
    expect(
      splitBySymbol(
        "Task 📅 2021-09-08 ` #mytag ` done",
        symbolOf("📅📆🗓✅🔁"),
      ),
    ).toStrictEqual([
      { symbol: "", text: "Task " },
      { symbol: "📅", text: " 2021-09-08 ` " },
      { symbol: "", text: "#mytag ` done" },
    ]);
  });

  test("an unpaired backtick opens nothing, so the symbol after it is real", (): void => {
    expect(
      splitBySymbol("Task ` unclosed 📅 2021-09-08", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task ` unclosed " },
      { symbol: "📅", text: " 2021-09-08" },
    ]);
  });

  test("a run of N backticks is only closed by a run of exactly N", (): void => {
    expect(
      splitBySymbol("Task ``a ` b 📅 c`` ✅ 2021-08-31", symbolOf("📅📆🗓✅🔁")),
    ).toStrictEqual([
      { symbol: "", text: "Task ``a ` b 📅 c`` " },
      { symbol: "✅", text: " 2021-08-31" },
    ]);
  });

  test("round-trip: join() reproduces the original line", (): void => {
    const symbols = symbolOf("📅📆🗓✅🔁");
    const lines = [
      "this is a title #tag1 #tag2 🔁every hour📅2021-09-08 ✅2021-08-31",
      "this is a title",
      "Task 📅 2021-09-08 #mytag",
      "Task 📅 2021-09-08 #mytag ✅ 2021-08-31",
      "Task 📅 2021-09-08 a#b",
      "Task #mytag 📅 2021-09-08",
      "#mytag",
      "📅#mytag",
      "Task `📅 2021-09-08` prose ✅ 2021-08-31",
      "Task ` unclosed 📅 2021-09-08",
      "Task ``a ` b 📅 c`` ✅ 2021-08-31",
    ];
    for (const line of lines) {
      expect(new Tokens(splitBySymbol(line, symbols)).join()).toBe(line);
    }
  });
});

describe("Tokens", (): void => {
  test("setTokenText()", (): void => {
    const tokens = new Tokens([
      { symbol: "A", text: "text1" },
      { symbol: "B", text: " text2" },
      { symbol: "C", text: "text3 " },
      { symbol: "D", text: " text4 " },
      { symbol: "E", text: "  text5  " },
      { symbol: "", text: " text6 " },
    ]);
    expect(tokens.setTokenText("A", "text1'", true, true)).toEqual({
      symbol: "A",
      text: "text1'",
    });
    expect(tokens.setTokenText("B", "text2'", true, true)).toEqual({
      symbol: "B",
      text: " text2'",
    });
    expect(tokens.setTokenText("B", "text2'", false, true)).toEqual({
      symbol: "B",
      text: "text2'",
    });
    expect(tokens.setTokenText("C", "text3'", true, true)).toEqual({
      symbol: "C",
      text: "text3' ",
    });
    expect(tokens.setTokenText("C", "text3'", false, true)).toEqual({
      symbol: "C",
      text: "text3'",
    });
    expect(tokens.setTokenText("D", "text4'", true, true)).toEqual({
      symbol: "D",
      text: " text4' ",
    });
    expect(tokens.setTokenText("D", "text4'", false, true)).toEqual({
      symbol: "D",
      text: "text4'",
    });
    expect(tokens.setTokenText("E", "text5'", true, true)).toEqual({
      symbol: "E",
      text: "  text5'  ",
    });
    expect(tokens.setTokenText("E", "text5'", false, true)).toEqual({
      symbol: "E",
      text: "text5'",
    });
    expect(tokens.setTokenText("", "text6'", true, true)).toEqual({
      symbol: "",
      text: " text6' ",
    });
    expect(tokens.setTokenText("", "text6'", false, true)).toEqual({
      symbol: "",
      text: "text6'",
    });
  });
  test("setTokenText() keepSpace=true with text that has its own white space", (): void => {
    // The token's white space is kept, and the text's own is not added to
    // it: setting a title to the text it already has, `task ` with its
    // trailing space, used to give `task  `.
    const tokens = new Tokens([{ symbol: "", text: " task " }]);
    expect(tokens.setTokenText("", "task ", true, true)).toEqual({
      symbol: "",
      text: " task ",
    });
    expect(tokens.setTokenText("", "  task2", true, true)).toEqual({
      symbol: "",
      text: " task2 ",
    });
    // The text goes in literally: `$&` or `$1` in a title must not be read
    // as a replacement pattern.
    expect(tokens.setTokenText("", "Pay $& $1 now", true, true)).toEqual({
      symbol: "",
      text: " Pay $& $1 now ",
    });
  });
  test("setTokenText() create=true", (): void => {
    const tokens = new Tokens([{ symbol: "A", text: "text1 " }]);
    tokens.setTokenText("B", "text2", true, true);
    expect(tokens.join()).toBe("Atext1 Btext2");
  });
  test("getTokenText()", (): void => {
    const tokens = new Tokens([{ symbol: "A", text: "  hello world  " }]);

    expect(tokens.getTokenText("A", false)).toBe("  hello world  ");
    expect(tokens.getTokenText("B", false)).toBe(null);

    expect(tokens.getTokenText("A", true)).toBe("hello world");
    expect(tokens.getTokenText("B", true)).toBe(null);
  });
  test("setTokenText() create=true appending space", (): void => {
    const tokens = new Tokens([{ symbol: "A", text: "text1" }]);
    tokens.setTokenText("B", "text2", true, true);
    expect(tokens.join()).toBe("Atext1 Btext2");
  });
  test("setTokenText() create=true at a position", (): void => {
    const insert = (insertAt: number, last = "text2") => {
      const tokens = new Tokens([
        { symbol: "", text: "title" },
        { symbol: "A", text: "text1 " },
        { symbol: "B", text: last },
      ]);
      tokens.setTokenText("C", "new", true, true, false, insertAt);
      return tokens.join();
    };
    // Never before the title, and no space is added at the end of the line.
    expect(insert(0)).toBe("title Cnew Atext1 Btext2");
    expect(insert(12)).toBe("titleAtext1 Cnew Btext2");
    expect(insert(100)).toBe("titleAtext1 Btext2 Cnew");
    expect(insert(100, "text2 ")).toBe("titleAtext1 Btext2 Cnew");
  });
  test("remove()", (): void => {
    const tokens = new Tokens([
      { symbol: "A", text: "text1" },
      { symbol: "B", text: "text2" },
      { symbol: "C", text: "text3" },
    ]);
    tokens.removeToken(Symbol.ofChar("B"));
    expect(tokens.join()).toBe("Atext1Ctext3");
  });
  test("join", (): void => {
    expect(
      new Tokens([
        { symbol: "A", text: "text1" },
        { symbol: "B", text: " text2" },
        { symbol: "C", text: "text3 " },
        { symbol: "D", text: " text4 " },
        { symbol: "", text: " text5 " },
      ]).join(),
    ).toEqual("Atext1B text2Ctext3 D text4  text5 ");
  });
});
