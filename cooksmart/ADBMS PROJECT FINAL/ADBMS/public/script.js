// Updated Frontend script that connects to backend API on port 3000
const API_BASE_URL = 'http://localhost:3000';
let selectedIngredients = [];
let activeFilters = new Set(['all']); // Start with 'all' filter active

function updateSearchButton() {
  // No longer needed since we removed the search button
}

function addIngredient() {
  const input = document.getElementById('ingredientInput');
  if (!input) return;
  // Support comma-separated multiple ingredients in one entry
  const raw = input.value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  let added = false;
  raw.forEach(val => {
    if (val && !selectedIngredients.includes(val)) {
      selectedIngredients.push(val);
      added = true;
    }
  });
  if (added) {
    renderIngredients();
    // Automatically search when ingredients are added
    fetchResultsFromServer();
  }
  input.value = '';
}

function renderIngredients() {
  const container = document.getElementById('ingredientsList');
  if (!container) return;
  container.innerHTML = selectedIngredients.map(i => 
    `<span class="ingredient-tag">${i} <button class="remove-ingredient" onclick="removeIngredient('${i}')">×</button></span>`
  ).join('');
}

function removeIngredient(ingredient) {
  selectedIngredients = selectedIngredients.filter(i => i !== ingredient);
  renderIngredients();
  if (selectedIngredients.length > 0) fetchResultsFromServer();
  else {
    const container = document.getElementById('recipesContainer');
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h4>Ready to cook something amazing?</h4>
          <p>Add ingredients from your kitchen to discover personalized recipes!</p>
        </div>
      `;
    }
    const countEl = document.getElementById('recipeCount');
    if (countEl) countEl.textContent = '0 recipes found';
  }
}

async function searchRecipes() {
  if (selectedIngredients.length === 0) return;
  await fetchResultsFromServer();
}

async function fetchResultsFromServer() {
  const q = selectedIngredients.join(',');
  try {
    // Use AND mode so all entered ingredients must be present in results
    const res = await fetch(`${API_BASE_URL}/search?ingredients=${encodeURIComponent(q)}&mode=and`);
    if (!res.ok) throw new Error('Search failed');
    const data = await res.json();
    displayRecipes(data);
  } catch (err) {
    console.error('Search error:', err);
    const container = document.getElementById('recipesContainer');
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h4>Connection Error</h4>
          <p>Unable to connect to the server. Make sure the backend is running on port 3000.</p>
        </div>
      `;
    }
  }
}

function displayRecipes(list) {
  const container = document.getElementById('recipesContainer');
  const countEl = document.getElementById('recipeCount');
  
  if (!container) return;
  
  // Apply active filters to the list
  const filteredList = applyMultipleFilters(list);
  
  if (!filteredList || filteredList.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">😔</div>
        <h4>No recipes found</h4>
        <p>Try different ingredients or remove some filters!</p>
      </div>
    `;
    if (countEl) countEl.textContent = '0 recipes found';
    return;
  }

  if (countEl) countEl.textContent = `${filteredList.length} recipe${filteredList.length !== 1 ? 's' : ''} found`;

  container.innerHTML = filteredList.map(recipe => {
    // Determine if vegetarian from tags or explicit field
    const isVeg = recipe.tags?.includes('vegetarian') || recipe.isVegetarian || false;
    const categoryClass = isVeg ? 'veg' : 'nonveg';
    
    // Use cookingTime instead of prepTime + cookTime
    const totalTime = recipe.cookingTime || 'N/A';
    
    return `
      <div class="recipe-card" onclick="showRecipeDetails('${recipe._id}')">
        <div class="recipe-image">
          <img src="${recipe.image || 'https://via.placeholder.com/300x200?text=No+Image'}" 
               alt="${recipe.name}"
               onerror="this.src='https://via.placeholder.com/300x200?text=No+Image'">
        </div>
        <div class="recipe-content">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div class="recipe-title">${recipe.name}</div>
            <div class="category-badge ${categoryClass}">${isVeg ? 'Veg' : 'Non-Veg'}</div>
          </div>
          <div class="recipe-meta">
            <span>⏱️ ${totalTime} min</span>
            <span>⭐ ${recipe.rating || '4.5'}</span>
          </div>
          <p style="margin-bottom:12px;color:#666;font-size:14px">${recipe.description || 'Delicious recipe'}</p>
          <div class="recipe-ingredients">
            ${(recipe.ingredients || []).slice(0, 6).map(i => 
              `<span class="recipe-ingredient-tag">${i}</span>`
            ).join('')}
            ${recipe.ingredients && recipe.ingredients.length > 6 ? '<span class="recipe-ingredient-tag">...</span>' : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function applyMultipleFilters(recipes) {
  if (activeFilters.has('all') || activeFilters.size === 0) {
    return recipes;
  }

  return recipes.filter(recipe => {
    // Check all active filters
    for (const filter of activeFilters) {
      let passesFilter = true;
      
      switch(filter) {
        case 'vegetarian':
          passesFilter = recipe.tags?.includes('vegetarian') || recipe.isVegetarian;
          break;
        case 'nonveg':
          passesFilter = !(recipe.tags?.includes('vegetarian') || recipe.isVegetarian);
          break;
        case 'quick':
          const totalTime = recipe.cookingTime || 0;
          passesFilter = totalTime < 30;
          break;
        case 'easy':
          passesFilter = recipe.difficulty?.toLowerCase() === 'easy' || 
                        (typeof recipe.difficulty === 'string' && recipe.difficulty.toLowerCase().includes('easy'));
          break;
        case 'high_rating':
          passesFilter = (recipe.rating || 0) >= 4.5;
          break;
        case 'all':
          passesFilter = true;
          break;
        default:
          passesFilter = true;
      }
      
      // If any filter fails, exclude the recipe
      if (!passesFilter) {
        return false;
      }
    }
    
    return true;
  });
}

function handleIngredientKeyPress(e) { 
  if (e.key === 'Enter') addIngredient(); 
}

async function showRecipeDetails(id) {
  try {
    // Fetch recipe detail by id from server
    const res = await fetch(`${API_BASE_URL}/recipes/${id}`);
    if (!res.ok) throw new Error('Recipe not found');
    
    const recipe = await res.json();
    console.log('Fetched recipe detail:', recipe);
    
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px';
    
    // Check if vegetarian
    const isVeg = recipe.tags?.includes('vegetarian') || recipe.isVegetarian || false;
    
    // Nutrition section (if available)
    const nutritionHtml = recipe.nutrition ? `
      <h4 style="margin-top:16px">Nutrition (per serving)</h4>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px">
        <div style="background:#fff3e0;padding:8px;border-radius:8px">🔥 ${recipe.nutrition.calories} kcal</div>
        <div style="background:#e8f5e9;padding:8px;border-radius:8px">🍗 ${recipe.nutrition.protein_g} g protein</div>
        <div style="background:#f3e5f5;padding:8px;border-radius:8px">🥑 ${recipe.nutrition.fat_g} g fat</div>
        <div style="background:#e3f2fd;padding:8px;border-radius:8px">🍞 ${recipe.nutrition.carbs_g} g carbs</div>
      </div>
    ` : '';

    // Format instructions - handle both string and array
    let instructionsHtml = '';
    if (Array.isArray(recipe.instructions)) {
      instructionsHtml = `<ol style="padding-left:20px;line-height:1.8">${recipe.instructions.map(step => `<li>${step}</li>`).join('')}</ol>`;
    } else {
      instructionsHtml = `<div style="background:#f7fafc;padding:12px;border-radius:8px;line-height:1.6">${recipe.instructions || 'No instructions available'}</div>`;
    }

    modal.innerHTML = `
      <div style="background:white;padding:24px;border-radius:12px;max-width:800px;width:100%;max-height:85vh;overflow:auto;position:relative">
        <button onclick="this.closest('div[style*=fixed]').remove()" 
                style="position:sticky;top:0;float:right;border:none;background:#f3f4f6;width:32px;height:32px;border-radius:50%;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:1">×</button>
        
        <img src="${recipe.image || 'https://via.placeholder.com/800x300?text=No+Image'}" 
             alt="${recipe.name}"
             onerror="this.src='https://via.placeholder.com/800x300?text=No+Image'"
             style="width:100%;height:250px;object-fit:cover;border-radius:8px;margin-bottom:16px">
        
        <h2 style="margin:0 0 8px 0;color:#764ba2">${recipe.name}</h2>
        ${recipe.cuisine && recipe.cuisine !== 'International' ? `<p style="color:#667eea;margin-bottom:12px">${recipe.cuisine} Cuisine</p>` : ''}
        
        <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:16px;color:#555">
          <!-- Use cookingTime instead of prepTime and cookTime -->
          <span><strong>⏱️ Total Time:</strong> ${recipe.cookingTime || 'N/A'} min</span>
          <span><strong>👥 Servings:</strong> ${recipe.servings || 'N/A'}</span>
          <span><strong>📊 Difficulty:</strong> ${recipe.difficulty || 'Medium'}</span>
          <span style="background:${isVeg ? '#d4edda' : '#f8d7da'};padding:4px 8px;border-radius:4px;font-weight:600">${isVeg ? '🥗 Veg' : '🍖 Non-Veg'}</span>
        </div>

        <h4 style="margin-top:16px;color:#764ba2">Ingredients</h4>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">
          ${(recipe.ingredients || []).map(i => 
            `<span style="background:#edf2f7;padding:8px 12px;border-radius:8px;font-size:14px">${i}</span>`
          ).join('')}
        </div>

        <h4 style="margin-top:16px;color:#764ba2">Instructions</h4>
        ${instructionsHtml}

        ${nutritionHtml}

        ${recipe.tags && recipe.tags.length > 0 ? `
          <h4 style="margin-top:16px;color:#764ba2">Tags</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${recipe.tags.map(tag => `<span style="background:#e0e7ff;padding:4px 10px;border-radius:12px;font-size:13px;color:#667eea">#${tag}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
    
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { 
      if (e.target === modal) modal.remove(); 
    });
    
  } catch (err) {
    console.error('Error loading recipe:', err);
    alert(err.message || 'Unable to load recipe details');
  }
}

// Enhanced filter functionality for discover page
document.addEventListener('DOMContentLoaded', () => {
  // Setup quick filter buttons
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', async function() {
      const filter = this.dataset.filter;
      
      // Special handling for 'all' filter
      if (filter === 'all') {
        // If clicking 'all', clear all other filters
        activeFilters.clear();
        activeFilters.add('all');
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
      } else {
        // Remove 'all' filter when selecting specific filters
        activeFilters.delete('all');
        
        // Toggle the clicked filter
        if (activeFilters.has(filter)) {
          activeFilters.delete(filter);
          this.classList.remove('active');
          
          // If no filters are active, activate 'all'
          if (activeFilters.size === 0) {
            activeFilters.add('all');
            const allBtn = document.querySelector('[data-filter="all"]');
            if (allBtn) allBtn.classList.add('active');
          }
        } else {
          activeFilters.add(filter);
          this.classList.add('active');
          
          // Ensure 'all' button is not active
          const allBtn = document.querySelector('[data-filter="all"]');
          if (allBtn) allBtn.classList.remove('active');
        }
      }
      
      // Update active filters display
      updateActiveFiltersDisplay();
      
      // Apply filters if we have ingredients
      if (selectedIngredients.length > 0) {
        await fetchResultsFromServer();
      } else {
        // Clear results if no ingredients
        const container = document.getElementById('recipesContainer');
        if (container) {
          container.innerHTML = `
            <div class="empty-state">
              <div class="empty-state-icon">🔍</div>
              <h4>Ready to cook something amazing?</h4>
              <p>Add ingredients from your kitchen to discover personalized recipes!</p>
            </div>
          `;
        }
        const countEl = document.getElementById('recipeCount');
        if (countEl) countEl.textContent = '0 recipes found';
      }
    });
  });
});

function updateActiveFiltersDisplay() {
  const activeFiltersEl = document.getElementById('activeFilters');
  if (!activeFiltersEl) return;
  
  if (activeFilters.has('all') || activeFilters.size === 0) {
    activeFiltersEl.innerHTML = '<span style="color:#667eea; font-size:0.9rem;">Showing all recipes</span>';
  } else {
    const filterNames = {
      'vegetarian': '🥗 Vegetarian',
      'nonveg': '🍗 Non-Veg', 
      'quick': '⚡ Quick',
      'easy': '😊 Easy',
      'high_rating': '⭐ Top Rated'
    };
    
    const activeFilterNames = Array.from(activeFilters).map(f => filterNames[f] || f);
    activeFiltersEl.innerHTML = `<span style="color:#667eea; font-size:0.9rem;">Active filters: ${activeFilterNames.join(', ')}</span>`;
  }
}

// Load all recipes on page load (for index page featured recipes)
async function loadFeaturedRecipes() {
  try {
    const res = await fetch(`${API_BASE_URL}/recipes`);
    if (!res.ok) throw new Error('Failed to fetch recipes');
    const recipes = await res.json();
    
    // Show first 6 recipes as featured
    const featured = recipes.slice(0, 6);
    displayFeaturedRecipes(featured);
  } catch (err) {
    console.error('Error loading featured recipes:', err);
  }
}

function displayFeaturedRecipes(recipes) {
  const container = document.getElementById('featuredRecipes');
  if (!container) return;
  
  if (recipes.length === 0) {
    container.innerHTML = '<p style="text-align:center;color:#666">No recipes available yet.</p>';
    return;
  }
  
  container.innerHTML = recipes.map(recipe => `
    <div class="recipe-card" onclick="showRecipeDetails('${recipe._id}')">
      <div class="recipe-image">
        <img src="${recipe.image || 'https://via.placeholder.com/300x200?text=No+Image'}" 
             alt="${recipe.name}"
             onerror="this.src='https://via.placeholder.com/300x200?text=No+Image'">
      </div>
      <div class="recipe-content">
        <div class="recipe-title">${recipe.name}</div>
        <div class="recipe-meta">
          <span>⏱️ ${recipe.cookingTime || 'N/A'} min</span>
          <span>⭐ ${recipe.rating || '4.5'}</span>
        </div>
        <p style="font-size:14px;color:#666;margin:8px 0">${recipe.description || 'Delicious recipe'}</p>
      </div>
    </div>
  `).join('');
}

// Load featured recipes if we're on index page
if (window.location.pathname.includes('index.html') || window.location.pathname === '/' || window.location.pathname === '') {
  document.addEventListener('DOMContentLoaded', loadFeaturedRecipes);
}