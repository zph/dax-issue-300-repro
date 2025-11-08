# Proposed Fix for Dax Issue #300

## Problem Summary

Dax defaults to `"inherit"` for stdio streams, which fails in nested execution contexts (Jupyter notebooks, nested dax processes) because the parent streams aren't properly available. This causes commands to exit with code 128.

## Solution: Hybrid Approach

Implement a multi-layered fix that:
1. **Detects problematic environments** and uses safer defaults
2. **Provides graceful fallback** when stdio inheritance fails
3. **Gives clear error messages** to help users fix issues

## Implementation Plan

### 1. Environment Detection Utility (`src/common.ts`)

Add a function to detect when we're in a problematic environment:

```typescript
/**
 * Detects if the current environment has issues with stdio inheritance.
 * Returns true for Jupyter notebooks, nested dax execution, or other
 * non-interactive environments where stdio inheritance may fail.
 */
export function shouldUsePipedStdio(): boolean {
  // Check if we're in a Jupyter environment
  if (typeof Deno !== 'undefined') {
    // Check for Deno.jupyter API (if it exists)
    if ('jupyter' in Deno) {
      return true;
    }

    // Check for Jupyter environment variables
    try {
      const jupyterEnvVars = [
        'JUPYTER_RUNTIME_DIR',
        'JPY_SESSION_NAME',
        'JUPYTER_CONFIG_DIR',
      ];

      for (const envVar of jupyterEnvVars) {
        if (Deno.env.get(envVar)) {
          return true;
        }
      }
    } catch {
      // Env access denied, continue with other checks
    }
  }

  // Check if stdin/stdout/stderr are not TTY (indicates piped/redirected)
  // This helps detect nested execution scenarios
  try {
    if (typeof Deno !== 'undefined' && Deno.stdin) {
      const isInteractive = Deno.stdin.isTerminal?.() ?? true;
      const stdoutIsTerminal = Deno.stdout.isTerminal?.() ?? true;

      // If both stdin and stdout are not terminals, we're likely in a
      // non-interactive context where inheritance might fail
      if (!isInteractive && !stdoutIsTerminal) {
        return true;
      }
    }
  } catch {
    // If we can't check TTY status, err on the side of caution
    return true;
  }

  return false;
}

/**
 * Gets the recommended default stdio kind based on the environment.
 */
export function getDefaultStdioKind(): "inherit" | "inheritPiped" {
  return shouldUsePipedStdio() ? "inheritPiped" : "inherit";
}
```

### 2. Update Default Configuration (`src/command.ts`)

Modify the CommandBuilder default state to use environment-aware defaults:

```typescript
// Add import
import { getDefaultStdioKind } from "./src/common.ts";

// In CommandBuilder class, around line 135:
export class CommandBuilder implements PromiseLike<CommandResult> {
  #state: Readonly<CommandBuilderState> = {
    command: undefined,
    combinedStdoutStderr: false,
    stdin: "inherit",
    stdout: {
      kind: getDefaultStdioKind(),  // Changed from hardcoded "inherit"
    },
    stderr: {
      kind: getDefaultStdioKind(),  // Changed from hardcoded "inherit"
    },
    noThrow: false,
    env: {},
    cwd: undefined,
    commands: { ...builtInCommands },
    clearEnv: false,
    exportEnv: false,
    printCommand: false,
    printCommandLogger: new LoggerTreeBox(
      // deno-lint-ignore no-console
      (cmd) => console.error(colors.white(">"), colors.blue(cmd)),
    ),
    timeout: undefined,
    signal: undefined,
  };
  // ... rest of class
}
```

### 3. Better Error Messages (`src/commands/executable.ts`)

Improve error handling when stdio operations fail:

```typescript
// Around line 33 in executable.ts
let p: SpawnedChildProcess;
const cwd = context.cwd;
try {
  p = spawnCommand(resolvedPath, {
    args: context.args,
    cwd,
    env: context.env,
    clearEnv: true,
    ...pipeStringVals,
  });
} catch (err) {
  // Check for stdio-related errors
  if (isStdioInheritanceError(err)) {
    throw new Error(
      `Failed to spawn command "${resolvedPath}" due to stdio inheritance issues.\n` +
      `This often occurs in Jupyter notebooks or nested execution contexts.\n` +
      `\n` +
      `Suggested fixes:\n` +
      `1. Use explicit piped stdio: $\`command\`.stdout("piped").stderr("piped")\n` +
      `2. Use inheritPiped: $\`command\`.stdout("inheritPiped")\n` +
      `3. Set DAX_STDIO_MODE environment variable to "piped"\n` +
      `\n` +
      `Original error: ${errorToString(err)}`,
      { cause: err }
    );
  }

  // Deno throws this sync, Node.js throws it async
  throw checkMapCwdNotExistsError(cwd, err);
}

// Helper function to detect stdio errors
function isStdioInheritanceError(err: unknown): boolean {
  const errMsg = errorToString(err).toLowerCase();
  return (
    errMsg.includes('stdio') ||
    errMsg.includes('pipe') ||
    errMsg.includes('not a tty') ||
    errMsg.includes('bad file descriptor') ||
    (err as any).code === 128
  );
}
```

### 4. Add Tests (`mod.test.ts`)

Add tests to verify the fix works:

```typescript
Deno.test("nested dax execution should work", async () => {
  // Create a temporary script that uses dax
  const innerScript = `
    import $ from "./mod.ts";
    const result = await $\`echo "hello from inner"\`;
    console.log(result.stdout);
  `;

  const tempFile = await Deno.makeTempFile({ suffix: ".ts" });
  await Deno.writeTextFile(tempFile, innerScript);

  try {
    // This should not fail even in nested execution
    const result = await $`deno run --allow-all ${tempFile}`;
    assertEquals(result.code, 0);
    assertStringIncludes(result.stdout, "hello from inner");
  } finally {
    await Deno.remove(tempFile);
  }
});

Deno.test("should detect Jupyter environment", () => {
  // Mock Jupyter environment
  const originalGet = Deno.env.get;
  Deno.env.get = (key: string) => {
    if (key === "JUPYTER_RUNTIME_DIR") return "/tmp/jupyter";
    return originalGet(key);
  };

  try {
    assertEquals(shouldUsePipedStdio(), true);
  } finally {
    Deno.env.get = originalGet;
  }
});

Deno.test("explicit piped stdio should always work", async () => {
  const result = await $`echo "test"`
    .stdout("piped")
    .stderr("piped");

  assertEquals(result.code, 0);
  assertStringIncludes(result.stdout, "test");
});
```

## Alternative: Environment Variable Override

Allow users to override the default behavior via environment variable:

```typescript
export function getDefaultStdioKind(): "inherit" | "inheritPiped" {
  // Check for explicit override
  const override = Deno.env.get("DAX_STDIO_MODE");
  if (override === "piped" || override === "inheritPiped") {
    return "inheritPiped";
  }
  if (override === "inherit") {
    return "inherit";
  }

  // Auto-detect
  return shouldUsePipedStdio() ? "inheritPiped" : "inherit";
}
```

## Migration Path

This fix is **backward compatible**:

1. ✅ Existing code continues to work
2. ✅ Jupyter/nested contexts automatically work better
3. ✅ Users can still explicitly set stdio if needed
4. ✅ Better error messages guide users to solutions

## Testing Plan

1. Test in normal terminal environment (should use "inherit")
2. Test in Jupyter notebook (should auto-detect and use "inheritPiped")
3. Test nested dax execution (should work without errors)
4. Test with explicit stdio configuration (should respect user choice)
5. Test environment variable override
6. Verify no regression in existing test suite

## Summary

This fix addresses the root cause by:
- **Smart defaults**: Auto-detecting problematic environments
- **Graceful degradation**: Using safer stdio modes when needed
- **Clear guidance**: Providing actionable error messages
- **Backward compatibility**: Not breaking existing code

The key insight is that `"inheritPiped"` works in all contexts where `"inherit"` works, but also works in nested/redirected contexts where `"inherit"` fails.
