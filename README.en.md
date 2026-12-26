<p align="center">
  <img src="docs/images/icon.png" width="82" alt="ATunio">
</p>

<h1 align="center">ATunio</h1>

<p align="center"><strong>Offline renewal reminders for SIMs, eSIMs and virtual numbers</strong></p>
<p align="center"><a href="README.md">简体中文</a> · English</p>
<p align="center">Android 8.0+ · 2.1.5 · <a href="LICENSE">MIT</a></p>

<p align="center">
  <img src="docs/images/en-home.jpg" width="23%" alt="Dark home screen with the next deadline and countdowns">
  <img src="docs/images/en-agenda.jpg" width="23%" alt="Light calendar with reminder and due dates">
  <img src="docs/images/en-search.jpg" width="23%" alt="Search with counts for All and Due soon">
  <img src="docs/images/en-add.jpg" width="23%" alt="Add a number from the floating plus button">
</p>

ATunio calculates the next deadline from the last qualifying activity and the renewal interval, all on your Android device. No account or network connection is needed. The screenshots use fictional records

## Get started

1. Tap **＋** and choose a carrier preset or enter your own. The label and phone number are optional
2. Enter the date of the last qualifying activity, the cycle length and how many days in advance to start reminders. Check the date preview before saving
3. Enable **Local notifications** in Settings, grant notification access and choose a daily check time. The default is 09:00 in the device’s local time zone
4. Complete the required activity with the carrier, then confirm it on the number’s detail screen. The next cycle starts on the day you confirm. Use Undo to reverse a mistake

> Verify the terms of your current plan before relying on a preset. ATunio never sends messages, places calls, buys credit or verifies renewal with a carrier

## Find your way around

| Screen | What you can do |
| --- | --- |
| Home | See the nearest deadline, check progress and sort by name or due date |
| Agenda | Filter by month or date. Faint dots mark upcoming first reminders and solid dots mark deadlines |
| History | Review confirmed activities by month and see counts for the past seven days, this month and all time |
| Settings | Choose appearance, language and reminder time, mask numbers and manage backups |
| Search | Find a label, carrier or number and switch to **Due soon** to see matches that need attention, then open a result and return without losing your query, filter or scroll position |
| Bell | See all numbers in their reminder window, including those due today or overdue |

- Choose Simplified Chinese, Traditional Chinese, English, Japanese, German, Spanish, French or Portuguese. Language and appearance can each follow the system
- Search and reminders have separate round buttons in the top bar, with a blue dot on the bell when a number needs attention
- Tap a settings row or drag its switch horizontally, and scroll vertically to keep browsing the list
- Roll the hour and minute columns independently or tap a number to set the reminder time
- Drag the bottom tab selector to switch screens and tap the active tab to scroll to the top. Tap **＋** again to close the editor. An unsaved draft prompts for confirmation
- Add or edit a number from any tab and stay on that tab after saving, with the form still scrollable while typing
- Tap **Undo** in the message above the dock to reverse a change before you switch tabs
- Checks run daily from the first reminder until you confirm renewal. Power saving, scheduling delays and notification settings affect delivery. Reopen the app after a force stop
- Export a one-time ICS event from a number’s details. If the first reminder has already passed, the event uses the next local reminder time. Export again after changing your cycle or time

## Data and privacy

- The manifest requests only notification and boot broadcast permissions. The APK bundles its web assets and has no internet permission, account service or analytics SDK
- Records are stored locally. Masking restricts phone display and phone searches to the last four digits. The editor and backup still contain the original number
- **JSON backups are plain text** and include complete phone numbers, notes and history. Export before uninstalling, clearing app data or changing signing keys. Keep backups private and out of public repositories
- Choose a file up to 2 MiB with Android’s document picker. The importer accepts version 1 ATunio backups, legacy card arrays and older objects containing a `cards` array. It validates the entire file and previews additions and duplicates. Local records take precedence when IDs match
- If stored data cannot be parsed, the recovery screen offers an export of the original file. Save it before confirming replacement with a valid backup
- A backup contains cards and history. Recheck notification access, reminder time and appearance on the new device

## Build and test

Use **JDK 17**, Android SDK Platform 35 and the included Gradle 8.11.1 wrapper. Open the repository root in Android Studio, sync the project and select the `app` configuration and a device

```sh
git clone https://github.com/Zsteok/ATunio.git
cd ATunio
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

In Windows PowerShell replace `./gradlew` with `.\gradlew.bat`. The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk` with package ID `app.atunio.mobile`. Updating an installed copy requires the same signing key. Signing keys are excluded from this repository

The browser checks need Node.js 20 or later, npm and Google Chrome. They run in isolated contexts with synthetic data and require no connected phone

```sh
npm ci
npm test
```

See the [development and verification guide](docs/DEVELOPMENT.md) for the project layout, test coverage and manual checks. When reporting a problem, include Android and WebView versions and steps to reproduce using fictional numbers. Remove personal data from screenshots

## License

Original ATunio code is available under the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for build tools and design references
