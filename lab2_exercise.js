// ============================================
// Node.js LAB 2: Debugging Async Bugs
// ============================================
//
// 1. Run: node lab2_pipeline_concise.js
// 2. Observe the wrong results
// 3. Run: npm test to see which tests fail
// 4. Fix the bugs and make all tests pass
//
// LEARNING OBJECTIVES:
// - Debug async code that "looks correct"
// - Understand race conditions in JavaScript
// - Learn why streams need special handling
//
// HINTS (only if stuck):
// - Bug 1: When does the stream parsing actually complete?
// - Bug 2: What happens if multiple calls read totalRows simultaneously?
//
// BONUS CHALLENGE:
// - The pipeline processes files sequentially. Can you make it fully async?
// - Process each file as soon as it downloads (don't wait for all downloads)
//
// ============================================

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const axios = require('axios');

const DATA_DIR = 'data';

const FILES = [
    { name: 'routes.csv',   url: 'https://raw.githubusercontent.com/dice-dydakt/datasets/refs/heads/main/routes.csv' },
    { name: 'airlines.csv', url: 'https://raw.githubusercontent.com/dice-dydakt/datasets/refs/heads/main/airlines.csv' },
    { name: 'airports.csv', url: 'https://raw.githubusercontent.com/dice-dydakt/datasets/refs/heads/main/airports.csv' }
];

let stats = { totalRows: 0, filesProcessed: 0 };

// --------------------------------------------
// Step 1: Download a file
// --------------------------------------------
async function downloadFile(file) {
    const response = await axios.get(file.url);
    const filepath = path.join(DATA_DIR, file.name);
    await fsp.writeFile(filepath, response.data);
    console.log(`  Downloaded: ${file.name}`);
    return filepath;
}

// --------------------------------------------
// Step 2: Validate a file (check if not empty)
// --------------------------------------------
async function validateFile(filepath) {
    const stat = await fsp.stat(filepath);
    return stat.size > 0;
}

// --------------------------------------------
// Step 3: Process a file (parse CSV and update stats)
// BUG #1 and BUG #2 are here
// --------------------------------------------
async function processFile(filepath) {
    // BUG #1: Stream parsing - does this wait for the stream to finish?
    const rows = [];
    const stream = fs.createReadStream(filepath, { encoding: 'utf8' });
    let isHeader = true;
    let buffer = '';

    stream.on('data', (chunk) => {
        buffer += chunk;
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
            if (line.trim()) {
                if (isHeader) isHeader = false;
                else rows.push(line.split(','));
            }
        }
    });

    stream.on('end', () => {
        if (buffer.trim() && !isHeader) rows.push(buffer.split(','));
        console.log(`  Parsed ${path.basename(filepath)}: ${rows.length} rows`);
    });

    // BUG #2: Race condition - what if multiple calls run in parallel?
    const currentTotal = stats.totalRows;
    await fsp.appendFile(path.join(DATA_DIR, 'pipeline.log'),
        `Processed ${path.basename(filepath)}: ${rows.length} rows\n`);
    stats.totalRows = currentTotal + rows.length;
    stats.filesProcessed++;
}

// --------------------------------------------
// Main pipeline - processes files sequentially
// --------------------------------------------
async function runPipeline() {
    console.log('Starting pipeline...\n');
    stats = { totalRows: 0, filesProcessed: 0 };

    await fsp.mkdir(DATA_DIR, { recursive: true });

    // Naive sequential approach: download, validate, process each file one by one
    console.log('Processing files...');

    for (const file of FILES) {
        // Download
        const filepath = await downloadFile(file);

        // Validate
        const isValid = await validateFile(filepath);
        if (!isValid) {
            console.log(`  Skipping empty file: ${file.name}`);
            continue;
        }

        // Process
        await processFile(filepath);
    }

    // Summary
    console.log('\n--- Summary ---');
    console.log(`Files processed: ${stats.filesProcessed}`);
    console.log(`Total rows: ${stats.totalRows}`);

    return stats;
}

// --------------------------------------------
// Exports for testing
// --------------------------------------------

module.exports = {
    downloadFile,
    validateFile,
    processFile,
    runPipeline,
    stats,
    resetStats: () => { stats = { totalRows: 0, filesProcessed: 0 }; },
    getStats: () => stats,
    EXPECTED_TOTAL: 74146,
    DATA_DIR,
    FILES
};

// --------------------------------------------
// Run pipeline if executed directly
// --------------------------------------------

if (require.main === module) {
    const startTime = Date.now();

    runPipeline()
        .then(stats => {
            const elapsed = Date.now() - startTime;
            console.log('\n========================================');
            console.log('VERIFICATION');
            console.log('========================================');
            const expected = 74146;
            if (stats.totalRows === expected) {
                console.log(`Total rows correct: ${stats.totalRows}`);
            } else {
                console.log(`Total rows WRONG: got ${stats.totalRows}, expected ${expected}`);
                console.log('\nSomething is broken! Run: npm test');
            }
            console.log(`\n  Time elapsed: ${elapsed} ms`);
        })
        .catch(err => {
            console.error('Pipeline failed:', err.message);
        });
}
