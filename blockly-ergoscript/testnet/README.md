# Testing ErgoScript on Testnet

## Prerequisites

1. **Get Testnet ERG**: Visit https://testnet.ergofaucet.org/
2. **Install Fleet Wallet** or use Nautilus Wallet in testnet mode

## Quick Validation Steps

### Step 1: Generate Script

Use your Blockly visual editor to create a contract and copy the generated ErgoScript code.

### Step 2: Compile the Script

Use the Ergo Appkit or online tools to compile your ErgoScript:

```scala
// Example: Compile and get the address
import org.ergoplatform.appkit._

val script = """
{
  val pk1 = SELF.R4[Coll[SigmaProp]].get(0)
  pk1
}
"""

// This would be done in a Scala environment with Appkit
```

### Step 3: Test with Fleet SDK (JavaScript)

Install Fleet SDK:

```bash
npm install @fleet-sdk/core @fleet-sdk/compiler
```

## Using Fleet SDK for Testing

See `validate-script.ts` for a complete example.

## Testnet Resources

- **Testnet Explorer**: https://testnet.ergoplatform.com/
- **Testnet Faucet**: https://testnet.ergofaucet.org/
- **Ergo Playground**: https://github.com/ergoplatform/ergo-playground

## Common Test Scenarios

1. **Simple PK**: Verify a single signature works
2. **Multisig**: Test 2-of-3 threshold signatures
3. **Timelock**: Wait for block height to pass
4. **Box Value Check**: Create boxes with specific values

## Troubleshooting

- **"Script too complex"**: Simplify your logic
- **"Type mismatch"**: Ensure your comparisons use compatible types (Long vs Int)
- **"Signature invalid"**: Make sure you're signing with the correct key
