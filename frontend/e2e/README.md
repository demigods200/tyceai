# E2E Testing Guide

## Screenshot Testing

This project uses visual regression testing with Playwright to validate the editor's rendering of documents.

### Platform-Specific Screenshots

Screenshots differ across operating systems (Linux, macOS, Windows). We use **Linux screenshots as the baseline** for CI/CD and cross-platform consistency.

### Directory Structure

```
e2e/
├── tests/
│   └── __screenshots__/
│       └── editor/
│           └── master-document-validation.spec.ts/
│               ├── master-doc-viewport-1-chromium-linux.png  ✅ (committed with Git LFS)
│               ├── master-doc-viewport-1-chromium-darwin.png ❌ (ignored)
│               └── master-doc-viewport-1-chromium-win32.png  ❌ (ignored)
```

## Setup

### Prerequisites

- Docker Desktop installed and running
- Git LFS installed: `git lfs install`

### Initial Setup

1. **Configure Git LFS for screenshots** (one-time setup):

   ```bash
   # From repository root
   git lfs track "frontend/e2e/tests/__screenshots__/**/*-linux.png"
   git add .gitattributes
   git commit -m "Configure Git LFS for Linux screenshots"
   ```

2. **Generate Linux baseline screenshots**:

   ```powershell
   # From frontend directory
   cd C:\Tyce\tyce\frontend

   docker run --rm `
     -v ${PWD}:/work `
     -w /work `
     mcr.microsoft.com/playwright:v1.57.0-noble `
     bash -c "cd e2e && npx playwright test tests/editor/master-document-validation.spec.ts --update-snapshots"
   ```

3. **Commit Linux screenshots**:
   ```bash
   git add e2e/tests/__screenshots__/**/*-linux.png
   git commit -m "Add Linux screenshot baselines"
   git push
   ```

## Running Tests Locally

### Windows/Mac Development

Run tests normally - platform-specific screenshots will be auto-generated and ignored by git:

```powershell
cd e2e
npm run test:dev -- --headed
```

Or run specific test:

```powershell
npm run test:dev tests/editor/master-document-validation.spec.ts --headed
```

### Update Local Screenshots

```powershell
npm run test:dev -- --update-snapshots
```

This updates your platform's screenshots (not committed to git).

## Updating Screenshot Baselines

When you intentionally change the UI and need to update baselines:

### Step 1: Update Linux Screenshots

```powershell
# From frontend directory
docker run --rm `
  -v ${PWD}:/work `
  -w /work `
  mcr.microsoft.com/playwright:v1.57.0-noble `
  bash -c "cd e2e && npx playwright test tests/editor/master-document-validation.spec.ts --update-snapshots"
```

### Step 2: Review Changes

```bash
git diff e2e/tests/__screenshots__/
```

### Step 3: Commit Updated Screenshots

```bash
git add e2e/tests/__screenshots__/**/*-linux.png
git commit -m "Update screenshot baselines for [describe change]"
git push
```

## CI/CD

### GitHub Actions/CI Pipeline

CI runs on Linux and uses Linux screenshots as baselines. Example workflow:

```yaml
- name: Run E2E tests
  run: |
    cd frontend/e2e
    npx playwright test
```

If screenshots don't match, CI will fail with visual diffs in the test report.

## Troubleshooting

### Docker not running

```
Error: docker: error during connect
```

**Solution**: Start Docker Desktop and wait for it to fully start.

### Wrong Playwright version

```
Looks like Playwright was updated to X.X.X
```

**Solution**:

1. Check your `@playwright/test` version in `frontend/package.json`
2. Update Docker image version to match (e.g., if package.json has `^1.57.0`, use `v1.57.0-noble`)
3. Update the Docker command in both this README and `playwright.config.ts`
4. Regenerate all Linux baselines after version upgrade

```powershell
# Example for Playwright 1.57.0
docker run --rm -v ${PWD}:/work -w /work mcr.microsoft.com/playwright:v1.57.0-noble ...
```

### Screenshots don't match across platforms

This is expected! Only Linux screenshots are committed. Windows/Mac screenshots are platform-specific and ignored.

### Git LFS quota exceeded

```
Error: batch response: This repository is over its data quota
```

**Solution**:

- Review and clean up old screenshot versions
- Consider using Git LFS bandwidth packs
- Optimize screenshot file sizes

## Best Practices

1. ✅ **Always use Linux for baseline screenshots** via Docker
2. ✅ **Review visual diffs carefully** before updating baselines
3. ✅ **Keep screenshots focused** - test specific components when possible
4. ✅ **Commit Linux screenshots with descriptive messages**
5. ❌ **Never commit Windows/Mac screenshots** - they're auto-ignored
6. ❌ **Don't update screenshots for unrelated changes** - keep commits focused

## Creating New Visual Tests

Use the `takeAndAssertScrollingScreenshots` method in EditorPage:

```typescript
test("My visual test", async ({ page, editorPage }) => {
  // Setup your test...

  // Take and assert scrolling screenshots
  await editorPage.takeAndAssertScrollingScreenshots("my-test-name", 5) // 5 screenshots
})
```

Then generate Linux baselines as described above.
