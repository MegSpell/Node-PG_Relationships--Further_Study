process.env.NODE_ENV = "test"; // Ensure we use the test database

const request = require("supertest"); // Allows us to simulate HTTP requests
const app = require("../app");        // The Express app
const db = require("../db");          // Our PostgreSQL client

// We'll store invoice objects here for reuse in our tests
let unpaidInvoice;
let paidInvoice;
let testInvoice;

beforeEach(async () => {
  // Clear all data before each test to keep it isolated
  await db.query("DELETE FROM invoices");
  await db.query("DELETE FROM companies");

  // Add a company to associate invoices with
  await db.query(`
    INSERT INTO companies (code, name, description)
    VALUES ('ibm', 'IBM', 'Big Blue')
  `);

  // Add an unpaid invoice (paid = false, paid_date = null)
  const unpaidRes = await db.query(`
    INSERT INTO invoices (comp_code, amt, paid, paid_date)
    VALUES ('ibm', 300, false, null)
    RETURNING *`);
  unpaidInvoice = unpaidRes.rows[0];

  // Add a paid invoice (paid = true, paid_date = '2023-01-01')
  const paidRes = await db.query(`
    INSERT INTO invoices (comp_code, amt, paid, paid_date)
    VALUES ('ibm', 1000, true, '2023-01-01')
    RETURNING *`);
  paidInvoice = paidRes.rows[0];

  // Use unpaid invoice as testInvoice for backward compatibility
  testInvoice = unpaidInvoice;
});

afterAll(async () => {
  // Close the DB connection after all tests run
  await db.end();
});

/** GET /invoices - should return a list of invoices */
describe("GET /invoices", () => {
  test("Gets a list of invoices", async () => {
    const res = await request(app).get("/invoices");
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      invoices: [
        { id: unpaidInvoice.id, comp_code: "ibm" },
        { id: paidInvoice.id, comp_code: "ibm" }
      ]
    });
  });
});

/** GET /invoices/:id - should return one invoice with company info */
describe("GET /invoices/:id", () => {
  test("Gets a single invoice by ID with company info", async () => {
    const res = await request(app).get(`/invoices/${testInvoice.id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.invoice).toEqual({
      id: testInvoice.id,
      amt: 300,
      paid: false,
      add_date: expect.any(String), // Expect any ISO string
      paid_date: null,
      company: {
        code: "ibm",
        name: "IBM",
        description: "Big Blue"
      }
    });
  });

  test("Responds with 404 for invalid invoice ID", async () => {
    const res = await request(app).get("/invoices/9999");
    expect(res.statusCode).toBe(404);
  });
});

/** POST /invoices - should create a new invoice */
describe("POST /invoices", () => {
  test("Creates a new invoice", async () => {
    const res = await request(app)
      .post("/invoices")
      .send({ comp_code: "ibm", amt: 1000 });

    expect(res.statusCode).toBe(201);
    expect(res.body.invoice).toEqual({
      id: expect.any(Number),
      comp_code: "ibm",
      amt: 1000,
      paid: false,
      add_date: expect.any(String),
      paid_date: null
    });
  });
});

/** PUT /invoices/:id - should handle amount and paid status updates */
describe("PUT /invoices/:id", () => {
  test("Updates unpaid invoice to paid (sets paid_date)", async () => {
    const res = await request(app)
      .put(`/invoices/${unpaidInvoice.id}`)
      .send({ amt: 400, paid: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.invoice).toEqual({
      id: unpaidInvoice.id,
      comp_code: "ibm",
      amt: 400,
      paid: true,
      add_date: expect.any(String),
      paid_date: expect.any(String) // should now be set
    });
  });

  test("Updates paid invoice to unpaid (clears paid_date)", async () => {
    const res = await request(app)
      .put(`/invoices/${paidInvoice.id}`)
      .send({ amt: 800, paid: false });

    expect(res.statusCode).toBe(200);
    expect(res.body.invoice).toEqual({
      id: paidInvoice.id,
      comp_code: "ibm",
      amt: 800,
      paid: false,
      add_date: expect.any(String),
      paid_date: null
    });
  });

  test("Keeps paid_date unchanged if paid status doesn't change", async () => {
    const res = await request(app)
      .put(`/invoices/${paidInvoice.id}`)
      .send({ amt: 1200, paid: true });

    expect(res.statusCode).toBe(200);

    // Individually assert to allow looser date match (avoid timezone flakiness)
    expect(res.body.invoice.id).toBe(paidInvoice.id);
    expect(res.body.invoice.comp_code).toBe("ibm");
    expect(res.body.invoice.amt).toBe(1200);
    expect(res.body.invoice.paid).toBe(true);
    expect(res.body.invoice.add_date).toEqual(expect.any(String));
    expect(res.body.invoice.paid_date).toMatch(/^2023-01-01/); // starts with same date
  });

  test("Responds with 404 for invalid invoice ID", async () => {
    const res = await request(app)
      .put("/invoices/9999")
      .send({ amt: 123, paid: true });

    expect(res.statusCode).toBe(404);
  });
});

/** DELETE /invoices/:id - should delete invoice */
describe("DELETE /invoices/:id", () => {
  test("Deletes an invoice", async () => {
    const res = await request(app).delete(`/invoices/${testInvoice.id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "deleted" });
  });

  test("Responds with 404 for invalid invoice ID", async () => {
    const res = await request(app).delete("/invoices/9999");
    expect(res.statusCode).toBe(404);
  });
});
