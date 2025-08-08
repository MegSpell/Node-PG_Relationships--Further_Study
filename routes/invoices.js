// routes/invoices.js

const express = require("express");
const router = new express.Router();
const db = require("../db"); // DB connection
const ExpressError = require("../expressError");

/** GET /invoices
 * Returns list of invoices: {invoices: [{id, comp_code}, ...]}
 */
router.get("/", async function (req, res, next) {
  try {
    const result = await db.query("SELECT id, comp_code FROM invoices");
    return res.json({ invoices: result.rows });
  } catch (err) {
    return next(err);
  }
});

/** GET /invoices/:id
 * Returns invoice by id:
 * {invoice: {id, amt, paid, add_date, paid_date, company: {...}}}
 */
router.get("/:id", async function (req, res, next) {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT i.id, i.amt, i.paid, i.add_date, i.paid_date,
              c.code, c.name, c.description
       FROM invoices AS i
         JOIN companies AS c ON i.comp_code = c.code
       WHERE i.id = $1`,
      [id]
    );

    const row = result.rows[0];

    if (!row) {
      throw new ExpressError("Invoice not found", 404);
    }

    const invoice = {
      id: row.id,
      amt: row.amt,
      paid: row.paid,
      add_date: row.add_date,
      paid_date: row.paid_date,
      company: {
        code: row.code,
        name: row.name,
        description: row.description
      }
    };

    return res.json({ invoice });
  } catch (err) {
    return next(err);
  }
});

/** POST /invoices
 * Adds a new invoice.
 * Needs {comp_code, amt}
 * Returns: {invoice: {id, comp_code, amt, paid, add_date, paid_date}}
 */
router.post("/", async function (req, res, next) {
  try {
    const { comp_code, amt } = req.body;

    const result = await db.query(
      `INSERT INTO invoices (comp_code, amt)
       VALUES ($1, $2)
       RETURNING id, comp_code, amt, paid, add_date, paid_date`,
      [comp_code, amt]
    );

    return res.status(201).json({ invoice: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

/** PUT /invoices/:id
 * Updates an existing invoice.
 * Needs {amt}
 * Returns: {invoice: {id, comp_code, amt, paid, add_date, paid_date}}
 */

//ORIGINAL PUT ROUTE:

// router.put("/:id", async function (req, res, next) {
//   try {
//     const { id } = req.params;
//     const { amt } = req.body;

//     const result = await db.query(
//       `UPDATE invoices
//        SET amt = $1
//        WHERE id = $2
//        RETURNING id, comp_code, amt, paid, add_date, paid_date`,
//       [amt, id]
//     );

//     if (result.rows.length === 0) {
//       throw new ExpressError("Invoice not found", 404);
//     }

//     return res.json({ invoice: result.rows[0] });
//   } catch (err) {
//     return next(err);
//   }
// });

///UPDATED PUT ROUTE:
router.put("/:id", async function (req, res, next) {
  try {
    const { id } = req.params;
    const { amt, paid } = req.body;

    // 1. Get current invoice
    const currResult = await db.query(
      "SELECT paid, paid_date FROM invoices WHERE id = $1",
      [id]
    );

    const invoice = currResult.rows[0];
    if (!invoice) {
      throw new ExpressError("Invoice not found", 404);
    }

    let paidDate = invoice.paid_date;

    // 2. Determine new paid_date logic
    if (!invoice.paid && paid) {
      // unpaid → paid now
      paidDate = new Date();
    } else if (invoice.paid && !paid) {
      // paid → now unpaid
      paidDate = null;
    }
    // else keep the existing paidDate

    // 3. Perform update
    const result = await db.query(
      `UPDATE invoices
       SET amt=$1, paid=$2, paid_date=$3
       WHERE id=$4
       RETURNING id, comp_code, amt, paid, add_date, paid_date`,
      [amt, paid, paidDate, id]
    );

    return res.json({ invoice: result.rows[0] });

  } catch (err) {
    return next(err);
  }
});


/** DELETE /invoices/:id
 * Deletes invoice.
 * Returns: {status: "deleted"}
 */
router.delete("/:id", async function (req, res, next) {
  try {
    const { id } = req.params;

    const result = await db.query(
      "DELETE FROM invoices WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rows.length === 0) {
      throw new ExpressError("Invoice not found", 404);
    }

    return res.json({ status: "deleted" });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
