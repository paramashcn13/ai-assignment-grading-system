const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'hackathon-secret-key-2024';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));

// Database setup
const db = new sqlite3.Database('./users.db', (err) => {
  if (err) console.error('❌ Database error:', err);
  else console.log('✅ Connected to SQLite database');
});

// Create all tables
db.serialize(() => {
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, () => console.log('✅ Users table ready'));

  // Evaluations table
  db.run(`
    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `, () => console.log('✅ Evaluations table ready'));

  // Questions table
  db.run(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      evaluation_id INTEGER NOT NULL,
      question_number INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      max_points INTEGER DEFAULT 100,
      rubric TEXT,
      FOREIGN KEY (evaluation_id) REFERENCES evaluations(id) ON DELETE CASCADE
    )
  `, () => console.log('✅ Questions table ready'));

  // Students table
  db.run(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      evaluation_id INTEGER NOT NULL,
      student_name TEXT NOT NULL,
      roll_number TEXT NOT NULL,
      email TEXT,
      FOREIGN KEY (evaluation_id) REFERENCES evaluations(id) ON DELETE CASCADE
    )
  `, () => console.log('✅ Students table ready'));

  // Grades table
  db.run(`
    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      evaluation_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      score INTEGER,
      grade TEXT,
      feedback TEXT,
      graded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (evaluation_id) REFERENCES evaluations(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    )
  `, () => console.log('✅ Grades table ready'));
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// ============================================
// AUTHENTICATION ROUTES
// ============================================

app.post('/api/signup', async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.run('INSERT INTO users (email, password, name) VALUES (?, ?, ?)',
      [email.toLowerCase(), hashedPassword, name || ''],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'Email already registered' });
          return res.status(500).json({ error: 'Database error' });
        }
        const token = jwt.sign({ id: this.lastID, email: email.toLowerCase() }, JWT_SECRET, { expiresIn: '7d' });
        console.log(`✅ New user registered: ${email}`);
        res.status(201).json({ message: 'Account created', token, user: { id: this.lastID, email: email.toLowerCase(), name: name || '' } });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  db.get('SELECT * FROM users WHERE email = ?', [email.toLowerCase()], async (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });
    
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    console.log(`✅ User logged in: ${user.email}`);
    res.json({ message: 'Login successful', token, user: { id: user.id, email: user.email, name: user.name } });
  });
});

app.get('/api/verify', authenticateToken, (req, res) => {
  res.json({ valid: true, user: req.user });
});

// ============================================
// EVALUATION ROUTES
// ============================================

// Create new evaluation
app.post('/api/evaluations', authenticateToken, (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });

  db.run('INSERT INTO evaluations (user_id, title, description) VALUES (?, ?, ?)',
    [req.user.id, title, description || ''],
    function(err) {
      if (err) {
        console.error('Create evaluation error:', err);
        return res.status(500).json({ error: 'Failed to create evaluation' });
      }
      console.log(`✅ Evaluation created: ${title} (ID: ${this.lastID})`);
      res.status(201).json({ message: 'Evaluation created', id: this.lastID });
    }
  );
});

// Get all evaluations for user
app.get('/api/evaluations', authenticateToken, (req, res) => {
  db.all(`
    SELECT e.*, 
           COUNT(DISTINCT q.id) as question_count,
           COUNT(DISTINCT s.id) as student_count,
           COUNT(DISTINCT g.id) as graded_count
    FROM evaluations e
    LEFT JOIN questions q ON e.id = q.evaluation_id
    LEFT JOIN students s ON e.id = s.evaluation_id
    LEFT JOIN grades g ON e.id = g.evaluation_id
    WHERE e.user_id = ?
    GROUP BY e.id
    ORDER BY e.created_at DESC
  `, [req.user.id], (err, rows) => {
    if (err) {
      console.error('Fetch evaluations error:', err);
      return res.status(500).json({ error: 'Failed to fetch evaluations' });
    }
    res.json(rows);
  });
});

// Get single evaluation with details
app.get('/api/evaluations/:id', authenticateToken, (req, res) => {
  const evalId = req.params.id;
  
  db.get('SELECT * FROM evaluations WHERE id = ? AND user_id = ?', [evalId, req.user.id], (err, evaluation) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });
    
    // Get questions
    db.all('SELECT * FROM questions WHERE evaluation_id = ? ORDER BY question_number', [evalId], (err, questions) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch questions' });
      
      // Get students
      db.all('SELECT * FROM students WHERE evaluation_id = ?', [evalId], (err, students) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch students' });
        
        res.json({ ...evaluation, questions, students });
      });
    });
  });
});

// Delete evaluation
app.delete('/api/evaluations/:id', authenticateToken, (req, res) => {
  db.run('DELETE FROM evaluations WHERE id = ? AND user_id = ?', [req.params.id, req.user.id], function(err) {
    if (err) return res.status(500).json({ error: 'Failed to delete' });
    if (this.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted successfully' });
  });
});

// ============================================
// QUESTION ROUTES
// ============================================

// Add questions
app.post('/api/evaluations/:id/questions', authenticateToken, (req, res) => {
  const evalId = req.params.id;
  const { questions, rubric } = req.body;
  
  if (!questions || !Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: 'Questions array required' });
  }

  // Verify ownership
  db.get('SELECT * FROM evaluations WHERE id = ? AND user_id = ?', [evalId, req.user.id], (err, evaluation) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

    // Insert all questions
    const stmt = db.prepare('INSERT INTO questions (evaluation_id, question_number, question_text, rubric) VALUES (?, ?, ?, ?)');
    
    questions.forEach((q, index) => {
      stmt.run([evalId, index + 1, q.trim(), rubric || '']);
    });
    
    stmt.finalize((err) => {
      if (err) return res.status(500).json({ error: 'Failed to add questions' });
      console.log(`✅ Added ${questions.length} questions to evaluation ${evalId}`);
      res.status(201).json({ message: `${questions.length} questions added` });
    });
  });
});

// Get questions for evaluation
app.get('/api/evaluations/:id/questions', authenticateToken, (req, res) => {
  db.all('SELECT * FROM questions WHERE evaluation_id = ? ORDER BY question_number', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch questions' });
    res.json(rows);
  });
});

// ============================================
// STUDENT ROUTES
// ============================================

// Add students
app.post('/api/evaluations/:id/students', authenticateToken, (req, res) => {
  const evalId = req.params.id;
  const { students } = req.body;
  
  if (!students || !Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ error: 'Students array required' });
  }

  // Verify ownership
  db.get('SELECT * FROM evaluations WHERE id = ? AND user_id = ?', [evalId, req.user.id], (err, evaluation) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

    const stmt = db.prepare('INSERT INTO students (evaluation_id, student_name, roll_number, email) VALUES (?, ?, ?, ?)');
    
    students.forEach(s => {
      stmt.run([evalId, s.name || s.student_name, s.roll_number || s.roll, s.email || '']);
    });
    
    stmt.finalize((err) => {
      if (err) return res.status(500).json({ error: 'Failed to add students' });
      console.log(`✅ Added ${students.length} students to evaluation ${evalId}`);
      res.status(201).json({ message: `${students.length} students added` });
    });
  });
});

// Get students for evaluation
app.get('/api/evaluations/:id/students', authenticateToken, (req, res) => {
  db.all('SELECT * FROM students WHERE evaluation_id = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch students' });
    res.json(rows);
  });
});

// ============================================
// GRADING ROUTES
// ============================================

// Grade a student (all questions at once)
app.post('/api/evaluations/:evalId/students/:studentId/grade', authenticateToken, (req, res) => {
  const { evalId, studentId } = req.params;
  const { grades } = req.body;
  
  if (!grades || !Array.isArray(grades)) {
    return res.status(400).json({ error: 'Grades array required' });
  }

  // Verify ownership
  db.get('SELECT * FROM evaluations WHERE id = ? AND user_id = ?', [evalId, req.user.id], (err, evaluation) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

    // Delete existing grades for this student (in case of re-grading)
    db.run('DELETE FROM grades WHERE evaluation_id = ? AND student_id = ?', [evalId, studentId], (err) => {
      if (err) return res.status(500).json({ error: 'Failed to clear old grades' });

      const stmt = db.prepare('INSERT INTO grades (evaluation_id, student_id, question_id, score, grade, feedback) VALUES (?, ?, ?, ?, ?, ?)');
      
      grades.forEach(g => {
        stmt.run([evalId, studentId, g.question_id, g.score, g.grade, JSON.stringify(g.feedback)]);
      });
      
      stmt.finalize((err) => {
        if (err) return res.status(500).json({ error: 'Failed to save grades' });
        
        // Calculate average
        const avgScore = grades.reduce((sum, g) => sum + g.score, 0) / grades.length;
        console.log(`✅ Graded student ${studentId} in evaluation ${evalId}`);
        res.json({ message: 'Graded successfully', average_score: Math.round(avgScore * 10) / 10 });
      });
    });
  });
});

// Get grades for a student
app.get('/api/evaluations/:evalId/students/:studentId/grades', authenticateToken, (req, res) => {
  const { evalId, studentId } = req.params;
  
  db.all(`
    SELECT g.*, q.question_number, q.question_text, q.max_points
    FROM grades g
    JOIN questions q ON g.question_id = q.id
    WHERE g.evaluation_id = ? AND g.student_id = ?
    ORDER BY q.question_number
  `, [evalId, studentId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch grades' });
    
    const grades = rows.map(row => ({
      ...row,
      feedback: row.feedback ? JSON.parse(row.feedback) : null
    }));
    
    const avgScore = grades.length > 0 ? grades.reduce((sum, g) => sum + g.score, 0) / grades.length : 0;
    
    res.json({ grades, average_score: Math.round(avgScore * 10) / 10 });
  });
});

// Get all results for an evaluation
app.get('/api/evaluations/:id/results', authenticateToken, (req, res) => {
  const evalId = req.params.id;
  
  db.all(`
    SELECT s.id as student_id, s.student_name, s.roll_number,
           AVG(g.score) as average_score,
           COUNT(g.id) as graded_questions
    FROM students s
    LEFT JOIN grades g ON s.id = g.student_id
    WHERE s.evaluation_id = ?
    GROUP BY s.id
    ORDER BY s.student_name
  `, [evalId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch results' });
    res.json(rows);
  });
});

// ============================================
// HEALTH CHECK
// ============================================

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running', timestamp: new Date().toISOString() });
});

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
  console.log('');
  console.log('🚀 ================================');
  console.log('🚀 AI Grading Assistant v2.0');
  console.log('🚀 ================================');
  console.log(`🚀 Server: http://localhost:${PORT}`);
  console.log('🚀 ================================');
  console.log('');
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  db.close(() => {
    console.log('✅ Database closed');
    process.exit(0);
  });
});