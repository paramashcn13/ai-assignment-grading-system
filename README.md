# 🎓 AI Grading Assistant

**Automate student assignment grading with AI-powered feedback generation**

A full-stack web application that helps professors grade student submissions efficiently using AI, with features for rubric-based evaluation, detailed feedback, and grading history tracking.

---

## 🚀 Features

### Core Features
- ✅ **User Authentication** - Secure signup/login system for professors
- ✅ **AI-Powered Grading** - Automated scoring with detailed feedback
- ✅ **Multiple AI Providers** - Support for OpenAI, Hugging Face, and local LLMs
- ✅ **Rubric-Based Evaluation** - Customizable grading criteria
- ✅ **Grading History** - Save and track all graded submissions
- ✅ **Export Functionality** - Download results as CSV
- ✅ **Demo Mode** - Test the system without API keys

### Technical Features
- 🔒 JWT-based authentication
- 💾 SQLite database (zero-config)
- 🎨 Modern, responsive UI
- 📊 Detailed feedback with strengths and improvements
- 🌐 RESTful API architecture



**Setup (10 minutes):**

1. Download Ollama:
   - Windows: https://ollama.ai/download/windows
   - Mac: https://ollama.ai/download/mac
   - Linux: `curl https://ollama.ai/install.sh | sh`

2. Install a model:
   ```bash
   ollama run llama3.2
   ```
   (First run downloads ~2GB model)

3. In the dashboard Settings:
   - Select "Local (Ollama)"
   - Endpoint: `http://localhost:11434/api/generate`
   - Start grading!



---

## 🎯 Usage Guide

### For Professors

1. **Create Account**
   - Sign up with your university email
   - Set a secure password (min 6 characters)

2. **Login**
   - Use your credentials
   - You'll be redirected to the dashboard

3. **Grade Submissions**
   - Enter the assignment question
   - Define your grading rubric
   - Paste student's answer
   - Click "Grade Submission"

4. **Review Results**
   - See score and letter grade
   - Review strengths and improvements
   - Read overall feedback
   - Get actionable suggestions

5. **Export Results**
   - Click "Export CSV"
   - Save grading records
   - Import into your LMS



### "CORS error" in browser
Make sure:
1. Backend is running on port 3000
2. You're accessing via `http://localhost:3000`
3. Not using `file://` protocol

### Database errors
Delete `users.db` and restart the server:
```bash
rm users.db
npm start
```

### API not responding
Check:
1. Is the server running?
2. Check browser console for errors
3. Verify API endpoint URLs in HTML files
FOREIGN KEY (user_id) REFERENCES users(id)
);





### Common Questions & Answers

**Q: How does it handle plagiarism?**
A: Future feature - compare submissions for similarity detection.

**Q: Can it grade images/diagrams?**
A: Not yet, but we plan to add multimodal AI support.

**Q: How accurate is the grading?**
A: As good as the AI model used. We recommend professor review for final grades.

**Q: Why not just use ChatGPT?**
A: Our tool provides structured feedback, saves history, exports results, and integrates with education workflows.



## 👥 Team

Built with ❤️ for OnlyCoders

**Team Members**:
- Shantanu, Paramash - Full Stack Development
- Mohammad Tawheed - Backend & Database
- Sanjeev Karunanithy - Frontend & UI


- Ollama for local LLM support
- The open-source community

---

## 📞 Support

Having issues? Check:
1. This README
2. Browser console for errors
3. Server logs in terminal
4. GitHub Issues (if applicable)
