require('dotenv').config(); // Читаємо налаштування з .env
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { Pool } = require('pg'); // Бібліотека для роботи з PostgreSQL

const app = express();

// Підключення до бази даних
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// Перевіряємо та створюємо папку для кешу
const cacheDir = process.env.CACHE_DIR || './cache';
if (!fs.existsSync(cacheDir)) {
  fs.mkdirSync(cacheDir, { recursive: true });
}

const upload = multer({ dest: cacheDir });

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Роздача HTML форм
app.get('/RegisterForm.html', (req, res) => res.sendFile(path.join(__dirname, 'RegisterForm.html')));
app.get('/SearchForm.html', (req, res) => res.sendFile(path.join(__dirname, 'SearchForm.html')));
// Віддаємо файл документації для Swagger з дозволом CORS
app.get('/api-docs', (req, res) => {
  res.header("Access-Control-Allow-Origin", "*"); // Дозволяємо доступ з будь-якого порту
  res.sendFile(path.join(__dirname, 'swagger.json'));
});

app.post('/register', upload.single('photo'), async (req, res) => {
  const { inventory_name, description } = req.body;
  
  if (!inventory_name) {
    return res.status(400).send('Bad Request: Ім\'я речі обов\'язкове');
  }

  const id = Date.now().toString();
  const photoPath = req.file ? req.file.path : null;

  try {
    // SQL-запит для запису в таблицю
    const result = await pool.query(
      'INSERT INTO inventory (id, inventory_name, description, photo_path) VALUES ($1, $2, $3, $4) RETURNING *',
      [id, inventory_name, description, photoPath]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Помилка сервера');
  }
});

// GET /inventory - Читання з Бази Даних
app.get('/inventory', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inventory');
    res.status(200).json(result.rows);
  } catch (err) {
    res.status(500).send('Помилка сервера');
  }
});
console.log('Тест');
// GET /inventory/:id
app.get('/inventory/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inventory WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).send('Not Found');
    res.status(200).json(result.rows[0]);
  } catch (err) {
    res.status(500).send('Помилка сервера');
  }
});

// PUT /inventory/:id
app.put('/inventory/:id', async (req, res) => {
  try {
    const { inventory_name, description } = req.body;
    
    const result = await pool.query(
      'UPDATE inventory SET inventory_name = COALESCE($1, inventory_name), description = COALESCE($2, description) WHERE id = $3 RETURNING *',
      [inventory_name, description, req.params.id]
    );
    
    if (result.rows.length === 0) return res.status(404).send('Not Found');
    res.status(200).json(result.rows[0]);
  } catch (err) {
    res.status(500).send('Помилка сервера');
  }
});

// DELETE /inventory/:id
app.delete('/inventory/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM inventory WHERE id = $1 RETURNING *', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).send('Not Found');
    res.status(200).send('Deleted');
  } catch (err) {
    res.status(500).send('Помилка сервера');
  }
});

// Запуск сервера
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Сервер працює на порту ${port}`);
});