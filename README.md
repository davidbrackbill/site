# vimmer

A keyboard-first visual editor for Mermaid diagrams, built on
[Visimer](https://github.com/inkeep/visimer). Edit directly on the canvas.
Use the buttons beside zoom to copy Mermaid or paste a valid diagram from
the clipboard. Hover over Copy Mermaid to preview the source.

```bash
bun install
bun run web
```

The page follows Visimer's website playground. The source and the diagram's name are kept
in the URL, so reloading keeps them and Share copies a link to them.

Flowcharts start top-down. Use the compass beside the zoom controls to
switch between top-down (TD) and left-to-right (LR). Sequence diagrams
follow message order from top to bottom.

## Keys

The `?` button beside the zoom controls lists them in the app.

Editing is modal, as in Vim. In normal mode the diagram has focus and these keys
work. While editing a label, Shift+Enter inserts a line break. Enter or Escape
keeps the edit and returns to normal mode on that node or link.

| Key                        | Action                                    |
| -------------------------- | ----------------------------------------- |
| `h` `j` `k` `l`            | move to the nearest node or link as drawn |
| `i`, `a`                   | edit the label from its start or end      |
| `I`                        | insert a node before this one             |
| `A`, `o`                   | append a connected child                  |
| `O`                        | add a sibling                             |
| `n`                        | add an unconnected node                   |
| `/`                        | search nodes and links                    |
| `c`, then Enter on another | connect the two                           |
| `v`, then a letter         | use the popover in the header             |
| `d`                        | delete and select the parent              |
| `u`, ctrl+r                | undo, redo                                |

The keys work in flowchart and sequence diagrams. In a sequence diagram, `n`
adds a participant, `o` replies after the selected message and `O` or `I` adds
one before it. Other Mermaid diagrams still draw, without these keys.
