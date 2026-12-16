<div align="center">
  <img src="assets/taskboard-logo.svg" alt="TASKBOARD — Plan. Focus. Grow." width="390" />

  <p><strong>A thoughtful workspace for planning your day, building focus, and making progress.</strong></p>

  <p>
    <a href="https://taskboard7.up.railway.app/"><strong>Open TASKBOARD ↗</strong></a>
  </p>
  <p>
    <em>Plan clearly. Focus deeply. Grow steadily.</em>
  </p>
</div>

---

## Your day, with a little more clarity.

TASKBOARD brings the essentials of student life into one calm workspace. Organise what matters, protect time for focused work, and review progress without the clutter.

## The workspace

| Space | What it helps you do |
|---|---|
| **Tasks** | Capture work, set priorities, organise subtasks, and track completion. |
| **Calendar** | See your schedule and the tasks attached to each day. |
| **Study & Focus** | Track subject sessions and use focused Pomodoro intervals. |
| **Habits** | Build routines with daily check-ins and consistency views. |
| **Analytics** | Review recorded task and study activity over time. |
| **Insights** | Explore observations derived from your activity. |
| **Leaderboard** | Compare study progress with the wider TASKBOARD community. |
| **Profile** | Manage your account, preferences, and earned milestones. |
| **Quick Notes** | Keep short reminders and working notes close by. |

## Made to feel considered

The visual identity follows a warm **Moss & Ember** palette: forest green, paper ivory, muted sage, and a little copper.

- **Syne** gives the TASKBOARD wordmark its character.
- **Fraunces** brings an editorial feel to headings.
- **DM Sans** keeps the interface comfortable to read.
- **IBM Plex Mono** is used for timers and compact numeric details.

The goal is a focused workspace—not another noisy dashboard.

## Privacy & account safety

- Private workspace actions require an authenticated account.
- Personal records are scoped to the signed-in account by the application server.
- Profile responses include only client-needed fields and omit internal authentication-link and messaging chat identifiers.
- The community leaderboard is an intentionally shared feature.
- Credentials belong in private deployment settings or local environment files. Never commit real keys, bot tokens, passwords, or session credentials.
- API responses avoid exposing provider-specific readiness details, and private API responses are marked as non-cacheable.

TASKBOARD does not publish your private task list as part of the community leaderboard.

## Run locally

The repository includes the application source and the safe environment template. A working local instance also requires the maintainer's private runtime configuration.

```bash
# Install backend dependencies
python -m pip install -r requirements.txt

# Install frontend dependencies
cd frontend
npm install

# Run the frontend development server
npm run dev
```

For a production frontend build:

```bash
npm run build
```

Do not place production credentials in source files or commit local environment files.

## Project

TASKBOARD is built as a web application with a React and TypeScript interface, a Python API, and a connected account/data layer. Deployment-specific configuration is intentionally kept out of this public product overview.

---

<div align="center">
  <sub>Made for a clearer day. <strong>TASKBOARD.</strong></sub>
</div>
