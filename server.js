
const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const session = require("express-session");
const bcrypt = require("bcryptjs");

const db = require("./database");
const multer = require("multer");
const fs = require("fs");

dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(
    session({
        secret: process.env.SESSION_SECRET || "foodshare-development-secret",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            maxAge: 1000 * 60 * 60 * 24
        }
    })
);

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// =================================
// FOOD IMAGE UPLOAD CONFIGURATION
// =================================

const uploadDirectory = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

// Make uploaded images accessible
app.use("/uploads", express.static(uploadDirectory));

const storage = multer.diskStorage({

    destination: function (req, file, cb) {
        cb(null, uploadDirectory);
    },

    filename: function (req, file, cb) {

        const extension = path.extname(file.originalname).toLowerCase();

        const uniqueName =
            Date.now() + "-" +
            Math.round(Math.random() * 1000000) +
            extension;

        cb(null, uniqueName);

    }

});

const upload = multer({

    storage: storage,

    limits: {
        fileSize: 3 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG and WEBP images are allowed."));
        }

    }

});

// Protect dashboard API
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    next();
}

// =================================
// DONOR ROLE PROTECTION
// =================================

function requireDonor(req, res, next) {

    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    if (req.session.user.role !== "donor") {
        return res.status(403).json({
            success: false,
            message: "Only food donors can perform this action."
        });
    }

    next();

}


// =================================
// RECEIVER ROLE PROTECTION
// =================================

function requireReceiver(req, res, next) {

    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    if (req.session.user.role !== "receiver") {
        return res.status(403).json({
            success: false,
            message: "Only food receivers can perform this action."
        });
    }

    next();

}


// ============================================
// ADMIN AUTHORIZATION
// ============================================

function requireAdmin(req, res, next) {

    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const admin = db.prepare(`
        SELECT id
        FROM admins
        WHERE user_id = ?
    `).get(req.session.user.id);

    if (!admin || req.session.user.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Administrator access required."
        });
    }

    next();

}


// Homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===============================
// USER REGISTRATION
// ===============================

app.post("/api/auth/register", (req, res) => {

    try {

        const {
            name,
            email,
            phone,
            location,
            password,
            role
        } = req.body;

        // Validate required fields
        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all required fields."
            });
        }

        if (typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invalid input."
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 80) {
            return res.status(400).json({
                success: false,
                message: "Name must contain 2 to 80 characters."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({
                success: false,
                message: "Password must contain 8 to 72 characters."
            });
        }

        if (!["donor", "receiver"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid account type."
            });
        }

        // Check existing email
        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered."
            });
        }

        // Hash password
        const hashedPassword = bcrypt.hashSync(password, 12);

        // Save new user
        const result = db.prepare(`
            INSERT INTO users
            (name, email, phone, location, password, role)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            cleanName,
            cleanEmail,
            typeof phone === "string" ? phone.trim() : "",
            typeof location === "string" ? location.trim() : "",
            hashedPassword,
            role
        );

        // Create login session
        req.session.user = {
            id: result.lastInsertRowid,
            name: cleanName,
            email: cleanEmail,
            role: role
        };

        return req.session.save((error) => {

            if (error) {
                console.error(error);

                return res.status(500).json({
                    success: false,
                    message: "Account created, but login session failed."
                });
            }

            res.status(201).json({
                success: true,
                message: "Registration successful!",
                redirect: "/dashboard.html"
            });

        });

    } catch (error) {

        console.error("Registration error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to register. Please try again."
        });

    }

});


// ===============================
// USER LOGIN
// ===============================

app.post("/api/auth/login", (req, res) => {

    try {

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter your email and password."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({
                success: false,
                message: "Incorrect email or password."
            });
        }

        // Create user session
        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        req.session.save((error) => {

            if (error) {
                console.error(error);

                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }

            res.json({
                success: true,
                message: "Login successful!",
                redirect: "/dashboard.html"
            });

        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to log in. Please try again."
        });

    }

});


// ===============================
// GET CURRENT USER
// ===============================

app.get("/api/auth/me", requireAuth, (req, res) => {

    res.json({
        success: true,
        user: req.session.user
    });

});


// ===============================
// LOGOUT
// ===============================

app.post("/api/auth/logout", (req, res) => {

    req.session.destroy((error) => {

        if (error) {
            return res.status(500).json({
                success: false,
                message: "Unable to log out."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true,
            message: "Logged out successfully."
        });

    });

});


// ===============================
// PROTECTED DASHBOARD API
// ===============================

app.get("/api/dashboard", requireAuth, (req, res) => {

    const user = req.session.user;

    res.json({
        success: true,
        user: user,
        message: `Welcome to your ${user.role} dashboard!`
    });

});


// Test API
app.get("/api/status", (req, res) => {

    res.json({
        success: true,
        project: "FoodShare",
        message: "FoodShare server is running successfully!"
    });

});

// =========================================
// CREATE NEW FOOD DONATION
// =========================================

app.post(
    "/api/donations",
    requireDonor,
    upload.single("image"),
    (req, res) => {

        try {

            const {
                food_name,
                description,
                quantity,
                unit,
                expiry_date,
                pickup_location
            } = req.body;

            if (
                typeof food_name !== "string" ||
                typeof quantity !== "string" ||
                typeof unit !== "string" ||
                typeof expiry_date !== "string" ||
                typeof pickup_location !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide valid donation details."
                });
            }

            const cleanName = food_name.trim();
            const cleanLocation = pickup_location.trim();
            const cleanUnit = unit.trim();
            const numericQuantity = Number(quantity);

            if (!cleanName || cleanName.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Food name is required and must be under 100 characters."
                });
            }

            if (
                !Number.isFinite(numericQuantity) ||
                numericQuantity <= 0 ||
                numericQuantity > 100000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid food quantity."
                });
            }

            if (!["kg", "grams", "litres", "packets", "meals"].includes(cleanUnit)) {
                return res.status(400).json({
                    success: false,
                    message: "Select a valid quantity unit."
                });
            }

            const expiry = new Date(expiry_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (
                !/^\d{4}-\d{2}-\d{2}$/.test(expiry_date) ||
                Number.isNaN(expiry.getTime()) ||
                expiry.toISOString().slice(0, 10) !== expiry_date ||
                expiry < today
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid expiry date that is today or later."
                });
            }

            if (!cleanLocation || cleanLocation.length > 200) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid pickup location."
                });
            }

            const imagePath = req.file
                ? "/uploads/" + req.file.filename
                : null;

            const result = db.prepare(`
                INSERT INTO donations (
                    donor_id,
                    food_name,
                    description,
                    quantity,
                    unit,
                    expiry_date,
                    pickup_location,
                    image_path
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                req.session.user.id,
                cleanName,
                typeof description === "string"
                    ? description.trim().slice(0, 1000)
                    : "",
                numericQuantity,
                cleanUnit,
                expiry_date,
                cleanLocation,
                imagePath
            );

            res.status(201).json({
                success: true,
                message: "Food donation added successfully!",
                donationId: result.lastInsertRowid
            });

        } catch (error) {

            console.error("Donation error:", error);

            if (req.file) {
                fs.unlink(req.file.path, () => {});
            }

            res.status(500).json({
                success: false,
                message: "Unable to add donation."
            });

        }

    }
);


// =========================================
// GET DONOR'S OWN DONATIONS
// =========================================

app.get(
    "/api/donations/my",
    requireDonor,
    (req, res) => {

        const donations = db.prepare(`
            SELECT *
            FROM donations
            WHERE donor_id = ?
            ORDER BY created_at DESC
        `).all(req.session.user.id);

        res.json({
            success: true,
            donations
        });

    }
);


// =========================================
// GET AVAILABLE DONATIONS
// RECEIVER ONLY
// =========================================

app.get(
    "/api/donations/available",
    requireReceiver,
    (req, res) => {

        const donations = db.prepare(`
            SELECT
                donations.*,
                users.name AS donor_name,
                users.location AS donor_location
            FROM donations
            JOIN users
                ON donations.donor_id = users.id
            WHERE donations.status = 'available'
              AND donations.expiry_date >= date('now', 'localtime')
            ORDER BY donations.created_at DESC
        `).all();

        res.json({
            success: true,
            donations
        });

    }
);


// =========================================
// DELETE DONATION
// DONOR ONLY
// =========================================

app.delete(
    "/api/donations/:id",
    requireDonor,
    (req, res) => {

        const donationId = Number(req.params.id);

        if (!Number.isSafeInteger(donationId) || donationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid donation ID."
            });
        }

        const donation = db.prepare(`
            SELECT *
            FROM donations
            WHERE id = ? AND donor_id = ?
        `).get(donationId, req.session.user.id);

        if (!donation) {
            return res.status(404).json({
                success: false,
                message: "Donation not found."
            });
        }

        if (donation.status !== "available") {
            return res.status(400).json({
                success: false,
                message: "Only available donations can be deleted."
            });
        }

        if (donation.image_path) {

            const imageName = path.basename(donation.image_path);

            const imageFile = path.join(uploadDirectory, imageName);

            if (fs.existsSync(imageFile)) {
                fs.unlinkSync(imageFile);
            }

        }

        db.prepare(`
            DELETE FROM donations
            WHERE id = ? AND donor_id = ?
        `).run(donationId, req.session.user.id);

        res.json({
            success: true,
            message: "Donation deleted successfully."
        });

    }
);

// =========================================
// RECEIVER REQUESTS FOOD
// =========================================

app.post(
    "/api/donations/:id/request",
    requireReceiver,
    (req, res) => {

        try {

            const donationId = Number(req.params.id);

            if (!Number.isSafeInteger(donationId) || donationId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid donation ID."
                });
            }

            const donation = db.prepare(`
                SELECT *
                FROM donations
                WHERE id = ?
                  AND status = 'available'
                  AND expiry_date >= date('now', 'localtime')
            `).get(donationId);

            if (!donation) {
                return res.status(404).json({
                    success: false,
                    message: "This food donation is no longer available."
                });
            }

            if (donation.donor_id === req.session.user.id) {
                return res.status(403).json({
                    success: false,
                    message: "You cannot request your own donation."
                });
            }

            const existingRequest = db.prepare(`
                SELECT id
                FROM requests
                WHERE donation_id = ? AND receiver_id = ?
            `).get(donationId, req.session.user.id);

            if (existingRequest) {
                return res.status(409).json({
                    success: false,
                    message: "You have already requested this donation."
                });
            }

            const message = typeof req.body.message === "string"
                ? req.body.message.trim().slice(0, 500)
                : "";

            db.prepare(`
                INSERT INTO requests (
                    donation_id,
                    receiver_id,
                    message
                )
                VALUES (?, ?, ?)
            `).run(
                donationId,
                req.session.user.id,
                message
            );

            res.status(201).json({
                success: true,
                message: "Food request submitted successfully!"
            });

        } catch (error) {

            console.error("Food request error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to submit food request."
            });

        }

    }
);


// =========================================
// RECEIVER: VIEW MY REQUESTS
// =========================================

app.get(
    "/api/requests/my",
    requireReceiver,
    (req, res) => {

        const requests = db.prepare(`
            SELECT
                requests.*,
                donations.food_name,
                donations.quantity,
                donations.unit,
                donations.pickup_location,
                donations.expiry_date,
                users.name AS donor_name
            FROM requests
            JOIN donations
                ON requests.donation_id = donations.id
            JOIN users
                ON donations.donor_id = users.id
            WHERE requests.receiver_id = ?
            ORDER BY requests.created_at DESC
        `).all(req.session.user.id);

        res.json({
            success: true,
            requests
        });

    }
);


// =========================================
// DONOR: VIEW RECEIVED REQUESTS
// =========================================

app.get(
    "/api/requests/received",
    requireDonor,
    (req, res) => {

        const requests = db.prepare(`
            SELECT
                requests.*,
                donations.food_name,
                donations.quantity,
                donations.unit,
                donations.status AS donation_status,
                users.name AS receiver_name,
                users.email AS receiver_email,
                users.phone AS receiver_phone
            FROM requests
            JOIN donations
                ON requests.donation_id = donations.id
            JOIN users
                ON requests.receiver_id = users.id
            WHERE donations.donor_id = ?
            ORDER BY requests.created_at DESC
        `).all(req.session.user.id);

        res.json({
            success: true,
            requests
        });

    }
);


// =========================================
// DONOR: APPROVE OR REJECT REQUEST
// =========================================

app.patch(
    "/api/requests/:id",
    requireDonor,
    (req, res) => {

        try {

            const requestId = Number(req.params.id);
            const { status } = req.body;

            if (
                !Number.isSafeInteger(requestId) ||
                requestId <= 0 ||
                !["approved", "rejected"].includes(status)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid request or status."
                });
            }

            const request = db.prepare(`
                SELECT
                    requests.*,
                    donations.donor_id,
                    donations.status AS donation_status
                FROM requests
                JOIN donations
                    ON requests.donation_id = donations.id
                WHERE requests.id = ?
                  AND donations.donor_id = ?
            `).get(requestId, req.session.user.id);

            if (!request) {
                return res.status(404).json({
                    success: false,
                    message: "Food request not found."
                });
            }

            if (request.status !== "pending") {
                return res.status(400).json({
                    success: false,
                    message: "This request has already been processed."
                });
            }

            if (
                status === "approved" &&
                request.donation_status !== "available"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "This donation is no longer available."
                });
            }

            const updateRequest = db.transaction(() => {

                if (status === "approved") {

                    // Reserve the donation
                    const result = db.prepare(`
                        UPDATE donations
                        SET status = 'reserved'
                        WHERE id = ?
                          AND donor_id = ?
                          AND status = 'available'
                    `).run(
                        request.donation_id,
                        req.session.user.id
                    );

                    if (result.changes !== 1) {
                        throw new Error("Donation is no longer available.");
                    }

                    // Approve selected request
                    db.prepare(`
                        UPDATE requests
                        SET status = 'approved'
                        WHERE id = ?
                    `).run(requestId);

                    // Reject other pending requests
                    db.prepare(`
                        UPDATE requests
                        SET status = 'rejected'
                        WHERE donation_id = ?
                          AND id != ?
                          AND status = 'pending'
                    `).run(
                        request.donation_id,
                        requestId
                    );

                } else {

                    // Reject selected request
                    db.prepare(`
                        UPDATE requests
                        SET status = 'rejected'
                        WHERE id = ?
                    `).run(requestId);

                }

            });

            updateRequest();

            res.json({
                success: true,
                message: status === "approved"
                    ? "Food request approved successfully!"
                    : "Food request rejected successfully."
            });

        } catch (error) {

            console.error("Request update error:", error);

            res.status(400).json({
                success: false,
                message: error.message || "Unable to update request."
            });

        }

    }
);


// =========================================
// DONOR: MARK DONATION AS COMPLETED
// =========================================

app.patch(
    "/api/donations/:id/complete",
    requireDonor,
    (req, res) => {

        const donationId = Number(req.params.id);

        if (!Number.isSafeInteger(donationId) || donationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid donation ID."
            });
        }

        const result = db.prepare(`
            UPDATE donations
            SET status = 'completed'
            WHERE id = ?
              AND donor_id = ?
              AND status = 'reserved'
              AND EXISTS (
                  SELECT 1
                  FROM requests
                  WHERE requests.donation_id = donations.id
                    AND requests.status = 'approved'
              )
        `).run(donationId, req.session.user.id);

        if (result.changes === 0) {
            return res.status(400).json({
                success: false,
                message: "Only reserved donations with an approved request can be completed."
            });
        }

        res.json({
            success: true,
            message: "Donation marked as completed!"
        });

    }
);

// =========================================
// UPLOAD ERROR HANDLING
// =========================================

app.use((error, req, res, next) => {

    if (error instanceof multer.MulterError) {

        const message = error.code === "LIMIT_FILE_SIZE"
            ? "Image size must not exceed 3 MB."
            : "Image upload failed.";

        return res.status(400).json({
            success: false,
            message
        });

    }

    if (error) {

        return res.status(400).json({
            success: false,
            message: error.message || "Invalid request."
        });

    }

    next();

});

// ============================================
// ADMIN LOGIN
// ============================================

app.post("/api/admin/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = db.prepare(`
            SELECT *
            FROM users
            WHERE email = ?
        `).get(email.trim().toLowerCase());

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid administrator credentials."
            });
        }

        const isValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid administrator credentials."
            });
        }

        const admin = db.prepare(`
            SELECT id
            FROM admins
            WHERE user_id = ?
        `).get(user.id);

        if (!admin) {
            return res.status(403).json({
                success: false,
                message: "This account does not have administrator access."
            });
        }

        // Regenerate session after authentication
        req.session.regenerate((error) => {

            if (error) {
                return res.status(500).json({
                    success: false,
                    message: "Unable to create secure session."
                });
            }

            req.session.user = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: "admin"
            };

            res.json({
                success: true,
                message: "Administrator login successful."
            });

        });

    } catch (error) {

        console.error("Admin login error:", error);

        res.status(500).json({
            success: false,
            message: "Administrator login failed."
        });

    }

});


// ============================================
// ADMIN SESSION CHECK
// ============================================

app.get("/api/admin/me", requireAdmin, (req, res) => {

    res.json({
        success: true,
        user: req.session.user
    });

});


// ============================================
// ADMIN LOGOUT
// ============================================

app.post("/api/admin/logout", requireAdmin, (req, res) => {

    req.session.destroy(error => {

        if (error) {
            return res.status(500).json({
                success: false,
                message: "Unable to log out."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true,
            message: "Logged out successfully."
        });

    });

});


// ============================================
// ADMIN DASHBOARD STATISTICS
// ============================================

app.get("/api/admin/stats", requireAdmin, (req, res) => {

    try {

        const totalUsers = db.prepare(`
            SELECT COUNT(*) AS total FROM users
        `).get().total;

        const totalDonors = db.prepare(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'donor'
        `).get().total;

        const totalReceivers = db.prepare(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'receiver'
        `).get().total;

        const totalDonations = db.prepare(`
            SELECT COUNT(*) AS total FROM donations
        `).get().total;

        const availableDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'available'
              AND expiry_date >= date('now', 'localtime')
        `).get().total;

        const completedDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'completed'
        `).get().total;

        const reservedDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'reserved'
        `).get().total;

        const totalRequests = db.prepare(`
            SELECT COUNT(*) AS total FROM requests
        `).get().total;

        const pendingRequests = db.prepare(`
            SELECT COUNT(*) AS total
            FROM requests
            WHERE status = 'pending'
        `).get().total;

        const approvedRequests = db.prepare(`
            SELECT COUNT(*) AS total
            FROM requests
            WHERE status = 'approved'
        `).get().total;

        const rejectedRequests = db.prepare(`
            SELECT COUNT(*) AS total
            FROM requests
            WHERE status = 'rejected'
        `).get().total;

        res.json({
            success: true,
            stats: {
                totalUsers,
                totalDonors,
                totalReceivers,
                totalDonations,
                availableDonations,
                completedDonations,
                reservedDonations,
                totalRequests,
                pendingRequests,
                approvedRequests,
                rejectedRequests
            }
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to load statistics."
        });

    }

});


// ============================================
// ADMIN: MONTHLY DONATION ANALYTICS
// ============================================

app.get("/api/admin/analytics", requireAdmin, (req, res) => {

    try {

        const monthly = db.prepare(`
            SELECT
                strftime('%Y-%m', created_at) AS month,
                COUNT(*) AS donations
            FROM donations
            WHERE created_at >= date('now', '-11 months', 'start of month')
            GROUP BY strftime('%Y-%m', created_at)
            ORDER BY month ASC
        `).all();

        const foodStatus = db.prepare(`
            SELECT
                status,
                COUNT(*) AS total
            FROM donations
            GROUP BY status
        `).all();

        res.json({
            success: true,
            monthly,
            foodStatus
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to load analytics."
        });

    }

});


// ============================================
// ADMIN: VIEW ALL USERS
// ============================================

app.get("/api/admin/users", requireAdmin, (req, res) => {

    const users = db.prepare(`
        SELECT
            users.id,
            users.name,
            users.email,
            users.phone,
            users.location,
            users.role,
            users.created_at,
            CASE
                WHEN admins.id IS NOT NULL THEN 1
                ELSE 0
            END AS is_admin
        FROM users
        LEFT JOIN admins
            ON admins.user_id = users.id
        ORDER BY users.created_at DESC
    `).all();

    res.json({
        success: true,
        users
    });

});


// ============================================
// ADMIN: VIEW ALL DONATIONS
// ============================================

app.get("/api/admin/donations", requireAdmin, (req, res) => {

    const donations = db.prepare(`
        SELECT
            donations.*,
            users.name AS donor_name,
            users.email AS donor_email
        FROM donations
        JOIN users
            ON donations.donor_id = users.id
        ORDER BY donations.created_at DESC
    `).all();

    res.json({
        success: true,
        donations
    });

});


// ============================================
// ADMIN: VIEW ALL REQUESTS
// ============================================

app.get("/api/admin/requests", requireAdmin, (req, res) => {

    const requests = db.prepare(`
        SELECT
            requests.*,
            donations.food_name,
            donations.quantity,
            donations.unit,
            donors.name AS donor_name,
            receivers.name AS receiver_name
        FROM requests
        JOIN donations
            ON requests.donation_id = donations.id
        JOIN users AS donors
            ON donations.donor_id = donors.id
        JOIN users AS receivers
            ON requests.receiver_id = receivers.id
        ORDER BY requests.created_at DESC
    `).all();

    res.json({
        success: true,
        requests
    });

});


// ============================================
// ADMIN: REVOKE ADMIN ACCESS
// ============================================

app.delete("/api/admin/users/:id/admin-access", requireAdmin, (req, res) => {

    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid user ID."
        });
    }

    if (userId === req.session.user.id) {
        return res.status(400).json({
            success: false,
            message: "You cannot revoke your own administrator access."
        });
    }

    const result = db.prepare(`
        DELETE FROM admins
        WHERE user_id = ?
    `).run(userId);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrator account not found."
        });
    }

    res.json({
        success: true,
        message: "Administrator access revoked."
    });

});

/* ==========================================
   PHASE 5 - FOODSHARE IMPACT REPORT API
========================================== */

app.get("/api/admin/impact-report", requireAdmin, (req, res) => {

    try {

        // Total donations
        const totalDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
        `).get().total;

        // Completed donations
        const completedDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'completed'
        `).get().total;

        // Available donations
        const availableDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'available'
              AND expiry_date >= date('now', 'localtime')
        `).get().total;

        // Reserved donations
        const reservedDonations = db.prepare(`
            SELECT COUNT(*) AS total
            FROM donations
            WHERE status = 'reserved'
        `).get().total;

        // Total food donors
        const totalDonors = db.prepare(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'donor'
        `).get().total;

        // Total food receivers
        const totalReceivers = db.prepare(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'receiver'
        `).get().total;

        // Total requests
        const totalRequests = db.prepare(`
            SELECT COUNT(*) AS total
            FROM requests
        `).get().total;

        // Approved requests
        const approvedRequests = db.prepare(`
            SELECT COUNT(*) AS total
            FROM requests
            WHERE status = 'approved'
        `).get().total;

        // Monthly completed donations
        const monthlyImpact = db.prepare(`
            SELECT
                strftime('%Y-%m', created_at) AS month,
                COUNT(*) AS total
            FROM donations
            WHERE status = 'completed'
            GROUP BY strftime('%Y-%m', created_at)
            ORDER BY month ASC
        `).all();

        // Food quantity grouped by unit
        const foodQuantity = db.prepare(`
            SELECT
                unit,
                SUM(CAST(quantity AS REAL)) AS total
            FROM donations
            WHERE status = 'completed'
            GROUP BY unit
        `).all();

        res.json({

            success: true,

            report: {

                generatedAt: new Date().toISOString(),

                sdg: "SDG 2 - Zero Hunger",

                totalDonations,
                completedDonations,
                availableDonations,
                reservedDonations,

                totalDonors,
                totalReceivers,

                totalRequests,
                approvedRequests,

                monthlyImpact,
                foodQuantity

            }

        });

    } catch (error) {

        console.error("Impact report error:", error);

        res.status(500).json({

            success: false,

            message: "Unable to generate impact report."

        });

    }

});


// Server configuration
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log("--------------------------------");
    console.log(" FoodShare Server Started!");
    console.log(` http://localhost:${PORT}`);
    console.log("--------------------------------");

});

