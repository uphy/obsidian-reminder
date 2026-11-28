import { withBase } from "vitepress";
import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import "./custom.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // The pages reference images with VuePress's `$withBase()` helper,
    // which VitePress does not register as a template global.
    app.config.globalProperties.$withBase = withBase;
  },
} satisfies Theme;
