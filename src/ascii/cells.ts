import stringWidth from "string-width";

const graphemes = new Intl.Segmenter();

export const toCells = (text: string) =>
  Array.from(graphemes.segment(text), ({ segment }) =>
    [segment, ""].slice(0, stringWidth(segment)),
  ).flat();
