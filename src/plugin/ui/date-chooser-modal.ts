import "./date-chooser-modal.css";
import type { Reminders } from "model/reminder";
import type { DateTime, Later } from "model/time";
import { App, Modal, Platform } from "obsidian";
import DateTimeChooser from "ui/DateTimeChooser.svelte";

class DateTimeChooserModal extends Modal {
  private selected?: DateTime;
  // Destroyed in `onClose()`, so a closed chooser doesn't stay mounted.
  private component?: DateTimeChooser;

  constructor(
    app: App,
    private reminders: Reminders,
    private laters: Array<Later>,
    private onSelect: (value: DateTime) => void,
    private onCancel: () => void,
    private timeStep: number,
    private weekStart: number,
    private initialTime?: DateTime,
  ) {
    super(app);
  }

  override onOpen() {
    let targetElement: HTMLElement;
    if (Platform.isDesktop) {
      this.modalEl.addClass("reminder-date-chooser-modal");
      targetElement = this.contentEl;
    } else {
      targetElement = this.containerEl;
    }

    this.component = new DateTimeChooser({
      target: targetElement,
      props: {
        onSelect: (time: DateTime) => {
          this.select(time);
        },
        reminders: this.reminders,
        laters: this.laters,
        timeStep: this.timeStep,
        weekStart: this.weekStart,
        initialTime: this.initialTime,
      },
    });
  }

  private select(time: DateTime) {
    this.selected = time;
    this.close();
  }

  override onClose() {
    this.component?.$destroy();
    this.component = undefined;
    if (this.selected != null) {
      this.onSelect(this.selected);
    } else {
      this.onCancel();
    }
  }
}

export function showDateTimeChooserModal(
  app: App,
  reminders: Reminders,
  laters: Array<Later>,
  timeStep: number = 15,
  weekStart: number = 0,
  initialTime?: DateTime,
): Promise<DateTime> {
  return new Promise((resolve, reject) => {
    const modal = new DateTimeChooserModal(
      app,
      reminders,
      laters,
      resolve,
      reject,
      timeStep,
      weekStart,
      initialTime,
    );
    modal.open();
  });
}
