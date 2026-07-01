# Signal — Sorting Algorithm Visualizer

A zero-dependency, vanilla HTML/CSS/JS visualizer for five classic sorting
algorithms, styled as a lab oscilloscope: phosphor-amber bars on a scanline
grid, with a live digital readout of comparisons and swaps as the algorithm
runs.

**[Live demo →](#)** *(enable GitHub Pages — see below — and drop the link here)*

## Why this project

Sorting algorithms are usually understood as pseudocode. Watching them run
bar-by-bar makes the actual *behavior* visible: why quicksort's pivot choice
matters, why insertion sort is fast on nearly-sorted data, why merge sort's
comparison count stays smooth while bubble sort's is spiky. This project
renders that behavior directly rather than just describing it.

## How it's built

Every algorithm is a JavaScript **generator function** that yields small,
typed steps (`compare`, `swap`, `overwrite`, `pivot`, `sorted`) instead of
directly touching the DOM. A single animation player consumes whichever
generator is selected and translates each step into a bar-color change and a
readout update. This means:

- The sorting logic has zero knowledge of rendering — you could point the
  same generators at a console logger, a canvas, or a terminal UI.
- Adding a new algorithm is just adding a new generator function and one line
  in the `ALGORITHMS` map — no changes to the player.

Implemented: **Bubble, Selection, Insertion, Merge, and Quick sort** (Lomuto
partition scheme, last element as pivot).

## Running it

No build step, no dependencies. Just open `index.html` in a browser, or serve
the folder locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploying to GitHub Pages

1. Push this repo to GitHub (see steps below).
2. Go to **Settings → Pages**.
3. Under "Build and deployment", set **Source** to `Deploy from a branch`,
   branch `main`, folder `/ (root)`.
4. Your visualizer will be live at `https://<username>.github.io/algo-visualizer/`
   within a minute or two.

## Project structure

```
index.html   - markup and control panel
style.css    - oscilloscope/instrument-panel visual theme
script.js    - sorting generators + animation player
```

## Possible extensions

- Add a step-back/step-forward scrubber instead of only play/stop
- Add Heap Sort and Radix Sort generators
- Overlay a live line chart of comparisons-over-time next to the bars

## License

MIT
