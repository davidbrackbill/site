import { MermaidCanvasView, type PopoverAction, type ViewOptions } from "@visimer/dom";
import { neighborMessages } from "./diagrams.ts";
import type { Press } from "./keys.ts";
import { fitInside, type Target } from "./spatial.ts";

interface Position {
  zoomTx: number;
  zoomTy: number;
  hasUserView: boolean;
}

interface Viewport extends Position {
  zoomScale: number;
  svgSize: { width: number; height: number } | null;
  applyViewTransform(): void;
  actionsFor(id: string): PopoverAction[];
  updatePopover(): void;
  plusMenu: HTMLElement | null;
  pendingEditEntity: string | null;
  lastPointerWasTouch: boolean;
  lifelineClearTimer: ReturnType<typeof setTimeout> | undefined;
  clearLifelineUi(): void;
  onLifelineHover(event: MouseEvent): void;
  openPlusMenu(button: HTMLElement, participant: string, afterEvent: string | null): void;
}

export const ENTITY = /^(node|edge|participant|event):/;

function center(element: Element) {
  if (element instanceof SVGPathElement) {
    const middle = element.getPointAtLength(element.getTotalLength() / 2);
    return middle.matrixTransform(element.getScreenCTM()!);
  }
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function above(a: Element, b: Element) {
  const first = a.getBoundingClientRect();
  const second = b.getBoundingClientRect();
  return (first.top - second.top || first.height - second.height) < 0;
}

export class Canvas extends MermaidCanvasView {
  constructor(options: ViewOptions) {
    super(options);
    this.viewport.updatePopover = () => {};
    this.addNeighborMessages();
    this.showPlusOnTap();
  }

  private showPlusOnTap() {
    const view = this.viewport;
    const transform = view.applyViewTransform.bind(view);
    view.applyViewTransform = () => {
      view.clearLifelineUi();
      transform();
    };
    this.container.addEventListener("click", (event) => {
      if (!view.lastPointerWasTouch) return;
      clearTimeout(view.lifelineClearTimer);
      view.clearLifelineUi();
      view.onLifelineHover(event);
    });
  }

  private addNeighborMessages() {
    const view = this.viewport;
    const open = view.openPlusMenu.bind(view);
    view.openPlusMenu = (button, participant, afterEvent) => {
      open(button, participant, afterEvent);
      const items = neighborMessages(this.editor.result, participant).map(({ label, target }) => {
        const item = document.createElement("button");
        item.textContent = label;
        item.addEventListener("click", (event) => {
          event.stopPropagation();
          view.clearLifelineUi();
          const added = this.editor.dispatch(
            { type: "seq.addMessage", source: participant, target, text: "message", afterEvent },
            "canvas",
          );
          view.pendingEditEntity = added?.created?.[0] ?? null;
        });
        return item;
      });
      view.plusMenu?.prepend(...items);
    };
  }

  private get viewport() {
    return this as unknown as Viewport;
  }

  get position(): Position {
    const { zoomTx, zoomTy, hasUserView } = this.viewport;
    return { zoomTx, zoomTy, hasUserView };
  }

  moveTo(position: Position) {
    Object.assign(this.viewport, position);
    this.viewport.applyViewTransform();
  }

  panBy(dx: number, dy: number) {
    const { zoomTx, zoomTy } = this.viewport;
    this.moveTo({ zoomTx: zoomTx + dx, zoomTy: zoomTy + dy, hasUserView: true });
  }

  override fitView() {
    super.fitView();
    const { container, viewport } = this;
    const { svgSize } = viewport;
    if (!svgSize || !container.clientHeight) return;
    const { paddingTop, paddingRight, paddingBottom } = getComputedStyle(container);
    const height = container.clientHeight - parseFloat(paddingBottom);
    const pane = { width: container.clientWidth, height };
    const inset = { top: parseFloat(paddingTop), right: parseFloat(paddingRight) };
    const { scale, x, y } = fitInside(pane, inset, svgSize, viewport.zoomScale);
    viewport.zoomTx = x;
    viewport.zoomTy = y;
    viewport.zoomScale = scale;
    viewport.applyViewTransform();
  }

  actions(id: string) {
    return this.viewport.actionsFor(id);
  }

  focus() {
    this.container.focus({ preventScroll: true });
  }

  targets(): Target[] {
    const found = new Map<string, Element>();
    for (const element of this.container.querySelectorAll("[data-mw-entity]")) {
      const id = element.getAttribute("data-mw-entity")!;
      if (!ENTITY.test(id)) continue;
      const kept = found.get(id);
      const better =
        !kept ||
        element instanceof SVGPathElement ||
        (id.startsWith("participant:") && above(element, kept));
      if (better) found.set(id, element);
    }
    return [...found].map(([id, element]) => {
      const { x, y } = center(element);
      return { id, x, y };
    });
  }

  editLabel({ edit, caret }: Press) {
    this.editEntityLabel(edit!);
    const field = document.activeElement as HTMLElement | null;
    if (!caret || !field?.isContentEditable) return;
    const selection = getSelection()!;
    selection.selectAllChildren(field);
    if (caret === "start") selection.collapseToStart();
    else selection.collapseToEnd();
  }
}
