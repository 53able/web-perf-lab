// Three common ways people hand-roll a Lighthouse gate on old audit IDs.
import {readFileSync} from 'node:fs';
const lhr = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const style = process.argv[3];
if (style === 'direct') {
  // A: direct property access
  const s = lhr.audits['uses-text-compression'].score;
  if (s < 0.9) { console.log(`FAIL score=${s}`); process.exit(1); }
  console.log(`PASS score=${s}`);
} else if (style === 'optional-gte') {
  // B: optional chaining + "must be >= threshold"
  const s = lhr.audits['uses-text-compression']?.score;
  if (!(s >= 0.9)) { console.log(`FAIL score=${s}`); process.exit(1); }
  console.log(`PASS score=${s}`);
} else if (style === 'optional-lt') {
  // C: optional chaining + "fail if below threshold"
  const s = lhr.audits['uses-text-compression']?.score;
  if (s < 0.9) { console.log(`FAIL score=${s}`); process.exit(1); }
  console.log(`PASS score=${s}`);
}
