const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const config = require("./config");

const dbFilePath = path.join(__dirname, "database.json");

// Helper to read database
function readDb() {
  try {
    if (!fs.existsSync(dbFilePath)) {
      const initialDb = { users: [{ username: "shivangi", password: "shivangi" }], tasks: [] };
      fs.writeFileSync(dbFilePath, JSON.stringify(initialDb, null, 2));
      return initialDb;
    }
    const data = fs.readFileSync(dbFilePath, "utf8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database:", err);
    return { users: [], tasks: [] };
  }
}

// Helper to write database
function writeDb(db) {
  try {
    fs.writeFileSync(dbFilePath, JSON.stringify(db, null, 2));
  } catch (err) {
    console.error("Error writing database:", err);
  }
}

// Token helpers
function generateToken(username) {
  return Buffer.from(`${username}:${config.tokenSecret}`).toString("base64");
}

function verifyToken(token) {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const [username, secret] = decoded.split(":");
    if (secret === config.tokenSecret) {
      return username;
    }
  } catch (e) {}
  return null;
}

// Public Auth Routes
router.route("/register")
  .get((req, res) => {
    const username = verifyToken(req.cookies.token);
    if (username) return res.redirect("/");
    res.render("register", { error: null });
  })
  .post((req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.render("register", { error: "Username and password are required." });
    }
    
    const db = readDb();
    const userExists = db.users.some(u => u.username.toLowerCase() === username.toLowerCase());
    
    if (userExists) {
      return res.render("register", { error: "Username already exists." });
    }
    
    db.users.push({ username, password });
    writeDb(db);
    
    const token = generateToken(username);
    res.cookie("token", token, { maxAge: 1000 * 60 * 60 * 24 * 7 }); // 7 days
    res.redirect("/");
  });

router.route("/login")
  .get((req, res) => {
    const username = verifyToken(req.cookies.token);
    if (username) return res.redirect("/");
    res.render("login", { error: null });
  })
  .post((req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.render("login", { error: "Username and password are required." });
    }
    
    const db = readDb();
    const user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);
    
    if (!user) {
      return res.render("login", { error: "Invalid username or password." });
    }
    
    const token = generateToken(user.username);
    res.cookie("token", token, { maxAge: 1000 * 60 * 60 * 24 * 7 }); // 7 days
    res.redirect("/");
  });

router.get("/logout", (req, res) => {
  res.clearCookie("token").redirect("/login");
});

// Authentication middleware for dashboard & tasks
function authMiddleware(req, res, next) {
  const username = verifyToken(req.cookies.token);
  if (username) {
    req.username = username;
    next();
  } else {
    res.clearCookie("token").redirect("/login");
  }
}

// Protected UI route
router.get("/", authMiddleware, (req, res) => {
  const db = readDb();
  // Filter tasks belonging only to the logged-in user
  const userTasks = db.tasks.filter(t => t.username === req.username);
  res.render("dashboard", { username: req.username, tasks: userTasks });
});

// Protected Tasks API endpoints
router.post("/tasks", authMiddleware, (req, res) => {
  const { title, description, status, priority, dueDate } = req.body;
  if (!title) {
    return res.status(400).json({ error: "Title is required." });
  }

  const db = readDb();
  const newTask = {
    id: "TSK-" + Math.random().toString(36).substring(2, 8).toUpperCase(),
    username: req.username,
    title,
    description: description || "",
    status: status || "todo",
    priority: priority || "medium",
    dueDate: dueDate || "",
    createdAt: new Date().toISOString()
  };

  db.tasks.push(newTask);
  writeDb(db);

  res.json({ success: true, task: newTask });
});

router.put("/tasks/:id", authMiddleware, (req, res) => {
  const taskId = req.params.id;
  const { title, description, status, priority, dueDate } = req.body;

  const db = readDb();
  const taskIndex = db.tasks.findIndex(t => t.id === taskId && t.username === req.username);

  if (taskIndex === -1) {
    return res.status(404).json({ error: "Task not found." });
  }

  const task = db.tasks[taskIndex];
  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  if (dueDate !== undefined) task.dueDate = dueDate;

  writeDb(db);
  res.json({ success: true, task });
});

router.delete("/tasks/:id", authMiddleware, (req, res) => {
  const taskId = req.params.id;

  const db = readDb();
  const initialLength = db.tasks.length;
  db.tasks = db.tasks.filter(t => !(t.id === taskId && t.username === req.username));

  if (db.tasks.length === initialLength) {
    return res.status(404).json({ error: "Task not found." });
  }

  writeDb(db);
  res.json({ success: true });
});

module.exports = router;
