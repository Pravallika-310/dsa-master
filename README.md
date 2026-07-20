# 🚀 DSA Master - LeetCode Tracker

A modern, full-stack DSA preparation platform that helps students organize, track, and master Data Structures & Algorithms for coding interviews.

🌐 **Live Demo:** https://dsa-master-leetcode-tracker.netlify.app

---

## 📖 Overview

DSA Master is a comprehensive interview preparation platform built for students and software engineers preparing for technical interviews.

Instead of manually tracking solved problems, the platform provides a structured roadmap with authentication, personalized progress tracking, revision management, and detailed analytics.

Every user's progress is securely stored in the cloud, allowing them to continue their preparation from any device.

---

## ✨ Features

### 🔐 Authentication
- User Registration
- Secure Login
- Logout
- Password Recovery
- Protected Dashboard
- Per-user Progress

### 📊 Progress Tracking
- Mark Problems as Solved
- In Progress
- Bookmarked
- Revision Needed
- Personal Notes

### 📈 Dashboard
- Total Problems
- Solved Problems
- Remaining Problems
- Completion Percentage
- Daily Streak
- Activity Heatmap
- Topic-wise Progress

### 📚 Problem Organization
- Topic-wise Roadmap
- Difficulty Filters
- Search Problems
- Company-wise Tags
- Revision Tracking

### 👤 Personalized Experience
- Individual User Accounts
- Cloud Sync
- Separate Progress for Every User
- Automatic Progress Restore

### 🌙 UI
- Responsive Design
- Modern Interface
- Dark Theme
- Mobile Friendly

---

## 🛠️ Tech Stack

### Frontend
- HTML5
- CSS3
- JavaScript (ES6)

### Backend
- Supabase Authentication
- Supabase PostgreSQL
- Row Level Security (RLS)

### Deployment
- Netlify

---

## 🔒 Authentication

Authentication is powered by Supabase Auth.

Features include:

- Email Registration
- Email Login
- Session Management
- Secure Authentication
- Protected User Data

Each user's progress is isolated using Supabase Row Level Security (RLS), ensuring users can only access their own data.

---

## 🗄️ Database

The application uses PostgreSQL via Supabase.

Main tables include:

- problem_progress
- user_activity
- user_settings

Progress is automatically synced across devices.

---

## 🚀 Getting Started

### Clone Repository

```bash
git clone https://github.com/pravallika-310/dsa-master.git
```

### Navigate

```bash
cd dsa-master
```

### Install

```bash
npm install
```

### Run

```bash
npm run dev
```

Open:

```
http://localhost:5173
```
---

## 🎯 Future Enhancements

- Google Sign-In
- GitHub Sign-In
- LeetCode Profile Linking
- Contest Tracker
- Daily Coding Challenges
- AI Roadmap Generator
- Interview Question Bank
- Notes Synchronization
- Export Progress
- Community Leaderboard
- PWA Support
- Email Notifications

---

## 🌍 Live Website

https://dsa-master-leetcode-tracker.netlify.app

---

## 🤝 Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Open a Pull Request

---

## ⭐ Support

If you found this project helpful,

⭐ Star the repository

and share it with your friends preparing for coding interviews.

---

## 👨‍💻 Author

Built with ❤️ to help students prepare smarter for coding interviews.
