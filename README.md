# Mini Mart Tycoon

A small offline-friendly supermarket simulator built with HTML, CSS, and Vanilla JavaScript.

## Run it
1. Extract the project folder.
2. Open `index.html` in a modern browser.
3. No installation, server, API key, or internet connection is required.

## Features
- Buy and sell grocery products
- Product inventory and editable selling prices
- Customer purchase simulation
- Money, revenue, expenses, and profit tracking
- Store levels, experience, and upgrades
- Automatic localStorage saving
- Responsive desktop, tablet, and mobile layouts
- Optional locally generated sound effects

## Save data
Progress is saved in your browser's localStorage under `miniMartTycoonSave_v1`.
Use Settings → Reset game to clear it.

## Project structure
- `index.html` — page structure
- `css/style.css` — responsive visual design
- `js/game.js` — game state, logic, storage, and interactions

Currency is displayed in USD as a simple game convention. Product and upgrade prices can be changed in `js/game.js`.
