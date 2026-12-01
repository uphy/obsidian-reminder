import { type ChildComponentHost, RenderScope } from "./render-scope";

class FakeHost implements ChildComponentHost<string> {
  children: string[] = [];
  addChild(child: string): string {
    this.children.push(child);
    return child;
  }
  removeChild(child: string): string {
    this.children = this.children.filter((c) => c !== child);
    return child;
  }
}

function scopeWithCounter(host: FakeHost): RenderScope<string> {
  let n = 0;
  return new RenderScope(host, () => `component-${++n}`);
}

describe("RenderScope", (): void => {
  test("next() adds a new component to the host", (): void => {
    const host = new FakeHost();
    const scope = scopeWithCounter(host);
    expect(scope.next()).toBe("component-1");
    expect(host.children).toEqual(["component-1"]);
  });

  test("next() releases the previous rendering's component", (): void => {
    const host = new FakeHost();
    const scope = scopeWithCounter(host);
    scope.next();
    scope.next();
    expect(scope.next()).toBe("component-3");
    expect(host.children).toEqual(["component-3"]);
  });

  test("dispose() releases the current component", (): void => {
    const host = new FakeHost();
    const scope = scopeWithCounter(host);
    scope.next();
    scope.dispose();
    expect(host.children).toEqual([]);
  });

  test("dispose() without a rendering, or twice, does nothing", (): void => {
    const host = new FakeHost();
    const scope = scopeWithCounter(host);
    scope.dispose();
    scope.next();
    scope.dispose();
    scope.dispose();
    expect(host.children).toEqual([]);
  });
});
