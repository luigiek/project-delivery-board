# Project Delivery Board

A lightweight project board with sprints, a backlog and a delivery summary that runs entirely in the browser.

**Live demo:** https://luigiek.github.io/project-delivery-board/

All sample data is fictional, including the company, Northwind Builders.

## Features

- **Board:** drag tasks in the active sprint between To do, In progress, In review and Done.
- **Backlog:** move tasks between sprints and the backlog.
- **Sprints:** create, start and complete sprints. Unfinished tasks move to the next planned sprint, or to the backlog if there isn't one.
- **Tasks:** set the project, priority, assignee, points, due date and blocked reason.
- **Summary:** see sprint points, progress by project, and a list of blocked or overdue tasks.
- **Filters:** narrow every view by text, project, assignee or priority.
- **Backup:** export the board to a JSON file and import it again. Imported files are checked first.
- **Reset demo data:** restore the sample projects at any time.

## Why I built it

I'm a program manager who wanted a lightweight, offline tool for tracking delivery, without accounts or setup. It was built with AI-assisted development: I set the requirements, and Claude Code wrote the code.

## Tech stack

- HTML, CSS and JavaScript, with no frameworks, dependencies or build step
- Browser localStorage for saved data

## How to run

Download or clone the repository and open `index.html` in a current browser. No server or internet connection is needed.

Data stays in the browser you use. It doesn't sync between devices, and clearing site data removes it, so export a JSON backup of anything you want to keep.

## Screenshots

### Board
![Board view with four status columns](docs/screenshot-board.png)

### Backlog
![Backlog view with tasks grouped by sprint](docs/screenshot-backlog.png)

### Summary
![Summary view with sprint totals, project progress and tasks needing attention](docs/screenshot-summary.png)

## Project structure

```
index.html            Page layout
css/styles.css        Styles
js/sample-data.js     Fictional sample data
js/store.js           Loading, checking and saving data
js/app.js             Views, forms and actions
docs/                 Screenshots
```

## Roadmap

- Sprint burndown chart
- Task dependencies
- Work-in-progress limits for each column
- Drag and drop on touch screens (for now, change the status in the task form)

## License

[MIT](LICENSE)
