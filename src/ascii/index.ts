import type { ParseResult } from "@visimer/core";
import { flowchartText } from "./flowchart.ts";
import { sequenceText } from "./sequence.ts";

export const asciiText = (result: ParseResult) => flowchartText(result) || sequenceText(result);
