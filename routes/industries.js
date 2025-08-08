const express = require("express");
const router = new express.Router();
const db = require("../db");
const ExpressError = require("../expressError");

/** GET /industries
 * List industries with the company codes that belong to each.
 * { industries: [{ code, industry, companies: ['apple','ibm', ...] }, ...] }
 */
router.get("/", async (req, res, next) => {
  try {
    // LEFT JOIN, aggregate company codes (could be null)
    const result = await db.query(
      `SELECT i.code,
              i.industry,
              COALESCE(ARRAY_AGG(ci.comp_code ORDER BY ci.comp_code) FILTER (WHERE ci.comp_code IS NOT NULL), '{}') AS companies
         FROM industries AS i
         LEFT JOIN companies_industries AS ci
           ON i.code = ci.ind_code
        GROUP BY i.code, i.industry
        ORDER BY i.code`
    );

    return res.json({ industries: result.rows });
  } catch (err) {
    return next(err);
  }
});

/** POST /industries
 * Add a new industry.
 * Expects { code, industry }
 * Returns { industry: { code, industry } }
 */
router.post("/", async (req, res, next) => {
  try {
    const { code, industry } = req.body;
    if (!code || !industry) {
      throw new ExpressError("code and industry are required", 400);
    }

    const result = await db.query(
      `INSERT INTO industries (code, industry)
       VALUES ($1, $2)
       RETURNING code, industry`,
      [code, industry]
    );

    return res.status(201).json({ industry: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

/** POST /industries/:ind_code/companies
 * Associate an industry with a company.
 * Body: { comp_code }
 * Returns { association: { ind_code, comp_code } }
 */
router.post("/:ind_code/companies", async (req, res, next) => {
  try {
    const { ind_code } = req.params;
    const { comp_code } = req.body;

    if (!comp_code) {
      throw new ExpressError("comp_code is required", 400);
    }

    // Optional: verify both exist for friendly 404s
    const ind = await db.query(`SELECT code FROM industries WHERE code = $1`, [ind_code]);
    if (ind.rows.length === 0) throw new ExpressError("Industry not found", 404);

    const comp = await db.query(`SELECT code FROM companies WHERE code = $1`, [comp_code]);
    if (comp.rows.length === 0) throw new ExpressError("Company not found", 404);

    const result = await db.query(
      `INSERT INTO companies_industries (comp_code, ind_code)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING
       RETURNING comp_code, ind_code`,
      [comp_code, ind_code]
    );

    // If it already existed, RETURNING may be empty; still return a sane response
    const payload = result.rows[0] || { comp_code, ind_code };

    return res.status(201).json({ association: payload });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
