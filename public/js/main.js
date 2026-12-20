
// ==================================
// FOODSHARE - MAIN JAVASCRIPT
// ==================================

// Mobile navigation

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

menuToggle.addEventListener("click", () => {

    navLinks.classList.toggle("show");

    const isOpen = navLinks.classList.contains("show");

    menuToggle.setAttribute("aria-expanded", isOpen);

    menuToggle.textContent = isOpen ? "✕" : "☰";

});


// Close mobile menu after clicking a link

document.querySelectorAll(".nav-links a").forEach(link => {

    link.addEventListener("click", () => {

        navLinks.classList.remove("show");

        menuToggle.textContent = "☰";

        menuToggle.setAttribute("aria-expanded", "false");

    });

});


// Display current year in footer

const yearElement = document.getElementById("year");

if (yearElement) {

    yearElement.textContent = new Date().getFullYear();

}


// Test backend connection

async function checkServer() {

    try {

        const response = await fetch("/api/status");

        const data = await response.json();

        console.log("Backend connection:", data.message);

    } catch (error) {

        console.error("Backend connection failed:", error);

    }

}

checkServer();
