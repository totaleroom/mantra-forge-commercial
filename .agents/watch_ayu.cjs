const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'ayu_request.json');

// Check if file already exists
if (fs.existsSync(file)) {
  process.exit(0);
}

// Watch for file creation
const interval = setInterval(() => {
  if (fs.existsSync(file)) {
    clearInterval(interval);
    process.exit(0);
  }
}, 500);

// Timeout after 5 minutes to prevent leaking
setTimeout(() => {
  clearInterval(interval);
  process.exit(1);
}, 300000);
