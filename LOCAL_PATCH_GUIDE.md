# Using a Locally Patched Dax

If the fix for issue #300 hasn't been upstreamed yet, you can use a locally patched version of dax in your projects. This guide covers several approaches.

## Option 1: Use a Local Clone with Import Map (Recommended)

This is the most flexible approach and works well with Deno's import map feature.

### Step 1: Clone and Patch Dax

```bash
# Clone dax to a local directory
cd ~/projects  # or wherever you keep projects
git clone https://github.com/dsherret/dax.git
cd dax

# Apply the patches
# (See "Applying the Patches" section below)
```

### Step 2: Create a deno.json Import Map

In your project's `deno.json`:

```json
{
  "imports": {
    "@david/dax": "../path/to/local/dax/mod.ts"
  }
}
```

### Step 3: Use in Your Code

```typescript
import $ from "@david/dax";

// Use dax normally - it will use your patched version
await $`git log --oneline -n 5`;
```

### Advantages
- ✅ Clean import syntax
- ✅ Easy to switch back to JSR version later
- ✅ Works with multiple projects
- ✅ Can make iterative changes to the patch

## Option 2: Direct File Path Import

For quick testing or single-file scripts:

```typescript
import $ from "file:///Users/yourname/projects/dax/mod.ts";

await $`echo "using local dax"`;
```

### Advantages
- ✅ Simplest approach
- ✅ No configuration needed

### Disadvantages
- ❌ Absolute paths aren't portable
- ❌ Have to update path in every file

## Option 3: Use Deno Workspaces

If you have multiple related projects, use a Deno workspace.

### Project Structure

```
workspace/
├── dax/              # Cloned and patched dax
├── project1/
│   └── deno.json
├── project2/
│   └── deno.json
└── deno.json         # Workspace config
```

### Workspace deno.json

```json
{
  "workspace": ["./project1", "./project2"],
  "imports": {
    "@david/dax": "./dax/mod.ts"
  }
}
```

### Advantages
- ✅ Share patched dax across multiple projects
- ✅ Centralized configuration
- ✅ Easy to manage

## Option 4: Fork and Use Git Dependencies

For longer-term use or team sharing:

### Step 1: Fork Dax on GitHub

1. Fork https://github.com/dsherret/dax to your account
2. Clone your fork
3. Apply patches and commit
4. Push to your fork

### Step 2: Reference Your Fork

```typescript
import $ from "https://raw.githubusercontent.com/yourusername/dax/your-branch/mod.ts";
```

Or in deno.json:

```json
{
  "imports": {
    "@david/dax": "https://raw.githubusercontent.com/yourusername/dax/your-branch/mod.ts"
  }
}
```

### Advantages
- ✅ Works in CI/CD
- ✅ Shareable with team
- ✅ Version controlled
- ✅ Can submit PR upstream from your fork

## Applying the Patches

### Manual Application

1. **Add environment detection to `src/common.ts`:**

```bash
cd ~/path/to/dax
# Open src/common.ts and add the functions from fix_patch_1_common.ts
# Add to the bottom of the file before the closing brace
```

2. **Update `src/command.ts`:**

Find line ~138-143 and change:
```typescript
// Before:
stdout: {
  kind: "inherit",
},
stderr: {
  kind: "inherit",
},

// After:
stdout: {
  kind: getDefaultStdioKind(),
},
stderr: {
  kind: getDefaultStdioKind(),
},
```

Also add the import at the top:
```typescript
import { getDefaultStdioKind } from "./src/common.ts";
```

3. **Update `src/commands/executable.ts`:**

Replace the try-catch block around line 32 with the enhanced version from `fix_patch_3_executable.ts`.

Add the helper function at the bottom of the file.

### Using Git Patch File

If you prefer, create a proper git patch:

```bash
# After making the changes manually:
cd ~/path/to/dax
git add -A
git commit -m "Fix issue #300 - stdio inheritance in Jupyter/nested contexts"
git format-patch -1 HEAD --stdout > ~/dax-issue-300-fix.patch

# To apply later:
git apply ~/dax-issue-300-fix.patch
```

### Verification

After applying patches, verify they work:

```bash
cd ~/path/to/dax
deno test -A  # Run existing tests
deno run -A ../dax-issue-300-repro/minimal_repro.ts  # Test reproduction case
```

## Switching Back to Upstream

When the fix is merged upstream, switch back easily:

### If using import map:

```json
{
  "imports": {
    "@david/dax": "jsr:@david/dax@^0.43.0"  // Or whatever version includes the fix
  }
}
```

### If using direct imports:

Use find-and-replace:
```bash
# Replace all instances
find . -name "*.ts" -exec sed -i '' \
  's|file:///Users/yourname/projects/dax/mod.ts|jsr:@david/dax@^0.43.0|g' {} +
```

## CI/CD Considerations

### For Local Paths

Won't work in CI unless you commit the patched dax to your repo:

```
your-project/
├── vendor/
│   └── dax/  # Commit the patched version here
└── deno.json
```

```json
{
  "imports": {
    "@david/dax": "./vendor/dax/mod.ts"
  }
}
```

### For Git Dependencies

Works in CI out of the box:

```json
{
  "imports": {
    "@david/dax": "https://raw.githubusercontent.com/yourusername/dax/patched/mod.ts"
  }
}
```

## Temporary Workaround Without Patching

If patching is too complex, use explicit piped stdio:

```typescript
import $ from "jsr:@david/dax";

// Create a wrapper function
function $safe(strings: TemplateStringsArray, ...values: any[]) {
  return $(strings, ...values).stdout("piped").stderr("piped");
}

// Use the wrapper in Jupyter/nested contexts
await $safe`git log --oneline -n 5`;
```

Or set the environment variable:

```bash
export DAX_STDIO_MODE=piped
deno run --allow-all your-script.ts
```

## Maintenance Tips

1. **Track upstream changes:**
   ```bash
   cd ~/path/to/dax
   git remote add upstream https://github.com/dsherret/dax.git
   git fetch upstream
   git merge upstream/main  # Merge new changes periodically
   ```

2. **Keep patch file updated:**
   ```bash
   git format-patch -1 HEAD --stdout > ~/dax-issue-300-fix.patch
   ```

3. **Document which version you patched:**
   ```bash
   git log --oneline -1  # Note the commit hash
   echo "Patched from dax commit: abc123def" > PATCH_INFO.txt
   ```

## Troubleshooting

### "Module not found" Error

- Check your import path is correct
- Ensure `deno.json` is in the right location
- Try using absolute paths temporarily to debug

### Tests Failing After Patch

- Run `deno cache --reload mod.ts` in the dax directory
- Check that all files were patched correctly
- Compare with original files to verify changes

### Performance Issues

- The patch has minimal performance impact
- `getDefaultStdioKind()` is called once per command builder instance
- Detection logic is fast (environment variable checks)

## Getting Help

If you run into issues:

1. Check the reproduction scripts work: `deno run -A minimal_repro.ts`
2. Verify the patch was applied: `git diff src/common.ts src/command.ts src/commands/executable.ts`
3. Share your issue in the dax GitHub discussions
4. Reference this guide and issue #300
