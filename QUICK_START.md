# Quick Start: Fix for Dax Issue #300

This guide gets you up and running with the fix for nested dax execution failures in Jupyter notebooks.

## 🚀 Fastest Fix (No Patching Required)

If you just want your code to work now:

### Option A: Explicit Piped Stdio

```typescript
import $ from "jsr:@david/dax";

// Instead of:
// await $`git log --oneline -n 5`;

// Use:
await $`git log --oneline -n 5`.stdout("piped").stderr("piped");
```

### Option B: Environment Variable

```bash
export DAX_STDIO_MODE=piped
deno run --allow-all your-script.ts
```

## 🔧 Apply the Complete Fix

### 1. Clone Dax

```bash
git clone https://github.com/dsherret/dax.git ~/dax-patched
cd ~/dax-patched
```

### 2. Apply Patches

Copy the patch files from this directory and apply them:

**File 1: `src/common.ts`**
- Add the contents of `fix_patch_1_common.ts` to the end of the file

**File 2: `src/command.ts`**
- Line ~6: Add import: `import { getDefaultStdioKind } from "./src/common.ts";`
- Line ~140: Change `kind: "inherit"` to `kind: getDefaultStdioKind()` for both stdout and stderr

**File 3: `src/commands/executable.ts`**
- Replace try-catch block at line ~32 with enhanced version from `fix_patch_3_executable.ts`
- Add helper function at end of file

**File 4: `mod.test.ts`**
- Add tests from `fix_patch_4_tests.ts`

### 3. Test the Fix

```bash
cd ~/dax-patched
deno test -A
```

### 4. Use in Your Project

**In your project's `deno.json`:**

```json
{
  "imports": {
    "@david/dax": "file:///Users/yourname/dax-patched/mod.ts"
  }
}
```

**In your code:**

```typescript
import $ from "@david/dax";

// Now works in Jupyter and nested contexts!
await $`git log --oneline -n 5`;
```

## 📋 Verification Checklist

Run these tests to verify the fix works:

```bash
cd /path/to/dax-issue-300-repro

# Test 1: Minimal reproduction
deno run --allow-all minimal_repro.ts
# Expected: All scenarios pass ✓

# Test 2: Simulated Jupyter environment
deno run --allow-all simulated_jupyter_env.ts
# Expected: No errors about "Stdout was not piped" ✓

# Test 3: Simple dax command
deno run --allow-all simple_dax_command.ts
# Expected: Runs successfully ✓

# Test 4: Dax test suite
cd ~/dax-patched
deno test -A
# Expected: All tests pass ✓
```

## 🎯 What the Fix Does

1. **Auto-detects problematic environments:**
   - Jupyter notebooks (via env vars like `JUPYTER_RUNTIME_DIR`)
   - Non-TTY contexts (piped stdin/stdout)
   - Nested dax execution

2. **Uses safer defaults:**
   - Switches from `"inherit"` to `"inheritPiped"` in detected environments
   - `"inheritPiped"` works everywhere `"inherit"` works, plus nested contexts

3. **Provides better error messages:**
   - Clear explanation when stdio issues occur
   - Actionable suggestions for fixing the problem
   - Points to environment variable override

4. **Allows manual override:**
   - Set `DAX_STDIO_MODE=piped` or `DAX_STDIO_MODE=inherit`
   - Explicit `.stdout("piped")` still works

## 🔄 When Upstream Merges

Once this fix is merged into dax, switch back:

**Update `deno.json`:**

```json
{
  "imports": {
    "@david/dax": "jsr:@david/dax@^0.43.0"
  }
}
```

Then remove workarounds from your code.

## 📚 Full Documentation

- **PROPOSED_FIX.md** - Complete technical details
- **LOCAL_PATCH_GUIDE.md** - Comprehensive guide for local usage
- **README.md** - Reproduction case documentation

## 🆘 Troubleshooting

### Still getting exit code 128?

1. Verify patches applied correctly:
   ```bash
   cd ~/dax-patched
   grep "getDefaultStdioKind" src/command.ts
   # Should show 2 matches
   ```

2. Check import path:
   ```bash
   deno info your-script.ts | grep dax
   # Should point to your patched version
   ```

3. Try explicit piped stdio as workaround

### Import errors?

- Use absolute path in deno.json temporarily
- Check file exists: `ls -la ~/dax-patched/mod.ts`
- Clear cache: `deno cache --reload your-script.ts`

### Need more help?

- Check [Dax Issue #300](https://github.com/dsherret/dax/issues/300)
- Review reproduction scripts in this directory
- File a new issue with details
