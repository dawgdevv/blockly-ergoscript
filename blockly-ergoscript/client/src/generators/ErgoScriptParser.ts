/**
 * ErgoScript Parser
 * Parses ErgoScript code into an Abstract Syntax Tree (AST)
 * that can be used to generate Blockly blocks
 */

export type ASTNode =
  | { type: "public_key"; key: string }
  | { type: "and"; left: ASTNode; right: ASTNode }
  | { type: "or"; left: ASTNode; right: ASTNode }
  | {
      type: "timelock";
      blockheight: number;
      doExpr: ASTNode;
      elseExpr?: ASTNode;
    }
  | { type: "threshold"; min: number; keys: string[] }
  | { type: "self_box" }
  | { type: "box_value"; box: ASTNode }
  | { type: "box_creation_height"; box: ASTNode }
  | { type: "comparison"; left: ASTNode; op: string; right: ASTNode }
  | { type: "math_operation"; left: ASTNode; op: string; right: ASTNode }
  | { type: "number_constant"; value: number }
  | { type: "height" }
  | { type: "boolean"; value: boolean }
  | { type: "unknown"; raw: string };

/**
 * Tokenizer for ErgoScript
 */
class Tokenizer {
  private pos = 0;
  private tokens: string[] = [];

  constructor(private code: string) {
    this.tokenize();
  }

  private tokenize(): void {
    // Regex to match tokens:
    // - Strings: "..."
    // - Keywords/Identifiers: val, sigmaProp, PK, HEIGHT, SELF, creationInfo, _1, etc.
    // - Operators: &&, ||, ==, !=, >=, <=, >, <, +, -, *, /, =
    // - Punctuation: (, ), {, }, ,, .
    // - Numbers: 123, 123L
    const regex =
      /\s*(val|sigmaProp|PK|HEIGHT|SELF|creationInfo|_1|atLeast|Coll|if|else|&&|\|\||==|!=|>=|<=|>|<|\(|\)|\{|\}|,|=|\+|-|\*|\/|\.|"[^"]*"|\d+L?|\b\w+\b)\s*/g;

    const matches = [];
    let match;
    while ((match = regex.exec(this.code)) !== null) {
      if (match[1]) {
        matches.push(match[1]);
      }
    }
    this.tokens = matches;
  }

  peek(): string | undefined {
    return this.tokens[this.pos];
  }

  next(): string | undefined {
    return this.tokens[this.pos++];
  }

  hasMore(): boolean {
    return this.pos < this.tokens.length;
  }
}

/**
 * Parser for ErgoScript
 */
export class ErgoScriptParser {
  private tokenizer!: Tokenizer;
  private variables: Map<string, ASTNode> = new Map();

  /**
   * Parse ErgoScript code into AST
   */
  parse(code: string): ASTNode | null {
    this.tokenizer = new Tokenizer(code);
    this.variables.clear();

    try {
      return this.parseStatements();
    } catch (e) {
      console.error("Parse error:", e);
      return null;
    }
  }

  private parseStatements(): ASTNode | null {
    let lastExpr: ASTNode | null = null;

    while (this.tokenizer.hasMore()) {
      const token = this.tokenizer.peek();

      if (token === "val") {
        this.parseAssignment();
      } else {
        lastExpr = this.parseExpression();
      }
    }

    return lastExpr;
  }

  private parseAssignment(): void {
    this.tokenizer.next(); // consume val
    const name = this.tokenizer.next(); // identifier

    if (this.tokenizer.peek() === "=") {
      this.tokenizer.next(); // consume =
      const expr = this.parseExpression();
      if (name && expr) {
        this.variables.set(name, expr);
      }
    }
  }

  private parseExpression(): ASTNode {
    return this.parseOr();
  }

  private parseOr(): ASTNode {
    let left = this.parseAnd();

    while (this.tokenizer.peek() === "||") {
      this.tokenizer.next(); // consume ||
      const right = this.parseAnd();
      left = { type: "or", left, right };
    }

    return left;
  }

  private parseAnd(): ASTNode {
    let left = this.parseComparison();

    while (this.tokenizer.peek() === "&&") {
      this.tokenizer.next(); // consume &&
      const right = this.parseComparison();
      left = { type: "and", left, right };
    }

    return left;
  }

  private parseComparison(): ASTNode {
    const left = this.parseMath();

    const ops = ["==", "!=", ">=", "<=", ">", "<"];
    if (this.tokenizer.peek() && ops.includes(this.tokenizer.peek()!)) {
      const op = this.tokenizer.next()!;
      const right = this.parseMath();

      const opMap: Record<string, string> = {
        "==": "EQ",
        "!=": "NEQ",
        ">": "GT",
        ">=": "GTE",
        "<": "LT",
        "<=": "LTE",
      };

      return { type: "comparison", left, op: opMap[op], right };
    }

    return left;
  }

  private parseMath(): ASTNode {
    let left = this.parseTerm();

    while (this.tokenizer.peek() === "+" || this.tokenizer.peek() === "-") {
      const op = this.tokenizer.next()!;
      const right = this.parseTerm();

      const opMap: Record<string, string> = {
        "+": "ADD",
        "-": "SUB",
      };

      left = { type: "math_operation", left, op: opMap[op], right };
    }

    return left;
  }

  private parseTerm(): ASTNode {
    let left = this.parsePrimary();

    while (this.tokenizer.peek() === "*" || this.tokenizer.peek() === "/") {
      const op = this.tokenizer.next()!;
      const right = this.parsePrimary();

      const opMap: Record<string, string> = {
        "*": "MUL",
        "/": "DIV",
      };

      left = { type: "math_operation", left, op: opMap[op], right };
    }

    return left;
  }

  private parsePrimary(): ASTNode {
    const token = this.tokenizer.peek();

    if (!token) {
      return { type: "unknown", raw: "" };
    }

    // sigmaProp
    if (token === "sigmaProp") {
      this.tokenizer.next();
      if (this.tokenizer.peek() === "(") {
        this.tokenizer.next();
        const expr = this.parseExpression();
        if (this.tokenizer.peek() === ")") {
          this.tokenizer.next();
        }
        return expr;
      }
    }

    // PK("...")
    if (token === "PK") {
      this.tokenizer.next();
      if (this.tokenizer.peek() === "(") {
        this.tokenizer.next();
        const keyStr = this.tokenizer.next();
        if (this.tokenizer.peek() === ")") {
          this.tokenizer.next();
        }
        // Strip quotes
        const key = keyStr ? keyStr.replace(/"/g, "") : "";
        return { type: "public_key", key };
      }
    }

    // Boolean literals
    if (token === "true") {
      this.tokenizer.next();
      return { type: "boolean", value: true };
    }
    if (token === "false") {
      this.tokenizer.next();
      return { type: "boolean", value: false };
    }

    // HEIGHT
    if (token === "HEIGHT") {
      this.tokenizer.next();
      return { type: "height" };
    }

    // SELF
    if (token === "SELF") {
      this.tokenizer.next();
      // Check for .creationInfo._1
      if (this.tokenizer.peek() === ".") {
        this.tokenizer.next(); // consume .

        if (this.tokenizer.peek() === "value") {
          this.tokenizer.next(); // consume value
          return { type: "box_value", box: { type: "self_box" } };
        }

        if (this.tokenizer.peek() === "creationInfo") {
          this.tokenizer.next(); // consume creationInfo
          if (this.tokenizer.peek() === ".") {
            this.tokenizer.next(); // consume .
            if (this.tokenizer.peek() === "_1") {
              this.tokenizer.next(); // consume _1
              return { type: "box_creation_height", box: { type: "self_box" } };
            }
          }
        }
      }
      return { type: "self_box" };
    }

    // Number constant (123L or 123)
    if (/^\d+L?$/.test(token)) {
      this.tokenizer.next();
      const value = parseInt(token.replace("L", ""), 10);
      return { type: "number_constant", value };
    }

    // atLeast function for threshold
    if (token === "atLeast") {
      return this.parseAtLeast();
    }

    // if expression for timelock
    if (token === "if") {
      return this.parseIf();
    }

    // Parenthesized expression
    if (token === "(") {
      this.tokenizer.next(); // consume (
      const expr = this.parseExpression();
      if (this.tokenizer.peek() === ")") {
        this.tokenizer.next(); // consume )
      }
      return expr;
    }

    // Block braces
    if (token === "{") {
      this.tokenizer.next(); // consume {
      const expr = this.parseExpression();
      if (this.tokenizer.peek() === "}") {
        this.tokenizer.next(); // consume }
      }
      return expr;
    }

    // Variable lookup
    if (this.variables.has(token)) {
      this.tokenizer.next();
      return this.variables.get(token)!;
    }

    // Unknown token
    this.tokenizer.next();
    return { type: "unknown", raw: token };
  }

  private parseAtLeast(): ASTNode {
    this.tokenizer.next(); // consume atLeast

    if (this.tokenizer.peek() !== "(") {
      return { type: "unknown", raw: "atLeast" };
    }
    this.tokenizer.next(); // consume (

    // Parse min value
    const minToken = this.tokenizer.next();
    const min = parseInt(minToken || "1", 10);

    if (this.tokenizer.peek() === ",") {
      this.tokenizer.next(); // consume ,
    }

    // Parse Coll
    if (this.tokenizer.peek() === "Coll") {
      this.tokenizer.next(); // consume Coll
    }

    if (this.tokenizer.peek() === "(") {
      this.tokenizer.next(); // consume (
    }

    // Parse keys
    const keys: string[] = [];
    while (this.tokenizer.peek() && this.tokenizer.peek() !== ")") {
      const keyToken = this.tokenizer.peek();
      if (keyToken?.startsWith("pk")) {
        this.tokenizer.next();
        keys.push(keyToken.slice(2));
      } else if (keyToken?.startsWith("PK")) {
        // Handle PK("...") inside Coll
        this.tokenizer.next(); // PK
        if (this.tokenizer.peek() === "(") this.tokenizer.next();
        const k = this.tokenizer.next();
        if (k) keys.push(k.replace(/"/g, ""));
        if (this.tokenizer.peek() === ")") this.tokenizer.next();
      } else if (keyToken === ",") {
        this.tokenizer.next();
      } else {
        // Try variable lookup for keys
        if (this.variables.has(keyToken!)) {
          const node = this.variables.get(keyToken!);
          if (node && node.type === "public_key") {
            keys.push(node.key);
            this.tokenizer.next();
          } else {
            break;
          }
        } else {
          break;
        }
      }
    }

    // Consume closing parens
    while (this.tokenizer.peek() === ")") {
      this.tokenizer.next();
    }

    return { type: "threshold", min, keys };
  }

  private parseIf(): ASTNode {
    this.tokenizer.next(); // consume if

    if (this.tokenizer.peek() === "(") {
      this.tokenizer.next(); // consume (
    }

    // Parse condition - expect HEIGHT comparison
    let blockheight = 0;

    if (this.tokenizer.peek() === "HEIGHT") {
      this.tokenizer.next(); // consume HEIGHT

      // Skip comparison operator
      const op = this.tokenizer.next();

      // Get blockheight value
      const heightToken = this.tokenizer.next();
      if (heightToken) {
        blockheight = parseInt(heightToken.replace("L", ""), 10);
      }
    }

    if (this.tokenizer.peek() === ")") {
      this.tokenizer.next(); // consume )
    }

    // Parse do block
    if (this.tokenizer.peek() === "{") {
      this.tokenizer.next(); // consume {
    }

    const doExpr = this.parseExpression();

    if (this.tokenizer.peek() === "}") {
      this.tokenizer.next(); // consume }
    }

    // Parse else block
    let elseExpr: ASTNode | undefined;
    if (this.tokenizer.peek() === "else") {
      this.tokenizer.next(); // consume else

      if (this.tokenizer.peek() === "{") {
        this.tokenizer.next(); // consume {
      }

      elseExpr = this.parseExpression();

      if (this.tokenizer.peek() === "}") {
        this.tokenizer.next(); // consume }
      }
    }

    return { type: "timelock", blockheight, doExpr, elseExpr };
  }
}

export const ergoScriptParser = new ErgoScriptParser();
