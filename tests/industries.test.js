// Ensure we run in test mode (so you can swap DB config if you want)
process.env.NODE_ENV = "test";

const request = require("supertest");
const app = require("../app");
const db = require("../db");

// Optional: hide noisy error stacks in test output (404s, etc.)
beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});

beforeEach(async () => {
  // Wipe join table first (FK), then children
  await db.query("DELETE FROM companies_industries");
  await db.query("DELETE FROM invoices");   // not strictly required here
  await db.query("DELETE FROM industries");
  await db.query("DELETE FROM companies");

  // Seed base companies
  await db.query(`
    INSERT INTO companies (code, name, description)
    VALUES 
      ('apple', 'Apple Computer', 'Maker of OSX.'),
      ('ibm', 'IBM', 'Big blue.')
  `);

  // Seed industries
  await db.query(`
    INSERT INTO industries (code, industry)
    VALUES
      ('acct', 'Accounting'),
      ('tech', 'Technology'),
      ('ret',  'Retail')
  `);

  // Make associations: apple->tech, ibm->tech & ibm->acct
  await db.query(`
    INSERT INTO companies_industries (comp_code, ind_code)
    VALUES 
      ('apple','tech'),
      ('ibm','tech'),
      ('ibm','acct')
  `);
});

afterAll(async () => {
  await db.end();
});

/** GET /industries
 * Should list industries with array of company codes for each
 * { industries: [{ code, industry, companies: [...] }, ...] }
 */
describe("GET /industries", () => {
  test("returns all industries with company codes", async () => {
    const res = await request(app).get("/industries");
    expect(res.statusCode).toBe(200);

    // We don’t rely on order within arrays beyond what the SQL does,
    // so we’ll assert presence using arrayContaining/objectContaining.
    expect(res.body).toEqual({
      industries: expect.arrayContaining([
        expect.objectContaining({
          code: "acct",
          industry: "Accounting",
          companies: expect.arrayContaining(["ibm"]) // ibm linked to acct
        }),
        expect.objectContaining({
          code: "tech",
          industry: "Technology",
          companies: expect.arrayContaining(["apple", "ibm"])
        }),
        expect.objectContaining({
          code: "ret",
          industry: "Retail",
          companies: expect.any(Array) // [] initially
        })
      ])
    });
  });
});

/** POST /industries
 * Body: { code, industry }
 * Returns: { industry: { code, industry } }
 */
describe("POST /industries", () => {
  test("creates a new industry", async () => {
    const res = await request(app)
      .post("/industries")
      .send({ code: "health", industry: "Healthcare" });

    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      industry: { code: "health", industry: "Healthcare" }
    });

    // verify it shows up in GET /industries
    const list = await request(app).get("/industries");
    const found = list.body.industries.find((i) => i.code === "health");
    expect(found).toBeTruthy();
    expect(found.industry).toBe("Healthcare");
    expect(found.companies).toEqual([]); // no associations yet
  });

  test("400 if missing fields", async () => {
    const res = await request(app).post("/industries").send({ code: "oops" });
    expect(res.statusCode).toBe(400);
  });
});

/** POST /industries/:ind_code/companies
 * Body: { comp_code }
 * Returns: { association: { ind_code, comp_code } }
 */
describe("POST /industries/:ind_code/companies", () => {
  test("associates industry with company", async () => {
    // Add a brand new industry to prove path works end-to-end
    await request(app)
      .post("/industries")
      .send({ code: "ent", industry: "Entertainment" })
      .expect(201);

    const res = await request(app)
      .post("/industries/ent/companies")
      .send({ comp_code: "apple" });

    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      association: { ind_code: "ent", comp_code: "apple" }
    });

    // Confirm via GET /industries
    const list = await request(app).get("/industries");
    const ent = list.body.industries.find((i) => i.code === "ent");
    expect(ent).toBeTruthy();
    expect(ent.companies).toEqual(expect.arrayContaining(["apple"]));
  });

  test("404 if industry does not exist", async () => {
    const res = await request(app)
      .post("/industries/nope/companies")
      .send({ comp_code: "apple" });
    expect(res.statusCode).toBe(404);
  });

  test("404 if company does not exist", async () => {
    const res = await request(app)
      .post("/industries/tech/companies")
      .send({ comp_code: "ghostco" });
    expect(res.statusCode).toBe(404);
  });

  test("400 if comp_code missing", async () => {
    const res = await request(app).post("/industries/tech/companies").send({});
    expect(res.statusCode).toBe(400);
  });
});

/** Integration check:
 * GET /companies/:code should now include `industries: [...]` names
 */
describe("GET /companies/:code includes industries", () => {
  test("returns company with industries array of names", async () => {
    const res = await request(app).get("/companies/ibm");
    expect(res.statusCode).toBe(200);

    // industries should be names, not codes
    expect(res.body.company).toEqual(
      expect.objectContaining({
        code: "ibm",
        name: "IBM",
        industries: expect.arrayContaining(["Accounting", "Technology"])
      })
    );
  });

  test("works with company that has zero industries", async () => {
    // Make a new company with no associations
    await db.query(`
      INSERT INTO companies (code, name, description)
      VALUES ('solo', 'Solo Co', 'No industries yet')
    `);

    const res = await request(app).get("/companies/solo");
    expect(res.statusCode).toBe(200);
    expect(res.body.company.industries).toEqual([]); // empty array is fine
  });
});
