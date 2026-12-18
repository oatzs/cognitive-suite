# 🧠 Cognitive Suite

Cognitive Suite combines Quad Box nback, DocCT, Syllogimous relational reasoning, ICT inhibition training, and Posner matching tasks in one web app and desktop executable! These are mindbuilding exercises that can improve working memory, executive functioning, and fluid intelligence. Don't believe me? Check out some of the anecdotes on the mindbuilding server https://discord.gg/brain

If you want to try it out online:

[https://cognitivesuite.org](https://cognitivesuite.org)

## Downloads

[Download the latest Cognitive Suite release](https://github.com/oatzs/cognitive-suite/releases/latest).
Node.js and npm are not required to use these downloads. Yes, this project is compiled javaslop 😭

- **Windows x64:** download the portable `.exe` and run it directly.
- **macOS Apple Silicon:** download the `arm64.dmg`, open it, and drag the app to Applications.
- **macOS Intel:** download the `x64.dmg`, open it, and drag the app to Applications.
- **Linux x64:** download the `.AppImage`, mark it executable, and run it.

Windows and macOS builds are currently unsigned, so the operating system may
show a security warning on first launch.

## Move training history between devices

1. On the source device, open **Statistics** and select **Export JSON**.
2. Move `cognitive-suite-backup.json` to the destination device.
3. On the destination device, open **Statistics**, select **Import JSON**, and
   choose the backup file.

Imports are additive: sessions from both devices are merged, duplicates are
skipped, and malformed or conflicting backups make no changes. The JSON backup
contains completed Quad Box and DocCT sessions, completed timed Syllogimous
runs, and recorded ICT and Posner runs. It does not contain application settings, Syllogimous profiles, or the
game's full per-question history.
Treat backup files as private training data.

## Direct links

The website and desktop app open on **Info**. On the web, you can bookmark an exercise or copy its link from the navigation bar.

| Page | Path |
| --- | --- |
| Info | `/` or `/info` |
| Anecdotes | `/anecdotes` |
| N-Back | `/nback` |
| Cognitive Control Training | `/cct` |
| Relational Reasoning Training | `/rrt` |
| Inhibitory Control Training | `/ict` |
| Posner | `/posner` |
| Statistics | `/statistics` or `/stats` |

N-Back starts at level 2 in 2D Dual mode on a new device or after a settings reset. Existing users keep their saved mode and level.

`npm run build` writes a separate `index.html` for each path in `dist/` so direct visits work on GitHub Pages behind Cloudflare. The hosting service may add a trailing slash. The app accepts either form.

## QOL Improvements:

- The suite opens on **Info**, where you can see what each exercise helps you practice and select one to start. **Anecdotes** collects community posts by exercise. Select a screenshot to enlarge it or open the PDF separately.
- A combined history view for all five trainers, with filters for trainer, mode, and date range.
- Separate progress charts for Dual, Quad, Custom, DocCT, Syllogimous, ICT, and Posner modes, with only the measures that make sense for each trainer.
- Daily session counts alongside training time, a 12-month activity heatmap, streak tracking, best scores, recent sessions, and per-modality accuracy. Training days roll over at 4:00 AM, so late-night sessions stay together.
- JSON backup and restore for moving completed sessions between devices. Imports merge histories and skip duplicates instead of overwriting existing data. This means you can combine your training data from multiple devices onto one and get a full picture of your long term training data!
- CSV exports if needed.
- Offline desktop builds for Windows, macOS, and Linux.
- Safer active sessions: settings and mode switching are locked once training starts, session settings stay fixed until the run ends, and repeated stop or navigation events cannot save the same session twice.
- A full local-data reset that clears history, high scores, and settings from every trainer together.

Check out the mindbuilding discord, a great resource: https://discord.gg/brain

Thank you to the original contributors. Check them out here. 

**QuadBox:** 

https://quad-box.netlify.app.

https://github.com/soamsy/quad-box

**CCT:** 

https://docct-cn5.pages.dev/

https://github.com/SafEight/docct

**Syllogimous:**

New RRT profiles use emoji and an 80% scramble factor.

https://soamsy.github.io/Syllogimous-v3/

https://github.com/soamsy/Syllogimous-v3

**ICT:**

https://ict-five-tau.vercel.app/

Mixed go/no-go is the recommended starting mode. ICT saves settings separately for each of its eight modes. Adaptive pacing has
configurable starting and minimum response windows in milliseconds. Statistics
includes ICT lifetime time and session counts. Practice and menus are excluded;
ending a real run after at least one scored trial saves its training time.
Tracking starts with this update; earlier ICT runs were not stored.

**[Posner (Semantic LTMR) by TURPENSTEIN](https://github.com/turpenstein/posner)**

Posner starts with a 15-minute adaptive session using the Classic rules.
Choose 32 trials or a timed session of 1–120 minutes. Each trial shows a rule
and then a pair of items. Press **S** for Same if the pair fits the rule or
**D** for Different if it doesn't. For example, 4 and IV match under Meaning.
You can also tap the answers. Press **P** or **Esc** to pause or resume.

Classic uses Meaning and Physical. Advanced uses the eight rules other than
Cross-sum and Modulo. Settings lets you mix any of the ten rules,
change the answer keys, vary item positions, reverse answers on red trials,
and turn sound on or off. Normal progression raises the level at 91% accuracy
after a full session and lowers it after three consecutive misses. Adaptive
uses configurable streaks. Manual holds the selected level.

Ending a session after at least one scored trial saves it to Statistics.
Paused time is excluded. Timeouts count as misses and are excluded from
average response time. Filter by **Posner** to chart peak level, accuracy,
response time, or daily session counts.

## Progress tracking

![Two months of example cognitive training statistics](docs/statistics-preview.png)

_Statistics are shown with example training data. Unfortunately, mindbuilding progress is rarely this straightforward!_


## Build from source (if you care)

Desktop packaging uses Electron and Electron Builder. Release builds require
Node.js 22.12 or newer.

```
npm ci
npm run desktop:package
```

Artifacts are written to `release/`:

- Windows: portable `.exe`
- macOS: `.dmg`
- Linux: `.AppImage`

Native artifacts must be built on their matching operating system. The
`desktop-release.yml` workflow builds all supported platforms when run
manually or when a `v*` tag is pushed.

## License

Original contributions to Cognitive Suite are released under the Unlicense.
The incorporated Quad Box and DocCT code remains subject to their MIT licenses.
Syllogimous remains subject to CC BY-NC 3.0 and may not be used commercially
without separate permission. ICT is not covered by the Unlicense. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
