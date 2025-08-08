/** Routes for handling CRUD operations on companies */

const express = require("express");
const router = new express.Router();
const db = require("../db"); // Import database client
const ExpressError = require("../expressError");
const slugify = require("slugify"); 

/** GET /companies
 * Return list of companies: {companies: [{code, name}, ...]}
 */
router.get("/", async function (req, res, next) {
  try {
    const result = await db.query("SELECT code, name FROM companies");
    return res.json({ companies: result.rows });
  } catch (err) {
    return next(err); // Pass error to error handler
  }
});

/** GET /companies/:code
 * Return a single company by code: {company: {code, name, description}}
 * Returns 404 if company not found
 */
// router.get("/:code", async function (req, res, next) {
//   try {
//     const { code } = req.params;

//     const result = await db.query(
//       "SELECT code, name, description FROM companies WHERE code = $1",
//       [code]
//     );

//     const company = result.rows[0];

//     if (!company) {
//       return res.status(404).json({ error: "Company not found" });
//     }

//     return res.json({ company });
//   } catch (err) {
//     return next(err);
//   }
// });
//UPDATE TO THIS:

/** GET /companies/:code
 * Return obj of company: {company: {code, name, description, invoices: [id, ...]}}
 */
//UPDATED AGAIN!!!:
// router.get("/:code", async function (req, res, next) {
//     try {
//       const { code } = req.params;
  
//       const compResult = await db.query(
//         "SELECT code, name, description FROM companies WHERE code = $1",
//         [code]
//       );
  
//       const company = compResult.rows[0];
  
//       if (!company) {
//         throw new ExpressError("Company not found", 404);
//       }
  
//       const invoiceResult = await db.query(
//         "SELECT id FROM invoices WHERE comp_code = $1",
//         [code]
//       );
  
//       company.invoices = invoiceResult.rows.map(inv => inv.id);
  
//       return res.json({ company });
//     } catch (err) {
//       return next(err);
//     }
//   });

//TO THIS: 
 /** GET /companies/:code
 * Return obj of company:
 * { company:
 *   { code, name, description, invoices: [id, ...], industries: [industryName, ...] } }
 */
router.get("/:code", async function (req, res, next) {
  try {
    const { code } = req.params;

    // 1) Fetch the base company
    const compResult = await db.query(
      `SELECT code, name, description
         FROM companies
         WHERE code = $1`,
      [code]
    );
    const company = compResult.rows[0];
    if (!company) {
      throw new ExpressError("Company not found", 404);
    }

    // 2) Fetch invoice IDs for this company (existing behavior)
    const invoiceResult = await db.query(
      `SELECT id
         FROM invoices
         WHERE comp_code = $1
         ORDER BY id`,
      [code]
    );
    company.invoices = invoiceResult.rows.map(r => r.id);

    // 3) Fetch industries for this company
    const indsResult = await db.query(
      `SELECT i.industry
         FROM industries AS i
         JOIN companies_industries AS ci
           ON i.code = ci.ind_code
        WHERE ci.comp_code = $1
        ORDER BY i.industry`,
      [code]
    );
    company.industries = indsResult.rows.map(r => r.industry); // array of names

    return res.json({ company });
  } catch (err) {
    return next(err);
  }
});
 

/** POST /companies
 * Create a new company from JSON body: {code, name, description}
 * Returns new company object
 */

//ORIGINAL POST:
// router.post("/", async function (req, res, next) {
//   try {
//     const { code, name, description } = req.body;

//     const result = await db.query(
//       "INSERT INTO companies (code, name, description) VALUES ($1, $2, $3) RETURNING code, name, description",
//       [code, name, description]
//     );

//     return res.status(201).json({ company: result.rows[0] });
//   } catch (err) {
//     return next(err);
//   }
// });

//UPDATED POST WITH SLUGIFY:

router.post("/", async function (req, res, next) {
  try {
    const { name, description } = req.body;

    // Auto-generate company code from name
    const code = slugify(name, { lower: true, strict: true });

    const result = await db.query(
      "INSERT INTO companies (code, name, description) VALUES ($1, $2, $3) RETURNING code, name, description",
      [code, name, description]
    );

    return res.status(201).json({ company: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});


/** PUT /companies/:code
 * Update an existing company. JSON body should contain: {name, description}
 * Returns updated company object or 404 if not found
 */
router.put("/:code", async function (req, res, next) {
  try {
    const { code } = req.params;
    const { name, description } = req.body;

    const result = await db.query(
      `UPDATE companies
       SET name = $1, description = $2
       WHERE code = $3
       RETURNING code, name, description`,
      [name, description, code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Company not found" });
    }

    return res.json({ company: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

/** DELETE /companies/:code
 * Deletes a company by code
 * Returns {status: "deleted"} or 404 if not found
 */
router.delete("/:code", async function (req, res, next) {
  try {
    const { code } = req.params;

    const result = await db.query(
      "DELETE FROM companies WHERE code = $1 RETURNING code",
      [code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Company not found" });
    }

    return res.json({ status: "deleted" });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
