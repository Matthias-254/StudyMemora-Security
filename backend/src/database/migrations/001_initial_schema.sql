-- StudyMemora Database Schema
-- MariaDB Migration Script
-- Version: 001 - Initial Schema

-- Create database if not exists
CREATE DATABASE IF NOT EXISTS studymemora
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE studymemora;

-- =============================================
-- Table: schools
-- =============================================
CREATE TABLE IF NOT EXISTS schools (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================
-- Table: users
-- =============================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
    school_id INT NULL,
    study_program VARCHAR(255) NULL,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME NULL,
    CONSTRAINT fk_users_school
        FOREIGN KEY (school_id) REFERENCES schools(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Index for faster email lookups
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_school ON users(school_id);

-- =============================================
-- Table: flashcard_sets
-- =============================================
CREATE TABLE IF NOT EXISTS flashcard_sets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    has_school BOOLEAN NOT NULL DEFAULT FALSE,
    school_id INT NULL,
    study_year INT NULL CHECK (study_year >= 1 AND study_year <= 3),
    programme_name VARCHAR(255) NULL,
    course_name VARCHAR(255) NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted TINYINT(1) NOT NULL DEFAULT 0,
    like_count INT NOT NULL DEFAULT 0,
    cards_count INT NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_flashcard_sets_owner
        FOREIGN KEY (owner_id) REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_flashcard_sets_school
        FOREIGN KEY (school_id) REFERENCES schools(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Indexes for filtering and searching
CREATE INDEX idx_flashcard_sets_owner ON flashcard_sets(owner_id);
CREATE INDEX idx_flashcard_sets_school ON flashcard_sets(school_id);
CREATE INDEX idx_flashcard_sets_public ON flashcard_sets(is_public);
CREATE INDEX idx_flashcard_sets_programme ON flashcard_sets(programme_name);
CREATE INDEX idx_flashcard_sets_course ON flashcard_sets(course_name);

-- =============================================
-- Table: flashcards
-- =============================================
CREATE TABLE IF NOT EXISTS flashcards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    set_id INT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    position INT NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_flashcards_set
        FOREIGN KEY (set_id) REFERENCES flashcard_sets(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_flashcards_set ON flashcards(set_id);
CREATE INDEX idx_flashcards_position ON flashcards(set_id, position);

-- =============================================
-- Table: set_likes
-- (many-to-many: users <-> flashcard_sets)
-- =============================================
CREATE TABLE IF NOT EXISTS set_likes (
    user_id INT NOT NULL,
    set_id INT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, set_id),
    CONSTRAINT fk_set_likes_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_set_likes_set
        FOREIGN KEY (set_id) REFERENCES flashcard_sets(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- =============================================
-- Table: reports
-- =============================================
CREATE TABLE IF NOT EXISTS reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    set_id INT NOT NULL,
    reporter_id INT NOT NULL,
    message TEXT NOT NULL,
    status ENUM('open', 'in_review', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
    handled_by_admin_id INT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    handled_at DATETIME NULL,
    CONSTRAINT fk_reports_set
        FOREIGN KEY (set_id) REFERENCES flashcard_sets(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_reports_reporter
        FOREIGN KEY (reporter_id) REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_reports_admin
        FOREIGN KEY (handled_by_admin_id) REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_set ON reports(set_id);

-- =============================================
-- Table: warnings
-- =============================================
CREATE TABLE warnings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  report_id INT NOT NULL,
  user_id INT NOT NULL,
  message TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (report_id) REFERENCES reports(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- =============================================
-- Table: favorite_searches
-- =============================================
CREATE TABLE IF NOT EXISTS favorite_searches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    has_school BOOLEAN NOT NULL DEFAULT FALSE,
    school_id INT NULL,
    study_year INT NULL CHECK (study_year >= 1 AND study_year <= 3),
    programme_name VARCHAR(255) NULL,
    course_name VARCHAR(255) NULL,
    title_query VARCHAR(255) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_favorite_searches_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_favorite_searches_school
        FOREIGN KEY (school_id) REFERENCES schools(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_favorite_searches_user ON favorite_searches(user_id);

-- =============================================
-- Table: contact_messages
-- =============================================
CREATE TABLE IF NOT EXISTS contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subject VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status ENUM('new','read','archived') NOT NULL DEFAULT 'new',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
