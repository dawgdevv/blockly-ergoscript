/**
 * Block Builder
 * Converts parsed ErgoScript AST into Blockly blocks
 */
import * as Blockly from "blockly/core";
import type { ASTNode } from "./ErgoScriptParser";

export class BlockBuilder {
  private workspace: Blockly.WorkspaceSvg;
  private nextY = 50;

  constructor(workspace: Blockly.WorkspaceSvg) {
    this.workspace = workspace;
  }

  /**
   * Build blocks from AST and add to workspace
   */
  buildFromAST(ast: ASTNode): Blockly.Block | null {
    this.nextY = 50;
    return this.createBlock(ast, 50, 50);
  }

  /**
   * Create a block from an AST node
   */
  private createBlock(
    node: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    switch (node.type) {
      case "public_key":
        return this.createPublicKeyBlock(node.key, x, y);

      case "and":
        return this.createAndBlock(node.left, node.right, x, y);

      case "or":
        return this.createOrBlock(node.left, node.right, x, y);

      case "timelock":
        return this.createTimelockBlock(
          node.blockheight,
          node.doExpr,
          node.elseExpr,
          x,
          y
        );

      case "threshold":
        return this.createThresholdBlock(node.min, node.keys, x, y);

      case "self_box":
        return this.createSelfBoxBlock(x, y);

      case "box_value":
        return this.createBoxValueBlock(node.box, x, y);

      case "box_creation_height":
        return this.createBoxCreationHeightBlock(node.box, x, y);

      case "comparison":
        return this.createComparisonBlock(node.left, node.op, node.right, x, y);

      case "math_operation":
        return this.createMathOperationBlock(
          node.left,
          node.op,
          node.right,
          x,
          y
        );

      case "number_constant":
        return this.createNumberBlock(node.value, x, y);

      case "height":
        return this.createHeightBlock(x, y);

      case "boolean":
        // For now, skip boolean literals as they're not visual blocks
        return null;

      case "unknown":
        console.warn("Unknown AST node:", node.raw);
        return null;

      default:
        return null;
    }
  }

  private createPublicKeyBlock(
    key: string,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("public_key");
    block.setFieldValue(key, "key");
    block.initSvg();
    block.render();
    block.moveBy(x, y);
    return block;
  }

  private createAndBlock(
    left: ASTNode,
    right: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("and");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect left block
    const leftBlock = this.createBlock(left, 0, 0);
    if (leftBlock) {
      const inputA = block.getInput("A");
      if (inputA && inputA.connection && leftBlock.outputConnection) {
        inputA.connection.connect(leftBlock.outputConnection);
      }
    }

    // Create and connect right block
    const rightBlock = this.createBlock(right, 0, 0);
    if (rightBlock) {
      const inputB = block.getInput("B");
      if (inputB && inputB.connection && rightBlock.outputConnection) {
        inputB.connection.connect(rightBlock.outputConnection);
      }
    }

    return block;
  }

  private createOrBlock(
    left: ASTNode,
    right: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("or");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect left block
    const leftBlock = this.createBlock(left, 0, 0);
    if (leftBlock) {
      const inputA = block.getInput("A");
      if (inputA && inputA.connection && leftBlock.outputConnection) {
        inputA.connection.connect(leftBlock.outputConnection);
      }
    }

    // Create and connect right block
    const rightBlock = this.createBlock(right, 0, 0);
    if (rightBlock) {
      const inputB = block.getInput("B");
      if (inputB && inputB.connection && rightBlock.outputConnection) {
        inputB.connection.connect(rightBlock.outputConnection);
      }
    }

    return block;
  }

  private createTimelockBlock(
    blockheight: number,
    doExpr: ASTNode,
    elseExpr: ASTNode | undefined,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("timelock");
    block.setFieldValue(blockheight.toString(), "blockheight");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect DO block
    const doBlock = this.createBlock(doExpr, 0, 0);
    if (doBlock) {
      const inputDo = block.getInput("DO");
      if (inputDo && inputDo.connection && doBlock.outputConnection) {
        inputDo.connection.connect(doBlock.outputConnection);
      }
    }

    // Create and connect ELSE block
    if (elseExpr) {
      const elseBlock = this.createBlock(elseExpr, 0, 0);
      if (elseBlock) {
        const inputElse = block.getInput("ELSE");
        if (inputElse && inputElse.connection && elseBlock.outputConnection) {
          inputElse.connection.connect(elseBlock.outputConnection);
        }
      }
    }

    return block;
  }

  private createThresholdBlock(
    min: number,
    keys: string[],
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("threshold");
    block.setFieldValue(min.toString(), "min");
    block.setFieldValue(keys.length.toString(), "max");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create key blocks and stack them
    let previousBlock: Blockly.Block | null = null;
    for (const key of keys) {
      const keyBlock = this.workspace.newBlock("public_key_threshold");
      keyBlock.setFieldValue(key, "key");
      keyBlock.initSvg();
      keyBlock.render();

      if (previousBlock) {
        // Connect to previous key block
        if (previousBlock.nextConnection && keyBlock.previousConnection) {
          previousBlock.nextConnection.connect(keyBlock.previousConnection);
        }
      } else {
        // Connect first key to threshold's KEYS input
        const keysInput = block.getInput("KEYS");
        if (keysInput && keysInput.connection && keyBlock.previousConnection) {
          keysInput.connection.connect(keyBlock.previousConnection);
        }
      }
      previousBlock = keyBlock;
    }

    return block;
  }

  private createSelfBoxBlock(x: number, y: number): Blockly.Block | null {
    const block = this.workspace.newBlock("self_box");
    block.initSvg();
    block.render();
    block.moveBy(x, y);
    return block;
  }

  private createBoxValueBlock(
    box: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("box_value");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect box block
    const boxBlock = this.createBlock(box, 0, 0);
    if (boxBlock) {
      const inputBox = block.getInput("BOX");
      if (inputBox && inputBox.connection && boxBlock.outputConnection) {
        inputBox.connection.connect(boxBlock.outputConnection);
      }
    }

    return block;
  }

  private createBoxCreationHeightBlock(
    box: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("box_creation_height");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect box block
    const boxBlock = this.createBlock(box, 0, 0);
    if (boxBlock) {
      const inputBox = block.getInput("BOX");
      if (inputBox && inputBox.connection && boxBlock.outputConnection) {
        inputBox.connection.connect(boxBlock.outputConnection);
      }
    }

    return block;
  }

  private createMathOperationBlock(
    left: ASTNode,
    op: string,
    right: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("math_operation");
    block.setFieldValue(op, "OP");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect left block
    const leftBlock = this.createBlock(left, 0, 0);
    if (leftBlock) {
      const inputLeft = block.getInput("LEFT");
      if (inputLeft && inputLeft.connection && leftBlock.outputConnection) {
        inputLeft.connection.connect(leftBlock.outputConnection);
      }
    }

    // Create and connect right block
    const rightBlock = this.createBlock(right, 0, 0);
    if (rightBlock) {
      const inputRight = block.getInput("RIGHT");
      if (inputRight && inputRight.connection && rightBlock.outputConnection) {
        inputRight.connection.connect(rightBlock.outputConnection);
      }
    }

    return block;
  }

  private createComparisonBlock(
    left: ASTNode,
    op: string,
    right: ASTNode,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("comparison");
    block.setFieldValue(op, "OP");
    block.initSvg();
    block.render();
    block.moveBy(x, y);

    // Create and connect left block
    const leftBlock = this.createBlock(left, 0, 0);
    if (leftBlock) {
      const inputLeft = block.getInput("LEFT");
      if (inputLeft && inputLeft.connection && leftBlock.outputConnection) {
        inputLeft.connection.connect(leftBlock.outputConnection);
      }
    }

    // Create and connect right block
    const rightBlock = this.createBlock(right, 0, 0);
    if (rightBlock) {
      const inputRight = block.getInput("RIGHT");
      if (inputRight && inputRight.connection && rightBlock.outputConnection) {
        inputRight.connection.connect(rightBlock.outputConnection);
      }
    }

    return block;
  }

  private createNumberBlock(
    value: number,
    x: number,
    y: number
  ): Blockly.Block | null {
    const block = this.workspace.newBlock("number_constant");
    block.setFieldValue(value.toString(), "VALUE");
    block.initSvg();
    block.render();
    block.moveBy(x, y);
    return block;
  }

  private createHeightBlock(x: number, y: number): Blockly.Block | null {
    const block = this.workspace.newBlock("height");
    block.initSvg();
    block.render();
    block.moveBy(x, y);
    return block;
  }
}

/**
 * Import ErgoScript code into workspace as blocks
 */
export function importCodeToBlocks(
  workspace: Blockly.WorkspaceSvg,
  code: string,
  parser: { parse: (code: string) => ASTNode | null }
): boolean {
  const ast = parser.parse(code);

  if (!ast) {
    console.error("Failed to parse ErgoScript code");
    return false;
  }

  // Clear existing blocks
  workspace.clear();

  // Build blocks from AST
  const builder = new BlockBuilder(workspace);
  const rootBlock = builder.buildFromAST(ast);

  return rootBlock !== null;
}
