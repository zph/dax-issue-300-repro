#!/usr/bin/env -S deno run --allow-all

// This simulates a Jupyter-like environment where stdio is redirected
// Similar to how Jupyter captures output from notebook cells
import $ from "../dax/mod.ts";

console.log("=== Simulating Jupyter Environment ===");
console.log("This test simulates how Jupyter redirects stdio streams");
console.log();

// Create a test script that uses dax
const testScript = `
import $ from "../dax/mod.ts";

console.log("Test: Running git command in simulated Jupyter environment...");

try {
  // This mimics what happens in a Jupyter cell
  const result = await \`git log --oneline -n 1\`;
  console.log("Result:", result.stdout);
} catch (error) {
  console.error("ERROR:", error.message);
  console.error("Code:", error.code);
  Deno.exit(1);
}
`;

await Deno.writeTextFile("/tmp/jupyter_test_script.ts", testScript);

// Simulate Jupyter's stdio handling by running the script with redirected streams
// and then trying to capture output programmatically
console.log("Test 1: Running with inherited stdio (Jupyter default behavior)");
try {
  // This simulates how Jupyter might execute code with redirected streams
  const cmd = new Deno.Command("deno", {
    args: ["run", "--allow-all", "/tmp/jupyter_test_script.ts"],
    stdin: "null",     // Jupyter cells don't have interactive stdin
    stdout: "piped",   // Jupyter captures stdout
    stderr: "piped",   // Jupyter captures stderr
  });

  const { code, stdout, stderr } = await cmd.output();

  if (code === 0) {
    console.log("✓ Success");
    console.log("Output:", new TextDecoder().decode(stdout));
  } else {
    console.log("✗ Failed with code:", code);
    console.log("Stderr:", new TextDecoder().decode(stderr));
  }
} catch (error) {
  console.error("✗ Exception:", error.message);
}

console.log();
console.log("Test 2: Using dax to run the script (nested dax)");
try {
  // This is the problematic scenario - dax running a process that uses dax
  const result = await $`deno run --allow-all /tmp/jupyter_test_script.ts`;
  console.log("✓ Success with nested dax");
  console.log("Output:", result.stdout);
} catch (error) {
  console.error("✗ Failed with nested dax");
  console.error("Error:", error.message);
  console.error("Code:", error.code);
}

// Cleanup
await Deno.remove("/tmp/jupyter_test_script.ts");

console.log();
console.log("Conclusion:");
console.log("The issue likely occurs because Jupyter's stdio redirection");
console.log("combined with dax's default 'inherit' stdio mode creates a");
console.log("mismatch where the inner dax command cannot properly access");
console.log("the inherited streams from the parent process.");
