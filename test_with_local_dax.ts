#!/usr/bin/env -S deno run --allow-all

// Test with the locally patched dax
import $ from "../dax/mod.ts";

console.log("=== Testing with Patched Dax ===");
console.log();

console.log("Test 1: Simple command in normal environment");
try {
  const result = await $`echo "Hello from patched dax"`;
  console.log("✓ Success! Output:", result.stdout);
} catch (error) {
  console.error("✗ Failed:", error.message);
}

console.log();
console.log("Test 2: Nested dax execution");
const innerScript = `
import $ from "file:///Users/zhill/src/personal/dax/mod.ts";
const result = await \`echo "hello from nested dax"\`;
console.log("Nested result:", result.stdout);
`;

await Deno.writeTextFile("/tmp/test_nested_dax.ts", innerScript);

try {
  const result = await $`deno run --allow-all --config /Users/zhill/src/personal/dax/deno.json /tmp/test_nested_dax.ts`;
  console.log("✓ Nested execution succeeded!");
  console.log("Output:", result.stdout);
} catch (error) {
  console.error("✗ Nested execution failed:", error.message);
}

await Deno.remove("/tmp/test_nested_dax.ts");

console.log();
console.log("Test 3: Check environment detection");
console.log("Deno.stdin.isTerminal():", Deno.stdin.isTerminal?.());
console.log("Deno.stdout.isTerminal():", Deno.stdout.isTerminal?.());
console.log("Since both are false, the fix should auto-detect and use inheritPiped!");
