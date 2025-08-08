/** This file imports the Express app and starts the server on port 3000 */

const app = require("./app");

// Start the server and log a message to confirm it's running
app.listen(3000, function () {
  console.log("🚀 Server running on http://localhost:3000");
});
