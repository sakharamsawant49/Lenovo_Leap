
// =====================================
// FOODSHARE AUTHENTICATION JAVASCRIPT
// =====================================

// Display messages
function showMessage(element, message, type) {

    element.textContent = message;

    element.className = "form-message " + type;

}


// ===============================
// REGISTRATION
// ===============================

const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const messageBox = document.getElementById("registerMessage");
        const button = document.getElementById("registerButton");

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const location = document.getElementById("location").value.trim();
        const role = document.getElementById("role").value;
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        if (password !== confirmPassword) {

            showMessage(
                messageBox,
                "Passwords do not match.",
                "error"
            );

            return;

        }

        if (password.length < 8 || password.length > 72) {

            showMessage(
                messageBox,
                "Password must contain 8 to 72 characters.",
                "error"
            );

            return;

        }

        button.disabled = true;
        button.textContent = "Creating account...";

        try {

            const response = await fetch("/api/auth/register", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    name,
                    email,
                    phone,
                    location,
                    role,
                    password
                })

            });

            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message);

            }

            showMessage(
                messageBox,
                data.message,
                "success"
            );

            setTimeout(() => {

                window.location.href = data.redirect;

            }, 800);

        } catch (error) {

            showMessage(
                messageBox,
                error.message || "Registration failed.",
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = "Create Account →";

        }

    });

}


// ===============================
// LOGIN
// ===============================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const messageBox = document.getElementById("loginMessage");
        const button = document.getElementById("loginButton");

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        button.disabled = true;
        button.textContent = "Logging in...";

        try {

            const response = await fetch("/api/auth/login", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email,
                    password
                })

            });

            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message);

            }

            showMessage(
                messageBox,
                data.message,
                "success"
            );

            setTimeout(() => {

                window.location.href = data.redirect;

            }, 700);

        } catch (error) {

            showMessage(
                messageBox,
                error.message || "Login failed.",
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = "Login to Account →";

        }

    });

}


// ===============================
// DASHBOARD AUTHENTICATION
// ===============================

async function loadDashboard() {

    const dashboardContent = document.getElementById("dashboardContent");

    if (!dashboardContent) {
        return;
    }

    try {

        const response = await fetch("/api/dashboard");

        if (!response.ok) {

            window.location.href = "login.html";

            return;

        }

        const data = await response.json();

        const user = data.user;

        document.getElementById("userName").textContent = user.name;

        document.getElementById("userEmail").textContent = user.email;

        document.getElementById("userRole").textContent =
            user.role === "donor" ? "Food Donor" : "Food Receiver / NGO";

        document.getElementById("dashboardWelcome").textContent =
            "Welcome, " + user.name + "!";

        document.getElementById("dashboardDescription").textContent =
            user.role === "donor"
            ? "You can manage your food donations here."
            : "You can explore and request available food here.";

        if (user.role === "donor") {

            document.getElementById("roleAction").textContent =
                "Your donor account is ready. Food donation management will be available in Phase 3.";

        } else {

            document.getElementById("roleAction").textContent =
                "Your receiver account is ready. Food browsing and requests will be available in Phase 3.";

        }

        dashboardContent.hidden = false;

    } catch (error) {

        console.error(error);

        window.location.href = "login.html";

    }

}

loadDashboard();


// ===============================
// LOGOUT
// ===============================

const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {

    logoutButton.addEventListener("click", async () => {

        try {

            const response = await fetch("/api/auth/logout", {
                method: "POST"
            });

            const data = await response.json();

            if (data.success) {

                window.location.href = "login.html";

            }

        } catch (error) {

            console.error("Logout error:", error);

            alert("Unable to log out. Please try again.");

        }

    });

}
