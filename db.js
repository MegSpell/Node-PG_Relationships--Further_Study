/** This file sets up and exports a connection to the PostgreSQL database using the pg library */

const { Client } = require("pg");

// Connect to local database named 'biztime'
// (You can later swap this for an env variable if needed)
const client = new Client({
  connectionString: "postgresql:///biztime"
});

// Establish the connection
client.connect();

// Export the connected client so other files (routes, etc.) can use it
module.exports = client;
