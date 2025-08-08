// Ensure tests use the test environment (separate test DB if configured)
process.env.NODE_ENV = "test";

const request = require("supertest"); // Library to simulate HTTP requests
const app = require("../app");        // Import your Express app
const db = require("../db");          // Import the database connection

/** Before each test, clean the table and insert a test company */
beforeEach(async () => {
  await db.query("DELETE FROM companies");
  await db.query(`
    INSERT INTO companies (code, name, description)
    VALUES ('apple', 'Apple', 'Maker of OSX')`);
});

/** After all tests run, close the database connection */
afterAll(async () => {
  await db.end();
});

/** GET /companies - Return list of companies */
describe("GET /companies", () => {
  test("Returns list of companies", async () => {
    const res = await request(app).get("/companies");

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      companies: [
        { code: "apple", name: "Apple" }
      ]
    });
  });
});

/** GET /companies/:code - Return a single company by code */
describe("GET /companies/:code", () => {
  test("Returns a single company", async () => {
    const res = await request(app).get("/companies/apple");

    expect(res.statusCode).toBe(200);
    expect(res.body.company).toEqual({
      code: "apple",
      name: "Apple",
      description: "Maker of OSX",
    //   invoices: []   // No invoices expected since we didn’t insert any
    // HAD TO UPDATE TO ALLOW INDUSTRIES!
      invoices: expect.any(Array),
      industries: expect.any(Array)  // ✅ allow any array
    });
  });

  test("Responds 404 if company not found", async () => {
    const res = await request(app).get("/companies/badcode");
    expect(res.statusCode).toBe(404);
  });
});

/** POST /companies - Create a new company
 * In this version, we’re using slugify to auto-generate the `code` */
describe("POST /companies", () => {
  test("Creates a new company with slugified code", async () => {
    const res = await request(app)
      .post("/companies")
      .send({ name: "Tesla Motors", description: "Electric cars" });

    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      company: {
        code: "tesla-motors", // This should be generated via slugify
        name: "Tesla Motors",
        description: "Electric cars"
      }
    });
  });
});

/** PUT /companies/:code - Update a company */
describe("PUT /companies/:code", () => {
  test("Updates an existing company", async () => {
    const res = await request(app)
      .put("/companies/apple")
      .send({ name: "Apple Inc", description: "New description" });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      company: {
        code: "apple",
        name: "Apple Inc",
        description: "New description"
      }
    });
  });

  test("Responds 404 if company not found", async () => {
    const res = await request(app)
      .put("/companies/badcode")
      .send({ name: "Doesn't", description: "Exist" });

    expect(res.statusCode).toBe(404);
  });
});

/** DELETE /companies/:code - Delete a company */
describe("DELETE /companies/:code", () => {
  test("Deletes a company", async () => {
    const res = await request(app).delete("/companies/apple");

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "deleted" });
  });

  test("Responds 404 if company not found", async () => {
    const res = await request(app).delete("/companies/badcode");
    expect(res.statusCode).toBe(404);
  });
});
