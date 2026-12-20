
// ============================================
// FOODSHARE - PHASE 3 DASHBOARD
// ============================================

const API = "/api";

// Store current user and food data
let currentUser = null;
let availableFood = [];


// ============================================
// COMMON API FUNCTION
// ============================================

async function apiRequest(url, options = {}) {

    const response = await fetch(API + url, {
        credentials: "same-origin",
        ...options
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;

}


// ============================================
// SAFE HTML ELEMENT CREATION
// ============================================

function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;

}


// ============================================
// MESSAGE DISPLAY
// ============================================

function showMessage(elementId, message, type) {

    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;
    element.className = "message " + type;

}


// ============================================
// FORMAT DATE
// ============================================

function formatDate(date) {

    if (!date) return "Not available";

    const parts = date.split("-");

    if (parts.length !== 3) return date;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;

}


// ============================================
// CREATE STATUS BADGE
// ============================================

function createStatus(status) {

    return createElement(
        "span",
        "status-badge " + status,
        status
    );

}


// ============================================
// DASHBOARD INITIALIZATION
// ============================================

async function initializeDashboard() {

    try {

        const data = await apiRequest("/auth/me");

        currentUser = data.user;

        document.getElementById("dashboardContent").hidden = false;

        document.getElementById("sidebarName").textContent =
            currentUser.name;

        document.getElementById("headerName").textContent =
            currentUser.name;

        document.getElementById("sidebarRole").textContent =
            currentUser.role === "donor"
                ? "Food Donor"
                : "Food Receiver";

        document.getElementById("dashboardWelcome").textContent =
            "Welcome, " + currentUser.name + "!";

        document.getElementById("year").textContent =
            new Date().getFullYear();

        if (currentUser.role === "donor") {

            document.getElementById("donorSection").hidden = false;

            document.getElementById("dashboardDescription").textContent =
                "Share surplus food and help your community.";

            document.getElementById("requestStatLabel").textContent =
                "Received Requests";

            document.getElementById("statusStatLabel").textContent =
                "Completed Donations";

            setMinimumExpiryDate();

            await loadDonorDashboard();

        } else {

            document.getElementById("receiverSection").hidden = false;

            document.getElementById("dashboardDescription").textContent =
                "Discover available food and request donations.";

            document.getElementById("requestStatLabel").textContent =
                "My Requests";

            document.getElementById("statusStatLabel").textContent =
                "Approved Requests";

            await loadReceiverDashboard();

        }

    } catch (error) {

        console.error(error);

        window.location.href = "login.html";

    }

}


// ============================================
// SET MINIMUM EXPIRY DATE
// ============================================

function setMinimumExpiryDate() {

    const expiryInput = document.getElementById("expiry_date");

    const today = new Date();

    const year = today.getFullYear();

    const month = String(today.getMonth() + 1).padStart(2, "0");

    const day = String(today.getDate()).padStart(2, "0");

    const localDate = `${year}-${month}-${day}`;

    expiryInput.min = localDate;

}


// ============================================
// DONOR DASHBOARD DATA
// ============================================

async function loadDonorDashboard() {

    await Promise.all([
        loadMyDonations(),
        loadReceivedRequests()
    ]);

}


// ============================================
// ADD NEW FOOD DONATION
// ============================================

const donationForm = document.getElementById("donationForm");

donationForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const button = document.getElementById("donationButton");

    button.disabled = true;

    button.textContent = "Publishing...";

    const formData = new FormData(donationForm);

    try {

        const data = await apiRequest("/donations", {

            method: "POST",

            body: formData

        });

        showMessage(
            "donationMessage",
            data.message,
            "success"
        );

        donationForm.reset();

        document.getElementById("imagePreview").hidden = true;

        setMinimumExpiryDate();

        await loadMyDonations();

    } catch (error) {

        showMessage(
            "donationMessage",
            error.message,
            "error"
        );

    } finally {

        button.disabled = false;

        button.textContent = "Publish Food Donation →";

    }

});


// ============================================
// FOOD IMAGE PREVIEW
// ============================================

const imageInput = document.getElementById("image");

imageInput.addEventListener("change", () => {

    const preview = document.getElementById("imagePreview");

    const file = imageInput.files[0];

    if (!file) {

        preview.hidden = true;

        return;

    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type) ||
        file.size > 3 * 1024 * 1024) {

        alert("Choose a JPG, PNG or WEBP image under 3 MB.");

        imageInput.value = "";

        preview.hidden = true;

        return;

    }

    preview.src = URL.createObjectURL(file);

    preview.hidden = false;

});


// ============================================
// LOAD DONOR'S FOOD DONATIONS
// ============================================

async function loadMyDonations() {

    const container = document.getElementById("myDonations");

    container.replaceChildren(
        createElement("p", "empty-state", "Loading donations...")
    );

    try {

        const data = await apiRequest("/donations/my");

        const donations = data.donations;

        document.getElementById("totalDonations").textContent =
            donations.length;

        document.getElementById("completedDonations").textContent =
            donations.filter(item => item.status === "completed").length;

        container.replaceChildren();

        if (donations.length === 0) {

            container.append(
                createElement(
                    "p",
                    "empty-state",
                    "You haven't added any food donations yet."
                )
            );

            return;

        }

        donations.forEach(donation => {

            const card = createElement("article", "donation-card");

            if (donation.image_path) {

                const image = createElement("img", "donation-image");

                image.src = donation.image_path;

                image.alt = donation.food_name;

                image.loading = "lazy";

                card.append(image);

            }

            const body = createElement("div", "donation-body");

            body.append(
                createStatus(donation.status)
            );

            body.append(
                createElement("h3", "", donation.food_name)
            );

            body.append(
                createElement(
                    "p",
                    "",
                    `Quantity: ${donation.quantity} ${donation.unit}`
                )
            );

            body.append(
                createElement(
                    "p",
                    "",
                    `Expiry: ${formatDate(donation.expiry_date)}`
                )
            );

            body.append(
                createElement(
                    "p",
                    "",
                    `Location: ${donation.pickup_location}`
                )
            );

            body.append(
                createElement(
                    "p",
                    "",
                    donation.description || "No description provided."
                )
            );

            const actions = createElement("div", "card-actions");

            if (donation.status === "available") {

                const deleteButton = createElement(
                    "button",
                    "action-button danger",
                    "Delete Donation"
                );

                deleteButton.addEventListener("click", () => {
                    deleteDonation(donation.id);
                });

                actions.append(deleteButton);

            }

            if (donation.status === "reserved") {

                const completeButton = createElement(
                    "button",
                    "action-button approve",
                    "Mark Completed"
                );

                completeButton.addEventListener("click", () => {
                    completeDonation(donation.id);
                });

                actions.append(completeButton);

            }

            body.append(actions);

            card.append(body);

            container.append(card);

        });

    } catch (error) {

        container.replaceChildren(
            createElement("p", "empty-state", error.message)
        );

    }

}


// ============================================
// DELETE DONATION
// ============================================

async function deleteDonation(id) {

    if (!confirm("Are you sure you want to delete this donation?")) {
        return;
    }

    try {

        const data = await apiRequest(
            `/donations/${id}`,
            {
                method: "DELETE"
            }
        );

        alert(data.message);

        await loadMyDonations();

    } catch (error) {

        alert(error.message);

    }

}


// ============================================
// COMPLETE DONATION
// ============================================

async function completeDonation(id) {

    if (!confirm("Confirm that this food donation has been collected?")) {
        return;
    }

    try {

        const data = await apiRequest(
            `/donations/${id}/complete`,
            {
                method: "PATCH"
            }
        );

        alert(data.message);

        await loadDonorDashboard();

    } catch (error) {

        alert(error.message);

    }

}


// ============================================
// LOAD RECEIVED FOOD REQUESTS
// ============================================

async function loadReceivedRequests() {

    const container = document.getElementById("receivedRequests");

    try {

        const data = await apiRequest("/requests/received");

        const requests = data.requests;

        document.getElementById("totalRequests").textContent =
            requests.length;

        container.replaceChildren();

        if (requests.length === 0) {

            container.append(
                createElement(
                    "p",
                    "empty-state",
                    "No food requests received yet."
                )
            );

            return;

        }

        requests.forEach(request => {

            const card = createElement("article", "request-card");

            card.append(createStatus(request.status));

            card.append(
                createElement("h3", "", request.food_name)
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Receiver: ${request.receiver_name}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Email: ${request.receiver_email}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Phone: ${request.receiver_phone || "Not provided"}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Message: ${request.message || "No message"}`
                )
            );

            const actions = createElement("div", "card-actions");

            if (
                request.status === "pending" &&
                request.donation_status === "available"
            ) {

                const approve = createElement(
                    "button",
                    "action-button approve",
                    "Approve"
                );

                approve.addEventListener("click", () => {
                    updateRequest(request.id, "approved");
                });

                const reject = createElement(
                    "button",
                    "action-button danger",
                    "Reject"
                );

                reject.addEventListener("click", () => {
                    updateRequest(request.id, "rejected");
                });

                actions.append(approve, reject);

            }

            card.append(actions);

            container.append(card);

        });

    } catch (error) {

        container.replaceChildren(
            createElement("p", "empty-state", error.message)
        );

    }

}


// ============================================
// APPROVE OR REJECT REQUEST
// ============================================

async function updateRequest(id, status) {

    const action = status === "approved" ? "approve" : "reject";

    if (!confirm(`Are you sure you want to ${action} this request?`)) {
        return;
    }

    try {

        const data = await apiRequest(
            `/requests/${id}`,
            {
                method: "PATCH",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ status })

            }
        );

        alert(data.message);

        await loadDonorDashboard();

    } catch (error) {

        alert(error.message);

    }

}


// ============================================
// RECEIVER DASHBOARD
// ============================================

async function loadReceiverDashboard() {

    await Promise.all([
        loadAvailableFood(),
        loadMyRequests()
    ]);

}


// ============================================
// LOAD AVAILABLE FOOD
// ============================================

async function loadAvailableFood() {

    const container = document.getElementById("availableDonations");

    container.replaceChildren(
        createElement("p", "empty-state", "Loading available food...")
    );

    try {

        const data = await apiRequest("/donations/available");

        availableFood = data.donations;

        document.getElementById("totalDonations").textContent =
            availableFood.length;

        renderAvailableFood();

    } catch (error) {

        container.replaceChildren(
            createElement("p", "empty-state", error.message)
        );

    }

}


// ============================================
// RENDER AVAILABLE FOOD
// ============================================

function renderAvailableFood() {

    const container = document.getElementById("availableDonations");

    const searchValue = document.getElementById("foodSearch")
        .value.trim().toLowerCase();

    const filtered = availableFood.filter(food => {

        return (
            food.food_name.toLowerCase().includes(searchValue) ||
            food.pickup_location.toLowerCase().includes(searchValue)
        );

    });

    container.replaceChildren();

    if (filtered.length === 0) {

        container.append(
            createElement(
                "p",
                "empty-state",
                "No matching food donations are currently available."
            )
        );

        return;

    }

    filtered.forEach(food => {

        const card = createElement("article", "donation-card");

        if (food.image_path) {

            const image = createElement("img", "donation-image");

            image.src = food.image_path;

            image.alt = food.food_name;

            image.loading = "lazy";

            card.append(image);

        }

        const body = createElement("div", "donation-body");

        body.append(
            createStatus("available")
        );

        body.append(
            createElement("h3", "", food.food_name)
        );

        body.append(
            createElement(
                "p",
                "",
                `Quantity: ${food.quantity} ${food.unit}`
            )
        );

        body.append(
            createElement(
                "p",
                "",
                `Donor: ${food.donor_name}`
            )
        );

        body.append(
            createElement(
                "p",
                "",
                `Location: ${food.pickup_location}`
            )
        );

        body.append(
            createElement(
                "p",
                "",
                `Expiry: ${formatDate(food.expiry_date)}`
            )
        );

        body.append(
            createElement(
                "p",
                "",
                food.description || "No description provided."
            )
        );

        const button = createElement(
            "button",
            "action-button approve",
            "Request This Food"
        );

        button.addEventListener("click", () => {
            requestFood(food.id);
        });

        const actions = createElement("div", "card-actions");

        actions.append(button);

        body.append(actions);

        card.append(body);

        container.append(card);

    });

}


// ============================================
// SEARCH AVAILABLE FOOD
// ============================================

document.getElementById("foodSearch").addEventListener(
    "input",
    renderAvailableFood
);


// ============================================
// REQUEST FOOD
// ============================================

async function requestFood(id) {

    const message = prompt(
        "Enter a short message for the food donor (optional):"
    );

    if (message === null) return;

    try {

        const data = await apiRequest(
            `/donations/${id}/request`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ message })

            }
        );

        alert(data.message);

        await loadReceiverDashboard();

    } catch (error) {

        alert(error.message);

    }

}


// ============================================
// LOAD RECEIVER'S REQUESTS
// ============================================

async function loadMyRequests() {

    const container = document.getElementById("myRequests");

    try {

        const data = await apiRequest("/requests/my");

        const requests = data.requests;

        document.getElementById("totalRequests").textContent =
            requests.length;

        document.getElementById("completedDonations").textContent =
            requests.filter(item => item.status === "approved").length;

        container.replaceChildren();

        if (requests.length === 0) {

            container.append(
                createElement(
                    "p",
                    "empty-state",
                    "You haven't requested any food yet."
                )
            );

            return;

        }

        requests.forEach(request => {

            const card = createElement("article", "request-card");

            card.append(createStatus(request.status));

            card.append(
                createElement("h3", "", request.food_name)
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Donor: ${request.donor_name}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Quantity: ${request.quantity} ${request.unit}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Pickup: ${request.pickup_location}`
                )
            );

            card.append(
                createElement(
                    "p",
                    "",
                    `Expiry: ${formatDate(request.expiry_date)}`
                )
            );

            container.append(card);

        });

    } catch (error) {

        container.replaceChildren(
            createElement("p", "empty-state", error.message)
        );

    }

}


// ============================================
// REFRESH BUTTONS
// ============================================

document.getElementById("refreshDonations")
    .addEventListener("click", loadMyDonations);

document.getElementById("refreshReceivedRequests")
    .addEventListener("click", loadReceivedRequests);

document.getElementById("refreshAvailable")
    .addEventListener("click", loadAvailableFood);

document.getElementById("refreshMyRequests")
    .addEventListener("click", loadMyRequests);


// ============================================
// LOGOUT
// ============================================

document.getElementById("logoutButton")
    .addEventListener("click", async () => {

        try {

            const data = await apiRequest("/auth/logout", {
                method: "POST"
            });

            if (data.success) {
                window.location.href = "login.html";
            }

        } catch (error) {

            alert(error.message);

        }

    });


// ============================================
// START FOODSHARE DASHBOARD
// ============================================

initializeDashboard();
