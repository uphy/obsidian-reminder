import type { EditorView } from "@codemirror/view";
import type ReminderPlugin from "main";
import type { App as ObsidianApp, Plugin } from "obsidian";

declare global {
  interface Window {
    app: ObsidianApp;
  }
}
declare module "obsidian" {
  interface App {
    plugins: {
      plugins: {
        "obsidian-reminder-plugin": ReminderPlugin;
        /**
         * Read for its date/time format settings so reminders written in
         * Kanban's format round-trip; see `model/format/reminder-kanban-plugin`.
         * Optional because the plugin may not be installed, and the settings
         * are `unknown` because their shape belongs to that plugin.
         */
        "obsidian-kanban"?: { settings?: Record<string, unknown> };
        "obsidian-tasks-plugin"?: Plugin;
        /**
         * Read for how its task notes are identified and which property
         * names it uses, and asked to write its reminders; see
         * `plugin/tasknotes-api`, which checks the shape itself.
         */
        tasknotes?: unknown;
      };
    };
    /**
     * Obsidian's core plugins. Not part of the public API, so the search
     * plugin and its `openGlobalSearch()` are treated as possibly absent;
     * see `ui/Markdown.svelte`, which opens a clicked tag's search with it.
     */
    internalPlugins: {
      getPluginById(
        id: "global-search",
      ):
        | { instance?: { openGlobalSearch?(query: string): void } }
        | null
        | undefined;
    };
  }

  interface Editor {
    /**
     * The CodeMirror 6 view backing this editor. Not part of Obsidian's
     * public API and absent on mobile, so every use has to handle undefined.
     */
    cm?: EditorView;
  }
}
