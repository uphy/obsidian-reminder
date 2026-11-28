import { defineConfig } from "vitepress";
import pkg from "../../package.json" with { type: "json" };

export default defineConfig({
  title: "Obsidian Reminder Plugin",
  description: pkg.description,

  base: "/obsidian-reminder/",
  // Keep the `.html` URLs the VuePress site published (e.g. /guide/set-reminders.html).
  cleanUrls: false,

  head: [
    ["meta", { name: "theme-color", content: "#3eaf7c" }],
    ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
    ["meta", { name: "apple-mobile-web-app-status-bar-style", content: "black" }],
    ["meta", { name: "google-site-verification", content: "x-FMnla97z654niFxL3xjrvLhoCJU0eaFJyIKk5Z-ZM" }],
  ],

  sitemap: {
    hostname: "https://uphy.github.io/obsidian-reminder/",
    transformItems: (items) => items.map((item) => ({ ...item, changefreq: "weekly" })),
  },

  themeConfig: {
    nav: [
      { text: "Guide", link: "/guide/" },
      { text: "Setting", link: "/setting/" },
      { text: "Privacy Policy", link: "/privacy-policy.html" },
    ],
    socialLinks: [{ icon: "github", link: "https://github.com/uphy/obsidian-reminder" }],
    outline: [2, 3],
    // VuePress's default theme had a header search box; keep one.
    search: { provider: "local" },
    sidebar: {
      "/guide/": [
        {
          text: "Quick Start",
          items: [{ text: "Quick Start", link: "/guide/" }],
        },
        {
          text: "Guide",
          items: [
            { text: "Set Reminders", link: "/guide/set-reminders" },
            { text: "List Reminders", link: "/guide/list-reminders" },
            { text: "Notification", link: "/guide/notification" },
            { text: "Note Reminders", link: "/guide/note-reminders" },
          ],
        },
        {
          text: "Interoperability",
          items: [
            { text: "Tasks Plugin", link: "/guide/interop-tasks" },
            { text: "Dataview Format", link: "/guide/interop-dataview" },
            { text: "Kanban Plugin", link: "/guide/interop-kanban" },
            { text: "TaskNotes Plugin", link: "/guide/interop-tasknotes" },
            { text: "Natural Language Dates Plugin", link: "/guide/interop-nldates" },
          ],
        },
      ],
    },
    footer: {
      message: "Made by uphy with ❤️",
    },
  },
});
