// server.js
const Recipe = require('./models/Recipe');

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.json());

// Simple wrapper to catch async errors and forward to next()
const wrap = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Root and health routes
app.get('/', (req, res) => res.send('CookSmart backend is up ✅'));
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// GET /recipes - return all recipes
app.get('/recipes', wrap(async (req, res) => {
  const recipes = await Recipe.find();
  res.json(recipes);
}));

// GET /recipes/:id - return single recipe by id
app.get('/recipes/:id', wrap(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe) return res.status(404).json({ error: "Recipe not found" });
  res.json(recipe);
}));

// GET /search?ingredients=tomato,garlic&mode=and|or
app.get('/search', wrap(async (req, res) => {
  const terms = (req.query.ingredients || "")
    .toLowerCase()
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);

  if (terms.length === 0) return res.json([]);

  const mode = (req.query.mode || "and").toLowerCase();
  let query = {};

  if (mode === "or") {
    query = { ingredients: { $in: terms } };
  } else {
    query = { ingredients: { $all: terms } };
  }

  const results = await Recipe.find(query);
  res.json(results);
}));

// Add new recipe
app.post('/recipes', wrap(async (req, res) => {
  const newRecipe = new Recipe(req.body);
  await newRecipe.save();
  res.status(201).json(newRecipe);
}));

// Update recipe
app.put('/recipes/:id', wrap(async (req, res) => {
  const updated = await Recipe.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!updated) return res.status(404).json({ error: "Recipe not found" });
  res.json(updated);
}));

// Delete recipe
app.delete('/recipes/:id', wrap(async (req, res) => {
  const deleted = await Recipe.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Recipe not found" });
  res.json({ message: "Recipe deleted" });
}));

// Connect to MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/cooksmart")
  .then(() => console.log("✅ Connected to MongoDB successfully"))
  .catch(err => console.error("❌ MongoDB connection error:", err));

// Error handler middleware (must be after routes)
app.use((err, req, res, next) => {
  console.error(err && err.stack ? err.stack : err);
  res.status(500).json({ error: 'Internal Server Error', detail: err && err.message ? err.message : String(err) });
});

// Use a different port than MongoDB
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));
