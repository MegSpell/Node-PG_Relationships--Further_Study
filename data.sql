
-- ==========================================================
-- Full reset for Biztime schema + seed data (with industries)
-- ==========================================================

-- Drop in dependency order (join table first, then others)
DROP TABLE IF EXISTS companies_industries;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS companies;
DROP TABLE IF EXISTS industries;

-- =========================
-- Core tables: companies, invoices
-- =========================

-- Companies: basic company info
CREATE TABLE companies (
    code text PRIMARY KEY,
    name text NOT NULL UNIQUE,
    description text
);

-- Invoices: belongs to a company
CREATE TABLE invoices (
    id serial PRIMARY KEY,
    comp_code text NOT NULL REFERENCES companies ON DELETE CASCADE,
    amt float NOT NULL,
    paid boolean DEFAULT false NOT NULL,
    add_date date DEFAULT CURRENT_DATE NOT NULL,
    paid_date date,
    CONSTRAINT invoices_amt_check CHECK (amt > 0)
);

-- =========================
-- Many-to-many: industries
-- =========================

-- Industries: list of possible industries
CREATE TABLE industries (
    code text PRIMARY KEY,
    industry text NOT NULL
);

-- Join table: companies <-> industries
-- A company can belong to many industries; an industry can have many companies
CREATE TABLE companies_industries (
    comp_code text NOT NULL REFERENCES companies(code) ON DELETE CASCADE,
    ind_code  text NOT NULL REFERENCES industries(code) ON DELETE CASCADE,
    PRIMARY KEY (comp_code, ind_code)
);

-- =========================
-- Seed data
-- =========================

-- Companies
INSERT INTO companies
  VALUES ('apple', 'Apple Computer', 'Maker of OSX.'),
         ('ibm', 'IBM', 'Big blue.');

-- Invoices
INSERT INTO invoices (comp_code, amt, paid, paid_date)
  VALUES ('apple', 100, false, null),
         ('apple', 200, false, null),
         ('apple', 300, true,  '2018-01-01'),
         ('ibm',   400, false, null);

-- Industries
INSERT INTO industries (code, industry) VALUES
  ('acct', 'Accounting'),
  ('tech', 'Technology'),
  ('ret',  'Retail');

-- Company ↔ Industry associations
-- (Adjust company codes here if yours differ)
INSERT INTO companies_industries (comp_code, ind_code) VALUES
  ('apple', 'tech'),
  ('ibm',   'tech'),
  ('ibm',   'acct');










-----------------------------------
-- \c biztime

-- DROP TABLE IF EXISTS invoices;
-- DROP TABLE IF EXISTS companies;

-- CREATE TABLE companies (
--     code text PRIMARY KEY,
--     name text NOT NULL UNIQUE,
--     description text
-- );

-- CREATE TABLE invoices (
--     id serial PRIMARY KEY,
--     comp_code text NOT NULL REFERENCES companies ON DELETE CASCADE,
--     amt float NOT NULL,
--     paid boolean DEFAULT false NOT NULL,
--     add_date date DEFAULT CURRENT_DATE NOT NULL,
--     paid_date date,
--     CONSTRAINT invoices_amt_check CHECK ((amt > (0)::double precision))
-- );

-- INSERT INTO companies
--   VALUES ('apple', 'Apple Computer', 'Maker of OSX.'),
--          ('ibm', 'IBM', 'Big blue.');

-- INSERT INTO invoices (comp_Code, amt, paid, paid_date)
--   VALUES ('apple', 100, false, null),
--          ('apple', 200, false, null),
--          ('apple', 300, true, '2018-01-01'),
--          ('ibm', 400, false, null);
