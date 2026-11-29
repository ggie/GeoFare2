# GeoFare Modular Project

This project reorganizes the existing GeoFare single-file application into maintainable source folders while preserving the original application logic and execution order.

## Project structure

```text
GeoFare-Modular/
├── app-shell.html             # Main document shell and shared app chrome
├── build.py                   # Assembles source files into a deployable site
├── assets/
│   ├── css/
│   │   ├── legacy.css         # Existing CSS, preserved in cascade order
│   │   └── design-system.css  # Unified visual refinement layer
│   └── js/
│       └── *.js               # Original inline scripts, externalized in order
├── views/
│   ├── panel-map.html
│   ├── panel-commuter-dashboard.html
│   ├── panel-rider-dashboard.html
│   ├── panel-admin.html
│   └── ...                    # One HTML file per original dashboard/module
└── dist/
    └── index.html             # Generated deployable entry point
```

## Build

Requires Python 3.8+ and no third-party packages.

```bash
python build.py
```

The build assembles `app-shell.html`, all dashboard views, CSS, and JavaScript into `dist/`.

## Run locally

Run a local static server from the project root:

```bash
python -m http.server 8000
```

Then open:

`http://localhost:8000/dist/`

For deployment, publish the **contents of `dist/`** to the hosting provider (or configure the hosting output directory as `dist`).

## Important preservation notes

- The original Supabase configuration and application scripts are retained.
- Existing script order is preserved to avoid changing initialization dependencies.
- Original dashboard IDs and element IDs are retained because existing application logic references them.
- The original CSS is preserved in `assets/css/legacy.css`; `design-system.css` adds a unified refinement layer after it.
- No database reset, reseeding, schema migration, or destructive Supabase operation is included.
- Do not publish `app-shell.html` or the source folders as the website root. Build first and deploy `dist/`.

## Maintenance workflow

1. Edit a dashboard's markup in its matching `views/panel-*.html`.
2. Edit shared layout or document metadata in `app-shell.html`.
3. Edit shared visual tokens and overrides in `assets/css/design-system.css`.
4. Edit the relevant JavaScript module in `assets/js/`.
5. Run `python build.py` and test `dist/` before deployment.

The JavaScript files are split by their original inline-script order, not yet rewritten into ES modules. This is intentional: the current system uses shared global functions and initialization patches. Converting those to isolated modules should be a separate, tested refactor so existing features are not silently broken.
