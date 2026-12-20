
// ============================================
// FOODSHARE PHASE 4 - ADMIN JAVASCRIPT
// ============================================

const API = "/api/admin";

let monthlyChart = null;
let statusChart = null;


// ============================================
// API REQUEST
// ============================================

async function adminAPI(endpoint, options = {}) {

    const response = await fetch(API + endpoint, {
        credentials: "same-origin",
        ...options
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Request failed.");
    }

    return data;

}


// ============================================
// SAFE HTML HELPERS
// ============================================

function makeElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;

}


function formatDate(date) {

    if (!date) return "-";

    const parts = date.split("-");

    if (parts.length !== 3) return date;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;

}


function renderStatus(status) {

    const badge = makeElement(
        "span",
        "table-status " + status,
        status
    );

    return badge;

}


function showTableMessage(containerId, message, columns) {

    const body = document.getElementById(containerId);

    const row = document.createElement("tr");

    const cell = makeElement("td", "", message);

    cell.colSpan = columns;

    row.append(cell);

    body.replaceChildren(row);

}


// ============================================
// LOGIN
// ============================================

const loginForm = document.getElementById("adminLoginForm");

loginForm.addEventListener("submit", async event => {

    event.preventDefault();

    const button = document.getElementById("loginButton");

    const message = document.getElementById("loginMessage");

    button.disabled = true;

    button.textContent = "Signing in...";

    message.textContent = "";

    try {

        const data = await adminAPI("/login", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                email: document.getElementById("adminEmail").value,

                password: document.getElementById("adminPassword").value

            })

        });

        if (data.success) {
            await initializeAdmin();
        }

    } catch (error) {

        message.textContent = error.message;

    } finally {

        button.disabled = false;

        button.textContent = "Sign In to Dashboard →";

    }

});


// ============================================
// CHECK ADMIN SESSION
// ============================================

async function initializeAdmin() {

    try {

        const data = await adminAPI("/me");

        document.getElementById("loginScreen").hidden = true;

        document.getElementById("adminDashboard").hidden = false;

        document.getElementById("adminName").textContent =
            data.user.name;

        document.getElementById("currentYear").textContent =
            new Date().getFullYear();

        await loadAdminDashboard();

    } catch (error) {

        document.getElementById("loginScreen").hidden = false;

        document.getElementById("adminDashboard").hidden = true;

    }

}


// ============================================
// LOAD ALL DASHBOARD DATA
// ============================================

async function loadAdminDashboard() {

    await Promise.all([
        loadStatistics(),
        loadUsers(),
        loadDonations(),
        loadRequests(),
        loadAnalytics()
    ]);

}


// ============================================
// LOAD STATISTICS
// ============================================

async function loadStatistics() {

    try {

        const data = await adminAPI("/stats");

        const stats = data.stats;

        document.getElementById("totalUsers").textContent =
            stats.totalUsers;

        document.getElementById("totalDonations").textContent =
            stats.totalDonations;

        document.getElementById("totalRequests").textContent =
            stats.totalRequests;

        document.getElementById("completedDonations").textContent =
            stats.completedDonations;

        document.getElementById("totalDonors").textContent =
            stats.totalDonors;

        document.getElementById("totalReceivers").textContent =
            stats.totalReceivers;

        document.getElementById("availableDonations").textContent =
            stats.availableDonations;

        document.getElementById("pendingRequests").textContent =
            stats.pendingRequests;

    } catch (error) {

        console.error("Statistics error:", error);

    }

}


// ============================================
// LOAD USERS
// ============================================

async function loadUsers() {

    const body = document.getElementById("usersTable");

    showTableMessage("usersTable", "Loading users...", 5);

    try {

        const data = await adminAPI("/users");

        body.replaceChildren();

        if (data.users.length === 0) {

            showTableMessage("usersTable", "No users found.", 5);

            return;

        }

        data.users.forEach(user => {

            const row = document.createElement("tr");

            const values = [
                user.id,
                user.name,
                user.email,
                user.is_admin ? "Admin" : user.role,
                formatDate(user.created_at)
            ];

            values.forEach((value, index) => {

                const cell = document.createElement("td");

                if (index === 3) {

                    cell.append(
                        renderStatus(value)
                    );

                } else {

                    cell.textContent = value ?? "-";

                }

                row.append(cell);

            });

            body.append(row);

        });

    } catch (error) {

        showTableMessage("usersTable", error.message, 5);

    }

}


// ============================================
// LOAD DONATIONS
// ============================================

async function loadDonations() {

    const body = document.getElementById("donationsTable");

    showTableMessage("donationsTable", "Loading donations...", 6);

    try {

        const data = await adminAPI("/donations");

        body.replaceChildren();

        if (data.donations.length === 0) {

            showTableMessage(
                "donationsTable",
                "No donations available.",
                6
            );

            return;

        }

        data.donations.forEach(item => {

            const row = document.createElement("tr");

            const values = [
                item.id,
                item.food_name,
                item.donor_name,
                `${item.quantity} ${item.unit}`,
                formatDate(item.expiry_date)
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value ?? "-";

                row.append(cell);

            });

            const statusCell = document.createElement("td");

            statusCell.append(renderStatus(item.status));

            row.append(statusCell);

            body.append(row);

        });

    } catch (error) {

        showTableMessage("donationsTable", error.message, 6);

    }

}


// ============================================
// LOAD REQUESTS
// ============================================

async function loadRequests() {

    const body = document.getElementById("requestsTable");

    showTableMessage("requestsTable", "Loading requests...", 6);

    try {

        const data = await adminAPI("/requests");

        body.replaceChildren();

        if (data.requests.length === 0) {

            showTableMessage(
                "requestsTable",
                "No requests found.",
                6
            );

            return;

        }

        data.requests.forEach(item => {

            const row = document.createElement("tr");

            const values = [
                item.id,
                item.food_name,
                item.donor_name,
                item.receiver_name,
                `${item.quantity} ${item.unit}`
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value ?? "-";

                row.append(cell);

            });

            const statusCell = document.createElement("td");

            statusCell.append(renderStatus(item.status));

            row.append(statusCell);

            body.append(row);

        });

    } catch (error) {

        showTableMessage("requestsTable", error.message, 6);

    }

}


// ============================================
// LOAD ANALYTICS
// ============================================

async function loadAnalytics() {

    try {

        const data = await adminAPI("/analytics");

        renderMonthlyChart(data.monthly);

        renderStatusChart(data.foodStatus);

    } catch (error) {

        console.error("Analytics error:", error);

    }

}


// ============================================
// MONTHLY DONATION CHART
// ============================================

function renderMonthlyChart(monthlyData) {

    const canvas = document.getElementById("monthlyChart");

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    const labels = monthlyData.map(item => item.month);

    const values = monthlyData.map(item => item.donations);

    monthlyChart = new Chart(canvas, {

        type: "bar",

        data: {

            labels,

            datasets: [{

                label: "Food Donations",

                data: values,

                backgroundColor: "#188653",

                borderRadius: 7

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: false
                }

            },

            scales: {

                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }

            }

        }

    });

}


// ============================================
// DONATION STATUS CHART
// ============================================

function renderStatusChart(statusData) {

    const canvas = document.getElementById("statusChart");

    if (statusChart) {
        statusChart.destroy();
    }

    const labels = statusData.map(item => item.status);

    const values = statusData.map(item => item.total);

    statusChart = new Chart(canvas, {

        type: "doughnut",

        data: {

            labels,

            datasets: [{

                data: values,

                backgroundColor: [
                    "#188653",
                    "#e8a43b",
                    "#6d83ca"
                ],

                borderWidth: 0

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    position: "bottom"
                }

            }

        }

    });

}


// ============================================
// REFRESH BUTTONS
// ============================================

document.getElementById("refreshUsers")
    .addEventListener("click", loadUsers);

document.getElementById("refreshDonations")
    .addEventListener("click", loadDonations);

document.getElementById("refreshRequests")
    .addEventListener("click", loadRequests);

document.getElementById("refreshAnalytics")
    .addEventListener("click", loadAnalytics);


// ============================================
// LOGOUT
// ============================================

document.getElementById("logoutButton")
    .addEventListener("click", async () => {

        try {

            await adminAPI("/logout", {
                method: "POST"
            });

            window.location.reload();

        } catch (error) {

            alert(error.message);

        }

    });


// ============================================
// START APPLICATION
// ============================================

initializeAdmin();

