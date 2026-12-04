/**
 * Vercel Web Analytics Integration
 * 
 * This file initializes Vercel Web Analytics for the portfolio site.
 * It imports the inject function from the vendored @vercel/analytics
 * module and calls it to load the analytics script.
 * 
 * The inject() function will:
 * - Create the analytics queue (window.va)
 * - Load the Vercel analytics script from /_vercel/insights/script.js
 * - Enable debug mode in development
 * - Track page views automatically (unless disabled)
 */

import { inject } from './assets/vendor/vercel-analytics.mjs';

// Initialize Vercel Web Analytics
// The inject function will automatically:
// - Detect the environment (dev/production)
// - Load the appropriate analytics script
// - Enable auto-tracking of page views
inject();
