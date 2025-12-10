# Lab 2: Debugging Async Bugs

A Node.js exercise for learning to debug common async programming bugs.

## Setup

```bash
npm install
```

## Run the Exercise

```bash
node lab2_exercise.js
```

The output will show wrong results due to 2 bugs in the code.

## Run Tests

```bash
npm test
```

Tests will fail until you fix the bugs.

## Your Task

Fix the bugs in `lab2_exercise.js` to make all tests pass.

### Bug 1: Stream Timing
The `processFile` function returns before the stream finishes parsing.

**Hint:** When does the stream's `end` event fire vs. when does the function return?

### Bug 2: Race Condition
When files are processed in parallel, `stats.totalRows` gets wrong values.

**Hint:** What happens if multiple calls read `stats.totalRows` before any of them write?

## Expected Result

When fixed, the pipeline should report **74,146 total rows** across all 3 CSV files.
