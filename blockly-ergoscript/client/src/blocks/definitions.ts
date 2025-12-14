import type { BlockDefinition } from "./types";

/**
 * ErgoScript Block Definitions
 * These define the visual blocks available in the Blockly workspace
 */
export const ergoScriptBlocks: BlockDefinition[] = [
  // Public Key Block - for single signature
  {
    type: "public_key",
    message0: "pk %1",
    args0: [
      {
        type: "field_input",
        name: "key",
        text: "1",
      },
    ],
    output: "Boolean",
    colour: 210, // Change from 230 to 210 (bright blue)
    tooltip: "Public key - represents a single signature requirement",
    helpUrl: "https://docs.ergoplatform.com/dev/scs/ergoscript/",
  },

  // AND Block - logical conjunction
  {
    type: "and",
    message0: "%1 && %2",
    args0: [
      {
        type: "input_value",
        name: "A",
        check: "Boolean",
      },
      {
        type: "input_value",
        name: "B",
        check: "Boolean",
      },
    ],
    output: "Boolean",
    colour: 270, // Change from 120 to 270 (purple)
    tooltip: "AND operation - both conditions must be true",
    helpUrl: "",
  },

  // OR Block - logical disjunction
  {
    type: "or",
    message0: "%1 || %2",
    args0: [
      {
        type: "input_value",
        name: "A",
        check: "Boolean",
      },
      {
        type: "input_value",
        name: "B",
        check: "Boolean",
      },
    ],
    output: "Boolean",
    colour: 300, // Change from 210 to 300 (magenta)
    tooltip: "OR operation - at least one condition must be true",
    helpUrl: "",
  },

  // Timelock Block - conditional based on block height
  {
    type: "timelock",
    message0: "blockheight <= %1 do %2 else %3",
    args0: [
      {
        type: "field_number",
        name: "blockheight",
        value: 0,
      },
      {
        type: "input_value",
        name: "DO",
        check: "Boolean",
      },
      {
        type: "input_value",
        name: "ELSE",
        check: "Boolean",
      },
    ],
    output: "Boolean",
    colour: 30, // Change from 45 to 30 (orange)
    tooltip: "Timelock conditional - execute based on blockchain height",
    helpUrl: "",
  },

  // Threshold Block - multi-signature threshold
  {
    type: "threshold",
    message0: "atLeast %1 of %2 keys %3",
    args0: [
      {
        type: "field_number",
        name: "min",
        value: 1,
      },
      {
        type: "field_label",
        name: "max",
        text: "0",
      },
      {
        type: "input_statement",
        name: "KEYS",
        check: "Key",
      },
    ],
    output: "Boolean",
    colour: 330, // Change from 290 to 330 (pink)
    tooltip: "Threshold signature scheme - requires minimum signatures",
    helpUrl: "",
  },

  // Public Key for Threshold - stackable key block
  {
    type: "public_key_threshold",
    message0: "pk %1",
    args0: [
      {
        type: "field_input",
        name: "key",
        text: "1",
      },
    ],
    previousStatement: "Key",
    nextStatement: "Key",
    colour: 210, // Change from 230 to 210
    tooltip: "Public key for threshold - stack multiple for multi-sig",
    helpUrl: "",
  },

  // Self Box Reference
  {
    type: "self_box",
    message0: "SELF",
    output: "Box",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Reference to the current box being spent",
    helpUrl: "",
  },

  // Box Value
  {
    type: "box_value",
    message0: "%1 .value",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
    ],
    output: "Long",
    colour: 180, // Keep or change to 180
    tooltip: "Get the value (in nanoERG) of a box",
    helpUrl: "",
  },

  // Box Creation Height
  {
    type: "box_creation_height",
    message0: "%1 . creationHeight",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
    ],
    output: "Long",
    colour: 65,
    tooltip: "Get the creation height of a box",
    helpUrl: "",
  },

  // Comparison Block
  {
    type: "comparison",
    message0: "%1 %2 %3",
    args0: [
      {
        type: "input_value",
        name: "LEFT",
        check: ["Long", "Int"],
      },
      {
        type: "field_dropdown",
        name: "OP",
        options: [
          ["==", "EQ"],
          ["!=", "NEQ"],
          [">", "GT"],
          [">=", "GTE"],
          ["<", "LT"],
          ["<=", "LTE"],
        ],
      },
      {
        type: "input_value",
        name: "RIGHT",
        check: ["Long", "Int"],
      },
    ],
    output: "Boolean",
    colour: 270, // Change from 120 to 270 (purple)
    tooltip: "Compare two values",
    helpUrl: "",
  },

  // Number constant
  {
    type: "number_constant",
    message0: "%1 L",
    args0: [
      {
        type: "field_number",
        name: "VALUE",
        value: 0,
      },
    ],
    output: "Long",
    colour: 210, // Change from 160 to 210 (blue)
    tooltip: "A Long number constant",
    helpUrl: "",
  },

  // HEIGHT constant
  {
    type: "height",
    message0: "HEIGHT",
    output: "Int",
    colour: 30, // Change from 45 to 30 (orange)
    tooltip: "Current blockchain height",
    helpUrl: "",
  },

  // ============ SIGMA PROP BLOCKS ============

  // sigmaProp - wrap boolean into SigmaProp
  {
    type: "sigma_prop",
    message0: "sigmaProp ( %1 )",
    args0: [
      {
        type: "input_value",
        name: "CONDITION",
        check: "Boolean",
      },
    ],
    output: "SigmaProp",
    colour: 330, // Change from 290 to 330 (pink)
    tooltip: "Convert a boolean condition into a SigmaProp for spending",
    helpUrl: "",
  },

  // proveDlog - create SigmaProp from group element
  {
    type: "prove_dlog",
    message0: "proveDlog ( %1 )",
    args0: [
      {
        type: "input_value",
        name: "GROUP_ELEMENT",
        check: "GroupElement",
      },
    ],
    output: "SigmaProp",
    colour: 330, // Change from 290 to 330 (pink)
    tooltip: "Create a signature proposition from a group element (public key)",
    helpUrl: "",
  },

  // ============ INPUT/OUTPUT BLOCKS ============

  // INPUTS collection
  {
    type: "inputs",
    message0: "INPUTS",
    output: "BoxCollection",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Collection of all input boxes in the transaction",
    helpUrl: "",
  },

  // OUTPUTS collection
  {
    type: "outputs",
    message0: "OUTPUTS",
    output: "BoxCollection",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Collection of all output boxes in the transaction",
    helpUrl: "",
  },

  // Get box by index
  {
    type: "box_at_index",
    message0: "%1 ( %2 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: "BoxCollection",
      },
      {
        type: "field_number",
        name: "INDEX",
        value: 0,
      },
    ],
    output: "Box",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Get a box at a specific index from a collection",
    helpUrl: "",
  },

  // Collection size
  {
    type: "collection_size",
    message0: "%1 .size",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "TokenCollection", "Collection"],
      },
    ],
    output: "Int",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Get the size of a collection",
    helpUrl: "",
  },

  // ============ BOX PROPERTY BLOCKS ============

  // Box ID
  {
    type: "box_id",
    message0: "%1 .id",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
    ],
    output: "ByteArray",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Get the unique ID of a box",
    helpUrl: "",
  },

  // Box propositionBytes
  {
    type: "box_proposition_bytes",
    message0: "%1 .propositionBytes",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
    ],
    output: "ByteArray",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Get the proposition bytes (script) of a box",
    helpUrl: "",
  },

  // Box tokens
  {
    type: "box_tokens",
    message0: "%1 .tokens",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
    ],
    output: "TokenCollection",
    colour: 180, // Change from 65 to 180 (teal)
    tooltip: "Get all tokens in a box",
    helpUrl: "",
  },

  // ============ REGISTER BLOCKS ============

  // Register access
  {
    type: "register",
    message0: "%1 .R %2 [ %3 ]",
    args0: [
      {
        type: "input_value",
        name: "BOX",
        check: "Box",
      },
      {
        type: "field_dropdown",
        name: "REG",
        options: [
          ["4", "4"],
          ["5", "5"],
          ["6", "6"],
          ["7", "7"],
          ["8", "8"],
          ["9", "9"],
        ],
      },
      {
        type: "field_dropdown",
        name: "TYPE",
        options: [
          ["Long", "Long"],
          ["Int", "Int"],
          ["Coll[Byte]", "Coll[Byte]"],
          ["SigmaProp", "SigmaProp"],
          ["GroupElement", "GroupElement"],
        ],
      },
    ],
    output: "Option",
    colour: 60, // Change from 180 to 60 (yellow)
    tooltip: "Access a register (R4-R9) of a box with specified type",
    helpUrl: "",
  },

  // Option get
  {
    type: "option_get",
    message0: "%1 .get",
    args0: [
      {
        type: "input_value",
        name: "OPTION",
        check: "Option",
      },
    ],
    output: null,
    colour: 60, // Change from 180 to 60 (yellow)
    tooltip: "Get the value from an Option (throws if empty)",
    helpUrl: "",
  },

  // Option isDefined
  {
    type: "option_is_defined",
    message0: "%1 .isDefined",
    args0: [
      {
        type: "input_value",
        name: "OPTION",
        check: "Option",
      },
    ],
    output: "Boolean",
    colour: 60, // Change from 180 to 60 (yellow)
    tooltip: "Check if an Option has a value",
    helpUrl: "",
  },

  // Option getOrElse
  {
    type: "option_get_or_else",
    message0: "%1 .getOrElse ( %2 )",
    args0: [
      {
        type: "input_value",
        name: "OPTION",
        check: "Option",
      },
      {
        type: "input_value",
        name: "DEFAULT",
      },
    ],
    output: null,
    colour: 60, // Change from 180 to 60 (yellow)
    tooltip: "Get the value from an Option or return default if empty",
    helpUrl: "",
  },

  // ============ TOKEN BLOCKS ============

  // Token at index
  {
    type: "token_at_index",
    message0: "%1 ( %2 )",
    args0: [
      {
        type: "input_value",
        name: "TOKENS",
        check: "TokenCollection",
      },
      {
        type: "field_number",
        name: "INDEX",
        value: 0,
      },
    ],
    output: "Token",
    colour: 120, // Change from 330 to 120 (green)
    tooltip: "Get token at index (returns (tokenId, amount) pair)",
    helpUrl: "",
  },

  // Token ID (first element of pair)
  {
    type: "token_id",
    message0: "%1 ._1",
    args0: [
      {
        type: "input_value",
        name: "TOKEN",
        check: "Token",
      },
    ],
    output: "ByteArray",
    colour: 120, // Change from 330 to 120 (green)
    tooltip: "Get the token ID from a token pair",
    helpUrl: "",
  },

  // Token Amount (second element of pair)
  {
    type: "token_amount",
    message0: "%1 ._2",
    args0: [
      {
        type: "input_value",
        name: "TOKEN",
        check: "Token",
      },
    ],
    output: "Long",
    colour: 120, // Change from 330 to 120 (green)
    tooltip: "Get the token amount from a token pair",
    helpUrl: "",
  },

  // ============ ARITHMETIC BLOCKS ============

  // Math operations
  {
    type: "math_operation",
    message0: "%1 %2 %3",
    args0: [
      {
        type: "input_value",
        name: "LEFT",
        check: ["Long", "Int"],
      },
      {
        type: "field_dropdown",
        name: "OP",
        options: [
          ["+", "ADD"],
          ["-", "SUB"],
          ["*", "MUL"],
          ["/", "DIV"],
          ["%", "MOD"],
        ],
      },
      {
        type: "input_value",
        name: "RIGHT",
        check: ["Long", "Int"],
      },
    ],
    output: "Long",
    colour: 210, // Change from 160 to 210 (blue)
    tooltip: "Arithmetic operation on two numbers",
    helpUrl: "",
  },

  // Min
  {
    type: "math_min",
    message0: "min ( %1 , %2 )",
    args0: [
      {
        type: "input_value",
        name: "A",
        check: ["Long", "Int"],
      },
      {
        type: "input_value",
        name: "B",
        check: ["Long", "Int"],
      },
    ],
    output: "Long",
    colour: 210, // Change from 160 to 210 (blue)
    tooltip: "Return the minimum of two values",
    helpUrl: "",
  },

  // Max
  {
    type: "math_max",
    message0: "max ( %1 , %2 )",
    args0: [
      {
        type: "input_value",
        name: "A",
        check: ["Long", "Int"],
      },
      {
        type: "input_value",
        name: "B",
        check: ["Long", "Int"],
      },
    ],
    output: "Long",
    colour: 210, // Change from 160 to 210 (blue)
    tooltip: "Return the maximum of two values",
    helpUrl: "",
  },

  // ============ COLLECTION OPERATIONS ============

  // exists
  {
    type: "collection_exists",
    message0: "%1 .exists ( %2 => %3 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "Collection"],
      },
      {
        type: "field_input",
        name: "VAR",
        text: "box",
      },
      {
        type: "input_value",
        name: "PREDICATE",
        check: "Boolean",
      },
    ],
    output: "Boolean",
    colour: 270, // Change from 210 to 270 (purple)
    tooltip: "Check if any element in collection satisfies the predicate",
    helpUrl: "",
  },

  // forall
  {
    type: "collection_forall",
    message0: "%1 .forall ( %2 => %3 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "Collection"],
      },
      {
        type: "field_input",
        name: "VAR",
        text: "box",
      },
      {
        type: "input_value",
        name: "PREDICATE",
        check: "Boolean",
      },
    ],
    output: "Boolean",
    colour: 270, // Change from 210 to 270 (purple)
    tooltip: "Check if all elements in collection satisfy the predicate",
    helpUrl: "",
  },

  // filter
  {
    type: "collection_filter",
    message0: "%1 .filter ( %2 => %3 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "Collection"],
      },
      {
        type: "field_input",
        name: "VAR",
        text: "box",
      },
      {
        type: "input_value",
        name: "PREDICATE",
        check: "Boolean",
      },
    ],
    output: "Collection",
    colour: 270, // Change from 210 to 270 (purple)
    tooltip: "Filter collection to elements that satisfy the predicate",
    helpUrl: "",
  },

  // map
  {
    type: "collection_map",
    message0: "%1 .map ( %2 => %3 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "Collection"],
      },
      {
        type: "field_input",
        name: "VAR",
        text: "box",
      },
      {
        type: "input_value",
        name: "EXPRESSION",
      },
    ],
    output: "Collection",
    colour: 270, // Change from 210 to 270 (purple)
    tooltip: "Transform each element in the collection",
    helpUrl: "",
  },

  // fold
  {
    type: "collection_fold",
    message0: "%1 .fold ( %2 ) ( ( %3 , %4 ) => %5 )",
    args0: [
      {
        type: "input_value",
        name: "COLLECTION",
        check: ["BoxCollection", "Collection"],
      },
      {
        type: "input_value",
        name: "INITIAL",
      },
      {
        type: "field_input",
        name: "ACC",
        text: "acc",
      },
      {
        type: "field_input",
        name: "VAR",
        text: "box",
      },
      {
        type: "input_value",
        name: "EXPRESSION",
      },
    ],
    output: null,
    colour: 270, // Change from 210 to 270 (purple)
    tooltip: "Fold/reduce collection into a single value",
    helpUrl: "",
  },

  // ============ CRYPTO BLOCKS ============

  // Blake2b256 hash
  {
    type: "blake2b256",
    message0: "blake2b256 ( %1 )",
    args0: [
      {
        type: "input_value",
        name: "DATA",
        check: "ByteArray",
      },
    ],
    output: "ByteArray",
    colour: 240, // Change from 0 to 240 (dark blue)
    tooltip: "Compute Blake2b256 hash of data",
    helpUrl: "",
  },

  // SHA256 hash
  {
    type: "sha256",
    message0: "sha256 ( %1 )",
    args0: [
      {
        type: "input_value",
        name: "DATA",
        check: "ByteArray",
      },
    ],
    output: "ByteArray",
    colour: 240, // Change from 0 to 240 (dark blue)
    tooltip: "Compute SHA256 hash of data",
    helpUrl: "",
  },

  // ============ BYTE ARRAY BLOCKS ============

  // Byte array literal (hex)
  {
    type: "byte_array_hex",
    message0: 'fromBase16 ( " %1 " )',
    args0: [
      {
        type: "field_input",
        name: "HEX",
        text: "deadbeef",
      },
    ],
    output: "ByteArray",
    colour: 240, // Change from 0 to 240 (dark blue)
    tooltip: "Create byte array from hex string",
    helpUrl: "",
  },

  // Byte array comparison
  {
    type: "byte_array_equals",
    message0: "%1 == %2",
    args0: [
      {
        type: "input_value",
        name: "LEFT",
        check: "ByteArray",
      },
      {
        type: "input_value",
        name: "RIGHT",
        check: "ByteArray",
      },
    ],
    output: "Boolean",
    colour: 240, // Change from 0 to 240 (dark blue)
    tooltip: "Compare two byte arrays for equality",
    helpUrl: "",
  },

  // ============ CONTEXT BLOCKS ============

  // Context - minerPubKey
  {
    type: "miner_pubkey",
    message0: "minerPubKey",
    output: "ByteArray",
    colour: 30, // Change from 45 to 30
    tooltip: "Public key of the miner (only in coinbase)",
    helpUrl: "",
  },

  // Context - preHeader
  {
    type: "pre_header",
    message0: "CONTEXT.preHeader",
    output: "PreHeader",
    colour: 30, // Change from 45 to 30
    tooltip: "Pre-header of the current block",
    helpUrl: "",
  },

  // Context - dataInputs
  {
    type: "data_inputs",
    message0: "CONTEXT.dataInputs",
    output: "BoxCollection",
    colour: 30, // Change from 45 to 30
    tooltip: "Data inputs (read-only boxes) in the transaction",
    helpUrl: "",
  },

  // ============ VARIABLE BLOCKS ============

  // val declaration
  {
    type: "val_declaration",
    message0: "val %1 = %2",
    args0: [
      {
        type: "field_input",
        name: "NAME",
        text: "myVar",
      },
      {
        type: "input_value",
        name: "VALUE",
      },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: 60, // Keep 60 (yellow)
    tooltip: "Declare a named value",
    helpUrl: "",
  },

  // Variable reference
  {
    type: "variable_ref",
    message0: "%1",
    args0: [
      {
        type: "field_input",
        name: "NAME",
        text: "myVar",
      },
    ],
    output: null,
    colour: 60, // Keep 60 (yellow)
    tooltip: "Reference a previously declared variable",
    helpUrl: "",
  },
];

/**
 * Get block definitions as JSON array for Blockly registration
 */
export function getBlockDefinitions(): BlockDefinition[] {
  return ergoScriptBlocks;
}

/**
 * Generate toolbox configuration from blocks
 */
export function generateToolbox() {
  return {
    kind: "categoryToolbox",
    contents: [
      {
        kind: "category",
        name: "Signatures",
        colour: 290,
        contents: [
          { kind: "block", type: "public_key" },
          { kind: "block", type: "sigma_prop" },
          { kind: "block", type: "prove_dlog" },
          { kind: "block", type: "threshold" },
          { kind: "block", type: "public_key_threshold" },
        ],
      },
      {
        kind: "category",
        name: "Logic",
        colour: 210,
        contents: [
          { kind: "block", type: "and" },
          { kind: "block", type: "or" },
          { kind: "block", type: "comparison" },
          { kind: "block", type: "byte_array_equals" },
        ],
      },
      {
        kind: "category",
        name: "Boxes & Context",
        colour: 65,
        contents: [
          { kind: "block", type: "self_box" },
          { kind: "block", type: "inputs" },
          { kind: "block", type: "outputs" },
          { kind: "block", type: "data_inputs" },
          { kind: "block", type: "box_at_index" },
          { kind: "block", type: "box_value" },
          { kind: "block", type: "box_creation_height" },
          { kind: "block", type: "box_id" },
          { kind: "block", type: "box_proposition_bytes" },
          { kind: "block", type: "box_tokens" },
          { kind: "block", type: "collection_size" },
        ],
      },
      {
        kind: "category",
        name: "Registers",
        colour: 180,
        contents: [
          { kind: "block", type: "register" },
          { kind: "block", type: "option_get" },
          { kind: "block", type: "option_get_or_else" },
          { kind: "block", type: "option_is_defined" },
        ],
      },
      {
        kind: "category",
        name: "Tokens",
        colour: 330,
        contents: [
          { kind: "block", type: "token_at_index" },
          { kind: "block", type: "token_id" },
          { kind: "block", type: "token_amount" },
        ],
      },
      {
        kind: "category",
        name: "Collections",
        colour: 210,
        contents: [
          { kind: "block", type: "collection_exists" },
          { kind: "block", type: "collection_forall" },
          { kind: "block", type: "collection_filter" },
          { kind: "block", type: "collection_map" },
          { kind: "block", type: "collection_fold" },
        ],
      },
      {
        kind: "category",
        name: "Math",
        colour: 160,
        contents: [
          { kind: "block", type: "number_constant" },
          { kind: "block", type: "math_operation" },
          { kind: "block", type: "math_min" },
          { kind: "block", type: "math_max" },
        ],
      },
      {
        kind: "category",
        name: "Time & Height",
        colour: 45,
        contents: [
          { kind: "block", type: "height" },
          { kind: "block", type: "timelock" },
          { kind: "block", type: "pre_header" },
          { kind: "block", type: "miner_pubkey" },
        ],
      },
      {
        kind: "category",
        name: "Crypto",
        colour: 0,
        contents: [
          { kind: "block", type: "blake2b256" },
          { kind: "block", type: "sha256" },
          { kind: "block", type: "byte_array_hex" },
        ],
      },
      {
        kind: "category",
        name: "Variables",
        colour: 60,
        contents: [
          { kind: "block", type: "val_declaration" },
          { kind: "block", type: "variable_ref" },
        ],
      },
    ],
  };
}
