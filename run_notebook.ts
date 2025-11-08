#!/usr/bin/env -S deno run --allow-all

// Test harness that uses dax to execute a Jupyter notebook
// This demonstrates the nested dax-in-dax scenario that causes the issue
import $ from "jsr:@david/dax@0.42.0";

console.log("=== Dax Issue #300 Reproduction ===");
console.log("This script uses dax to execute a Jupyter notebook that also uses dax");
console.log();

// First, check if we're in a git repository
console.log("Step 1: Verify git repository exists...");
try {
  const gitCheck = await $`git rev-parse --git-dir`.quiet();
  console.log("✓ Git repository found");
} catch {
  console.log("⚠ Not in a git repository, creating dummy repo...");
  await $`git init`;
  await $`git config user.email "test@example.com"`;
  await $`git config user.name "Test User"`;
  await $`git commit --allow-empty -m "Initial commit"`;
}

console.log();
console.log("Step 2: Check if Deno Jupyter kernel is installed...");
try {
  const kernels = await $`jupyter kernelspec list`.quiet();
  if (!kernels.stdout.includes("deno")) {
    console.log("⚠ Deno Jupyter kernel not installed. Run: deno jupyter --install");
    console.log("   Continuing anyway to show the issue...");
  } else {
    console.log("✓ Deno Jupyter kernel is installed");
  }
} catch {
  console.log("⚠ Jupyter not found or kernel not installed");
  console.log("   You can install it with:");
  console.log("   1. pip install jupyter");
  console.log("   2. deno jupyter --install");
}

console.log();
console.log("Step 3: Execute notebook using dax (nested dax scenario)...");
console.log("This is where the issue occurs - dax running a notebook that uses dax");
console.log();

try {
  // Attempt to execute the notebook with jupyter nbconvert
  // This simulates the nested execution scenario from the issue
  const result = await $`jupyter nbconvert --to notebook --execute --stdout notebook_with_dax.ipynb`
    .cwd(import.meta.dirname || ".");

  console.log("✓ Notebook execution succeeded!");
  console.log("Output length:", result.stdout.length, "bytes");
} catch (error) {
  console.error("✗ Notebook execution failed!");
  console.error("Error:", error.message);
  console.error();
  console.error("This demonstrates issue #300:");
  console.error("When dax is used to execute a process (jupyter) that runs");
  console.error("code containing dax commands, the nested dax fails with exit code 128");
  throw error;
}
