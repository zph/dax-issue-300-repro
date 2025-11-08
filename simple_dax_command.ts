#!/usr/bin/env -S deno run --allow-all

// Simple script that uses dax to run a command
import $ from "jsr:@david/dax@0.42.0";

console.log("Running git log command via dax...");

try {
  const result = await $`git log --oneline -n 5`;
  console.log("Success! Output:", result.stdout);
} catch (error) {
  console.error("Error:", error.message);
  throw error;
}
