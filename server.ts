import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // AppSheet API Proxy
  app.post('/api/appsheet/add', async (req, res) => {
    const { rows } = req.body;
    
    const appId = process.env.APPSHEET_APP_ID;
    const accessKey = process.env.APPSHEET_ACCESS_KEY;
    const tableName = process.env.APPSHEET_TABLE_NAME;

    if (!appId || !accessKey || !tableName) {
      return res.status(500).json({ error: 'AppSheet configuration missing' });
    }

    const url = `https://api.appsheet.com/api/v2/apps/${appId}/tables/${encodeURIComponent(tableName)}/Action`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'ApplicationAccessKey': accessKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          Action: 'Add',
          Properties: {
            Locale: 'zh-TW',
          },
          Rows: rows,
        }),
      });

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('AppSheet API Error:', error);
      res.status(500).json({ error: 'Failed to connect to AppSheet' });
    }
  });

  // AppSheet API Proxy for Fetching Data
  app.get('/api/appsheet/list', async (req, res) => {
    const appId = process.env.APPSHEET_APP_ID;
    const accessKey = process.env.APPSHEET_ACCESS_KEY;
    const tableName = process.env.APPSHEET_TABLE_NAME;

    if (!appId || !accessKey || !tableName) {
      return res.status(500).json({ error: 'AppSheet configuration missing' });
    }

    const url = `https://api.appsheet.com/api/v2/apps/${appId}/tables/${encodeURIComponent(tableName)}/Action`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'ApplicationAccessKey': accessKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          Action: 'Find',
          Properties: {
            Locale: 'zh-TW',
          },
          Rows: [],
        }),
      });

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('AppSheet Fetch Error:', error);
      res.status(500).json({ error: 'Failed to fetch from AppSheet' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
