/**
 * ErgoScript Compiler and Validator
 * Uses Fleet SDK to compile and validate ErgoScript
 */

import { compile } from "@fleet-sdk/compiler";

// Example scripts that work with the visual block editor
const EXAMPLE_SCRIPTS = {
  simplePK: `
    sigmaProp(PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA"))
  `,

  andLogic: `
    {
      val pk1 = PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA")
      val pk2 = PK("9hPM7eY1J6TuSZVVxU9SKz4NTthPV5jBKcPhB9UZA9NKbpTXDcT")
      sigmaProp(pk1 && pk2)
    }
  `,

  orLogic: `
    {
      val alice = PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA")
      val bob = PK("9hPM7eY1J6TuSZVVxU9SKz4NTthPV5jBKcPhB9UZA9NKbpTXDcT")
      sigmaProp(alice || bob)
    }
  `,

  heightCheck: `
    {
      sigmaProp(HEIGHT > 500000)
    }
  `,

  boxValue: `
    {
      sigmaProp(SELF.value >= 1000000L)
    }
  `,

  timelock: `
    {
      val owner = PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA")
      val deadline = 600000
      sigmaProp(owner || HEIGHT > deadline)
    }
  `,

  multisig2of3: `
    {
      val pk1 = PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA")
      val pk2 = PK("9hPM7eY1J6TuSZVVxU9SKz4NTthPV5jBKcPhB9UZA9NKbpTXDcT")
      val pk3 = PK("9g1p6UU8XoNjVMqBcSfMEQT8EXKqAYACWCBKiN5h6UpS8CVEJ3Q")
      sigmaProp(atLeast(2, Coll(pk1, pk2, pk3)))
    }
  `,
};

async function compileScript(
  script: string,
  name: string
): Promise<{ success: boolean; address?: string; error?: string }> {
  try {
    console.log(`\n📝 Compiling: ${name}`);
    console.log("─".repeat(50));

    const result = compile(script);

    console.log("✅ Compilation successful!");
    console.log(`   ErgoTree: ${result.toHex().substring(0, 50)}...`);

    return { success: true, address: result.toHex() };
  } catch (error) {
    console.log("❌ Compilation failed!");
    console.log(`   Error: ${error instanceof Error ? error.message : error}`);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  console.log("🔧 ErgoScript Compiler & Validator");
  console.log("═".repeat(50));
  console.log("Using Fleet SDK to compile and validate scripts\n");

  const results: { name: string; success: boolean; error?: string }[] = [];

  for (const [name, script] of Object.entries(EXAMPLE_SCRIPTS)) {
    const result = await compileScript(script, name);
    results.push({ name, ...result });
  }

  // Summary
  console.log("\n" + "═".repeat(50));
  console.log("📊 SUMMARY");
  console.log("═".repeat(50));

  const successful = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;

  console.log(`✅ Successful: ${successful}`);
  console.log(`❌ Failed: ${failed}`);

  if (failed > 0) {
    console.log("\nFailed scripts:");
    results
      .filter((r) => !r.success)
      .forEach((r) => {
        console.log(`  - ${r.name}: ${r.error}`);
      });
  }
}

main().catch(console.error);
