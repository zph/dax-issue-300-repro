#!/usr/bin/env -S deno run --allow-all

// Minimal reproduction without requiring Jupyter installation
// This simulates the stdio inheritance issue in nested processes
import $ from "../dax/mod.ts";

console.log("=== Minimal Reproduction of Dax Issue #300 ===");
console.log("Simulating nested dax execution with stdio inheritance issues");
console.log();

// Create a temporary script that uses dax
const innerScript = `
import $ from "../dax/mod.ts";

console.log("Inner script: Running git command via dax...");

// This is where the issue occurs - when the outer dax inherits stdio
// and passes it to this inner dax command
const result = await \`git log --oneline -n 1\`;
console.log("Inner script: Success!", result.stdout);
`;

await Deno.writeTextFile("/tmp/inner_dax_script.ts", innerScript);

console.log("Scenario 1: Using dax to run a script that uses dax (default stdio)");
try {
  // This uses default stdio inheritance
  await $`deno run --allow-all /tmp/inner_dax_script.ts`;
  console.log("✓ Succeeded with default stdio");
} catch (error) {
  console.error("✗ Failed with default stdio");
  console.error("Error:", error.message);
  console.error("Exit code:", error.code);
}

console.log();
console.log("Scenario 2: Using dax with explicit piped stdio");
try {
  // Explicitly pipe stdio
  await $`deno run --allow-all /tmp/inner_dax_script.ts`
    .stdout("piped")
    .stderr("piped");
  console.log("✓ Succeeded with piped stdio");
} catch (error) {
  console.error("✗ Failed with piped stdio");
  console.error("Error:", error.message);
}

console.log();
console.log("Scenario 3: Using native Deno.Command instead of dax");
try {
  const command = new Deno.Command("deno", {
    args: ["run", "--allow-all", "/tmp/inner_dax_script.ts"],
    stdout: "piped",
    stderr: "piped",
  });
  const { code, stdout, stderr } = await command.output();
  console.log("✓ Succeeded with Deno.Command");
  console.log("Output:", new TextDecoder().decode(stdout));
} catch (error) {
  console.error("✗ Failed with Deno.Command");
  console.error("Error:", error.message);
}

// Cleanup
await Deno.remove("/tmp/inner_dax_script.ts");
