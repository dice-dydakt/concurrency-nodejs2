// ============================================
// LAB 2 (Concise) - Test Suite for GitHub Classroom
// Run with: npm test
// ============================================

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const assert = require('assert');

const {
    downloadFile,
    validateFile,
    processFile,
    runPipeline,
    resetStats,
    getStats,
    EXPECTED_TOTAL,
    DATA_DIR,
    FILES
} = require('./lab2_exercise.js');

// Test results tracking
const testResults = [];
let currentTest = '';

// Helper to run a test
async function runTest(name, testFn) {
    currentTest = name;
    process.stdout.write(`  ${name}... `);
    try {
        await testFn();
        console.log('PASS');
        testResults.push({ name, passed: true });
    } catch (error) {
        console.log('FAIL');
        console.log(`    Error: ${error.message}`);
        testResults.push({ name, passed: false, error: error.message });
    }
}

// --------------------------------------------
// Test 1: Stream timing in processFile
// --------------------------------------------
async function test1_StreamTiming() {
    await fsp.mkdir(DATA_DIR, { recursive: true });

    // Ensure routes.csv exists (large file to test stream timing)
    const testFile = path.join(DATA_DIR, 'routes.csv');
    try {
        await fsp.access(testFile);
    } catch {
        const axios = require('axios');
        const response = await axios.get(FILES[0].url);
        await fsp.writeFile(testFile, response.data);
    }

    resetStats();
    await processFile(testFile);
    const stats = getStats();

    // Wait for stream to finish (for comparison, not for test)
    await new Promise(resolve => setTimeout(resolve, 500));

    assert.strictEqual(
        stats.totalRows,
        67663,
        `Stream timing bug: processFile returned before stream finished. Got ${stats.totalRows} rows, expected 67663`
    );
}

// --------------------------------------------
// Test 2: Race condition in stats
// --------------------------------------------
async function test2_RaceCondition() {
    await fsp.mkdir(DATA_DIR, { recursive: true });

    // Create test files with known row counts
    const testFiles = [];
    for (let i = 1; i <= 3; i++) {
        const filepath = path.join(DATA_DIR, `test_race_${i}.csv`);
        let content = 'a,b,c\n';
        for (let j = 0; j < i * 1000; j++) {
            content += `${j},data,info\n`;
        }
        await fsp.writeFile(filepath, content);
        testFiles.push(filepath);
    }

    resetStats();

    // Process all files in parallel
    await Promise.all(testFiles.map(f => processFile(f)));

    // Cleanup
    for (const f of testFiles) {
        await fsp.unlink(f).catch(() => {});
    }

    // Wait for streams
    await new Promise(resolve => setTimeout(resolve, 100));

    const stats = getStats();
    assert.strictEqual(
        stats.totalRows,
        6000,
        `Race condition bug: parallel updates lost data. Got ${stats.totalRows} rows, expected 6000 (1000+2000+3000)`
    );
}

// --------------------------------------------
// Test 3: validateFile function works correctly
// --------------------------------------------
async function test3_ValidateFile() {
    await fsp.mkdir(DATA_DIR, { recursive: true });

    // Create test files: one valid, one empty
    const validFile = path.join(DATA_DIR, 'filter_valid.csv');
    const emptyFile = path.join(DATA_DIR, 'filter_empty.csv');

    await fsp.writeFile(validFile, 'a,b,c\n1,2,3\n4,5,6\n');
    await fsp.writeFile(emptyFile, '');

    // Test the validateFile function directly
    const validResult = await validateFile(validFile);
    const emptyResult = await validateFile(emptyFile);

    // Cleanup
    await fsp.unlink(validFile).catch(() => {});
    await fsp.unlink(emptyFile).catch(() => {});

    // validateFile should correctly identify valid vs empty files
    assert.strictEqual(
        validResult,
        true,
        `validateFile should return true for non-empty files`
    );

    assert.strictEqual(
        emptyResult,
        false,
        `validateFile should return false for empty files`
    );
}

// --------------------------------------------
// Test 4: Full pipeline
// --------------------------------------------
async function test4_FullPipeline() {
    const stats = await runPipeline();

    assert.strictEqual(
        stats.totalRows,
        EXPECTED_TOTAL,
        `Pipeline produced wrong total. Got ${stats.totalRows} rows, expected ${EXPECTED_TOTAL}`
    );
}

// --------------------------------------------
// Main test runner
// --------------------------------------------
async function runAllTests() {
    console.log('========================================');
    console.log('LAB 2: Debugging Async Bugs - Test Suite');
    console.log('========================================\n');

    console.log('Running tests:\n');

    await runTest('Test 1: Stream Timing', test1_StreamTiming);
    await runTest('Test 2: Race Condition', test2_RaceCondition);
    await runTest('Test 3: Validate File', test3_ValidateFile);
    await runTest('Test 4: Full Pipeline', test4_FullPipeline);

    // Summary
    console.log('\n========================================');
    console.log('SUMMARY');
    console.log('========================================');

    const passed = testResults.filter(r => r.passed).length;
    const total = testResults.length;

    testResults.forEach(r => {
        console.log(`  ${r.passed ? '✓' : '✗'} ${r.name}`);
    });

    console.log(`\nTotal: ${passed}/${total} passing`);

    // Exit with appropriate code for CI
    if (passed === total) {
        console.log('\n✓ All tests passed!');
        process.exit(0);
    } else {
        console.log('\n✗ Some tests failed.');
        console.log('\nHints:');
        testResults.filter(r => !r.passed).forEach(r => {
            if (r.name.includes('Stream')) {
                console.log('  - Stream: Wrap stream handling in a Promise, resolve on "end" event');
            }
            if (r.name.includes('Race')) {
                console.log('  - Race: Don\'t await between reading and writing stats');
            }
            if (r.name.includes('Pipeline')) {
                console.log('  - Pipeline: Fix bugs in processFile to get correct total');
            }
        });
        process.exit(1);
    }
}

// Run tests
runAllTests().catch(err => {
    console.error('Test runner failed:', err);
    process.exit(1);
});
