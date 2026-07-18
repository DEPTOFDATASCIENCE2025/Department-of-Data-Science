import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Log requests for debugging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Serve static files from root
app.use(express.static(__dirname));

// Also serve static files from student and admin specifically if needed,
// but express.static(__dirname) covers everything relative to the root path.

// Simple error fallback
app.use((req, res) => {
  res.status(404).send('404: Page Not Found');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
