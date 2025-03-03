# Playwright end-to-end tests


## Installation
You should be prompted to install `playwright` when doing `npx playwright` commands below.


## Usage
### Run all tests
```bash
npx playwright test
```

2 ways to create new tests:
1. By directly writing code
2. Playwright's Codegen UI
```bash
npx playwright codegen localhost:3000
```

### Debug mode
```bash
npx playwright test --debug
```

### UI Mode
```bash
npx playwright test --ui
```
