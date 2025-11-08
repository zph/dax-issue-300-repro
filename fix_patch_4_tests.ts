// Add these tests to mod.test.ts

Deno.test("should work in nested dax execution", async () => {
  // Create a temporary script that uses dax
  const innerScript = `
import $ from "./mod.ts";

const result = await $\`echo "hello from nested dax"\`;
console.log(result.stdout.trim());
`;

  const tempFile = await Deno.makeTempFile({ suffix: ".ts" });
  await Deno.writeTextFile(tempFile, innerScript);

  try {
    // This should not fail even in nested execution
    const result = await $`deno run --allow-all ${tempFile}`.stdout("piped");
    assertEquals(result.code, 0);
    assertStringIncludes(result.stdout, "hello from nested dax");
  } finally {
    await Deno.remove(tempFile);
  }
});

Deno.test("environment detection - should detect Jupyter environment", () => {
  // Mock Jupyter environment variable
  const originalGet = Deno.env.get;
  try {
    Deno.env.get = (key: string) => {
      if (key === "JUPYTER_RUNTIME_DIR") return "/tmp/jupyter";
      return originalGet.call(Deno.env, key);
    };

    assertEquals(shouldUsePipedStdio(), true);
  } finally {
    Deno.env.get = originalGet;
  }
});

Deno.test("environment detection - should detect non-TTY environment", () => {
  // This test verifies that non-TTY environments are detected
  // In CI or piped contexts, this should return true
  const result = shouldUsePipedStdio();
  // We can't assert a specific value since it depends on test environment
  // but we can verify the function doesn't throw
  assertEquals(typeof result, "boolean");
});

Deno.test("environment override - DAX_STDIO_MODE=piped", () => {
  const originalGet = Deno.env.get;
  try {
    Deno.env.get = (key: string) => {
      if (key === "DAX_STDIO_MODE") return "piped";
      return originalGet.call(Deno.env, key);
    };

    assertEquals(getDefaultStdioKind(), "inheritPiped");
  } finally {
    Deno.env.get = originalGet;
  }
});

Deno.test("environment override - DAX_STDIO_MODE=inherit", () => {
  const originalGet = Deno.env.get;
  try {
    Deno.env.get = (key: string) => {
      if (key === "DAX_STDIO_MODE") return "inherit";
      return originalGet.call(Deno.env, key);
    };

    assertEquals(getDefaultStdioKind(), "inherit");
  } finally {
    Deno.env.get = originalGet;
  }
});

Deno.test("explicit piped stdio should always work", async () => {
  const result = await $`echo "test explicit piped"`
    .stdout("piped")
    .stderr("piped");

  assertEquals(result.code, 0);
  assertStringIncludes(result.stdout, "test explicit piped");
});

Deno.test("inheritPiped should work in all contexts", async () => {
  const result = await $`echo "test inheritPiped"`
    .stdout("inheritPiped")
    .stderr("inheritPiped");

  assertEquals(result.code, 0);
  // inheritPiped should work but stdout might be empty if inherited to terminal
  assertEquals(typeof result.stdout, "string");
});
