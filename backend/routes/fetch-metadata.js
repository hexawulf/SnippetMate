'use strict';
// Article metadata (publication, author, published date, canonical URL, title)
// read from the page <head> only, through the same SSRF guard as fetch-title.
// Article bodies are never fetched or stored.
const express = require('express');
const router = express.Router();
const { fetchMetadata, BlockedUrlError } = require('../lib/safe-fetch.js');

router.post('/', async (req, res) => {
  const url = req.body?.url;
  if (!url || typeof url !== 'string') return res.status(400).json({ error: 'URL required' });

  try {
    const meta = await fetchMetadata(url);
    res.json(meta);
  } catch (err) {
    if (err instanceof BlockedUrlError) {
      return res.status(400).json({ error: 'URL not allowed' });
    }
    res.status(502).json({ error: 'Could not fetch URL' });
  }
});

module.exports = router;
