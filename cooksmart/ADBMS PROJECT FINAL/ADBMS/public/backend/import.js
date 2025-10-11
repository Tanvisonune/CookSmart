const mongoose = require('mongoose');
const Recipe = require('./models/Recipe');
const data = require('./recipes.json');

mongoose.connect("mongodb://localhost:27017/cooksmart")
.then(async () => {
  await Recipe.insertMany(data);
  console.log("✅ Data imported");
  process.exit();
})
.catch(err => console.error(err));
