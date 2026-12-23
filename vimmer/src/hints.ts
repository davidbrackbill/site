import type { PopoverAction } from "@visimer/dom";

type Group = Record<string, string>;

type Section = NonNullable<NonNullable<PopoverAction["panel"]>["sections"]>[number];
export type Choice = PopoverAction & Partial<Section["items"][number]>;

export interface Menu {
  title: string;
  keys: string[];
  sections: (Omit<Section, "items"> & { items: Choice[] })[];
}

export interface Hints extends Partial<Menu> {
  title: string;
  groups: Group[];
  palette?: Menu;
  choosing?: boolean;
}

export const TYPING: Hints = {
  title: "Label",
  groups: [{ "Enter Esc": "save", "⇧Enter": "new line" }],
};

export const SEARCHING: Hints = {
  title: "Search",
  groups: [{ "↓ ↑": "next, previous match", Enter: "go to match", Esc: "cancel" }],
};
