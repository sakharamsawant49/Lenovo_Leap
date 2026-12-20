
const db = require("./database");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => {
        rl.question(question, answer => resolve(answer.trim()));
    });
}

async function createAdmin() {

    try {

        console.log("\n================================");
        console.log(" FOODSHARE ADMIN ACCOUNT SETUP");
        console.log("================================\n");

        const name = await ask("Admin name: ");
        const email = await ask("Admin email: ");
        const password = await ask("Admin password (minimum 12 characters): ");

        if (!name || !email || password.length < 12) {
            throw new Error("Enter a name, valid email and password of at least 12 characters.");
        }

        const normalizedEmail = email.toLowerCase();

        const existing = db.prepare(`
            SELECT id FROM users WHERE email = ?
        `).get(normalizedEmail);

        let userId;

        if (existing) {

            userId = existing.id;

        } else {

            const hashedPassword = await bcrypt.hash(password, 12);

            const result = db.prepare(`
                INSERT INTO users (
                    name,
                    email,
                    password,
                    role
                )
                VALUES (?, ?, ?, 'donor')
            `).run(
                name,
                normalizedEmail,
                hashedPassword
            );

            userId = result.lastInsertRowid;

        }

        db.prepare(`
            INSERT OR IGNORE INTO admins (user_id)
            VALUES (?)
        `).run(userId);

        console.log("\nAdministrator account created successfully!");
        console.log("Admin email:", normalizedEmail);
        console.log("You can now log in through the admin login page.");

    } catch (error) {

        console.error("\nError:", error.message);

        process.exitCode = 1;

    } finally {

        rl.close();
        db.close();

    }

}

createAdmin();
