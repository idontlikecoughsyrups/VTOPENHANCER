#!/usr/bin/env node
/**
 * Prepare a saved VTOPCC page for use as a test fixture.
 *   node scripts/anonymize-fixture.mjs saved-page.html tests/fixtures/vtopcc/attendance.html
 *
 * Removes scripts, styles, form field values and hidden inputs (CSRF tokens), and masks
 * registration numbers and e-mail addresses. ALWAYS read the output yourself before
 * committing it: names, phone numbers and other personal details must be replaced by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('Usage: node scripts/anonymize-fixture.mjs <input.html> <output.html>');
  process.exit(1);
}
let html = readFileSync(input, 'utf8');
html = html
  .replace(/<script\b[\s\S]*?<\/script>/gi, '')
  .replace(/<style\b[\s\S]*?<\/style>/gi, '')
  .replace(/<link\b[^>]*>/gi, '')
  .replace(/<input\b[^>]*type=["']?hidden["']?[^>]*>/gi, '')
  .replace(/(<input\b[^>]*?)\svalue=("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1')
  .replace(/<img\b[^>]*>/gi, '')
  .replace(/\b\d{2}[A-Z]{3}\d{4}\b/g, '00XXX0000')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, 'student@example.com')
  .replace(/\b[6-9]\d{9}\b/g, '9000000000');
writeFileSync(output, html);
console.log(`Wrote ${output}. Now review it by hand for names and other personal details before committing.`);
