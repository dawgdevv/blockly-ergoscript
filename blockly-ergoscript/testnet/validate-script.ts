/**
 * Testnet Transaction Validator
 * Creates and validates transactions on Ergo testnet
 */

import {
  OutputBuilder,
  TransactionBuilder,
  ErgoAddress,
  Network,
} from "@fleet-sdk/core";
import { compile } from "@fleet-sdk/compiler";

// Testnet configuration
const TESTNET_EXPLORER = "https://api-testnet.ergoplatform.com/api/v1";

interface Box {
  boxId: string;
  value: string;
  assets: { tokenId: string; amount: string }[];
  ergoTree: string;
}

/**
 * Get unspent boxes for an address from testnet explorer
 */
async function getBoxes(address: string): Promise<Box[]> {
  const response = await fetch(
    `${TESTNET_EXPLORER}/boxes/unspent/byAddress/${address}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch boxes: ${response.statusText}`);
  }
  return response.json();
}

/**
 * Compile ErgoScript and get the address
 */
function compileToAddress(script: string): string {
  const ergoTree = compile(script);
  const address = ErgoAddress.fromErgoTree(ergoTree, Network.Testnet);
  return address.toString();
}

/**
 * Build a simple transaction to test a contract
 */
async function buildTestTransaction(
  senderAddress: string,
  contractScript: string,
  amountNanoErg: bigint = 1000000n // 0.001 ERG minimum
) {
  console.log("🔧 Building test transaction...\n");

  // Get sender's boxes
  const boxes = await getBoxes(senderAddress);
  if (boxes.length === 0) {
    throw new Error("No boxes found. Get testnet ERG from the faucet first!");
  }

  console.log(`📦 Found ${boxes.length} boxes for sender`);

  // Compile the contract
  const contractAddress = compileToAddress(contractScript);
  console.log(`📝 Contract address: ${contractAddress}`);

  // Build transaction
  const output = new OutputBuilder(amountNanoErg, contractAddress);

  const unsignedTx = new TransactionBuilder(boxes[0].boxId)
    .from(boxes)
    .to([output])
    .sendChangeTo(senderAddress)
    .build();

  console.log("\n✅ Transaction built successfully!");
  console.log(`   Inputs: ${unsignedTx.inputs.length}`);
  console.log(`   Outputs: ${unsignedTx.outputs.length}`);

  return unsignedTx;
}

/**
 * Test a simple script validation flow
 */
async function testScriptValidation() {
  console.log("═".repeat(50));
  console.log("🧪 ErgoScript Testnet Validator");
  console.log("═".repeat(50));
  console.log("\nThis script demonstrates how to:");
  console.log("1. Compile ErgoScript to an address");
  console.log("2. Build transactions targeting that address");
  console.log("3. Validate the script works on testnet\n");

  // Example: Compile a simple PK script
  const simpleScript = `
    sigmaProp(PK("9fRAWhdxEsTcdb8PhGNrZfwqa65zfkuYHAMmkQLcic1gdLSV5vA"))
  `;

  try {
    const address = compileToAddress(simpleScript);
    console.log("✅ Script compiled successfully!");
    console.log(`📍 Testnet address: ${address}`);
    console.log("\n📋 Next steps:");
    console.log("1. Fund this address using the testnet faucet");
    console.log("2. Use Fleet Wallet or dApp to spend from it");
    console.log("3. Verify the transaction on testnet explorer");
  } catch (error) {
    console.log("❌ Compilation failed:", error);
  }
}

// Run if executed directly
testScriptValidation().catch(console.error);

export { getBoxes, compileToAddress, buildTestTransaction };
