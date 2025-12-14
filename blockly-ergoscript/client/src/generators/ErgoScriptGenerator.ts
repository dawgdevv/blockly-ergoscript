import * as Blockly from "blockly/core";

/**
 * ErgoScript Code Generator
 * Converts Blockly workspace blocks into ErgoScript code
 */
export class ErgoScriptGenerator extends Blockly.Generator {
  private uniqueKeys: Set<string> = new Set();

  // Operator precedence levels
  static readonly ORDER_ATOMIC = 0;
  static readonly ORDER_MEMBER = 1;
  static readonly ORDER_FUNCTION_CALL = 2;
  static readonly ORDER_UNARY = 3;
  static readonly ORDER_MULTIPLICATIVE = 4;
  static readonly ORDER_ADDITIVE = 5;
  static readonly ORDER_RELATIONAL = 6;
  static readonly ORDER_EQUALITY = 7;
  static readonly ORDER_LOGICAL_AND = 8;
  static readonly ORDER_LOGICAL_OR = 9;
  static readonly ORDER_CONDITIONAL = 10;
  static readonly ORDER_NONE = 99;

  constructor() {
    super("ErgoScript");
    this.INDENT = "  ";
    this.registerBlockGenerators();
  }

  /**
   * Initialize generator before code generation
   */
  init(_workspace: Blockly.Workspace): void {
    this.uniqueKeys = new Set();
  }

  /**
   * Finalize generated code with proper ErgoScript structure
   */
  finish(code: string): string {
    const uniqueKeysArray = Array.from(this.uniqueKeys)
      .map((k, i) => `  val ${k} = SELF.R4[Coll[SigmaProp]].get(${i})`)
      .join("\n");

    const indentedCode = code
      .split("\n")
      .map((line) => "  " + line)
      .join("\n");

    return `{\n${uniqueKeysArray}${
      uniqueKeysArray ? "\n\n" : ""
    }${indentedCode}\n}`;
  }

  /**
   * Generate code with proper scrubbing of nested blocks
   */
  scrub_(block: Blockly.Block, code: string, thisOnly?: boolean): string {
    const nextBlock = block.nextConnection?.targetBlock();
    if (nextBlock && !thisOnly) {
      return code + "\n" + this.blockToCode(nextBlock);
    }
    return code;
  }

  /**
   * Register all block code generators
   */
  private registerBlockGenerators(): void {
    // Public Key
    this.forBlock["public_key"] = (block: Blockly.Block) => {
      const key = block.getFieldValue("key");
      const code = `pk${key}`;
      this.uniqueKeys.add(code);
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // Public Key for Threshold
    this.forBlock["public_key_threshold"] = (block: Blockly.Block) => {
      const key = block.getFieldValue("key");
      const code = `pk${key}`;
      this.uniqueKeys.add(code);
      return code;
    };

    // AND operation
    this.forBlock["and"] = (block: Blockly.Block) => {
      const valueA =
        this.valueToCode(block, "A", ErgoScriptGenerator.ORDER_LOGICAL_AND) ||
        "true";
      const valueB =
        this.valueToCode(block, "B", ErgoScriptGenerator.ORDER_LOGICAL_AND) ||
        "true";
      const code = `${valueA} && ${valueB}`;
      return [code, ErgoScriptGenerator.ORDER_LOGICAL_AND];
    };

    // OR operation
    this.forBlock["or"] = (block: Blockly.Block) => {
      const valueA =
        this.valueToCode(block, "A", ErgoScriptGenerator.ORDER_LOGICAL_OR) ||
        "false";
      const valueB =
        this.valueToCode(block, "B", ErgoScriptGenerator.ORDER_LOGICAL_OR) ||
        "false";
      const code = `${valueA} || ${valueB}`;
      return [code, ErgoScriptGenerator.ORDER_LOGICAL_OR];
    };

    // Timelock conditional
    this.forBlock["timelock"] = (block: Blockly.Block) => {
      const blockheight = block.getFieldValue("blockheight");
      const valueDo =
        this.valueToCode(block, "DO", ErgoScriptGenerator.ORDER_NONE) || "true";
      const valueElse = this.valueToCode(
        block,
        "ELSE",
        ErgoScriptGenerator.ORDER_NONE
      );

      let code = `if (HEIGHT <= ${blockheight}) {\n  ${valueDo}\n}`;

      if (valueElse) {
        code += ` else {\n  ${valueElse}\n}`;
      }

      return [code, ErgoScriptGenerator.ORDER_CONDITIONAL];
    };

    // Threshold multi-sig
    this.forBlock["threshold"] = (block: Blockly.Block) => {
      const min = block.getFieldValue("min");

      let max = 0;
      let cb = block.getInputTargetBlock("KEYS");
      const keys: string[] = [];

      while (cb) {
        const key = cb.getFieldValue("key");
        if (key) {
          const keyCode = `pk${key}`;
          keys.push(keyCode);
          this.uniqueKeys.add(keyCode);
          max++;
        }
        cb = cb.getNextBlock();
      }

      // Update the max field display
      block.setFieldValue(max.toString(), "max");

      const keysStr = keys.join(", ");
      const code = `atLeast(${min}, Coll(${keysStr}))`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // SELF box reference
    this.forBlock["self_box"] = () => {
      return ["SELF", ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // Box value accessor
    this.forBlock["box_value"] = (block: Blockly.Block) => {
      const boxCode =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const code = `${boxCode}.value`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Box creation height accessor
    this.forBlock["box_creation_height"] = (block: Blockly.Block) => {
      const boxCode =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const code = `${boxCode}.creationInfo._1`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Math operations
    this.forBlock["math_operation"] = (block: Blockly.Block) => {
      const op = block.getFieldValue("OP");
      const opMap: Record<string, string> = {
        ADD: "+",
        SUB: "-",
        MUL: "*",
        DIV: "/",
      };

      const order =
        op === "MUL" || op === "DIV"
          ? ErgoScriptGenerator.ORDER_MULTIPLICATIVE
          : ErgoScriptGenerator.ORDER_ADDITIVE;

      const left = this.valueToCode(block, "LEFT", order) || "0L";
      const right = this.valueToCode(block, "RIGHT", order) || "0L";

      const code = `${left} ${opMap[op]} ${right}`;
      return [code, order];
    };

    // Comparison operators
    this.forBlock["comparison"] = (block: Blockly.Block) => {
      const left =
        this.valueToCode(block, "LEFT", ErgoScriptGenerator.ORDER_RELATIONAL) ||
        "0L";
      const right =
        this.valueToCode(
          block,
          "RIGHT",
          ErgoScriptGenerator.ORDER_RELATIONAL
        ) || "0L";
      const op = block.getFieldValue("OP");

      const opMap: Record<string, string> = {
        EQ: "==",
        NEQ: "!=",
        GT: ">",
        GTE: ">=",
        LT: "<",
        LTE: "<=",
      };

      const code = `${left} ${opMap[op]} ${right}`;
      return [code, ErgoScriptGenerator.ORDER_RELATIONAL];
    };

    // Number constant
    this.forBlock["number_constant"] = (block: Blockly.Block) => {
      const value = block.getFieldValue("VALUE");
      const code = `${value}L`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // HEIGHT constant
    this.forBlock["height"] = () => {
      return ["HEIGHT", ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // ============ SIGMA PROP BLOCKS ============

    // sigmaProp wrapper
    this.forBlock["sigma_prop"] = (block: Blockly.Block) => {
      const condition =
        this.valueToCode(
          block,
          "CONDITION",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "true";
      const code = `sigmaProp(${condition})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // proveDlog
    this.forBlock["prove_dlog"] = (block: Blockly.Block) => {
      const groupElement =
        this.valueToCode(
          block,
          "GROUP_ELEMENT",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "groupGenerator";
      const code = `proveDlog(${groupElement})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // ============ INPUT/OUTPUT BLOCKS ============

    // INPUTS collection
    this.forBlock["inputs"] = () => {
      return ["INPUTS", ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // OUTPUTS collection
    this.forBlock["outputs"] = () => {
      return ["OUTPUTS", ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // Box at index
    this.forBlock["box_at_index"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const index = block.getFieldValue("INDEX");
      const code = `${collection}(${index})`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // Collection size
    this.forBlock["collection_size"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const code = `${collection}.size`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // ============ BOX PROPERTY BLOCKS ============

    // Box ID
    this.forBlock["box_id"] = (block: Blockly.Block) => {
      const box =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const code = `${box}.id`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Box propositionBytes
    this.forBlock["box_proposition_bytes"] = (block: Blockly.Block) => {
      const box =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const code = `${box}.propositionBytes`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Box tokens
    this.forBlock["box_tokens"] = (block: Blockly.Block) => {
      const box =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const code = `${box}.tokens`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // ============ REGISTER BLOCKS ============

    // Register access
    this.forBlock["register"] = (block: Blockly.Block) => {
      const box =
        this.valueToCode(block, "BOX", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF";
      const reg = block.getFieldValue("REG");
      const type = block.getFieldValue("TYPE");
      const code = `${box}.R${reg}[${type}]`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Option get
    this.forBlock["option_get"] = (block: Blockly.Block) => {
      const option =
        this.valueToCode(block, "OPTION", ErgoScriptGenerator.ORDER_MEMBER) ||
        "None";
      const code = `${option}.get`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Option isDefined
    this.forBlock["option_is_defined"] = (block: Blockly.Block) => {
      const option =
        this.valueToCode(block, "OPTION", ErgoScriptGenerator.ORDER_MEMBER) ||
        "None";
      const code = `${option}.isDefined`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Option getOrElse
    this.forBlock["option_get_or_else"] = (block: Blockly.Block) => {
      const option =
        this.valueToCode(block, "OPTION", ErgoScriptGenerator.ORDER_MEMBER) ||
        "None";
      const defaultVal =
        this.valueToCode(
          block,
          "DEFAULT",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "0L";
      const code = `${option}.getOrElse(${defaultVal})`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // ============ TOKEN BLOCKS ============

    // Token at index
    this.forBlock["token_at_index"] = (block: Blockly.Block) => {
      const tokens =
        this.valueToCode(block, "TOKENS", ErgoScriptGenerator.ORDER_MEMBER) ||
        "SELF.tokens";
      const index = block.getFieldValue("INDEX");
      const code = `${tokens}(${index})`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // Token ID (_1)
    this.forBlock["token_id"] = (block: Blockly.Block) => {
      const token =
        this.valueToCode(block, "TOKEN", ErgoScriptGenerator.ORDER_MEMBER) ||
        "token";
      const code = `${token}._1`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // Token Amount (_2)
    this.forBlock["token_amount"] = (block: Blockly.Block) => {
      const token =
        this.valueToCode(block, "TOKEN", ErgoScriptGenerator.ORDER_MEMBER) ||
        "token";
      const code = `${token}._2`;
      return [code, ErgoScriptGenerator.ORDER_MEMBER];
    };

    // ============ ARITHMETIC BLOCKS ============

    // Math operations
    this.forBlock["math_operation"] = (block: Blockly.Block) => {
      const opMap: Record<string, { symbol: string; order: number }> = {
        ADD: { symbol: "+", order: ErgoScriptGenerator.ORDER_ADDITIVE },
        SUB: { symbol: "-", order: ErgoScriptGenerator.ORDER_ADDITIVE },
        MUL: { symbol: "*", order: ErgoScriptGenerator.ORDER_MULTIPLICATIVE },
        DIV: { symbol: "/", order: ErgoScriptGenerator.ORDER_MULTIPLICATIVE },
        MOD: { symbol: "%", order: ErgoScriptGenerator.ORDER_MULTIPLICATIVE },
      };
      const op = block.getFieldValue("OP");
      const { symbol, order } = opMap[op] || {
        symbol: "+",
        order: ErgoScriptGenerator.ORDER_ADDITIVE,
      };

      const left = this.valueToCode(block, "LEFT", order) || "0L";
      const right = this.valueToCode(block, "RIGHT", order) || "0L";
      const code = `${left} ${symbol} ${right}`;
      return [code, order];
    };

    // Min
    this.forBlock["math_min"] = (block: Blockly.Block) => {
      const a =
        this.valueToCode(block, "A", ErgoScriptGenerator.ORDER_FUNCTION_CALL) ||
        "0L";
      const b =
        this.valueToCode(block, "B", ErgoScriptGenerator.ORDER_FUNCTION_CALL) ||
        "0L";
      const code = `min(${a}, ${b})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // Max
    this.forBlock["math_max"] = (block: Blockly.Block) => {
      const a =
        this.valueToCode(block, "A", ErgoScriptGenerator.ORDER_FUNCTION_CALL) ||
        "0L";
      const b =
        this.valueToCode(block, "B", ErgoScriptGenerator.ORDER_FUNCTION_CALL) ||
        "0L";
      const code = `max(${a}, ${b})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // ============ COLLECTION OPERATIONS ============

    // exists
    this.forBlock["collection_exists"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const varName = block.getFieldValue("VAR") || "box";
      const predicate =
        this.valueToCode(block, "PREDICATE", ErgoScriptGenerator.ORDER_NONE) ||
        "true";
      const code = `${collection}.exists({ (${varName}: Box) => ${predicate} })`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // forall
    this.forBlock["collection_forall"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const varName = block.getFieldValue("VAR") || "box";
      const predicate =
        this.valueToCode(block, "PREDICATE", ErgoScriptGenerator.ORDER_NONE) ||
        "true";
      const code = `${collection}.forall({ (${varName}: Box) => ${predicate} })`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // filter
    this.forBlock["collection_filter"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const varName = block.getFieldValue("VAR") || "box";
      const predicate =
        this.valueToCode(block, "PREDICATE", ErgoScriptGenerator.ORDER_NONE) ||
        "true";
      const code = `${collection}.filter({ (${varName}: Box) => ${predicate} })`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // map
    this.forBlock["collection_map"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const varName = block.getFieldValue("VAR") || "box";
      const expression =
        this.valueToCode(block, "EXPRESSION", ErgoScriptGenerator.ORDER_NONE) ||
        "box";
      const code = `${collection}.map({ (${varName}: Box) => ${expression} })`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // fold
    this.forBlock["collection_fold"] = (block: Blockly.Block) => {
      const collection =
        this.valueToCode(
          block,
          "COLLECTION",
          ErgoScriptGenerator.ORDER_MEMBER
        ) || "OUTPUTS";
      const initial =
        this.valueToCode(
          block,
          "INITIAL",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "0L";
      const accName = block.getFieldValue("ACC") || "acc";
      const varName = block.getFieldValue("VAR") || "box";
      const expression =
        this.valueToCode(block, "EXPRESSION", ErgoScriptGenerator.ORDER_NONE) ||
        "acc";
      const code = `${collection}.fold(${initial})({ (${accName}: Long, ${varName}: Box) => ${expression} })`;
      return [code, ErgoScriptGenerator.ORDER_FUNCTION_CALL];
    };

    // ============ CRYPTO BLOCKS ============

    // blake2b256
    this.forBlock["blake2b256"] = (block: Blockly.Block) => {
      const data =
        this.valueToCode(
          block,
          "DATA",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "SELF.propositionBytes";
      const code = `blake2b256(${data})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // sha256
    this.forBlock["sha256"] = (block: Blockly.Block) => {
      const data =
        this.valueToCode(
          block,
          "DATA",
          ErgoScriptGenerator.ORDER_FUNCTION_CALL
        ) || "SELF.propositionBytes";
      const code = `sha256(${data})`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // ============ BYTE ARRAY BLOCKS ============

    // Byte array from hex
    this.forBlock["byte_array_hex"] = (block: Blockly.Block) => {
      const hex = block.getFieldValue("HEX") || "deadbeef";
      const code = `fromBase16("${hex}")`;
      return [code, ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // Byte array equals
    this.forBlock["byte_array_equals"] = (block: Blockly.Block) => {
      const left =
        this.valueToCode(block, "LEFT", ErgoScriptGenerator.ORDER_EQUALITY) ||
        "SELF.id";
      const right =
        this.valueToCode(block, "RIGHT", ErgoScriptGenerator.ORDER_EQUALITY) ||
        "SELF.id";
      const code = `${left} == ${right}`;
      return [code, ErgoScriptGenerator.ORDER_EQUALITY];
    };

    // ============ CONTEXT BLOCKS ============

    // miner pubkey
    this.forBlock["miner_pubkey"] = () => {
      return ["minerPubKey", ErgoScriptGenerator.ORDER_ATOMIC];
    };

    // pre_header
    this.forBlock["pre_header"] = () => {
      return ["CONTEXT.preHeader", ErgoScriptGenerator.ORDER_MEMBER];
    };

    // data_inputs
    this.forBlock["data_inputs"] = () => {
      return ["CONTEXT.dataInputs", ErgoScriptGenerator.ORDER_MEMBER];
    };

    // ============ VARIABLE BLOCKS ============

    // val declaration
    this.forBlock["val_declaration"] = (block: Blockly.Block) => {
      const name = block.getFieldValue("NAME") || "myVar";
      const value =
        this.valueToCode(block, "VALUE", ErgoScriptGenerator.ORDER_NONE) ||
        "0L";
      const code = `val ${name} = ${value}`;
      return code;
    };

    // variable reference
    this.forBlock["variable_ref"] = (block: Blockly.Block) => {
      const name = block.getFieldValue("NAME") || "myVar";
      return [name, ErgoScriptGenerator.ORDER_ATOMIC];
    };
  }

  /**
   * Get unique keys found during generation
   */
  getUniqueKeys(): string[] {
    return Array.from(this.uniqueKeys);
  }

  /**
   * Clear unique keys (useful for testing)
   */
  clearUniqueKeys(): void {
    this.uniqueKeys.clear();
  }
}

// Singleton instance
export const ergoScriptGenerator = new ErgoScriptGenerator();
