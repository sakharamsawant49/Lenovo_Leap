
const Database = require("better-sqlite3");
const path = require("path");

// Connect to FoodShare database
const db = new Database(
    path.join(__dirname, "foodshare.db")
);

// Enable foreign keys
db.pragma("foreign_keys = ON");

// =================================
// USERS TABLE
// =================================

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT,
        location TEXT,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('donor', 'receiver')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// =================================
// FOOD DONATIONS TABLE
// =================================

db.exec(`
    CREATE TABLE IF NOT EXISTS donations (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        donor_id INTEGER NOT NULL,

        food_name TEXT NOT NULL,

        description TEXT,

        quantity REAL NOT NULL,

        unit TEXT NOT NULL,

        expiry_date TEXT NOT NULL,

        pickup_location TEXT NOT NULL,

        image_path TEXT,

        status TEXT DEFAULT 'available'
            CHECK(status IN ('available', 'reserved', 'completed')),

        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (donor_id)
            REFERENCES users(id)
            ON DELETE CASCADE

    );
`);

// =================================
// FOOD REQUESTS TABLE
// =================================

db.exec(`
    CREATE TABLE IF NOT EXISTS requests (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        donation_id INTEGER NOT NULL,

        receiver_id INTEGER NOT NULL,

        message TEXT,

        status TEXT DEFAULT 'pending'
            CHECK(status IN ('pending', 'approved', 'rejected')),

        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (donation_id)
            REFERENCES donations(id)
            ON DELETE CASCADE,

        FOREIGN KEY (receiver_id)
            REFERENCES users(id)
            ON DELETE CASCADE,

        UNIQUE(donation_id, receiver_id)

    );
`);

// Indexes for faster searches
db.exec(`
    CREATE INDEX IF NOT EXISTS idx_donations_status
    ON donations(status);

    CREATE INDEX IF NOT EXISTS idx_donations_donor
    ON donations(donor_id);

    CREATE INDEX IF NOT EXISTS idx_requests_receiver
    ON requests(receiver_id);
`);

console.log("FoodShare database connected successfully!");

// ============================================
// PHASE 4 - ADMINISTRATORS TABLE
// ============================================

db.exec(`
    CREATE TABLE IF NOT EXISTS admins (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        user_id INTEGER NOT NULL UNIQUE,

        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id)
            REFERENCES users(id)
            ON DELETE CASCADE

    );
`);

// Index for administrator lookup
db.exec(`
    CREATE INDEX IF NOT EXISTS idx_admins_user
    ON admins(user_id);
`);

console.log("FoodShare admin system initialized!");

module.exports = db;
