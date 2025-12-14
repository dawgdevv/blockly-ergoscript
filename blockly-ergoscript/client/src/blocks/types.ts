/**
 * Type definitions for ErgoScript Blockly blocks
 */

export interface BlockArg {
  type: string;
  name: string;
  text?: string;
  value?: number;
  check?: string | string[];
  options?: [string, string][];
}

export interface BlockDefinition {
  type: string;
  message0: string;
  args0?: BlockArg[];
  output?: string;
  previousStatement?: string;
  nextStatement?: string;
  colour: number;
  tooltip: string;
  helpUrl: string;
}

export interface ToolboxCategory {
  kind: "category";
  name: string;
  colour: number;
  contents: ToolboxBlock[];
}

export interface ToolboxBlock {
  kind: "block";
  type: string;
}

export interface Toolbox {
  kind: "categoryToolbox" | "flyoutToolbox";
  contents: ToolboxCategory[] | ToolboxBlock[];
}
