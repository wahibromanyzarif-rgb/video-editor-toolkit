'use strict';

// Vercel entry point: every request is rewritten here (see vercel.json) and handled
// by the same router the local Node server uses.
module.exports = require('../src/serverless').handler;
