# Daycraft Life Command

Build a sleek, dark-mode "Personal Life OS & Growth CRM" dashboard inspired by Linear and Notion. Include a collapsible left sidebar with 4 tabs:

1. "Command Center" (Today's Dashboard)

2. "Daily Schedule" (Hour-by-hour time-blocker)

3. "Projects & Pipelines" (Kanban & progress tracker)

4. "Analytics & Review" (Charts & end-of-day reflection)

For the "Command Center" tab:

- Top bar: Today's date, an editable "Daily Main Focus" banner, and a built-in Pomodoro timer (25m focus / 5m break).

- Left side (60% width): An interactive Hour-by-Hour Schedule (06:00 to 23:00). Clicking any hour lets me add a task, set duration, check it off, and color-code it by category:

  - Content & YouTube (Purple)

  - Web & Dev Projects (Blue)

  - Skill Practice (Amber)

  - Health & Rest (Green)

- Right side (40% width):

  1. Daily Habits & Skill Streaks: Checkable items with streak counters pre-populated with "English Study (Target 7.0)", "Guitar & Music Practice", "Workout / Walk", and "Deep Reading".

  2. Active Projects Progress: Progress bars with quick % sliders for "SciFiCheckpoint YouTube", "Gaming Shorts Channel", "Falah Rice Website", and "3D Assets & Web Design".

  3. Quick Brain-Dump box with auto-direction (dir="auto") so both Persian and English notes render cleanly.

For "Analytics & Review":

- Use Recharts to show a Weekly Planned vs. Completed Hours bar chart and a Category Time-Distribution pie chart.

- Include an End-of-Day Review card with 3 inputs: "Today's Wins", "Bottlenecks", and "Tomorrow's #1 Priority".

Use Tailwind CSS, Lucide icons, and localStorage to save all changes immediately. Start with realistic sample data for today.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0b32a1c1-2f9e-4bca-b39c-788c4bd3f115).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
