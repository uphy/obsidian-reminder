/**
 * Traditional Chinese (Taiwan) translations, keyed by the English UI text.
 *
 * Placeholders (`{count}`, `{file}`, ...) must be kept verbatim: `t()` fills
 * them in after the lookup. English is the source language and needs no
 * dictionary, so a missing entry here falls back to the English text.
 *
 * Keys that were assembled from several source fragments are keyed by the
 * joined result, so editing a fragment in the source invalidates its entry
 * (it then falls back to English) rather than showing a wrong translation.
 */
export const zhTW: Record<string, string> = {
  // --- Settings tab: pages and groups -------------------------------------
  Display: "顯示",
  Editor: "編輯器",
  Notifications: "通知",
  "Reminder formats": "提醒格式",
  Advanced: "進階",
  ntfy: "ntfy",
  "Reminder plugin format": "Reminder 外掛格式",
  "Tasks plugin format": "Tasks 外掛格式",
  "Task statuses": "任務狀態",
  "Dataview format": "Dataview 格式",
  "Kanban plugin format": "Kanban 外掛格式",

  // --- Settings tab: language --------------------------------------------
  Language: "語言",
  "Automatic (follow Obsidian)": "自動（跟隨 Obsidian）",
  "Language of this plugin's own interface: settings, notices, reminder popups, the reminder list and command names. Automatic follows Obsidian's own UI language. Month and weekday names follow the selected language as well where the display formats use them.":
    "此外掛自身介面的語言：設定、提示、提醒彈出視窗、提醒清單和命令名稱。選擇「自動」時跟隨 Obsidian 的介面語言；顯示格式中出現的月份和星期名稱也會跟隨所選語言。",

  // --- Settings tab: notifications ---------------------------------------
  "Reminder time": "提醒時間",
  "Time when a reminder with no time part will show":
    "沒有時間部分的提醒會在幾點顯示",
  "Reminder time step (minutes)": "提醒時間間隔（分鐘）",
  "Step of time for reminder time (minutes)": "提醒時間的間隔（分鐘）",
  "Enable reminder notifications": "啟用提醒通知",
  "If disabled, reminder popups and system notifications are not shown. The reminder list view keeps working.":
    "停用後不會顯示提醒彈出視窗和系統通知，提醒清單仍可使用。",
  "Re-notify muted reminders on startup": "啟動時重新通知已忽略的提醒",
  'When enabled, reminders you previously muted are notified again the next time Obsidian starts. Useful if you rely on startup notifications to review overdue reminders. If many reminders are overdue, they are shown one after another — use the "Mute all current notifications" command to silence them again.':
    "啟用後，先前被你忽略的提醒會在下次啟動 Obsidian 時再次通知。如果你靠啟動通知檢查逾期提醒，這會很有用。如果逾期提醒很多，它們會逐一彈出——可用「忽略目前所有通知」命令讓它們再次靜默。",
  "Reminder popup style": "提醒彈出視窗樣式",
  "Toast: a card in the corner of the window that does not interrupt your work. Modal: a dialog in the center of the window that takes focus.":
    "Toast：顯示在視窗角落的卡片，不會打斷工作。Modal：位於視窗中央、會取得焦點的對話框。",
  "Toast (corner card)": "Toast（角落卡片）",
  "Modal (center dialog)": "Modal（中央對話框）",
  "Open note on reminder click": "點擊提醒時開啟筆記",
  "When clicking a reminder in the reminder list or a system notification, open the note directly instead of showing the reminder popup.":
    "點擊提醒清單中的提醒或系統通知時，直接開啟筆記，而不是顯示提醒彈出視窗。",
  "Always open notes in a new tab": "一律在新分頁開啟筆記",
  "When opening a reminder's note from the reminder list, the reminder popup, or a system notification, open it in a new tab instead of replacing the current one. A tab already showing the note is reused. Ctrl/Cmd-click opens a new tab even when this is off.":
    "從提醒清單、提醒彈出視窗或系統通知開啟筆記時，在新分頁開啟，而不是取代目前分頁。如果已有分頁顯示該筆記，則切換到該分頁。即使關閉此選項，按住 Ctrl/Cmd 點擊也會在新分頁開啟。",
  "Use system notification": "使用系統通知",
  "Use system notification for reminder notifications": "使用系統通知發送提醒",
  "Show popup together with system notification": "同時顯示彈出視窗和系統通知",
  "When using system notification, also show the built-in reminder popup at the same time. The popup handles the reminder actions; the system notification acts as an alert only.":
    "使用系統通知時，同時顯示內建的提醒彈出視窗。提醒操作由彈出視窗處理，系統通知只作提示。",
  "Keep system notification on screen": "讓系統通知保持顯示",
  "Keep the system notification on screen until you interact with it, instead of it disappearing after a few seconds. Only effective on Windows and Linux; ignored on macOS. Enable this if you use the same vault on multiple devices (e.g. via Obsidian Sync): it allows the plugin to dismiss the notification when you complete or snooze the reminder on another device.":
    "讓系統通知一直顯示，直到你與它互動，而不是幾秒後消失。僅在 Windows 和 Linux 有效，macOS 會忽略此設定。如果你在多台裝置上使用同一個儲存庫（例如透過 Obsidian Sync），建議啟用：這樣在另一台裝置完成或延後提醒時，此外掛可以關閉這則通知。",
  "Focus Done button on popup": "彈出視窗聚焦「完成」按鈕",
  "Automatically focus the Done button when a reminder popup opens, so pressing Enter completes the task. Off by default to prevent accidentally completing a reminder you haven't read.":
    "提醒彈出視窗出現時自動聚焦「完成」按鈕，按 Enter 即可完成任務。預設關閉，以免誤將尚未閱讀的提醒標記為完成。",
  "Play a sound": "播放提示音",
  "Play a short chime when a reminder popup appears. Not played when a system notification is shown, because the OS already plays its own sound.":
    "提醒彈出視窗出現時播放簡短提示音。顯示系統通知時不播放，因為作業系統會播放自己的通知音。",
  "Show overdue count in status bar": "在狀態列顯示逾期數量",
  "Show the number of overdue reminders in the status bar. Click it to open the reminder list.":
    "在狀態列顯示已逾期提醒的數量，點擊可開啟提醒清單。",
  "Remind me later": "稍後提醒",
  "Line-separated list of remind me later items":
    "「稍後提醒」選項清單，每行一項",

  // --- Settings tab: editor ----------------------------------------------
  "Calendar popup trigger": "行事曆彈出視窗觸發文字",
  "Trigger text to show calendar popup": "觸發行事曆彈出視窗的文字",
  "Popup is enabled": "彈出視窗已啟用",
  "Popup is disabled": "彈出視窗已停用",
  "Convert non-task lines when inserting a reminder": "插入提醒時轉換非任務行",
  'When inserting a reminder from the calendar popup on a line that is not a task, convert the line into a task list item ("- [ ] ") automatically. When disabled, a notice is shown instead.':
    "在非任務行透過行事曆彈出視窗插入提醒時，自動將該行轉換為任務清單項目（「- [ ] 」）。關閉時改為顯示提示。",
  "Primary reminder format": "首選提醒格式",
  "Reminder format for generated reminder by calendar popup":
    "行事曆彈出視窗產生提醒時使用的格式",
  "Show reminder pills in editor": "在編輯器顯示提醒膠囊",
  "Render each reminder's time as a clickable pill (⏰) in Live Preview. Clicking a pill opens the date/time chooser to change it. Disable to show the raw reminder text instead.":
    "在即時預覽中將每則提醒的時間顯示為可點擊的膠囊（⏰）。點擊膠囊可開啟日期/時間選擇器進行修改。關閉後改為顯示原始提醒文字。",
  "Enable {format}": "啟用 {format}",
  "Recognize reminders written in this format.": "辨識以此格式書寫的提醒。",
  "Example: {example}": "範例：{example}",
  "Distinguish between reminder date and due date": "區分提醒日期和到期日",
  "Use custom emoji ⏰ instead of 📅 and distinguish between reminder date/time and Tasks Plugin's due date.":
    "使用自訂表情符號 ⏰ 代替 📅，以區分提醒日期/時間與 Tasks 外掛的到期日。",
  "Fall back to due, scheduled, or start date":
    "改用到期日、排程日期或開始日期",
  "When the reminder date (⏰) is missing, use the due date (📅), then the scheduled date (⏳), then the start date (🛫), in that order.":
    "缺少提醒日期（⏰）時，依序使用到期日（📅）、排程日期（⏳）和開始日期（🛫）。",
  "Remove tags from reminder title": "從提醒標題移除標籤",
  "If checked, tags(#xxx) and the Tasks plugin's global filter are removed from the reminder list view and notification.":
    "勾選後，標籤（#xxx）和 Tasks 外掛的全域篩選器會從提醒清單和通知中移除。",
  "One status per line: [symbol] -> [next symbol] TYPE, where TYPE is TODO, IN_PROGRESS, DONE, CANCELLED, ON_HOLD or NON_TASK. Decides which lines count as done (DONE/CANCELLED/NON_TASK never remind) and which symbol the Done button writes (the next symbol, when it lands on a done status). Applies to every reminder format and to the 'Toggle checklist status' command. Lines here extend the defaults (the Tasks plugin's status settings when that plugin is enabled, the built-in [ ]/[x]/[-] set otherwise) and win over them on a duplicate symbol. Leave empty to follow the defaults alone.":
    "每行一個狀態：[符號] -> [下一個符號] 類型，其中類型可為 TODO、IN_PROGRESS、DONE、CANCELLED、ON_HOLD 或 NON_TASK。它決定哪些行算已完成（DONE/CANCELLED/NON_TASK 不再提醒），以及「完成」按鈕會寫入哪個符號（下一個符號，當它指向已完成狀態時）。適用於所有提醒格式和「切換清單狀態」命令。這裡的內容會加在預設值之上（啟用 Tasks 外掛時使用它的狀態設定，否則使用內建的 [ ]/[x]/[-]），符號重複時優先於預設值。留空則完全沿用預設值。",
  "Unknown status types (treated as TODO): {types}":
    "未知的狀態類型（以 TODO 處理）：{types}",
  "Reminder field name": "提醒欄位名稱",
  "The inline field (e.g. [reminder:: 2021-09-08]) read as the reminder date. On a line that also has a due field, this field takes precedence.":
    "作為提醒日期讀取的內嵌欄位（例如 [reminder:: 2021-09-08]）。如果同一行還有到期欄位，則優先使用此欄位。",

  // --- Settings tab: display ---------------------------------------------
  "Year & month format": "年和月格式",
  "Month & day format": "月和日格式",
  "Short date with weekday format": "含星期的短日期格式",
  "Time format": "時間格式",
  "Week start": "一週的起始日",
  "Select the first day of the week": "選擇一週的第一天",
  "Moment style year and month format:\nhttps://momentjs.com/docs/#/displaying/format/":
    "Moment 風格的年月格式：\nhttps://momentjs.com/docs/#/displaying/format/",
  "Moment style month and day format:\nhttps://momentjs.com/docs/#/displaying/format/":
    "Moment 風格的月日格式：\nhttps://momentjs.com/docs/#/displaying/format/",
  "Moment style short date with weekday format:\nhttps://momentjs.com/docs/#/displaying/format/":
    "Moment 風格的短日期（含星期）格式：\nhttps://momentjs.com/docs/#/displaying/format/",
  "Moment style time format:\nhttps://momentjs.com/docs/#/displaying/format/":
    "Moment 風格的時間格式：\nhttps://momentjs.com/docs/#/displaying/format/",
  "moment style date format: https://momentjs.com/docs/#/displaying/format/":
    "moment 風格的日期格式：https://momentjs.com/docs/#/displaying/format/",
  "moment() style date time format: https://momentjs.com/docs/#/displaying/format/":
    "moment() 風格的日期時間格式：https://momentjs.com/docs/#/displaying/format/",

  // --- Settings tab: date format presets ---------------------------------
  "US Style (12h)": "美式（12 小時制）",
  "US Style (24h)": "美式（24 小時制）",
  "EU Style (24h)": "歐式（24 小時制）",
  "EU Style (12h)": "歐式（12 小時制）",
  "JP Style (24h)": "日式（24 小時制）",
  "JP Style (12h)": "日式（12 小時制）",
  "Year/Month: {value}": "年/月：{value}",
  "Month/Day: {value}": "月/日：{value}",
  "Short: {value}": "短日期：{value}",
  "Time: {value}": "時間：{value}",

  // --- Settings tab: ntfy -------------------------------------------------
  "Enable ntfy scheduled notifications (experimental)":
    "啟用 ntfy 排程通知（實驗性）",
  "Publish upcoming reminders to the ntfy server below as scheduled push notifications, so you're notified even when Obsidian isn't running (useful on mobile, where plugins can't run in the background). This sends reminder titles to that server, so only enable this if you trust it. Requires an ntfy server running v2.16.0 or later (needed for sequence-ID based scheduled message replacement/deletion). Only reminders due within the next 24 hours are registered — ntfy itself allows scheduling at most 3 days ahead, and this plugin periodically re-registers reminders to roll that 24-hour window forward.":
    "將即將到來的提醒作為排程推播訊息發布到下方的 ntfy 伺服器，這樣即使 Obsidian 未執行也能收到通知（對無法在背景執行外掛的行動裝置尤其有用）。此功能會將提醒標題傳送到該伺服器，因此只有在你信任它時才應啟用。需要 ntfy 伺服器為 v2.16.0 或更高版本（用於以序列 ID 取代/刪除排程訊息）。只會註冊未來 24 小時內到期的提醒——ntfy 本身最多允許提前 3 天排程，此外掛會定期重新註冊提醒，將這 24 小時窗口向前推進。",
  "ntfy server URL": "ntfy 伺服器網址",
  "The ntfy server to publish scheduled notifications to.":
    "用於發布排程通知的 ntfy 伺服器。",
  "ntfy topic": "ntfy 主題",
  "Topic to publish reminders to. Anyone who knows this topic name can subscribe to it and read your reminder titles, so use a long, hard-to-guess name rather than something predictable. May only contain letters, digits, dashes and underscores (1-64 characters).":
    "發布提醒的目標主題。任何知道該主題名稱的人都能訂閱並讀到你的提醒標題，因此請使用較長且難以猜測的名稱，而不是可預測的名稱。只能包含字母、數字、連字號和底線（1-64 個字元）。",
  "A topic may only contain letters, digits, dashes and underscores (1-64 characters).":
    "主題只能包含字母、數字、連字號和底線（1-64 個字元）。",
  "ntfy access token": "ntfy 存取權杖",
  "Only needed for a server that requires authentication (a self-hosted instance with access control, for example); leave it empty otherwise. Create one with `ntfy token add <user>` or from the ntfy web app under Account → Access tokens. The token needs read-write access to the topic above, because this plugin reads, publishes and deletes scheduled messages. It is stored in plain text in this plugin's data.json, which is synced along with your vault if you sync your Obsidian configuration folder.":
    "僅當伺服器需要驗證時（例如帶存取控制的自架執行個體）才需要填寫，否則請留空。可用 `ntfy token add <user>` 或在 ntfy 網頁版的「Account → Access tokens」建立。該權杖需要對上方主題有讀寫權限，因為此外掛會讀取、發布並刪除排程訊息。它以純文字儲存在此外掛的 data.json 中；如果你同步 Obsidian 設定資料夾，它也會一併同步。",
  Test: "測試",
  "Testing…": "測試中…",
  "Set the ntfy server URL first.": "請先填好 ntfy 伺服器網址。",
  "Set the ntfy topic first.": "請先填好 ntfy 主題。",
  "The ntfy topic is not a valid topic name: use only letters, digits, dashes and underscores (1-64 characters).":
    "ntfy 主題不是有效的主題名稱：只能使用字母、數字、連字號和底線（1-64 個字元）。",
  "Reading the topic": "讀取主題",
  "Publishing a test message": "發布測試訊息",
  "Deleting the test message": "刪除測試訊息",
  "{step} was refused ({detail}). Check the access token, and that it has read-write access to this topic.":
    "{step}被拒絕（{detail}）。請檢查存取權杖，並確認它對此主題有讀寫權限。",
  "{step} failed ({detail}). Check the server URL.":
    "{step}失敗（{detail}）。請檢查伺服器網址。",
  "{step} failed ({detail}).": "{step}失敗（{detail}）。",
  "{step} It stays scheduled until the next sync removes it.":
    "{step}這則訊息會保持排程狀態，直到下次同步將它移除。",
  "Connected. Reading, publishing and deleting all succeeded.":
    "連線成功：讀取、發布和刪除都正常。",
  "Could not reach {serverUrl}: {error}": "無法連線到 {serverUrl}：{error}",

  // --- Settings tab: advanced --------------------------------------------
  "Excluded files/folders": "排除的檔案/資料夾",
  "Reminders in these files/folders are ignored. One vault-relative path per line (e.g. Templates or Archive/2020).":
    "這些檔案/資料夾中的提醒會被忽略。每行一個相對於儲存庫的路徑（例如 Templates 或 Archive/2020）。",
  "Edit detection time": "編輯判定時間",
  "The minimum amount of time (in seconds) after a key is typed that it will be identified as notifiable. Only applies to the Modal popup style; Toast reminders are shown immediately even while typing.":
    "輸入按鍵後至少經過多少秒，才會判定為可通知。僅適用於 Modal 彈出視窗樣式；Toast 提醒即使正在輸入也會立即顯示。",
  "Reminder check interval": "提醒檢查間隔",
  "Interval(in seconds) to periodically check whether or not you should be notified of reminders.  You will need to restart Obsidian for this setting to take effect.":
    "定期檢查是否有提醒需要通知的時間間隔（秒）。修改後需要重新啟動 Obsidian 才會生效。",
  "Please enter a valid number.": "請輸入有效的數字。",

  // --- Commands -----------------------------------------------------------
  "Rescan all files": "重新掃描所有檔案",
  "Open list view": "開啟清單檢視",
  "Convert time format": "轉換時間格式",
  "Show calendar popup": "顯示行事曆彈出視窗",
  "Toggle checklist status": "切換清單狀態",
  "Set date display format": "設定日期顯示格式",
  "Pause notifications": "暫停通知",
  "Resume notifications": "恢復通知",
  "Mute all current notifications": "忽略目前所有通知",
  "Convert reminder time format": "轉換提醒時間格式",
  "This command rewrite reminder dates in all markdown files.  You should make a backup of your vault before you execute this.  May I continue to convert?":
    "此命令會重寫所有 Markdown 檔案中的提醒日期。執行前請先備份你的儲存庫。要繼續轉換嗎？",
  OK: "確定",
  Cancel: "取消",

  // --- Notices ------------------------------------------------------------
  "Reminder notifications paused until {time}": "提醒通知已暫停，直到 {time}",
  "Reminder notifications resumed": "提醒通知已恢復",
  "Muted {count} reminder": "已忽略 {count} 則提醒",
  "Muted {count} reminders": "已忽略 {count} 則提醒",
  'Cannot insert a reminder here.  Reminders can only be added to task lines such as "- [ ] task".':
    "無法在此插入提醒。提醒只能加入形如「- [ ] 任務」的任務行。",

  // --- Reminder list, popup and status bar -------------------------------
  Reminders: "提醒",
  Overdue: "已逾期",
  Today: "今天",
  Tomorrow: "明天",
  "Over 1 week": "一週以後",
  "No reminders": "沒有提醒",
  Done: "完成",
  Mute: "忽略",
  Snooze: "稍後提醒",
  Close: "關閉",
  "Pause all notifications…": "暫停所有通知…",
  "Mute all reminders…": "忽略所有提醒…",
  "Pause all notifications for a chosen duration. Reminders are not muted: anything still overdue notifies you again after the pause ends.":
    "依所選時長暫停所有通知。提醒不會被忽略：暫停結束後，仍逾期的提醒會再次通知你。",
  "Mute every currently overdue reminder. Muted reminders stay silent (even across restarts) until you snooze them or change their date.":
    "忽略目前所有已逾期的提醒。被忽略的提醒會一直保持靜默（重新啟動後亦然），直到你延後提醒或修改它的日期。",
  "Pause reminder notifications for...": "暫停提醒通知的時長…",
  "Overdue reminders — click to open the reminder list":
    "已逾期的提醒——點擊開啟提醒清單",
  "Click to resume reminder notifications": "點擊恢復提醒通知",
  "🔕 Until {time}": "🔕 暫停至 {time}",
  "Reminder: {title}": "提醒：{title}",

  // --- Date and time picker ----------------------------------------------
  "Show quick date picks": "顯示快速日期選項",
  "Show calendar": "顯示行事曆",
  "Time:": "時間：",
  'Filter or "in 20 minutes"': "篩選或 in 20 minutes",

  // --- Snooze options -----------------------------------------------------
  "In {count} {unit}": "{count} {unit}後",
  minute: "分鐘",
  minutes: "分鐘",
  hour: "小時",
  hours: "小時",
  day: "天",
  days: "天",
  week: "週",
  weeks: "週",
  month: "個月",
  months: "個月",
  year: "年",
  years: "年",
  "Next week": "下週",
  "Next month": "下個月",
  "Next year": "明年",
  "Next Sunday": "下週日",
  "Next Monday": "下週一",
  "Next Tuesday": "下週二",
  "Next Wednesday": "下週三",
  "Next Thursday": "下週四",
  "Next Friday": "下週五",
  "Next Saturday": "下週六",
  "Unsupported format.  Should be 'In N (minutes|hours)'":
    "不支援的格式。應為「In N (minutes|hours)」。",
  "Unsupported format: {format}": "不支援的格式：{format}",
  "Unsupported weekday: {weekday}": "不支援的星期：{weekday}",

  // --- System notification ------------------------------------------------
  "Obsidian Reminder": "Obsidian 提醒",
  "Mark as Done": "標記為完成",

  // --- Validation messages ------------------------------------------------
  "Unexpected format time({time}). Time must be HH:mm.":
    "時間格式不正確（{time}）。時間必須為 HH:mm。",
  "hour must be 0~23": "小時必須在 0~23 之間",
  "minute must be 0~59": "分鐘必須在 0~59 之間",
  "Link dates to daily notes": "將日期連結到每日筆記",
  "When toggled, Dates link to daily notes.": "開啟後，日期會連結到每日筆記。",
  "Date format": "日期格式",
  "Date and time format": "日期和時間格式",
  "Strict date format": "嚴格日期格式",
  "Strictly parse the date and time": "嚴格解析日期和時間",

  // --- Note reminders --------------------------------------------------------
  "Note reminders": "筆記提醒",
  "Properties to remind from": "用作提醒的屬性",
  'Add the name of a date or date & time property. A note with a value in it gets a reminder at that time. "Done" records the handled date in "<property>-done" and leaves the property itself alone.':
    "加入日期或日期和時間屬性的名稱。該屬性有值的筆記會在該時間提醒。「完成」會將已處理的日期記錄在「<屬性名稱>-done」中，不會修改屬性本身。",
  Add: "新增",
  Managed: "由外掛管理",
  '"Set reminder for this note" creates and edits this property. When off, the property is only read: its value is never created or removed here.':
    "「為此筆記設定提醒」會建立和編輯此屬性。關閉時僅讀取該屬性，此外掛不會建立或移除它的值。",
  "Values dated earlier are not read.": "不讀取早於此日期的值。",
  "Earlier values in the vault that are ignored: {count}.":
    "儲存庫中有 {count} 個更早的值會被忽略。",
  '"{property}" already holds other values (notes: {count}), so "Done" can\'t be recorded there.':
    "「{property}」在 {count} 則筆記中已有其他值，無法在那裡記錄「完成」。",
  "Ignore dates before": "忽略早於此日期的值",
  "Enter a property name.": "請輸入屬性名稱。",
  "This property is already listed.": "此屬性已在清單中。",
  "This name is used by another listed property for its done or title value.":
    "此名稱已被清單中另一個屬性用於記錄完成或標題。",
  Remove: "移除",
  "Could not update the reminder in {file}": "無法更新 {file} 中的提醒",
  '"{title}" in {file} changed after the reminder was shown, so "Done" was not recorded':
    "{file} 中的「{title}」在提醒顯示後已變更，因此未記錄「完成」",
  '"{title}" in {file} changed after the reminder was shown, so "Snooze" was not recorded':
    "{file} 中的「{title}」在提醒顯示後已變更，因此未記錄「稍後提醒」",
  '"{title}" in {file} could not be updated, so "Done" was not recorded':
    "無法更新 {file} 中的「{title}」，因此未記錄「完成」",
  '"{title}" in {file} could not be updated, so "Snooze" was not recorded':
    "無法更新 {file} 中的「{title}」，因此未記錄「稍後提醒」",
  '"{property}" in {file} holds a value that is not a date, so "Done" was not recorded':
    "{file} 中的「{property}」不是日期，未能記錄「完成」",
  "Property name": "屬性名稱",
  "Note reminder": "筆記提醒",
  "Edit this note's reminder": "編輯此筆記的提醒",
  "Show a bell in every note's header": "在每則筆記的標題列顯示鈴鐺",
  "A note without a reminder gets a faint bell that opens the reminder dialog. When off, the bell is shown only while a reminder is waiting.":
    "沒有提醒的筆記會顯示淡色鈴鐺，點擊可開啟提醒對話框。關閉後，僅在有待處理的提醒時顯示鈴鐺。",
  "Set a time": "指定時間",
  "Set reminder for this note": "為此筆記設定提醒",
  "Reminder for {note}": "{note} 的提醒",
  "Scheduled: {time}": "已排程：{time}",
  "Done: {time}": "已完成：{time}",
  "Not shown (before the cut-off): {time}": "不提醒（早於忽略日期）：{time}",
  Property: "屬性",
  Title: "標題",
  "Remove reminder": "移除提醒",
  "Remind again": "再次提醒",
  "Reminder: {time} ({property})": "提醒：{time}（{property}）",
  "Reminder: {time}": "提醒：{time}",
  '"{property}" holds "{value}", which is not a date. Change it in the note\'s properties before setting a reminder here.':
    "「{property}」的值「{value}」不是日期。請先在筆記屬性中修改，再在此設定提醒。",
  'Note reminders are kept in a property of the note. No property is set up for this yet. Use "{property}"?':
    "筆記提醒保存在筆記的屬性中。尚未設定用於儲存的屬性。使用「{property}」嗎？",
  'Use "{property}"': "使用「{property}」",
  'Saved, but it will not be shown: dates before {date} are ignored for "{property}" (Settings → Note reminders).':
    "已儲存，但不會提醒：「{property}」會忽略早於 {date} 的日期（設定 → 筆記提醒）。",
  '"{property}" can\'t be used: another listed property uses that name. Add a property under Settings → Note reminders and turn on "Managed".':
    "無法使用「{property}」：清單中的另一個屬性已使用該名稱。請在「設定 → 筆記提醒」加入屬性並開啟「由外掛管理」。",

  // --- Note reminders: recurrence --------------------------------------------
  Repeat: "重複",
  "Does not repeat": "不重複",
  'This rule is not understood. Examples: "every day", "every week on Monday", "every month".':
    "無法辨識此規則。範例：「every day」、「every week on Monday」、「every month」。",
  'The repeat rule in "{property}" of {file} is not understood, so the reminder will not repeat':
    "無法辨識 {file} 中「{property}」的重複規則，因此該提醒不會重複",

  // --- Note reminders: TaskNotes ---------------------------------------------
  "TaskNotes plugin": "TaskNotes 外掛",
  "Read TaskNotes reminders": "讀取 TaskNotes 的提醒",
  "Show the reminders the TaskNotes plugin keeps in its task notes. TaskNotes shows its own notifications for the same reminders, so turn notifications off in one of the two plugins. The settings below follow TaskNotes' own settings; fill one in only to use another value.":
    "顯示 TaskNotes 外掛保存在任務筆記中的提醒。TaskNotes 也會為相同的提醒發出通知，請關閉其中一個外掛的通知。下方設定跟隨 TaskNotes 自身的設定；只有想使用其他值時才需要填寫。",
  "Task tag": "任務標籤",
  "The tag that marks a note as a TaskNotes task. A tag nested under it counts as well.":
    "將筆記標記為 TaskNotes 任務的標籤。其下的子標籤也算。",
  "Completed statuses": "表示已完成的狀態",
  "Status values that mean a task is completed, separated by commas. Completed tasks have no reminders. Empty uses the statuses TaskNotes marks as completed.":
    "表示任務已完成的狀態值，以逗號分隔。已完成的任務沒有提醒。留空則使用 TaskNotes 中標記為已完成的狀態。",
  "Ignore TaskNotes reminders before": "忽略此日期之前的 TaskNotes 提醒",
  "Reminders dated earlier are not read. Set to the day TaskNotes reading was turned on, so that past reminders do not all notify at once. Empty reads every date.":
    "早於此日期的提醒不會被讀取。為避免過去的提醒同時發出通知，開啟讀取時會填入當天的日期。留空則讀取所有日期。",
  "Identify tasks by": "任務識別方式",
  "How TaskNotes tells a task note from other notes (TaskNotes: Task identification).":
    "TaskNotes 區分任務筆記與其他筆記的方式（TaskNotes 的 Task identification）。",
  Tag: "標籤",
  "Task property": "任務屬性",
  "The property that marks a note as a TaskNotes task.":
    "將筆記標記為 TaskNotes 任務的屬性。",
  "Task property value": "任務屬性的值",
  "The value the task property holds in a task note. Empty means any note that has the property.":
    "任務筆記中該屬性的值。留空表示任何帶有該屬性的筆記都是任務。",
  "Archive tag": "封存標籤",
  "The tag of an archived task. Archived tasks have no reminders.":
    "已封存任務的標籤。已封存的任務沒有提醒。",
  "Reminders property": "提醒屬性",
  'The list of a task\'s reminders. Handled reminders are recorded in this name with "-done" appended.':
    "任務的提醒清單。已處理的提醒記錄在此名稱加上「-done」的屬性中。",
  "Due property": "到期屬性",
  'The date a reminder "before due" counts from.':
    "「到期前」提醒所依據的日期。",
  "Scheduled property": "排程屬性",
  'The date a reminder "before scheduled" counts from.':
    "「排程前」提醒所依據的日期。",
  "Status property": "狀態屬性",
  "Compared with the completed statuses.": "與表示已完成的狀態比較。",
  "Title property": "標題屬性",
  "Shown as the notification's title. Without it, the note's name is shown.":
    "顯示為通知的標題。沒有時顯示筆記名稱。",
  "Recurrence property": "重複屬性",
  "A task with a value here is recurring: a completed date does not complete it, and occurrences completed or skipped in TaskNotes have no reminder.":
    "此處有值的任務是重複任務：完成日期不會使其視為已完成，在 TaskNotes 中已完成或已略過的那一次沒有提醒。",
  "Same as TaskNotes": "與 TaskNotes 相同",
  "TaskNotes is not enabled here. Using its settings as last seen.":
    "此裝置未啟用 TaskNotes。正在使用上次讀取到的 TaskNotes 設定。",
  "TaskNotes is not enabled here and its settings were never seen. Using TaskNotes' defaults.":
    "此裝置未啟用 TaskNotes，也從未讀取過其設定。正在使用 TaskNotes 的預設值。",
  'TaskNotes: tag "{tag}"': "TaskNotes：標籤「{tag}」",
  'TaskNotes: property "{property}"': "TaskNotes：屬性「{property}」",
  'TaskNotes: property "{property}" with value "{value}"':
    "TaskNotes：屬性「{property}」的值為「{value}」",
  "Completed date property": "完成日期屬性",
  "A task with a date here is completed, like one with a completed status.":
    "此處有日期的任務與處於已完成狀態的任務一樣，視為已完成。",
};
