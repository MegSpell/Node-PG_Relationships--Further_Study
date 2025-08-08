const express = require("express");
const app = express();

// Middleware to parse incoming JSON request bodies
app.use(express.json());

const ExpressError = require("./expressError"); // Custom error class
const companyRoutes = require("./routes/companies"); // Routes for /companies
const invoiceRoutes = require("./routes/invoices"); // Routes for /invoices

const industryRoutes = require("./routes/industries");


// Use the /companies routes for anything that starts with /companies
app.use("/companies", companyRoutes);
// Use the /invoices routes for anything that starts with /invoices
app.use("/invoices", invoiceRoutes);

app.use("/industries", industryRoutes);

/** 404 handler
 * If no route matches, create a 404 error and pass to next middleware
 */
app.use(function (req, res, next) {
  const err = new ExpressError("Not Found", 404);
  return next(err);
});

/** Generic error handler
 * This will catch all errors from any route/middleware
 * and return a JSON response with the error message and status code
 */
app.use(function (err, req, res, next) {
  // Default to status 500 if none is set
  const status = err.status || 500;

  // Return consistent JSON format for errors
  return res.status(status).json({
    error: {
      message: err.message,
      status: status
    }
  });
});

// Export the app for use in server.js or testing
module.exports = app;