const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const config = require("./config");

const app = express();

// Configure template rendering for HTML files using EJS
app.engine("html", require("ejs").renderFile);
app.set("view engine", "html");
app.set("views", path.join(__dirname, "views"));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static files (optional, in case we need static assets)
app.use(express.static(path.join(__dirname, "public")));

// Load routing
const router = require("./router");
app.use("/", router);

// Start Server
const PORT = config.port || 6589;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n=============================================`);
  console.log(`APHELION RUNNING: http://localhost:${PORT}`);
  console.log(`=============================================\n`);
});
